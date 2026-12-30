import { Component, HostListener, OnInit, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { ManagerApprovalService } from '../../../approvals/manager-approval.service';
import { AnalyticsService } from '../../../core/analytics.service';
import { CustomerPickerComponent } from '../../../customers/customer-picker.component';
import { CustomerAccount } from '../../../customers/customer.service';
import { REFUND_LABELS, storeCreditShare } from '../../../sales/sale-amounts';
import { RefundMethod, SaleDTO } from '../../../shared/models/api.models';
import { formatQuantity } from '../../../shared/utils/quantity';
import { cancellationBlock, refundChoices, suggestedRefund } from '../../last-sale';
import { SaleService } from '../../services/sale.service';

@Component({
  selector: 'app-last-sale-dialog',
  imports: [CurrencyPipe, DatePipe, FormsModule, MatButtonModule, MatIconModule, CustomerPickerComponent],
  template: `
    <div class="overlay">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="last-sale-title">
        <header>
          <mat-icon aria-hidden="true">undo</mat-icon>
          <h3 id="last-sale-title">Cancelar a última venda</h3>
        </header>
        @if (loading()) {
          <p class="hint" role="status">Buscando a última venda...</p>
        } @else if (blocked()) {
          <p class="hint" role="status">{{ blocked() }}</p>
        } @else if (sale(); as last) {
          <p class="total">
            <strong>{{ last.totalAmount | currency: 'BRL' }}</strong>
            <span>{{ last.timestamp | date: "dd/MM 'às' HH:mm" }}</span>
          </p>
          <ul>
            @for (item of last.items; track $index) {
              <li>
                <span>{{ quantity(item.quantity ?? 0, item.unit) }} {{ item.productDescription }}</span>
              </li>
            }
          </ul>
          <label>
            <span>Como o dinheiro volta para o cliente</span>
            <select name="refund" [ngModel]="refund()" (ngModelChange)="refund.set($event)">
              @if (!refund()) { <option [ngValue]="null">Escolha</option> }
              @for (choice of choices(); track choice) {
                <option [ngValue]="choice">{{ labels[choice] }}</option>
              }
            </select>
          </label>
          @if (refund() === 'STORE_CREDIT') {
            <p class="hint">
              {{ creditCustomer() ? 'O crédito vai para ' + creditCustomer() + '.' : 'Escolha quem recebe o crédito.' }}
              <button mat-button type="button" (click)="picking.set(true)">{{ creditCustomer() ? 'Trocar' : 'Escolher cliente' }}</button>
            </p>
          } @else if (creditShare() > 0) {
            <p class="hint">{{ creditShare() | currency: 'BRL' }} voltam como crédito na loja, porque foi assim que o cliente pagou essa parte.</p>
          }
          <p class="hint">
            Os produtos voltam ao estoque. A nota, se houver, é cancelada quando ainda está no prazo.
            Cartão e Pix precisam ser estornados na maquininha ou no banco.
          </p>
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <footer>
          <button mat-stroked-button type="button" [disabled]="busy()" (click)="closed.emit()">Voltar (Esc)</button>
          @if (sale() && !blocked()) {
            <button mat-flat-button class="danger" type="button" [disabled]="busy() || !refund() || (refund() === 'STORE_CREDIT' && !creditCustomer())" (click)="confirm()">
              {{ busy() ? 'Cancelando...' : 'Cancelar a venda' }}
            </button>
          }
        </footer>
      </section>
    </div>
    @if (picking()) { <app-customer-picker (picked)="pick($event)" (closed)="picking.set(false)" /> }
  `,
  styles: [`
    .overlay { position:fixed; inset:0; z-index:1000; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.6); }
    .dialog { width:min(460px, 100%); max-height:calc(100dvh - 32px); overflow-y:auto; padding:20px 22px; border-radius:var(--radius-md); background:var(--surface); color:var(--text); }
    header { display:flex; align-items:center; gap:10px; }
    header mat-icon { color:var(--danger); }
    h3 { margin:0; font-size:18px; font-weight:700; }
    .total { display:flex; align-items:baseline; justify-content:space-between; gap:12px; margin:16px 0 8px; }
    .total strong { font-size:26px; }
    .total span { color:var(--text-secondary); }
    ul { list-style:none; margin:0 0 14px; padding:0; max-height:180px; overflow-y:auto; font-size:14px; }
    li { padding:5px 0; border-bottom:1px solid var(--border); overflow-wrap:anywhere; }
    label { display:flex; flex-direction:column; gap:6px; font-size:13px; font-weight:600; }
    select { min-height:44px; padding:0 10px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; font-size:15px; }
    .hint { margin:12px 0 0; font-size:13px; line-height:1.5; color:var(--text-secondary); }
    .error { margin:12px 0 0; font-size:14px; color:var(--danger); }
    footer { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10px; margin-top:18px; }
    .danger:not(:disabled) { background:var(--danger); color:#fff; }
  `],
})
export class LastSaleDialogComponent implements OnInit {
  private readonly sales = inject(SaleService);
  private readonly approvals = inject(ManagerApprovalService);
  private readonly analytics = inject(AnalyticsService);

  readonly closed = output<void>();
  readonly cancelled = output<SaleDTO>();

  readonly labels = REFUND_LABELS;
  readonly quantity = formatQuantity;
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly sale = signal<SaleDTO | null>(null);
  readonly refund = signal<RefundMethod | null>(null);
  readonly picking = signal(false);
  readonly chosen = signal<CustomerAccount | null>(null);
  readonly creditCustomer = computed(() => this.chosen()?.name ?? (this.sale()?.customerId ? this.sale()?.customerName ?? '' : ''));
  readonly creditShare = computed(() => {
    const sale = this.sale();
    return sale ? storeCreditShare(sale, sale.totalAmount ?? 0) : 0;
  });
  private readonly failed = signal(false);
  readonly blocked = computed(() => (this.failed() ? 'Não foi possível buscar a última venda. Confira a internet e tente de novo.' : cancellationBlock(this.sale())));
  readonly choices = computed(() => {
    const sale = this.sale();
    return sale ? refundChoices(sale) : [];
  });

  ngOnInit(): void {
    this.sales.lastSale().subscribe({
      next: sale => {
        this.sale.set(sale);
        this.refund.set(sale ? suggestedRefund(sale) : null);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (!this.busy() && !this.picking() && !this.approvals.prompt()) this.closed.emit();
  }

  pick(customer: CustomerAccount): void {
    this.chosen.set(customer);
    this.picking.set(false);
  }

  async confirm(): Promise<void> {
    const sale = this.sale();
    const refund = this.refund();
    if (!sale?.id || !refund || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const approval = await this.approvals.askCancellation(sale.id, sale.totalAmount ?? 0, this.describe(sale));
      if (approval.status === 'cancelled') return;
      if (approval.status === 'denied') {
        this.error.set(approval.reason);
        return;
      }
      const updated = await firstValueFrom(this.sales.cancelLast(sale.id, refund, approval.approvalId, refund === 'STORE_CREDIT' ? this.chosen()?.id : undefined));
      this.analytics.track('last_sale_cancelled', { refund_method: refund });
      this.cancelled.emit(updated);
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? error.error?.message : null;
      this.error.set(message || 'Não foi possível cancelar a venda. Confira em Vendas antes de tentar de novo.');
    } finally {
      this.busy.set(false);
    }
  }

  private describe(sale: SaleDTO): string {
    const items = (sale.items ?? []).map(item => `${formatQuantity(item.quantity ?? 0, item.unit)} ${item.productDescription}`);
    return `Cancelar a venda: ${items.join(', ')}`.slice(0, 300);
  }
}
