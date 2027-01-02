import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subject, catchError, debounceTime, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { formatDocument } from '../shared/utils/documento';
import { creditReminder, whatsappUrl } from '../shared/whatsapp/whatsapp-message';
import { StoreService } from '../stores/store.service';
import { CustomerFormComponent } from './customer-form.component';
import { receiptMessage } from './customer-rules';
import { CreditReceipt, CustomerAccount, CustomerService, CustomerSummary, customerErrorMessage } from './customer.service';
import { ReceiveCreditComponent } from './receive-credit.component';
import { StoreCreditComponent } from './store-credit.component';

const PAGE_LIMIT = 100;

@Component({
  selector: 'app-customers',
  imports: [
    CurrencyPipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSnackBarModule,
    CustomerFormComponent, ReceiveCreditComponent, StoreCreditComponent,
  ],
  template: `
    <div class="page">
      <header>
        <div>
          <h1>Clientes</h1>
          <p class="hint">Quem compra no fiado entra aqui sozinho. No caixa, use F1 para identificar o cliente.</p>
        </div>
        <a mat-stroked-button routerLink="/debtors"><mat-icon>account_balance_wallet</mat-icon> Devedores</a>
      </header>

      @if (adding()) {
        <section class="card">
          <h2>Novo cliente</h2>
          <app-customer-form [typed]="term" (saved)="onSaved($event)" (cancelled)="adding.set(false)" />
        </section>
      }

      <section class="card">
        <div class="search">
          <mat-form-field appearance="outline">
            <mat-label>Buscar por nome, telefone ou CPF</mat-label>
            <mat-icon matPrefix>search</mat-icon>
            <input matInput name="search" [(ngModel)]="term" (ngModelChange)="terms.next($event)" maxlength="120" autocomplete="off" />
          </mat-form-field>
          @if (!adding()) {
            <button mat-flat-button color="primary" type="button" (click)="startAdding()"><mat-icon>person_add</mat-icon> Novo cliente</button>
          }
        </div>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (customers().length === 0 && loaded() && !error()) {
          <p class="hint">{{ term.trim() ? 'Ninguém encontrado.' : 'Nenhum cliente cadastrado ainda.' }}</p>
        }
        <ul>
          @for (customer of customers(); track customer.id) {
            <li>
              <button type="button" class="row" [attr.aria-expanded]="account()?.id === customer.id" (click)="open(customer)">
                <strong>{{ customer.name }}</strong>
                <span>{{ customer.phone || 'sem telefone' }}</span>
                <mat-icon aria-hidden="true">{{ account()?.id === customer.id ? 'expand_less' : 'expand_more' }}</mat-icon>
              </button>
              @if (account(); as a) {
                @if (a.id === customer.id) {
                  <div class="detail">
                    @if (editing()) {
                      <app-customer-form [customer]="a" (saved)="onSaved($event)" (cancelled)="editing.set(false)" />
                    } @else {
                      <p>Fiado em aberto: <strong [class.debt]="a.openCredit > 0">{{ a.openCredit | currency: 'BRL' }}</strong></p>
                      <app-store-credit [customerId]="a.id" [canAdjust]="canDelete" (changed)="load(a.id)" />
                      @if (a.document) { <p>CPF ou CNPJ: {{ formatDocument(a.document) }}</p> }
                      @if (a.notes) { <p class="notes">{{ a.notes }}</p> }
                      <div class="actions">
                        @if (a.openCredit > 0) {
                          <button mat-flat-button color="primary" type="button" (click)="receiving.set(true)">Receber fiado</button>
                          <a mat-stroked-button target="_blank" rel="noopener noreferrer" [href]="reminderUrl(a)">Lembrar no WhatsApp</a>
                        }
                        <button mat-stroked-button type="button" (click)="editing.set(true)">Editar</button>
                        @if (canDelete && a.openCredit === 0 && !a.storeCredit) {
                          <button mat-button type="button" (click)="remove(a)">Excluir</button>
                        }
                      </div>
                    }
                  </div>
                }
              }
            </li>
          }
        </ul>
        @if (customers().length === pageLimit) { <p class="hint">Mostrando os primeiros {{ pageLimit }}. Use a busca para achar os outros.</p> }
      </section>
    </div>

    @if (account(); as a) {
      @if (receiving()) {
        <app-receive-credit [customerName]="a.name" [sales]="a.openSales" (received)="onReceived($event)" (closed)="receiving.set(false)" />
      }
    }
  `,
  styles: [`
    .page { max-width:860px; margin:0 auto; padding:24px 16px 48px; display:flex; flex-direction:column; gap:18px; }
    header { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
    h1 { font-family:var(--font-display); font-size:24px; margin:0; color:var(--text); }
    h2 { font-family:var(--font-display); font-size:18px; font-weight:700; margin:0 0 12px; color:var(--text); }
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:22px; }
    .hint { color:var(--text-secondary); font-size:13.5px; margin:4px 0 0; }
    .error { color:var(--danger); font-weight:600; margin:0 0 10px; }
    .search { display:flex; gap:12px; flex-wrap:wrap; }
    .search mat-form-field { flex:1; min-width:230px; }
    .search button { height:56px; }
    ul { list-style:none; margin:0; padding:0; }
    li { border-bottom:1px solid var(--border-light); }
    .row { width:100%; display:flex; align-items:center; gap:12px; padding:13px 4px; border:0; background:none; color:var(--text); font:inherit; text-align:left; cursor:pointer; }
    .row strong { flex:1; min-width:0; overflow-wrap:anywhere; }
    .row span { font-size:13.5px; color:var(--text-secondary); white-space:nowrap; }
    .detail { padding:4px 4px 18px; color:var(--text); }
    .detail p { margin:0 0 8px; font-size:14px; }
    .notes { color:var(--text-secondary); overflow-wrap:anywhere; }
    .debt { color:var(--danger); }
    .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
  `],
})
export class CustomersComponent implements OnInit {
  private readonly service = inject(CustomerService);
  private readonly stores = inject(StoreService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly canDelete = inject(AuthService).canManageTenantUsers();
  readonly pageLimit = PAGE_LIMIT;
  readonly formatDocument = formatDocument;
  readonly terms = new Subject<string>();
  readonly customers = signal<CustomerSummary[]>([]);
  readonly loaded = signal(false);
  readonly error = signal('');
  readonly account = signal<CustomerAccount | null>(null);
  readonly adding = signal(false);
  readonly editing = signal(false);
  readonly receiving = signal(false);
  term = '';

  ngOnInit(): void {
    this.terms
      .pipe(
        debounceTime(250),
        startWith(''),
        switchMap(() =>
          this.service.search(this.term.trim(), PAGE_LIMIT).pipe(
            catchError(err => {
              this.error.set(customerErrorMessage(err, 'Não foi possível carregar os clientes.'));
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(found => {
        this.loaded.set(true);
        if (!found) return;
        this.error.set('');
        this.customers.set(found);
      });
  }

  reminderUrl(account: CustomerAccount): string {
    return whatsappUrl(account.phone, creditReminder(account.name, account.openSales, this.stores.current()?.name));
  }

  startAdding(): void {
    this.account.set(null);
    this.adding.set(true);
  }

  open(customer: CustomerSummary): void {
    this.editing.set(false);
    if (this.account()?.id === customer.id) {
      this.account.set(null);
      return;
    }
    this.load(customer.id);
  }

  onSaved(account: CustomerAccount): void {
    this.adding.set(false);
    this.editing.set(false);
    this.account.set(account);
    this.term = '';
    this.terms.next('');
    this.snackBar.open('Cliente salvo.', 'OK', { duration: 2500 });
  }

  onReceived(receipt: CreditReceipt): void {
    this.receiving.set(false);
    this.snackBar.open(receiptMessage(receipt), 'OK', { duration: 4500 });
    const id = this.account()?.id;
    if (id) this.load(id);
  }

  remove(account: CustomerAccount): void {
    if (!confirm(`Excluir o cadastro de ${account.name}? As vendas antigas continuam no relatório.`)) return;
    this.service.delete(account.id).subscribe({
      next: () => {
        this.account.set(null);
        this.terms.next(this.term);
        this.snackBar.open('Cliente excluído.', 'OK', { duration: 2500 });
      },
      error: err => this.error.set(customerErrorMessage(err, 'Não foi possível excluir o cliente.')),
    });
  }

  load(id: string): void {
    this.service.get(id).subscribe({
      next: account => {
        this.error.set('');
        this.account.set(account);
      },
      error: err => this.error.set(customerErrorMessage(err, 'Não foi possível abrir o cliente.')),
    });
  }
}
