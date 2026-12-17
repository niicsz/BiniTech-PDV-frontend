import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { AnalyticsService } from '../core/analytics.service';
import { PaymentMethodEnum } from '../shared/models/api.models';
import { OpenCreditSale, selectedTotal } from './customer-rules';
import { CreditReceipt, CustomerService, customerErrorMessage } from './customer.service';

const METHODS: { value: PaymentMethodEnum; label: string; icon: string }[] = [
  { value: 'CASH', label: 'Dinheiro', icon: 'payments' },
  { value: 'PIX', label: 'Pix', icon: 'pix' },
  { value: 'DEBIT_CARD', label: 'Débito', icon: 'credit_card' },
  { value: 'CREDIT_CARD', label: 'Crédito', icon: 'credit_card' },
];

@Component({
  selector: 'app-receive-credit',
  imports: [CurrencyPipe, DatePipe, FormsModule, MatButtonModule, MatCheckboxModule, MatIconModule],
  template: `
    <div class="overlay">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="receive-credit-title">
        <header>
          <mat-icon aria-hidden="true">account_balance_wallet</mat-icon>
          <h3 id="receive-credit-title">Receber fiado de {{ customerName() }}</h3>
        </header>
        <ul>
          @for (sale of sales(); track sale.saleId) {
            <li>
              <mat-checkbox [ngModel]="selected().has(sale.saleId)" (ngModelChange)="toggle(sale.saleId, $event)">
                {{ sale.timestamp | date: 'dd/MM/yyyy' : '-0300' }}
              </mat-checkbox>
              <span class="products">{{ sale.products.join(', ') }}</span>
              <strong>{{ sale.amount | currency: 'BRL' }}</strong>
            </li>
          }
        </ul>
        <p class="total">A receber <strong>{{ total() | currency: 'BRL' }}</strong></p>
        <fieldset>
          <legend>Como o cliente pagou</legend>
          @for (option of methods; track option.value) {
            <button type="button" class="method" [class.on]="method() === option.value" [attr.aria-pressed]="method() === option.value"
                    (click)="method.set(option.value)">
              <mat-icon aria-hidden="true">{{ option.icon }}</mat-icon> {{ option.label }}
            </button>
          }
        </fieldset>
        @if (method() === 'PIX') { <p class="hint">Confira no seu banco se o Pix caiu antes de confirmar.</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <footer>
          <button mat-stroked-button type="button" (click)="closed.emit()">Cancelar (Esc)</button>
          <button mat-flat-button color="primary" type="button" [disabled]="busy() || !method() || total() <= 0" (click)="confirm()">
            {{ busy() ? 'Registrando...' : 'Confirmar recebimento' }}
          </button>
        </footer>
      </section>
    </div>
  `,
  styles: [`
    .overlay { position:fixed; inset:0; z-index:1100; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.6); }
    .dialog { width:min(520px, 100%); max-height:calc(100dvh - 32px); overflow-y:auto; padding:22px; border-radius:var(--radius-md);
      background:var(--surface); color:var(--text); display:flex; flex-direction:column; gap:12px; }
    header { display:flex; align-items:center; gap:10px; }
    header mat-icon { color:var(--primary); }
    h3 { margin:0; font-size:18px; font-weight:700; overflow-wrap:anywhere; }
    ul { list-style:none; margin:0; padding:0; max-height:38dvh; overflow-y:auto; }
    li { display:grid; grid-template-columns:auto 1fr auto; align-items:center; gap:10px; padding:4px 0; border-bottom:1px solid var(--border-light); }
    li strong { font-family:var(--font-mono); white-space:nowrap; }
    .products { font-size:13px; color:var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .total { display:flex; justify-content:space-between; align-items:baseline; margin:0; font-size:15px; }
    .total strong { font-size:24px; font-family:var(--font-mono); }
    fieldset { margin:0; padding:0; border:0; display:grid; grid-template-columns:repeat(auto-fit, minmax(105px, 1fr)); gap:8px; }
    legend { margin-bottom:6px; font-size:13.5px; color:var(--text-secondary); }
    .method { display:flex; align-items:center; justify-content:center; gap:6px; min-height:46px; border:1.5px solid var(--border); border-radius:var(--radius);
      background:var(--surface); color:var(--text); font:inherit; font-weight:600; cursor:pointer; }
    .method.on { border-color:var(--primary); background:var(--primary); color:#fff; }
    .hint { margin:0; font-size:13.5px; color:var(--text-secondary); }
    .error { margin:0; color:var(--danger); font-weight:600; font-size:13.5px; }
    footer { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; }
  `],
  host: { '(window:keydown.escape)': 'escape($event)' },
})
export class ReceiveCreditComponent implements OnInit {
  private readonly customers = inject(CustomerService);
  private readonly analytics = inject(AnalyticsService);

  readonly customerName = input.required<string>();
  readonly sales = input.required<OpenCreditSale[]>();
  readonly received = output<CreditReceipt>();
  readonly closed = output<void>();
  readonly methods = METHODS;
  readonly method = signal<PaymentMethodEnum | null>(null);
  readonly selected = signal<ReadonlySet<string>>(new Set());
  readonly total = computed(() => selectedTotal(this.sales(), this.selected()));
  readonly busy = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.selected.set(new Set(this.sales().map(sale => sale.saleId)));
  }

  toggle(saleId: string, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(saleId);
    else next.delete(saleId);
    this.selected.set(next);
  }

  confirm(): void {
    const method = this.method();
    if (!method || this.busy() || this.total() <= 0) return;
    this.busy.set(true);
    this.error.set('');
    this.customers.receive([...this.selected()], method).subscribe({
      next: receipt => {
        this.analytics.track('debt_paid', { value: receipt.amount, currency: 'BRL', sales: receipt.salesCount, payment_method: method });
        this.received.emit(receipt);
      },
      error: err => {
        this.busy.set(false);
        this.error.set(customerErrorMessage(err, 'Não foi possível registrar o recebimento.'));
      },
    });
  }

  escape(event: Event): void {
    event.preventDefault();
    if (!this.busy()) this.closed.emit();
  }
}
