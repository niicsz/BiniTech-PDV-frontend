import { Component, OnInit, OnDestroy, ViewChild, ElementRef, HostListener, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatChipsModule } from '@angular/material/chips';
import { TimeoutError, forkJoin, timeout } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { SaleService } from '../../services/sale.service';
import { OfflineSaleQueueService, isConnectionFailure } from '../../services/offline-sale-queue.service';
import { offlineReceipt } from '../../offline-sales';
import { TouchModeService } from '../../touch/touch-mode.service';
import { TouchProductsComponent } from '../../touch/touch-products.component';
import { NumericKeypadComponent } from '../../touch/numeric-keypad.component';
import { AuthService } from '../../../auth/services/auth.service';
import { CartItem } from '../../../shared/models/cart.model';
import {
  ProductUnit,
  SCALE_LABEL_PATTERN,
  formatQuantity,
  formatStock,
  isWeighed,
  lineSubtotal,
  parseQuantity,
  quantityInputValue,
  roundQuantity
} from '../../../shared/utils/quantity';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ProductDTO, CreateSaleDTO, CreateSaleItemDTO,
  PaymentMethodEnum, SaleDTO, CreateProductDTO, CashSessionDTO, PreSaleDTO
} from '../../../shared/models/api.models';
import { PreSaleService, preSaleProblem } from '../../../pre-sales/pre-sale.service';
import { CartTableComponent } from '../cart-table/cart-table.component';
import { PaymentModalComponent, PaymentConfirmation } from '../payment-modal/payment-modal.component';
import { CashBarComponent } from '../cash-bar/cash-bar.component';
import { OfflineSalesBarComponent } from '../offline-sales-bar/offline-sales-bar.component';
import { PixChargeModalComponent } from '../pix-charge-modal/pix-charge-modal.component';
import { PixCharge, PixService } from '../../../pix/pix.service';
import { PixFeatureService } from '../../../pix/pix-feature.service';
import { AnalyticsService } from '../../../core/analytics.service';
import { FiscalIssuer, FiscalService, NfceDocument, canPrintNfce } from '../../../fiscal/fiscal.service';
import { FiscalFeatureService } from '../../../fiscal/fiscal-feature.service';
import { MatrixReceiptComponent } from '../../../shared/receipt/matrix-receipt.component';
import { buildSaleReceipt, printMatrix } from '../../../shared/receipt/matrix-receipt';
import { cleanDocument } from '../../../shared/utils/documento';
import { WhatsappSendComponent } from '../../../shared/whatsapp/whatsapp-send.component';
import { PromotionService } from '../../../promotions/promotion.service';
import { ApprovalAction, ApprovalService } from '../../../approvals/approval.service';
import { ManagerApprovalService } from '../../../approvals/manager-approval.service';
import { ManagerPinDialogComponent } from '../../../approvals/manager-pin-dialog.component';
import { OfflineRemovalsService } from '../../../approvals/offline-removals.service';
import { CustomerPickerComponent } from '../../../customers/customer-picker.component';
import { ReceiveCreditComponent } from '../../../customers/receive-credit.component';
import { PosHelpComponent } from '../pos-help/pos-help.component';
import { LastSaleDialogComponent } from '../last-sale-dialog/last-sale-dialog.component';
import { lineRemoval } from '../../last-sale';
import { PosSettingsService } from '../../pos-settings.service';
import { METHOD_INFO, methodForKey } from '../../pos-settings';
import { CreditReceipt, CustomerAccount, CustomerService } from '../../../customers/customer.service';
import { receiptMessage } from '../../../customers/customer-rules';
import { CartKeeperService, KeptCart } from '../../services/cart-keeper.service';
import { ServerClockService } from '../../../core/server-clock.service';
import { Promotion, bestPromotion, lineAfterPromotion, runningPromotions } from '../../../shared/utils/promotions';

type SaleParams = Record<string, string | number | boolean>;

const SALE_TIMEOUT_MS = 15_000;
const SALE_TIMEOUT_OFFLINE_MS = 5_000;

interface PixSaleContext {
  params: SaleParams;
  productIds: string[];
}

@Component({
  selector: 'app-pos-screen',
  imports: [
    TouchProductsComponent, NumericKeypadComponent,
    CommonModule, FormsModule, RouterLink, CartTableComponent, PaymentModalComponent, MatrixReceiptComponent, CashBarComponent, OfflineSalesBarComponent, PixChargeModalComponent, ManagerPinDialogComponent,
    CustomerPickerComponent, ReceiveCreditComponent, PosHelpComponent, LastSaleDialogComponent, WhatsappSendComponent,
    MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatChipsModule
  ],
  templateUrl: './pos-screen.component.html',
  styleUrls: ['./pos-screen.component.scss', './pos-touch.scss']
})
export class PosScreenComponent implements OnInit, OnDestroy {

  @ViewChild('barcodeInput') barcodeInput!: ElementRef<HTMLInputElement>;
  @ViewChild('quantityInput') quantityInput?: ElementRef<HTMLInputElement>;
  @ViewChild(CashBarComponent) cashBar?: CashBarComponent;
  @ViewChild('preSaleInput') preSaleInput?: ElementRef<HTMLInputElement>;

  cashSession: CashSessionDTO | null = null;
  pixCharge: PixCharge | null = null;
  private pixContext: PixSaleContext | null = null;
  private readonly pixService = inject(PixService);
  readonly pixFeature = inject(PixFeatureService);
  private readonly preSaleService = inject(PreSaleService);

  private readonly customerService = inject(CustomerService);
  customer: CustomerAccount | null = null;
  showCustomerPicker = false;
  receivingCredit = false;

  preSale: PreSaleDTO | null = null;
  readonly offlineQueue = inject(OfflineSaleQueueService);
  private readonly promotionService = inject(PromotionService);
  private readonly clock = inject(ServerClockService);
  private readonly approvals = inject(ApprovalService);
  private readonly offlineRemovals = inject(OfflineRemovalsService);
  private readonly cartKeeper = inject(CartKeeperService);
  readonly managerApproval = inject(ManagerApprovalService);
  private productsLoaded = false;
  private approvalsLoaded = false;
  private keptCart: KeptCart | null = null;
  readonly touch = inject(TouchModeService);
  readonly typing = signal(false);
  offlineSale = false;
  showPreSaleModal = false;
  preSaleNumber: number | null = null;
  preSaleLoading = false;
  preSaleError = '';

  cart: CartItem[] = [];
  barcodeValue = '';
  total = 0;

  showPaymentModal = false;
  initialPaymentMethod: PaymentMethodEnum | null = null;
  quickCash = false;
  showHelp = false;
  showLastSale = false;
  receiptPrinted = false;
  readonly posSettings = inject(PosSettingsService);
  readonly receiptMode = computed(() => this.posSettings.settings().receiptPrint);
  readonly paymentButtons = computed(() =>
    this.posSettings.settings().paymentMethods.map(method => ({ method, ...METHOD_INFO[method] })));
  readonly shortcutsBar = computed(() => [
    { key: 'F1', label: 'Cliente' },
    { key: 'F2', label: 'Alterar Qtd' },
    { key: 'F3', label: 'Comanda' },
    ...this.paymentButtons().map(m => ({ key: m.key, label: m.label })),
    { key: 'Del', label: 'Remover' },
    { key: 'Esc', label: 'Cancelar' },
  ]);
  paymentErrorMessage = '';
  paymentProcessing = false;

  showQuantityModal = false;
  selectedCartIndex = -1;
  newQuantityText = '';
  quantityModalUnit: ProductUnit = 'UN';
  weighedProduct: ProductDTO | null = null;
  quantityError = '';
  readonly formatQuantity = formatQuantity;
  readonly formatStock = formatStock;
  readonly isWeighed = isWeighed;

  showReceiptModal = false;
  lastSale: SaleDTO | null = null;

  private readonly fiscalService = inject(FiscalService);
  private readonly fiscalFeature = inject(FiscalFeatureService);
  receiptLines: string[] = [];
  fiscalIssuer: FiscalIssuer | null = null;
  nfce: NfceDocument | null = null;
  nfceBusy = false;
  nfceError = '';
  nfceCpf = '';
  private nfcePollTimer: ReturnType<typeof setTimeout> | null = null;
  private nfcePollAttempts = 0;

  statusMessage = '';
  statusType: 'success' | 'error' | 'info' = 'info';
  private statusTimeout: any;
  private hideDropdownTimeout: ReturnType<typeof setTimeout> | null = null;

  loggedInUsername = '';

  showTwoFactorBanner = false;

  showLowStockAlert = false;
  lowStockProducts: { description: string; stockQuantity: number; unit?: ProductUnit }[] = [];
  private pendingLowStockProducts: { description: string; stockQuantity: number; unit?: ProductUnit }[] = [];

  showOutOfStockModal = false;
  outOfStockProduct: ProductDTO | null = null;
  outOfStockRequestedQty = 1;
  hasOutOfStockItems = false;

  allProducts: ProductDTO[] = [];
  filteredProducts: ProductDTO[] = [];
  showDropdown = false;
  dropdownSelectedIndex = -1;

  constructor(
    private productService: ProductService,
    private saleService: SaleService,
    private authService: AuthService,
    private analytics: AnalyticsService
  ) {}

  ngOnInit(): void {
    this.loggedInUsername = this.authService.getUsername() || 'Operador';
    console.info('[PosScreen] Tela PDV inicializada para:', this.loggedInUsername);
    this.focusBarcode();
    this.loadProducts();
    this.loadPromotions();
    this.posSettings.load();
    this.keptCart = this.cartKeeper.restore();
    this.loadApprovals();
    this.offlineQueue.start();
    this.checkTwoFactor();
    this.loadFiscalProfile();
    this.pixFeature.ensureLoaded().subscribe();
  }

  private loadFiscalProfile(): void {
    this.fiscalFeature.ensureLoaded().subscribe((enabled) => {
      if (!enabled) {
        this.fiscalIssuer = null;
        return;
      }
      this.fiscalService.getIssuer().subscribe({
        next: (issuer) => (this.fiscalIssuer = issuer),
        error: () => (this.fiscalIssuer = null),
      });
    });
  }

  get canIssueNfce(): boolean {
    return this.fiscalFeature.enabled() && !!this.fiscalIssuer?.readyToIssue;
  }

  get canPrintNfce(): boolean {
    return canPrintNfce(this.nfce);
  }

  get canRequestNfce(): boolean {
    const status = this.nfce?.status;
    return status === 'AWAITING_REQUEST' || status === 'REJECTED' || (!this.nfce && this.nfcePollAttempts >= 5);
  }

  get waitingNfce(): boolean {
    return this.canIssueNfce && (!this.nfce || this.nfce.status === 'PENDING') && !this.canRequestNfce;
  }

  private watchNfce(saleId: string): void {
    this.nfce = null;
    this.nfcePollAttempts = 0;
    this.scheduleNfcePoll(saleId, 800);
  }

  issueNfce(): void {
    const saleId = this.lastSale?.id;
    if (!saleId || this.nfceBusy) return;
    this.nfceBusy = true;
    this.nfceError = '';
    const cpf = cleanDocument(this.nfceCpf) || null;
    this.fiscalService.issueNfce(saleId, cpf).subscribe({
      next: (document) => {
        this.nfceBusy = false;
        this.nfce = document;
        this.nfcePollAttempts = 0;
        this.scheduleNfcePoll(saleId, 1500);
      },
      error: (err) => {
        this.nfceBusy = false;
        this.nfceError = err.error?.message || 'Não foi possível emitir a NFC-e.';
      },
    });
  }

  private scheduleNfcePoll(saleId: string, delay = 2000): void {
    this.clearNfcePoll();
    const status = this.nfce?.status;
    if (this.nfce && status !== 'PENDING') return;
    if (this.nfcePollAttempts >= 30) return;
    this.nfcePollTimer = setTimeout(() => {
      this.nfcePollAttempts++;
      this.fiscalService.getNfce(saleId).subscribe({
        next: (document) => {
          if (saleId !== this.lastSale?.id) return;
          if (document) {
            this.nfce = document;
            if (!this.nfceCpf && document.consumerCpf) this.nfceCpf = document.consumerCpf;
          }
          this.scheduleNfcePoll(saleId);
        },
        error: () => this.scheduleNfcePoll(saleId),
      });
    }, delay);
  }

  private clearNfcePoll(): void {
    if (this.nfcePollTimer) {
      clearTimeout(this.nfcePollTimer);
      this.nfcePollTimer = null;
    }
  }

  printNfce(): void {
    const saleId = this.nfce?.saleId;
    if (!saleId) return;
    const popup = window.open('', '_blank');
    this.fiscalService.downloadDanfe(saleId).subscribe({
      next: (pdf) => {
        const url = URL.createObjectURL(pdf);
        if (popup) {
          popup.location.href = url;
        } else {
          window.open(url, '_blank');
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: (err) => {
        popup?.close();
        this.nfceError = err.error?.message || 'Não foi possível abrir a NFC-e.';
      },
    });
  }

  nfceStatusLabel(): string {
    switch (this.nfce?.status) {
      case 'AUTHORIZED': return `NFC-e nº ${this.nfce.numero} autorizada`;
      case 'CONTINGENCY': return `NFC-e nº ${this.nfce.numero} emitida em contingência`;
      case 'CANCELLED': return 'NFC-e cancelada';
      case 'DENIED': return 'Uso denegado pela SEFAZ';
      case 'VOIDED': return 'Numeração inutilizada';
      default: return 'Enviando NFC-e para a SEFAZ...';
    }
  }


  dismissTwoFactorBanner(): void {
    this.showTwoFactorBanner = false;
    localStorage.setItem(this.twoFactorBannerKey(), '1');
    this.analytics.track('two_factor_banner_dismissed');
  }

  private checkTwoFactor(): void {
    if (localStorage.getItem(this.twoFactorBannerKey())) {
      return;
    }
    this.authService.twoFactorStatus().subscribe({
      next: status => {
        this.showTwoFactorBanner = !status.enabled;
      },
      error: () => {
        this.showTwoFactorBanner = false;
      }
    });
  }

  private twoFactorBannerKey(): string {
    return `binitech-2fa-banner-dismissed:${this.loggedInUsername}`;
  }

  private loadApprovals(): void {
    const ready = () => {
      this.approvalsLoaded = true;
      this.restoreCart();
    };
    this.approvals.load().subscribe({
      next: ready,
      error: () => {
        this.approvals.useLastKnown();
        ready();
      }
    });
    void this.offlineRemovals.flush();
  }

  private restoreCart(): void {
    if (!this.productsLoaded || !this.approvalsLoaded) return;
    const kept = this.keptCart;
    this.keptCart = null;
    if (!kept || !this.managerApproval.removalNeedsApproval()) return;
    const items: CartItem[] = kept.items.flatMap(item => {
      const product = this.allProducts.find(p => p.id === item.productId);
      if (!product) return [];
      const regularPrice = product.price ?? item.regularPrice ?? item.unitPrice;
      return [{ ...item, unitPrice: regularPrice, regularPrice, stockQuantity: product.stockQuantity ?? 0 }];
    });
    if (items.length === 0) return;
    const scanned = this.cart;
    for (const item of scanned) {
      const line = items.find(i => i.productId === item.productId);
      if (line) line.quantity = roundQuantity(line.quantity + item.quantity);
      else items.push(item);
    }
    this.cart = items;
    this.preSale = kept.preSale;
    this.hasOutOfStockItems = items.some(item => item.quantity > (item.stockQuantity ?? 0));
    this.recalculateTotal();
    this.showStatus('Carrinho recuperado. Para tirar itens, o caixa pede o PIN do gerente.', 'info');
  }

  private loadPromotions(): void {
    this.promotionService.list().subscribe({
      next: () => this.recalculateTotal(),
      error: () => console.warn('[PosScreen] Não foi possível carregar as promoções')
    });
  }

  private priceLine(item: CartItem, running: Promotion[]): void {
    const regular = item.regularPrice ?? item.unitPrice;
    const applied = bestPromotion(running, item.productId, regular, item.quantity, item.unit);
    item.regularPrice = regular;
    item.unitPrice = applied?.unitPrice ?? regular;
    item.promotionDiscount = applied?.promotionDiscount ?? 0;
    item.promotionId = applied?.promotionId;
    item.promotionName = applied?.promotionName;
    item.subtotal = lineAfterPromotion(item.unitPrice, item.quantity, item.promotionDiscount);
  }

  loadProducts(): void {
    this.productService.listAllPages().subscribe({
      next: (products) => {
        this.allProducts = products.filter(p => p.active !== false);
        console.info('[PosScreen] Produtos carregados para busca offline:', products.length);
        this.productsLoaded = true;
        this.restoreCart();
      },
      error: () => {
        console.warn('[PosScreen] Não foi possível carregar os produtos para busca offline');
      }
    });
  }

  ngOnDestroy(): void {
    if (this.statusTimeout) {
      clearTimeout(this.statusTimeout);
    }
    this.cancelHideDropdown();
    this.clearNfcePoll();
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboard(event: KeyboardEvent): void {
    if (event.key === 'F1') event.preventDefault();
    if (this.handleOverlayKeys(event)) {
      return;
    }
    if (this.handleExtraKeys(event)) {
      return;
    }

    if (this.showDropdown) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.dropdownSelectedIndex = Math.min(this.dropdownSelectedIndex + 1, this.filteredProducts.length - 1);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.dropdownSelectedIndex = Math.max(this.dropdownSelectedIndex - 1, 0);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        this.hideDropdown();
        return;
      }
    }

    switch (event.key) {
      case 'F1':
        this.openCustomerPicker();
        break;
      case 'F2':
        event.preventDefault();
        this.openQuantityModal();
        break;
      case 'F3':
        event.preventDefault();
        this.openPreSaleModal();
        break;
      case 'F4':
      case 'F7':
      case 'F8':
      case 'F9':
      case 'F10':
        event.preventDefault();
        this.startPaymentByKey(event.key);
        break;
      case 'Delete':
        event.preventDefault();
        this.removeSelectedItem();
        break;
      case 'Escape':
        event.preventDefault();
        this.closeQuantityModal();
        this.focusBarcode();
        break;
    }
  }

  private handleExtraKeys(event: KeyboardEvent): boolean {
    if (event.key === '?' && this.typingOutsideBarcode(event) === false) {
      event.preventDefault();
      this.openHelp();
      return true;
    }
    if (event.key === 'Enter' && event.ctrlKey) {
      event.preventDefault();
      this.payExactCash();
      return true;
    }
    if (event.key === 'Delete' && event.ctrlKey) {
      event.preventDefault();
      this.openLastSale();
      return true;
    }
    return false;
  }

  private typingOutsideBarcode(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    return typing && target !== this.barcodeInput?.nativeElement;
  }

  private handleReceiptKeys(event: KeyboardEvent): boolean {
    if (!this.showReceiptModal || this.showPaymentModal || this.typingOutsideBarcode(event)) {
      return false;
    }
    if (this.barcodeInput?.nativeElement?.value) {
      return false;
    }
    const key = event.key.toLowerCase();
    const asking = this.receiptMode() === 'ASK';
    if (asking && key === 's') {
      event.preventDefault();
      this.printReceipt();
      return true;
    }
    if ((asking && key === 'n') || (event.key === 'Enter' && !event.ctrlKey)) {
      event.preventDefault();
      this.closeReceiptModal();
      return true;
    }
    return false;
  }

  openLastSale(): void {
    if (this.cart.length > 0) {
      this.showStatus('Termine ou limpe a venda atual antes de cancelar a última.', 'info');
      return;
    }
    this.showLastSale = true;
  }

  closeLastSale(): void {
    this.showLastSale = false;
    this.focusBarcode();
  }

  onLastSaleCancelled(sale: SaleDTO): void {
    this.closeLastSale();
    this.loadProducts();
    this.showStatus(`Venda de R$ ${(sale.totalAmount ?? 0).toFixed(2).replace('.', ',')} cancelada. Os produtos voltaram ao estoque.`, 'success');
  }

  openHelp(): void {
    this.showHelp = true;
  }

  closeHelp(): void {
    this.showHelp = false;
    this.focusBarcode();
  }

  private startPaymentByKey(key: string): void {
    const match = methodForKey(key, this.posSettings.settings());
    if (!match) return;
    if (!match.enabled) {
      this.showStatus(`${METHOD_INFO[match.method].label} está desligado nas preferências do caixa.`, 'info');
      return;
    }
    this.startPayment(match.method);
  }

  private payExactCash(): void {
    if (!this.posSettings.settings().paymentMethods.includes('CASH')) {
      this.showStatus('Dinheiro está desligado nas preferências do caixa.', 'info');
      return;
    }
    this.startPayment('CASH', true);
  }

  private handleOverlayKeys(event: KeyboardEvent): boolean {
    if (this.managerApproval.prompt()) {
      return true;
    }
    if (this.showHelp) {
      return this.escapeTo(event, () => this.closeHelp());
    }
    if (this.handleReceiptKeys(event)) {
      return true;
    }
    if (this.showLastSale || this.cashBar?.dialogOpen || this.pixCharge || this.showCustomerPicker || this.receivingCredit) {
      return true;
    }
    if (this.showOutOfStockModal) {
      return this.escapeTo(event, () => this.closeOutOfStockModal());
    }
    if (this.showLowStockAlert) {
      return this.escapeTo(event, () => this.closeLowStockAlert(), true);
    }
    if (this.showPreSaleModal) {
      return this.escapeTo(event, () => this.closePreSaleModal());
    }
    if (this.showPaymentModal || this.showReceiptModal) {
      return this.escapeTo(event, () => {
        this.closePaymentModal();
        this.closeReceiptModal();
      });
    }
    return false;
  }

  private escapeTo(event: KeyboardEvent, close: () => void, enterToo = false): boolean {
    if (event.key === 'Escape' || (enterToo && event.key === 'Enter')) {
      close();
      event.preventDefault();
    }
    return true;
  }


  hideDropdown(): void {
    this.cancelHideDropdown();
    this.hideDropdownTimeout = setTimeout(() => {
      this.hideDropdownTimeout = null;
      this.showDropdown = false;
      this.filteredProducts = [];
      this.dropdownSelectedIndex = -1;
    }, 150);
  }

  private cancelHideDropdown(): void {
    if (this.hideDropdownTimeout) {
      clearTimeout(this.hideDropdownTimeout);
      this.hideDropdownTimeout = null;
    }
  }

  onSearchChange(): void {
    this.cancelHideDropdown();
    const val = this.barcodeValue.trim().toLowerCase();
    
    if (val.length < 2) {
      this.hideDropdown();
      return;
    }

    this.filteredProducts = this.allProducts
      .filter(p => 
        (p.description && p.description.toLowerCase().includes(val)) ||
        (p.barcode && p.barcode.includes(val))
      )
      .slice(0, 8);

    this.showDropdown = this.filteredProducts.length > 0;
    this.dropdownSelectedIndex = this.showDropdown ? 0 : -1;
  }

  onBarcodeSubmit(): void {
    const barcode = this.barcodeValue.trim();
    if (!barcode) return;

    if (this.showDropdown && this.dropdownSelectedIndex >= 0) {
      const selected = this.filteredProducts[this.dropdownSelectedIndex];
      this.trackSearch();
      this.addToCart(selected);
      this.barcodeValue = '';
      this.hideDropdown();
      this.focusBarcode();
      return;
    }

    const removal = lineRemoval(barcode, this.cart.length);
    if (removal.status !== 'none') {
      this.barcodeValue = '';
      this.hideDropdown();
      if (removal.status === 'remove') {
        void this.removeItem(removal.index);
      } else {
        this.showStatus(`Não existe item no número ${barcode.slice(1)} do carrinho.`, 'error');
      }
      return;
    }

    const exactMatch = this.allProducts.find(p => p.barcode === barcode);
    if (exactMatch) {
      this.addToCart(exactMatch);
      this.barcodeValue = '';
      this.hideDropdown();
      this.focusBarcode();
      return;
    }

    if (SCALE_LABEL_PATTERN.test(barcode)) {
      this.lookupScaleLabel(barcode);
      return;
    }
    this.lookupBarcode(barcode);
  }

  private lookupScaleLabel(barcode: string): void {
    this.productService.getByScaleLabel(barcode).subscribe({
      next: match => this.addScannedProduct(match.product, match.quantity),
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          this.lookupBarcode(barcode);
          return;
        }
        this.showStatus(err.error?.message || 'Não foi possível ler a etiqueta da balança.', 'error');
        this.barcodeValue = '';
        this.hideDropdown();
        this.focusBarcode();
      }
    });
  }

  private addScannedProduct(product: ProductDTO, quantity?: number): void {
    this.barcodeValue = '';
    this.hideDropdown();
    if (product.active === false) {
      this.showStatus(`Produto inativo: ${product.description}. Reative em Produtos para vender.`, 'error');
      this.focusBarcode();
      return;
    }
    this.addToCart(product, quantity);
    if (!this.showQuantityModal) {
      this.focusBarcode();
    }
  }

  private lookupBarcode(barcode: string): void {
    this.productService.getByBarcode(barcode).subscribe({
      next: (product: ProductDTO) => {
        console.info('[PosScreen] Produto encontrado por barcode da API:', product.description);
        this.addScannedProduct(product);
      },
      error: () => {
        console.warn('[PosScreen] Produto não encontrado por barcode:', barcode);
        this.analytics.track('product_not_found');
        this.showStatus(`Produto não encontrado: ${barcode}`, 'error');
        this.barcodeValue = '';
        this.hideDropdown();
        this.focusBarcode();
      }
    });
  }

  toggleTouch(): void {
    this.touch.set(!this.touch.on());
    this.typing.set(false);
    this.focusBarcode();
  }

  toggleTyping(): void {
    this.typing.set(!this.typing());
    this.barcodeInput?.nativeElement.blur();
    this.focusBarcode();
  }

  pickTouched(product: ProductDTO): void {
    this.addToCart(product);
    this.barcodeValue = '';
    if (!this.showQuantityModal) this.focusBarcode();
  }

  selectFromDropdown(product: ProductDTO): void {
    this.trackSearch();
    this.addToCart(product);
    this.barcodeValue = '';
    this.hideDropdown();
    this.focusBarcode();
  }

  addToCart(product: ProductDTO, quantity?: number): void {
    if (isWeighed(product.unit) && quantity === undefined) {
      this.askWeight(product);
      return;
    }
    const requested = roundQuantity(quantity ?? 1);
    const existing = this.cart.find(item => item.productId === product.id);
    const currentQtyInCart = existing ? existing.quantity : 0;
    const newTotalQty = roundQuantity(currentQtyInCart + requested);
    const availableStock = product.stockQuantity ?? 0;

    if (newTotalQty > availableStock) {
      this.outOfStockProduct = product;
      this.outOfStockRequestedQty = requested;
      this.showOutOfStockModal = true;
      return;
    }

    this.doAddToCart(product, false, requested);
  }

  private askWeight(product: ProductDTO): void {
    this.weighedProduct = product;
    this.quantityModalUnit = 'KG';
    this.newQuantityText = '';
    this.quantityError = '';
    this.showQuantityModal = true;
    this.focusQuantity();
  }

  private doAddToCart(product: ProductDTO, forceSkipStock = false, quantity = 1): void {
    const existing = this.cart.find(item => item.productId === product.id);
    const unit: ProductUnit = product.unit ?? 'UN';
    if (existing) {
      existing.quantity = roundQuantity(existing.quantity + quantity);
    } else {
      this.cart.push({
        productId: product.id!,
        barcode: product.barcode || '',
        description: product.description || '',
        quantity,
        unit,
        unitPrice: product.price || 0,
        regularPrice: product.price || 0,
        subtotal: lineSubtotal(product.price || 0, quantity),
        stockQuantity: product.stockQuantity ?? 0
      });
    }
    this.promotionService.refreshIfStale();
    this.approvals.refreshIfStale();
    if (forceSkipStock) {
      this.hasOutOfStockItems = true;
    }
    this.recalculateTotal();
    const added = isWeighed(unit) ? ` (${formatQuantity(quantity, unit)})` : '';
    this.showStatus(`${product.description}${added} adicionado ao carrinho`, 'success');
  }

  confirmAddStockAndSell(): void {
    if (!this.outOfStockProduct) return;
    const product = this.outOfStockProduct;
    const existing = this.cart.find(item => item.productId === product.id);
    const currentQtyInCart = existing ? existing.quantity : 0;
    const needed = roundQuantity(currentQtyInCart + this.outOfStockRequestedQty);
    const currentStock = product.stockQuantity ?? 0;
    const newStock = needed > currentStock ? needed : currentStock;

    const updateDto: CreateProductDTO = {
      barcode: product.barcode!,
      description: product.description!,
      price: product.price!,
      costPrice: product.costPrice || 0,
      stockQuantity: newStock,
      unit: product.unit ?? 'UN',
      category: product.category || '',
      active: product.active ?? true
    };

    this.productService.update(product.id!, updateDto).subscribe({
      next: (updated) => {
        console.info('[PosScreen] Estoque atualizado com sucesso para produto:', product.description, 'novo estoque:', updated.stockQuantity);
        const idx = this.allProducts.findIndex(p => p.id === product.id);
        if (idx >= 0) this.allProducts[idx] = updated;
        this.outOfStockProduct!.stockQuantity = updated.stockQuantity;
        this.doAddToCart(this.outOfStockProduct!, false, this.outOfStockRequestedQty);
        this.closeOutOfStockModal();
      },
      error: () => {
        console.error('[PosScreen] Erro ao atualizar estoque do produto:', product.description);
        this.showStatus('Erro ao atualizar estoque do produto.', 'error');
        this.closeOutOfStockModal();
      }
    });
  }

  confirmSellWithoutStock(): void {
    if (!this.outOfStockProduct) return;
    this.doAddToCart(this.outOfStockProduct, true, this.outOfStockRequestedQty);
    this.closeOutOfStockModal();
  }

  closeOutOfStockModal(): void {
    this.showOutOfStockModal = false;
    this.outOfStockProduct = null;
    this.focusBarcode();
  }

  private describeLine(item: CartItem, quantity = item.quantity): string {
    const price = lineSubtotal(item.unitPrice, quantity).toFixed(2).replace('.', ',');
    return `${formatQuantity(quantity, item.unit)} x ${item.description}, R$ ${price}`;
  }

  private describeCart(): string {
    const total = this.total.toFixed(2).replace('.', ',');
    return `Carrinho de R$ ${total}: ${this.cart.map(item => this.describeLine(item)).join('; ')}`;
  }

  private async removalAllowed(action: ApprovalAction, title: string, description: string): Promise<boolean> {
    const allowed = await this.managerApproval.confirmRemoval(action, title, description);
    if (!allowed) this.focusBarcode();
    return allowed;
  }

  async removeItem(position: number): Promise<void> {
    const item = this.cart[position];
    if (!(await this.removalAllowed('REMOVE_ITEM', 'Retirar item', this.describeLine(item)))) return;
    const index = this.cart.indexOf(item);
    if (index < 0) return;
    this.cart.splice(index, 1);
    if (this.selectedCartIndex === index) {
      this.selectedCartIndex = -1;
    } else if (this.selectedCartIndex > index) {
      this.selectedCartIndex--;
    }
    this.recalculateTotal();
    this.analytics.track('item_removed_from_cart', { quantity: item.quantity, cart_items: this.cart.length });
    this.showStatus(`${item.description} removido`, 'info');
    this.focusBarcode();
  }

  removeSelectedItem(): void {
    if (this.selectedCartIndex >= 0 && this.selectedCartIndex < this.cart.length) {
      void this.removeItem(this.selectedCartIndex);
    }
  }

  selectItem(index: number): void {
    this.selectedCartIndex = index;
  }

  recalculateTotal(): void {
    const running = runningPromotions(this.promotionService.promotions(), this.clock.now());
    this.cart.forEach(item => this.priceLine(item, running));
    this.total = this.cart.reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0) / 100;
    this.keepCart();
  }

  private keepCart(): void {
    if (this.managerApproval.removalNeedsApproval()) {
      this.cartKeeper.keep({ items: this.cart, preSale: this.preSale });
    }
  }

  async cancelSale(): Promise<void> {
    if (this.cart.length > 0 && !window.confirm('Limpar o carrinho e cancelar esta venda?')) {
      this.focusBarcode();
      return;
    }
    if (this.cart.length > 0 && !(await this.removalAllowed('CLEAR_CART', 'Cancelar a venda', this.describeCart()))) {
      return;
    }
    if (this.cart.length > 0) {
      this.analytics.track('sale_canceled', { value: this.total, currency: 'BRL', items_count: this.getTotalQty() });
    }
    this.clearCart();
  }

  openPreSaleModal(): void {
    this.preSaleNumber = null;
    this.preSaleError = '';
    this.preSaleLoading = false;
    this.showPreSaleModal = true;
    setTimeout(() => this.preSaleInput?.nativeElement.focus(), 50);
  }

  closePreSaleModal(): void {
    this.showPreSaleModal = false;
    this.focusBarcode();
  }

  loadPreSale(): void {
    const number = Number(this.preSaleNumber);
    if (!Number.isInteger(number) || number < 1) {
      this.preSaleError = 'Digite o número da comanda.';
      return;
    }
    if (this.preSale?.number === number) {
      this.closePreSaleModal();
      return;
    }
    this.preSaleLoading = true;
    this.preSaleError = '';
    this.preSaleService.findByNumber(number).subscribe({
      next: (preSale) => {
        this.preSaleLoading = false;
        const problem = preSaleProblem(preSale);
        if (problem) {
          this.preSaleError = problem;
          return;
        }
        void this.applyPreSale(preSale);
      },
      error: (err) => {
        this.preSaleLoading = false;
        this.preSaleError = err.status === 404
          ? `Comanda #${number} não encontrada.`
          : err.error?.message || 'Não foi possível buscar a comanda.';
      }
    });
  }

  private async applyPreSale(preSale: PreSaleDTO): Promise<void> {
    const missing = preSale.items.filter(item => !this.allProducts.some(p => p.id === item.productId));
    if (missing.length > 0) {
      this.preSaleError = `Produto inativo ou excluído na comanda: ${missing.map(m => m.description).join(', ')}.`;
      return;
    }
    const overStock = preSale.items.filter(item => {
      const product = this.allProducts.find(p => p.id === item.productId);
      return item.quantity > (product?.stockQuantity ?? 0);
    });
    if (overStock.length > 0) {
      const names = overStock.map(item => item.description).join(', ');
      if (!window.confirm(`Estoque insuficiente na comanda #${preSale.number}: ${names}. Vender mesmo assim? A venda baixa só o que houver em estoque.`)) {
        this.preSaleError = `Ajuste o estoque de ${names} em Produtos ou venda sem a comanda.`;
        return;
      }
    }
    if (this.cart.length > 0 && !window.confirm(`Trocar o carrinho atual pelos itens da comanda #${preSale.number}?`)) {
      return;
    }
    if (this.cart.length > 0 && !this.preSale
      && !(await this.removalAllowed('CLEAR_CART', 'Trocar o carrinho', this.describeCart()))) {
      return;
    }
    const lines: CartItem[] = preSale.items.map(item => {
      const product = this.allProducts.find(p => p.id === item.productId)!;
      const unitPrice = product.price ?? item.unitPrice;
      return {
        productId: item.productId,
        barcode: product.barcode || '',
        description: product.description || item.description,
        quantity: item.quantity,
        unit: product.unit ?? 'UN',
        unitPrice,
        regularPrice: unitPrice,
        subtotal: lineSubtotal(unitPrice, item.quantity),
        stockQuantity: product.stockQuantity ?? 0
      };
    });
    this.cart = lines;
    this.selectedCartIndex = -1;
    this.hasOutOfStockItems = lines.some(line => line.quantity > (line.stockQuantity ?? 0));
    this.preSale = preSale;
    this.recalculateTotal();
    this.showPreSaleModal = false;
    const priceChanged = preSale.items.some(item => {
      const line = lines.find(l => l.productId === item.productId);
      return line && Math.abs((line.regularPrice ?? line.unitPrice) - item.unitPrice) > 0.004;
    });
    if (priceChanged) {
      this.showStatus(`Comanda #${preSale.number} carregada com os preços atuais do cadastro.`, 'info');
    } else {
      this.showStatus(`Comanda #${preSale.number} carregada.`, 'success');
    }
    this.focusBarcode();
  }

  detachPreSale(): void {
    if (!this.preSale) return;
    if (!window.confirm(`Tirar a comanda #${this.preSale.number} do caixa? Os itens saem do carrinho e a comanda continua aberta.`)) {
      this.focusBarcode();
      return;
    }
    this.clearCart();
  }

  openCustomerPicker(): void {
    this.showCustomerPicker = true;
  }

  closeCustomerPicker(): void {
    this.showCustomerPicker = false;
    this.focusBarcode();
  }

  identifyCustomer(customer: CustomerAccount): void {
    this.customer = customer;
    this.analytics.track('customer_identified', { has_open_credit: customer.openCredit > 0 });
    this.closeCustomerPicker();
  }

  removeCustomer(): void {
    this.customer = null;
    this.focusBarcode();
  }

  startReceivingCredit(): void {
    if (!this.cashSession) {
      this.showStatus('Abra o caixa para receber o fiado.', 'info');
      this.cashBar?.requestOpen();
      return;
    }
    this.receivingCredit = true;
  }

  closeReceiveCredit(): void {
    this.receivingCredit = false;
    this.focusBarcode();
  }

  onCreditReceived(receipt: CreditReceipt): void {
    this.closeReceiveCredit();
    this.showStatus(`Fiado: ${receiptMessage(receipt)}`, 'success');
    this.cashBar?.refresh();
    const id = this.customer?.id;
    if (!id) return;
    this.customerService.get(id).subscribe({
      next: account => {
        if (this.customer?.id === id) this.customer = account;
      },
      error: () => (this.customer = null)
    });
  }

  clearCart(): void {
    this.customer = null;
    this.preSale = null;
    this.cart = [];
    this.selectedCartIndex = -1;
    this.total = 0;
    this.hasOutOfStockItems = false;
    this.cartKeeper.forget();
    this.focusBarcode();
  }

  openQuantityModal(): void {
    if (this.cart.length === 0) {
      this.showStatus('Carrinho vazio. Adicione um produto primeiro.', 'error');
      return;
    }
    if (this.selectedCartIndex < 0) {
      this.selectedCartIndex = this.cart.length - 1;
    }
    const item = this.cart[this.selectedCartIndex];
    this.weighedProduct = null;
    this.quantityModalUnit = item.unit ?? 'UN';
    this.newQuantityText = quantityInputValue(item.quantity, this.quantityModalUnit);
    this.quantityError = '';
    this.showQuantityModal = true;
    this.focusQuantity();
  }

  async confirmQuantity(): Promise<void> {
    const quantity = parseQuantity(this.newQuantityText, this.quantityModalUnit);
    if (quantity === null) {
      this.quantityError = isWeighed(this.quantityModalUnit)
        ? 'Informe o peso em kg, com até 3 casas. Ex.: 0,350'
        : 'Informe uma quantidade inteira maior que zero.';
      return;
    }
    if (this.weighedProduct) {
      const product = this.weighedProduct;
      this.weighedProduct = null;
      this.showQuantityModal = false;
      this.addToCart(product, quantity);
      if (!this.showOutOfStockModal) {
        this.focusBarcode();
      }
      return;
    }
    const item = this.cart[this.selectedCartIndex];
    if (quantity < item.quantity) {
      const removed = roundQuantity(item.quantity - quantity);
      if (!(await this.removalAllowed('REMOVE_ITEM', 'Diminuir quantidade', this.describeLine(item, removed)))) return;
    }
    item.quantity = quantity;
    this.recalculateTotal();
    this.showQuantityModal = false;
    this.showStatus(`Quantidade de "${item.description}" alterada para ${formatQuantity(item.quantity, item.unit)}`, 'success');
    this.focusBarcode();
  }

  closeQuantityModal(): void {
    this.showQuantityModal = false;
    this.weighedProduct = null;
    this.quantityError = '';
    this.focusBarcode();
  }

  startPayment(method: PaymentMethodEnum, quickCash = false): void {
    if (this.cart.length === 0) {
      this.showStatus('Carrinho vazio. Adicione produtos antes de finalizar.', 'error');
      return;
    }
    if (!this.cashSession) {
      this.showStatus('Abra o caixa para finalizar vendas.', 'info');
      this.cashBar?.requestOpen();
      return;
    }
    this.recalculateTotal();
    this.quickCash = quickCash;
    this.initialPaymentMethod = method;
    this.paymentErrorMessage = '';
    this.paymentProcessing = false;
    this.showPaymentModal = true;
  }

  private refreshRefusedPromotions(): void {
    if (!this.cart.some(item => item.promotionId)) return;
    const refusedTotal = this.total;
    this.promotionService.list().subscribe({
      next: () => {
        this.recalculateTotal();
        if (this.total !== refusedTotal) {
          const total = this.total.toFixed(2).replace('.', ',');
          this.paymentErrorMessage = `As promoções mudaram e o total agora é R$ ${total}. Confira o pagamento e confirme de novo.`;
        }
      },
      error: () => console.warn('[PosScreen] Não foi possível recarregar as promoções')
    });
  }

  private customerFields(confirmation: PaymentConfirmation): Partial<CreateSaleDTO> {
    const { customerId, customerName, customerPhone, customerCpf, creditApprovalId } = confirmation;
    return {
      ...(customerId ? { customerId } : {}),
      ...(customerName ? { customerName } : {}),
      ...(customerPhone ? { customerPhone } : {}),
      ...(customerCpf ? { customerCpf } : {}),
      ...(creditApprovalId ? { creditApprovalId } : {})
    };
  }

  onPaymentsConfirmed(confirmation: PaymentConfirmation): void {
    if (this.paymentProcessing) return;
    const items: CreateSaleItemDTO[] = this.cart.map(item => ({
      productId: item.productId,
      quantity: roundQuantity(item.quantity),
      unitPrice: item.unitPrice,
      ...(item.promotionId ? { promotionId: item.promotionId, promotionDiscount: item.promotionDiscount ?? 0 } : {})
    }));

    const soldProductIds = this.cart.map(item => item.productId);
    const sale: CreateSaleDTO = {
      items,
      payments: confirmation.payments,
      ...this.customerFields(confirmation),
      ...(this.hasOutOfStockItems ? { skipStockValidation: true } : {}),
      ...(confirmation.discount > 0 ? { discount: confirmation.discount } : {}),
      ...(confirmation.surcharge > 0 ? { surcharge: confirmation.surcharge } : {}),
      ...(this.preSale ? { preSaleId: this.preSale.id } : {}),
      ...(confirmation.approvalId ? { approvalId: confirmation.approvalId } : {}),
      clientSaleId: this.offlineQueue.newClientSaleId()
    };

    this.paymentProcessing = true;
    this.paymentErrorMessage = '';

    const methods = [...new Set(confirmation.payments.map(p => p.method))];
    const saleParams = {
      currency: 'BRL',
      payment_method: methods.length === 1 ? methods[0] : 'MULTIPLE',
      payment_count: confirmation.payments.length,
      items_count: this.getTotalQty(),
      on_credit: methods.includes('CREDIARIO'),
      skip_stock: this.hasOutOfStockItems,
      pre_sale: !!this.preSale
    };

    console.info('[PosScreen] Finalizando venda com', items.length, 'item(ns), total:', this.total);
    if (this.pixFeature.active() && confirmation.payments.some(p => p.method === 'PIX')) {
      if (!navigator.onLine) {
        this.paymentProcessing = false;
        this.paymentErrorMessage = 'Sem internet não dá para gerar o QR do Pix. Receba em dinheiro ou no cartão.';
        return;
      }
      this.startPixCharge(sale, saleParams, soldProductIds);
      return;
    }
    if (!navigator.onLine) {
      this.saveOffline(sale, saleParams);
      return;
    }
    const wait = this.offlineQueue.online() ? SALE_TIMEOUT_MS : SALE_TIMEOUT_OFFLINE_MS;
    this.saleService.create(sale).pipe(timeout(wait)).subscribe({
      next: (result: SaleDTO) => {
        this.offlineQueue.online.set(true);
        this.completeSale(result, saleParams, soldProductIds);
      },
      error: (err) => {
        if (err instanceof TimeoutError || isConnectionFailure(err)) {
          this.saveOffline(sale, saleParams);
          return;
        }
        this.paymentProcessing = false;
        const msg = err.error?.message || 'Erro ao finalizar a venda.';
        this.paymentErrorMessage = msg;
        this.refreshRefusedPromotions();
        this.approvals.refresh();
        this.analytics.track('payment_failed', {
          ...saleParams,
          value: this.total,
          reason: this.paymentFailureReason(msg),
          status: err.status ?? 0
        });
        console.error('[PosScreen] Erro ao finalizar venda:', msg);
      }
    });
  }

  private saveOffline(sale: CreateSaleDTO, saleParams: SaleParams): void {
    this.paymentProcessing = false;
    if (sale.preSaleId) {
      this.paymentErrorMessage = 'Sem internet não dá para fechar a comanda. Tente de novo quando a conexão voltar.';
      return;
    }
    if (sale.payments.some(p => p.method === 'STORE_CREDIT')) {
      this.paymentErrorMessage = 'Sem internet não dá para usar o crédito na loja. Receba de outra forma ou espere a conexão voltar.';
      return;
    }
    const receipt = offlineReceipt(sale, this.cart, sale.clientSaleId ?? this.offlineQueue.newClientSaleId());
    if (!this.offlineQueue.enqueue(receipt, sale)) {
      this.paymentErrorMessage = 'Sem internet e sem espaço para guardar a venda neste aparelho. Anote a venda e lance quando a conexão voltar.';
      return;
    }
    this.analytics.track('sale_saved_offline', { ...saleParams, value: receipt.totalAmount ?? this.total });
    this.decreaseLocalStock(sale.items);
    this.lastSale = receipt;
    this.offlineSale = true;
    this.receiptLines = buildSaleReceipt(receipt, { operator: this.loggedInUsername });
    this.nfce = null;
    this.nfceError = '';
    this.openReceipt();
    this.clearCart();
    this.hasOutOfStockItems = false;
  }

  private decreaseLocalStock(items: CreateSaleItemDTO[]): void {
    for (const item of items) {
      const product = this.allProducts.find(p => p.id === item.productId);
      if (product && typeof product.stockQuantity === 'number') {
        product.stockQuantity = roundQuantity(product.stockQuantity - item.quantity);
      }
    }
  }

  private completeSale(result: SaleDTO, saleParams: SaleParams, soldProductIds: string[]): void {
    this.paymentProcessing = false;
    this.offlineSale = false;
    this.trackSaleCompleted({ ...saleParams, value: result.totalAmount ?? this.total });
    this.lastSale = result;
    this.receiptLines = buildSaleReceipt(result, { operator: this.loggedInUsername });
    this.nfce = null;
    this.nfceError = '';
    this.openReceipt();
    this.nfceCpf = result.customerCpf ?? '';
    if (this.canIssueNfce && result.id) {
      this.watchNfce(result.id);
    }
    this.clearCart();
    this.hasOutOfStockItems = false;
    this.cashBar?.refresh();
    console.info('[PosScreen] Venda finalizada com sucesso: id=', result.id, 'total=', result.totalAmount);
    this.showStatus('Venda finalizada com sucesso!', 'success');
    this.checkLowStock(soldProductIds);
  }

  private startPixCharge(sale: CreateSaleDTO, saleParams: SaleParams, soldProductIds: string[]): void {
    this.pixService.createCharge(sale).subscribe({
      next: (charge) => {
        this.paymentProcessing = false;
        this.pixContext = { params: { ...saleParams, pix_integrated: true }, productIds: soldProductIds };
        this.showPaymentModal = false;
        this.pixCharge = charge;
        this.cartKeeper.forget();
      },
      error: (err) => {
        this.paymentProcessing = false;
        this.paymentErrorMessage = err.error?.message || 'Não foi possível gerar o QR do Pix.';
        this.refreshRefusedPromotions();
      }
    });
  }

  onPixPaid(charge: PixCharge): void {
    const context = this.pixContext;
    this.pixCharge = null;
    this.pixContext = null;
    if (charge.sale) {
      this.completeSale(charge.sale, context?.params ?? {}, context?.productIds ?? []);
    }
  }

  onPixClosed(reason: 'retry' | 'failed'): void {
    this.pixCharge = null;
    this.pixContext = null;
    if (reason === 'retry') {
      this.keepCart();
      this.initialPaymentMethod = null;
      this.paymentErrorMessage = '';
      this.showPaymentModal = true;
    } else {
      this.showStatus('Pix recebido sem venda registrada. Lance a venda manualmente marcando PIX.', 'error');
      this.focusBarcode();
    }
  }

  private trackSaleCompleted(params: SaleParams): void {
    this.analytics.track('sale_completed', params);
    if (!this.analytics.enabled || this.analytics.hasDone('first_sale')) return;
    // Uma consulta por loja/navegador: confirma que é a primeira venda da loja.
    this.saleService.listAll().subscribe({
      next: sales => {
        if (sales.length <= 1) this.analytics.trackOnce('first_sale', 'first_sale_completed', params);
        else this.analytics.markDone('first_sale');
      },
      error: () => {}
    });
  }

  /** Categoria do erro, sem repassar a mensagem (pode conter nomes de produtos/clientes). */
  private paymentFailureReason(message: string): string {
    const msg = message.toLowerCase();
    if (msg.includes('pagamento insuficiente')) return 'insufficient_payment';
    if (msg.includes('estoque')) return 'insufficient_stock';
    if (msg.includes('cliente') || msg.includes('crediário') || msg.includes('crediario')) return 'credit_customer';
    return 'other';
  }

  private trackSearch(): void {
    const term = this.barcodeValue.trim();
    if (term && !/^\d+$/.test(term)) {
      this.analytics.track('search', { term_length: term.length });
    }
  }

  private checkLowStock(productIds: string[]): void {
    const uniqueIds = [...new Set(productIds)];
    const requests = uniqueIds.map(id => this.productService.getById(id));

    forkJoin(requests).subscribe({
      next: (products: ProductDTO[]) => {
        const lowStock = products
          .filter(p => (p.stockQuantity ?? 0) < 5)
          .map(p => ({
            description: p.description || 'Sem descrição',
            stockQuantity: p.stockQuantity ?? 0,
            unit: p.unit
          }));

        if (lowStock.length > 0) {
          console.warn('[PosScreen] Produtos com estoque baixo detectados:', lowStock.length, lowStock.map(p => `${p.description} (${p.stockQuantity})`));
          this.pendingLowStockProducts = lowStock;
        }
      },
      error: () => {
        console.warn('[PosScreen] Não foi possível verificar estoque dos produtos');
      }
    });
  }

  private showPendingLowStockAlert(): void {
    if (this.pendingLowStockProducts.length > 0) {
      this.lowStockProducts = this.pendingLowStockProducts;
      this.pendingLowStockProducts = [];
      this.showLowStockAlert = true;
    }
  }

  closeLowStockAlert(): void {
    this.showLowStockAlert = false;
    this.lowStockProducts = [];
    this.focusBarcode();
  }

  closePaymentModal(): void {
    this.showPaymentModal = false;
    this.quickCash = false;
    this.focusBarcode();
  }

  closeReceiptModal(): void {
    this.showReceiptModal = false;
    this.receiptPrinted = false;
    this.lastSale = null;
    this.nfce = null;
    this.nfceError = '';
    this.clearNfcePoll();
    this.showPendingLowStockAlert();
    if (!this.showLowStockAlert) {
      this.focusBarcode();
    }
  }

  printReceipt(): void {
    printMatrix(this.receiptLines, 'Comprovante de venda');
    this.receiptPrinted = true;
    setTimeout(() => {
      globalThis.focus();
      this.focusBarcode();
    }, 150);
  }

  private openReceipt(): void {
    this.receiptPrinted = false;
    this.showPaymentModal = false;
    this.quickCash = false;
    this.showReceiptModal = true;
    if (this.receiptMode() === 'ALWAYS') {
      this.printReceipt();
    }
  }

  focusBarcode(): void {
    setTimeout(() => {
      if (this.showQuantityModal || this.showCustomerPicker || this.receivingCredit) {
        return;
      }
      this.barcodeInput?.nativeElement?.focus();
    }, 50);
  }

  private focusQuantity(): void {
    setTimeout(() => {
      const input = this.quantityInput?.nativeElement;
      input?.focus();
      input?.select();
    }, 60);
  }

  onCashSessionChange(session: CashSessionDTO | null): void {
    this.cashSession = session;
    if (!this.cashBar?.dialogOpen) this.focusBarcode();
  }

  showStatus(message: string, type: 'success' | 'error' | 'info'): void {
    this.statusMessage = message;
    this.statusType = type;
    if (this.statusTimeout) {
      clearTimeout(this.statusTimeout);
    }
    this.statusTimeout = setTimeout(() => {
      this.statusMessage = '';
    }, 4000);
  }

  getPaymentLabel(method: string): string {
    const labels: Record<string, string> = {
      'CASH': 'Dinheiro',
      'CREDIT_CARD': 'Cartão de Crédito',
      'DEBIT_CARD': 'Cartão de Débito',
      'PIX': 'PIX',
      'CREDIARIO': 'Crediário / Fiado',
      'STORE_CREDIT': 'Crédito na loja'
    };
    return labels[method] || method;
  }

  formatTimestamp(ts?: string): string {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleString('pt-BR');
  }

  getTotalQty(): number {
    return this.cart.reduce((sum, item) => sum + (isWeighed(item.unit) ? 1 : item.quantity), 0);
  }
}
