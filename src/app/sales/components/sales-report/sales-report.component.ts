import { Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatChipsModule } from '@angular/material/chips';
import { CustomerPickerComponent } from '../../../customers/customer-picker.component';
import { CustomerAccount } from '../../../customers/customer.service';
import { SaleService } from '../../../pos/services/sale.service';
import { RefundMethod, SaleDTO, SaleReturnDTO } from '../../../shared/models/api.models';
import { AnalyticsService } from '../../../core/analytics.service';
import { localIsoDate } from '../../../core/local-date';
import {
  FiscalReturnDocument, FiscalService, NfceDocument, canPrintNfce, fiscalReturnLabel,
} from '../../../fiscal/fiscal.service';
import { FiscalFeatureService } from '../../../fiscal/fiscal-feature.service';
import { AuthService } from '../../../auth/services/auth.service';
import { MatrixReceiptComponent } from '../../../shared/receipt/matrix-receipt.component';
import { WhatsappSendComponent } from '../../../shared/whatsapp/whatsapp-send.component';
import { ProductOutflowComponent } from '../product-outflow/product-outflow.component';
import { SalesResultComponent, SalesResultView } from '../sales-result/sales-result.component';
import { ProductUnit, formatQuantity, isWeighed, roundQuantity } from '../../../shared/utils/quantity';
import { buildReturnReceipt, buildSaleReceipt, netSubtotal, printMatrix } from '../../../shared/receipt/matrix-receipt';
import {
  REFUND_LABELS, hasOpenCrediario, netAmount, netCost, returnedQuantity, round2, saleStatus, storeCreditShare,
} from '../../sale-amounts';

interface ReturnableItem {
  productId: string;
  description: string;
  sold: number;
  available: number;
  unitPrice: number;
  net: number;
  unit: ProductUnit;
}

interface ProductRanking {
  name: string;
  quantity: number;
  revenue: number;
  unit: ProductUnit;
}

type ReportTab = 'sales' | 'products' | SalesResultView;

@Component({
  selector: 'app-sales-report',
  imports: [
    CommonModule, FormsModule, RouterLink,
    MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatChipsModule, MatrixReceiptComponent, SalesResultComponent, ProductOutflowComponent,
    CustomerPickerComponent, WhatsappSendComponent
  ],
  templateUrl: './sales-report.component.html',
  styleUrls: ['./sales-report.component.scss']
})
export class SalesReportComponent implements OnInit {

  private readonly fiscalService = inject(FiscalService);
  private readonly fiscalFeature = inject(FiscalFeatureService);
  private readonly authService = inject(AuthService);
  fiscalEnabled = false;
  selectedSale: SaleDTO | null = null;
  reviewing = false;
  reviewError = '';
  receiptLines: string[] = [];
  nfce: NfceDocument | null = null;
  nfceLoading = false;
  nfceBusy = false;
  nfceMessage = '';
  cancelReason = '';
  showCancel = false;

  returnMode = false;
  returnableItems: ReturnableItem[] = [];
  returnQuantities: Record<string, number | string> = {};
  readonly formatQuantity = formatQuantity;
  readonly isWeighed = isWeighed;
  refundMethod: RefundMethod = 'CASH';
  restock = true;
  returnReason = '';
  returnBusy = false;
  returnMessage = '';
  lastReturn: SaleReturnDTO | null = null;
  readonly refundOptions: RefundMethod[] = ['CASH', 'PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'STORE_CREDIT'];
  creditCustomer: CustomerAccount | null = null;
  pickingCustomer = false;
  readonly refundLabels = REFUND_LABELS;
  totalReturned = 0;
  fiscalReturns: Record<string, FiscalReturnDocument> = {};
  fiscalReturnBusy: string | null = null;

  tab: ReportTab = 'sales';
  productsTabOpened = false;
  resultView: SalesResultView | null = null;
  readonly canSeeResult = this.authService.canManageTenantUsers();
  sales: SaleDTO[] = [];
  filterMode: 'today' | 'period' = 'today';
  startDate = '';
  endDate = '';
  periodError = '';
  totalRevenue = 0;
  totalCost = 0;
  totalProfit = 0;
  topProducts: ProductRanking[] = [];
  bottomProducts: ProductRanking[] = [];

  constructor(private saleService: SaleService, private analytics: AnalyticsService) {}

  ngOnInit(): void {
    this.fiscalFeature.ensureLoaded().subscribe((enabled) => (this.fiscalEnabled = enabled));
    this.loadToday();
  }

  showTab(tab: ReportTab): void {
    this.tab = tab;
    if (tab === 'products') this.productsTabOpened = true;
    if (tab === 'abc' || tab === 'result') this.resultView = tab;
  }

  loadToday(): void {
    this.filterMode = 'today';
    this.periodError = '';
    this.analytics.track('report_viewed', { period: 'day' });
    const today = localIsoDate();
    console.info('[SalesReport] Carregando vendas do dia:', today);
    this.saleService.listByDay(today).subscribe({
      next: (sales) => {
        this.sales = sales;
        this.calculateTotal();
        console.info('[SalesReport] Vendas do dia carregadas:', sales.length, 'receita:', this.totalRevenue);
      },
      error: () => {
        console.error('[SalesReport] Erro ao carregar vendas do dia');
        this.sales = [];
      }
    });
  }

  loadByPeriod(): void {
    if (!this.startDate || !this.endDate) {
      this.periodError = 'Informe a data inicial e a final.';
      return;
    }
    if (this.startDate > this.endDate) {
      this.periodError = 'A data inicial precisa ser anterior ou igual à final.';
      return;
    }
    this.periodError = '';
    this.filterMode = 'period';
    const days = Math.round((new Date(this.endDate).getTime() - new Date(this.startDate).getTime()) / 86_400_000) + 1;
    this.analytics.track('report_viewed', { period: 'custom', days: Number.isFinite(days) ? days : 0 });
    console.info('[SalesReport] Carregando vendas por período:', this.startDate, 'a', this.endDate);
    this.saleService.listByPeriod(this.startDate, this.endDate).subscribe({
      next: (sales) => {
        this.sales = sales;
        this.calculateTotal();
        console.info('[SalesReport] Vendas por período carregadas:', sales.length, 'receita:', this.totalRevenue);
      },
      error: () => {
        console.error('[SalesReport] Erro ao carregar vendas por período');
        this.sales = [];
      }
    });
  }

  calculateTotal(): void {
    this.totalRevenue = round2(this.sales.reduce((sum, sale) => sum + netAmount(sale), 0));
    this.totalCost = round2(this.sales.reduce((sum, sale) => sum + netCost(sale), 0));
    this.totalReturned = round2(this.sales.reduce((sum, sale) => sum + (sale.returnedAmount || 0), 0));
    this.totalProfit = round2(this.totalRevenue - this.totalCost);
    this.calculateProductRanking();
  }

  calculateProductRanking(): void {
    const map = new Map<string, ProductRanking>();
    for (const sale of this.sales) {
      for (const item of sale.items || []) {
        const name = item.productDescription || 'Desconhecido';
        const existing = map.get(name) || { name, quantity: 0, revenue: 0, unit: item.unit ?? 'UN' };
        existing.quantity = roundQuantity(existing.quantity + (item.quantity || 0));
        existing.revenue += netSubtotal(item);
        map.set(name, existing);
      }
      for (const item of (sale.returns || []).flatMap(r => r.items || [])) {
        const existing = map.get(item.productDescription || 'Desconhecido');
        if (existing) {
          existing.quantity = roundQuantity(existing.quantity - (item.quantity || 0));
          existing.revenue -= netSubtotal(item);
        }
      }
    }
    const sorted = Array.from(map.values()).filter(p => p.quantity > 0).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue);
    this.topProducts = sorted.slice(0, 5);
    this.bottomProducts = sorted.slice(5).reverse().slice(0, 5);
  }

  getPaymentLabel(method: string | undefined): string {
    const labels: Record<string, string> = {
      'CASH': 'Dinheiro',
      'CREDIT_CARD': 'Crédito',
      'DEBIT_CARD': 'Débito',
      'PIX': 'PIX',
      'CREDIARIO': 'Crediário',
      'STORE_CREDIT': 'Crédito na loja'
    };
    return method ? (labels[method] || method) : '';
  }

  formatTimestamp(ts: string | undefined): string {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleString('pt-BR');
  }

  getSaleProfit(sale: SaleDTO): number {
    return round2(netAmount(sale) - netCost(sale));
  }

  netAmount(sale: SaleDTO): number {
    return netAmount(sale);
  }

  statusLabel(sale: SaleDTO): string {
    switch (saleStatus(sale)) {
      case 'RETURNED': return 'Devolvida';
      case 'PARTIALLY_RETURNED': return 'Devolução parcial';
      default: return '';
    }
  }

  get canReturn(): boolean {
    return !!this.selectedSale
      && saleStatus(this.selectedSale) !== 'RETURNED'
      && this.authService.canManageTenantUsers();
  }

  get openCrediario(): boolean {
    return !!this.selectedSale && hasOpenCrediario(this.selectedSale);
  }

  get returnTotal(): number {
    return round2(this.returnableItems.reduce(
      (sum, item) => sum + (item.sold > 0 ? (item.net / item.sold) * this.quantityFor(item) : 0), 0));
  }

  private quantityFor(item: ReturnableItem): number {
    const typed = Number(String(this.returnQuantities[item.productId] ?? '').replace(',', '.')) || 0;
    const value = isWeighed(item.unit) ? roundQuantity(typed) : Math.floor(typed);
    return Math.min(Math.max(value, 0), item.available);
  }

  startReturn(): void {
    const sale = this.selectedSale;
    if (!sale) return;
    const byProduct = new Map<string, ReturnableItem>();
    for (const item of sale.items ?? []) {
      if (!item.productId) continue;
      const current = byProduct.get(item.productId);
      if (current) {
        current.sold = roundQuantity(current.sold + (item.quantity ?? 0));
        current.net += netSubtotal(item);
      } else {
        byProduct.set(item.productId, {
          productId: item.productId,
          description: item.productDescription ?? 'Produto',
          sold: item.quantity ?? 0,
          available: 0,
          unitPrice: item.unitPrice ?? 0,
          net: netSubtotal(item),
          unit: item.unit ?? 'UN',
        });
      }
    }
    this.returnableItems = Array.from(byProduct.values())
      .map(item => ({ ...item, available: roundQuantity(item.sold - returnedQuantity(sale, item.productId)) }))
      .filter(item => item.available > 0);
    this.returnQuantities = {};
    this.refundMethod = this.openCrediario ? 'DEBT_DEDUCTION' : 'CASH';
    this.creditCustomer = null;
    this.restock = true;
    this.returnReason = '';
    this.returnMessage = '';
    this.lastReturn = null;
    this.returnMode = true;
  }

  get needsCreditCustomer(): boolean {
    return !this.openCrediario && this.refundMethod === 'STORE_CREDIT' && !this.selectedSale?.customerId && !this.creditCustomer;
  }

  get creditCustomerName(): string {
    return this.creditCustomer?.name ?? (this.selectedSale?.customerId ? this.selectedSale.customerName ?? '' : '');
  }

  get creditShare(): number {
    if (!this.selectedSale || this.refundMethod === 'STORE_CREDIT') return 0;
    return storeCreditShare(this.selectedSale, this.returnTotal);
  }

  pickCreditCustomer(customer: CustomerAccount): void {
    this.creditCustomer = customer;
    this.pickingCustomer = false;
  }

  returnEverything(): void {
    for (const item of this.returnableItems) {
      this.returnQuantities[item.productId] = item.available;
    }
  }

  cancelReturn(): void {
    this.returnMode = false;
    this.returnMessage = '';
  }

  confirmReturn(): void {
    const sale = this.selectedSale;
    if (!sale?.id || this.returnBusy) return;
    const items = this.returnableItems
      .map(item => ({ productId: item.productId, quantity: this.quantityFor(item) }))
      .filter(item => item.quantity > 0);
    if (items.length === 0) {
      this.returnMessage = 'Escolha a quantidade de ao menos um item.';
      return;
    }
    if (this.needsCreditCustomer) {
      this.returnMessage = 'Escolha o cliente que vai receber o crédito.';
      return;
    }
    this.returnBusy = true;
    this.returnMessage = '';
    this.saleService.registerReturn(sale.id, {
      items,
      refundMethod: this.openCrediario ? 'DEBT_DEDUCTION' : this.refundMethod,
      reason: this.returnReason.trim() || undefined,
      restock: this.restock,
      ...(this.refundMethod === 'STORE_CREDIT' && this.creditCustomer ? { customerId: this.creditCustomer.id } : {}),
    }).subscribe({
      next: (updated) => this.onReturnRegistered(updated),
      error: (err) => {
        this.returnBusy = false;
        this.returnMessage = err.error?.message || 'Não foi possível registrar a devolução.';
      },
    });
  }

  private onReturnRegistered(updated: SaleDTO): void {
    this.returnBusy = false;
    this.returnMode = false;
    this.sales = this.sales.map(s => (s.id === updated.id ? updated : s));
    this.calculateTotal();
    this.selectedSale = updated;
    this.receiptLines = this.saleReceipt(updated);
    this.lastReturn = (updated.returns ?? []).at(-1) ?? null;
    this.analytics.track('sale_returned', {
      value: this.lastReturn?.refundAmount ?? 0,
      currency: 'BRL',
      full: saleStatus(updated) === 'RETURNED',
    });
    if (this.fiscalEnabled && updated.id) {
      const saleId = updated.id;
      setTimeout(() => this.loadFiscalReturns(saleId), 3000);
    }
  }

  loadFiscalReturns(saleId: string): void {
    if (!this.fiscalEnabled) return;
    this.fiscalService.listReturns(saleId).subscribe({
      next: (documents) => {
        if (this.selectedSale?.id !== saleId) return;
        this.fiscalReturns = Object.fromEntries(documents.map(d => [d.returnId, d]));
        if (documents.some(d => d.status === 'NFCE_CANCELLED')) {
          this.fiscalService.getNfce(saleId).subscribe({ next: (nfce) => (this.nfce = nfce), error: () => undefined });
        }
      },
      error: () => (this.fiscalReturns = {}),
    });
  }

  fiscalReturnLabel(saleReturn: SaleReturnDTO): string {
    return fiscalReturnLabel(saleReturn.id ? this.fiscalReturns[saleReturn.id] : undefined);
  }

  canRetryFiscalReturn(saleReturn: SaleReturnDTO): boolean {
    const status = this.fiscalReturnStatus(saleReturn);
    return this.authService.canManageTenantUsers() && (status === 'REJECTED' || status === 'VOIDED');
  }

  fiscalReturnStatus(saleReturn: SaleReturnDTO): string | null {
    return saleReturn.id ? this.fiscalReturns[saleReturn.id]?.status ?? null : null;
  }

  retryFiscalReturn(saleReturn: SaleReturnDTO): void {
    const returnId = saleReturn.id;
    const saleId = this.selectedSale?.id;
    if (!returnId || !saleId) return;
    this.fiscalReturnBusy = returnId;
    this.fiscalService.retryReturn(returnId).subscribe({
      next: (document) => {
        this.fiscalReturnBusy = null;
        this.fiscalReturns = { ...this.fiscalReturns, [returnId]: document };
        setTimeout(() => this.loadFiscalReturns(saleId), 3000);
      },
      error: (err) => {
        this.fiscalReturnBusy = null;
        this.nfceMessage = err.error?.message || 'Não foi possível reenviar a NF-e de devolução.';
      },
    });
  }

  printReturnDanfe(saleReturn: SaleReturnDTO): void {
    const returnId = saleReturn.id;
    if (!returnId) return;
    const popup = window.open('', '_blank');
    this.fiscalService.downloadReturnDanfe(returnId).subscribe({
      next: (pdf) => {
        const url = URL.createObjectURL(pdf);
        if (popup) popup.location.href = url; else window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: (err) => {
        popup?.close();
        this.nfceMessage = err.error?.message || 'Não foi possível abrir o DANFE da devolução.';
      },
    });
  }

  printReturn(saleReturn: SaleReturnDTO | null): void {
    const sale = this.selectedSale;
    if (!sale || !saleReturn) return;
    const operator = saleReturn.userId === this.authService.getUserId() ? this.authService.getUsername() : null;
    printMatrix(buildReturnReceipt(sale, saleReturn, { operator }), `Devolucao ${sale.id?.slice(0, 8) ?? ''}`);
  }

  returnSummary(saleReturn: SaleReturnDTO): string {
    return (saleReturn.items ?? [])
      .map(item => isWeighed(item.unit)
        ? `${formatQuantity(item.quantity, item.unit)} ${item.productDescription ?? 'Produto'}`
        : `${item.quantity}x ${item.productDescription ?? 'Produto'}`)
      .join(', ');
  }

  private saleReceipt(sale: SaleDTO): string[] {
    return buildSaleReceipt(sale, { operator: sale.userId === this.authService.getUserId() ? this.authService.getUsername() : null });
  }

  get canCancelNfce(): boolean {
    return this.nfce?.status === 'AUTHORIZED' && this.authService.canManageTenantUsers();
  }

  get canPrintNfce(): boolean {
    return canPrintNfce(this.nfce);
  }

  get canIssueNfce(): boolean {
    return !this.nfce || this.nfce.status === 'AWAITING_REQUEST' || this.nfce.status === 'REJECTED';
  }

  get canReview(): boolean {
    return !!this.selectedSale?.reviewReason
      && !this.selectedSale.reviewedAt
      && this.authService.canManageTenantUsers();
  }

  markReviewed(): void {
    const id = this.selectedSale?.id;
    if (!id) return;
    this.reviewing = true;
    this.reviewError = '';
    this.saleService.markReviewed(id).subscribe({
      next: (updated) => {
        this.reviewing = false;
        this.sales = this.sales.map(s => (s.id === updated.id ? updated : s));
        if (this.selectedSale?.id === updated.id) this.selectedSale = updated;
      },
      error: (err) => {
        this.reviewing = false;
        this.reviewError = err.error?.message || 'Não foi possível marcar a venda como conferida.';
      },
    });
  }

  openReceipt(sale: SaleDTO): void {
    this.selectedSale = sale;
    this.reviewError = '';
    this.receiptLines = this.saleReceipt(sale);
    this.returnMode = false;
    this.returnMessage = '';
    this.lastReturn = null;
    this.fiscalReturns = {};
    this.nfce = null;
    this.nfceMessage = '';
    this.showCancel = false;
    this.cancelReason = '';
    if (this.fiscalEnabled && sale.id && !sale.offline) {
      this.nfceLoading = true;
      this.fiscalService.getNfce(sale.id).subscribe({
        next: (document) => {
          this.nfceLoading = false;
          this.nfce = document;
          if (sale.id && (sale.returns?.length ?? 0) > 0) {
            this.loadFiscalReturns(sale.id);
          }
        },
        error: () => {
          this.nfceLoading = false;
          this.nfceMessage = 'Não foi possível consultar a NFC-e desta venda.';
        },
      });
    }
  }

  @HostListener('document:keydown.escape')
  closeReceipt(): void {
    this.selectedSale = null;
  }

  printReceipt(): void {
    printMatrix(this.receiptLines, `Venda ${this.selectedSale?.id?.slice(0, 8) ?? ''}`);
  }

  nfceLabel(): string {
    const document = this.nfce;
    if (!document) return 'Ainda não emitida';
    switch (document.status) {
      case 'AUTHORIZED': return `NFC-e nº ${document.numero} autorizada`;
      case 'CONTINGENCY': return `NFC-e nº ${document.numero} em contingência (será transmitida)`;
      case 'CANCELLED': return `NFC-e nº ${document.numero} cancelada`;
      case 'REJECTED': return `Rejeitada: ${document.xMotivo ?? ''}`;
      case 'DENIED': return 'Uso denegado pela SEFAZ';
      case 'VOIDED': return 'Numeração inutilizada';
      case 'AWAITING_REQUEST': return 'Ainda não emitida';
      default: return 'Enviando para a SEFAZ...';
    }
  }

  issueNfce(): void {
    const saleId = this.selectedSale?.id;
    if (!saleId) return;
    this.nfceBusy = true;
    this.nfceMessage = '';
    this.fiscalService.issueNfce(saleId, this.selectedSale?.customerCpf ?? null).subscribe({
      next: (document) => {
        this.nfceBusy = false;
        this.nfce = document;
      },
      error: (err) => {
        this.nfceBusy = false;
        this.nfceMessage = err.error?.message || 'Não foi possível emitir a NFC-e.';
      },
    });
  }

  printNfce(): void {
    const saleId = this.selectedSale?.id;
    if (!saleId) return;
    const popup = window.open('', '_blank');
    this.fiscalService.downloadDanfe(saleId).subscribe({
      next: (pdf) => {
        const url = URL.createObjectURL(pdf);
        if (popup) popup.location.href = url; else window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: (err) => {
        popup?.close();
        this.nfceMessage = err.error?.message || 'Não foi possível abrir a NFC-e.';
      },
    });
  }

  cancelNfce(): void {
    const saleId = this.selectedSale?.id;
    if (!saleId) return;
    if (this.cancelReason.trim().length < 15) {
      this.nfceMessage = 'Informe o motivo do cancelamento com pelo menos 15 caracteres.';
      return;
    }
    this.nfceBusy = true;
    this.nfceMessage = '';
    this.fiscalService.cancelNfce(saleId, this.cancelReason.trim()).subscribe({
      next: (document) => {
        this.nfceBusy = false;
        this.nfce = document;
        this.showCancel = false;
      },
      error: (err) => {
        this.nfceBusy = false;
        this.nfceMessage = err.error?.message || 'Não foi possível cancelar a NFC-e.';
      },
    });
  }
}
