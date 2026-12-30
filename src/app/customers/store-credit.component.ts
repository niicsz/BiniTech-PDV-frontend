import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { newClientSaleId } from '../pos/offline-sales';
import { parseAmount } from './customer-rules';
import { CustomerService, StoreCredit, StoreCreditEntry, customerErrorMessage } from './customer.service';

const ENTRY_LABELS: Record<StoreCreditEntry['type'], string> = {
  RETURN: 'Devolução',
  SALE: 'Usado em compra',
  GRANT: 'Crédito lançado',
  REMOVAL: 'Crédito retirado',
};

@Component({
  selector: 'app-store-credit',
  imports: [CurrencyPipe, DatePipe, FormsModule, MatButtonModule],
  template: `
    <section aria-label="Crédito na loja">
      @if (credit(); as c) {
        <p>Crédito na loja: <strong>{{ c.balance | currency: 'BRL' }}</strong></p>
        @if (c.entries.length > 0) {
          <ul>
            @for (entry of c.entries; track $index) {
              <li>
                <span class="when">{{ entry.at | date: 'dd/MM/yyyy HH:mm' : '-0300' }}</span>
                <span class="what">
                  {{ labels[entry.type] }}
                  @if (entry.saleId) { · venda #{{ entry.saleId.slice(0, 8) }} }
                  @if (entry.reason) { · {{ entry.reason }} }
                  @if (entry.username) { · por {{ entry.username }} }
                </span>
                <strong [class.out]="entry.amount < 0">{{ entry.amount | currency: 'BRL' }}</strong>
              </li>
            }
          </ul>
        }
      }
      @if (canAdjust()) {
        @if (open()) {
          <form (ngSubmit)="save()">
            <label><span>Operação</span>
              <select name="operation" [ngModel]="operation()" (ngModelChange)="operation.set($event)">
                <option value="ADD">Dar crédito</option>
                <option value="REMOVE">Retirar crédito</option>
              </select>
            </label>
            <label><span>Valor</span>
              <input name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" [ngModel]="amount()" (ngModelChange)="amount.set($event)" />
            </label>
            <label class="wide"><span>Motivo</span>
              <input name="reason" type="text" maxlength="120" placeholder="Ex.: vale-presente" [ngModel]="reason()" (ngModelChange)="reason.set($event)" />
            </label>
            <p class="hint">Este lançamento não entra no caixa.</p>
            <div class="buttons">
              <button mat-button type="button" (click)="open.set(false)">Cancelar</button>
              <button mat-flat-button color="primary" type="submit" [disabled]="busy() || !ready()">{{ busy() ? 'Salvando...' : 'Salvar' }}</button>
            </div>
          </form>
        } @else {
          <button mat-stroked-button type="button" (click)="start()">Lançar crédito</button>
        }
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </section>
  `,
  styles: [`
    section { margin:4px 0 12px; }
    p { margin:0 0 8px; font-size:14px; }
    ul { list-style:none; margin:0 0 10px; padding:0; max-height:220px; overflow-y:auto; border-top:1px solid var(--border-light); }
    li { display:flex; gap:10px; padding:7px 0; border-bottom:1px solid var(--border-light); font-size:13px; }
    .when { color:var(--text-secondary); white-space:nowrap; }
    .what { flex:1; min-width:0; overflow-wrap:anywhere; }
    .out { color:var(--danger); }
    form { display:flex; flex-wrap:wrap; gap:10px; }
    label { display:flex; flex-direction:column; gap:4px; font-size:13px; font-weight:600; }
    .wide { flex:1; min-width:180px; }
    input, select { min-height:42px; padding:0 10px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; }
    .hint { flex-basis:100%; margin:0; font-size:13px; color:var(--text-secondary); }
    .buttons { display:flex; gap:8px; }
    .error { margin-top:8px; color:var(--danger); font-weight:600; }
  `],
})
export class StoreCreditComponent implements OnInit {
  private readonly service = inject(CustomerService);
  private readonly destroyRef = inject(DestroyRef);

  readonly customerId = input.required<string>();
  readonly canAdjust = input(false);
  readonly changed = output<void>();

  readonly labels = ENTRY_LABELS;
  readonly credit = signal<StoreCredit | null>(null);
  readonly open = signal(false);
  readonly operation = signal<'ADD' | 'REMOVE'>('ADD');
  readonly amount = signal('');
  readonly reason = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly ready = computed(() => (parseAmount(this.amount()) ?? 0) > 0 && !!this.reason().trim());
  private requestId = '';

  ngOnInit(): void {
    this.service.storeCredit(this.customerId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: credit => this.credit.set(credit),
      error: err => this.error.set(customerErrorMessage(err, 'Não foi possível carregar o crédito.')),
    });
  }

  start(): void {
    this.requestId = newClientSaleId();
    this.operation.set('ADD');
    this.amount.set('');
    this.reason.set('');
    this.error.set('');
    this.open.set(true);
  }

  save(): void {
    const amount = parseAmount(this.amount());
    if (!this.ready() || amount === null || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.service
      .adjustStoreCredit(this.customerId(), { operation: this.operation(), amount, reason: this.reason().trim(), requestId: this.requestId })
      .subscribe({
        next: credit => {
          this.busy.set(false);
          this.open.set(false);
          this.credit.set(credit);
          this.changed.emit();
        },
        error: err => {
          this.busy.set(false);
          this.error.set(customerErrorMessage(err, 'Não foi possível salvar o crédito.'));
        },
      });
  }
}
