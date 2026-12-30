import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { pinProblem } from '../shared/utils/approval';
import { Approval, ApprovalAction, ApprovalRules, ApprovalService } from './approval.service';
import { PosPreferencesComponent } from './pos-preferences.component';


const ACTION_LABELS: Record<ApprovalAction, string> = {
  DISCOUNT: 'Desconto',
  CREDIT: 'Fiado',
  REMOVE_ITEM: 'Item retirado',
  CLEAR_CART: 'Carrinho ou venda descartada',
  CANCEL_SALE: 'Venda cancelada',
};

const DAY_MS = 24 * 60 * 60 * 1000;

function dateInput(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

@Component({
  selector: 'app-approvals',
  imports: [
    CurrencyPipe, DatePipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatSlideToggleModule, MatSnackBarModule, PosPreferencesComponent,
  ],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Liberações do caixa</h1>
          <p class="hint">O operador passa do limite de desconto, vende no fiado ou cancela item só com o PIN de um gerente.</p>
        </div>
        <a mat-stroked-button routerLink="/users"><mat-icon>manage_accounts</mat-icon> Usuários</a>
      </header>

      <section class="card">
        <h2>Seu PIN</h2>
        <p class="hint">
          {{ settings().ownPin ? 'Você já tem um PIN. Salvar outro troca o atual e desbloqueia as tentativas.' : 'Cadastre um PIN de 6 números para liberar no caixa.' }}
          Ele não é a senha da sua conta e só serve para liberar.
        </p>
        <form class="row" (ngSubmit)="savePin()">
          <mat-form-field appearance="outline">
            <mat-label>PIN novo</mat-label>
            <input matInput class="pin" type="text" inputmode="numeric" maxlength="6" autocomplete="off" name="codigo" [(ngModel)]="pin" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Repita o PIN</mat-label>
            <input matInput class="pin" type="text" inputmode="numeric" maxlength="6" autocomplete="off" name="codigo2" [(ngModel)]="pinAgain" />
          </mat-form-field>
          <button mat-flat-button color="primary" type="submit" [disabled]="saving()">Salvar PIN</button>
        </form>
        @if (pinError()) { <p class="error" role="alert">{{ pinError() }}</p> }
      </section>

      <section class="card">
        <h2>Regras</h2>
        <form class="rules" (ngSubmit)="saveRules()">
          <mat-slide-toggle name="enabled" [(ngModel)]="rules.enabled">Pedir liberação do gerente no caixa</mat-slide-toggle>
          <mat-form-field appearance="outline" class="limit">
            <mat-label>Desconto livre até (%)</mat-label>
            <input matInput type="number" min="0" max="100" step="1" name="limit" [(ngModel)]="rules.discountLimitPercent" [disabled]="!rules.enabled" />
            <mat-hint>0 pede o PIN em qualquer desconto</mat-hint>
          </mat-form-field>
          <mat-slide-toggle name="guardCredit" [(ngModel)]="rules.guardCredit" [disabled]="!rules.enabled">
            Pedir o PIN para vender no fiado
          </mat-slide-toggle>
          <mat-slide-toggle name="guardRemoval" [(ngModel)]="rules.guardRemoval" [disabled]="!rules.enabled">
            Pedir o PIN para retirar item, diminuir quantidade ou limpar o carrinho
          </mat-slide-toggle>
          <mat-slide-toggle name="reviewOffline" [(ngModel)]="rules.reviewOffline" [disabled]="!rules.enabled">
            Marcar toda venda feita sem internet para eu conferir
          </mat-slide-toggle>
          <p class="hint">Sem internet não dá para conferir o PIN: o operador fica sem vender no fiado, e a venda com desconto acima do limite fica para conferir. Administrador no caixa não precisa de PIN.</p>
          @if (rulesError()) { <p class="error" role="alert">{{ rulesError() }}</p> }
          <div><button mat-flat-button color="primary" type="submit" [disabled]="saving()"><mat-icon>save</mat-icon> Salvar regras</button></div>
        </form>
        <p class="hint">
          Gerentes com PIN:
          {{ settings().managers.length ? managerNames() : 'nenhum ainda' }}
        </p>
      </section>

      <app-pos-preferences />

      <section class="card">
        <h2>Histórico</h2>
        <form class="row" (ngSubmit)="loadHistory()">
          <mat-form-field appearance="outline">
            <mat-label>De</mat-label>
            <input matInput type="date" name="start" [(ngModel)]="start" required />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Até</mat-label>
            <input matInput type="date" name="end" [(ngModel)]="end" required />
          </mat-form-field>
          <button mat-stroked-button type="submit" [disabled]="loading()">Buscar</button>
        </form>
        @if (historyError()) { <p class="error" role="alert">{{ historyError() }}</p> }
        @if (loading()) {
          <p class="hint">Carregando...</p>
        } @else if (history().length === 0) {
          <p class="hint">Nenhuma liberação no período.</p>
        } @else {
          <ul class="list">
            @for (item of history(); track item.id) {
              <li [class.alert]="!item.managerName">
                <div class="main">
                  <strong>{{ label(item) }}</strong>
                  @if (item.action === 'DISCOUNT') {
                    <span>{{ item.discount | currency: 'BRL' }} de {{ item.total | currency: 'BRL' }}{{ item.saleId ? ' · venda #' + item.saleId.slice(0, 8) : ' · não virou venda' }}</span>
                  } @else if (item.action === 'CREDIT') {
                    <span>{{ item.total | currency: 'BRL' }} para {{ item.customerName }}{{ item.saleId ? ' · venda #' + item.saleId.slice(0, 8) : ' · não virou venda' }}</span>
                  } @else if (item.action === 'CANCEL_SALE') {
                    <span>{{ item.total | currency: 'BRL' }}{{ item.saleId ? ' · venda #' + item.saleId.slice(0, 8) : ' · não foi cancelada' }}</span>
                  } @else {
                    <span>{{ item.description }}</span>
                  }
                  <small>
                    {{ item.createdAt | date: 'dd/MM/yyyy HH:mm' : '-0300' }} · pedido por {{ item.operatorName || 'operador' }} ·
                    {{ item.managerName ? 'liberado por ' + item.managerName : 'sem internet, sem liberação' }}
                  </small>
                </div>
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
  styles: [`
    .page { max-width:1000px; margin:0 auto; padding:24px 16px 48px; display:flex; flex-direction:column; gap:18px; }
    .page-header { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
    h1 { font-family:var(--font-display); font-size:24px; margin:0; color:var(--text); }
    h2 { font-family:var(--font-display); font-size:18px; font-weight:700; margin:0 0 8px; color:var(--text); }
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px; }
    .hint { color:var(--text-secondary); font-size:13.5px; margin:4px 0 12px; }
    .row { display:flex; flex-wrap:wrap; gap:12px; align-items:flex-start; }
    .row button { height:56px; }
    .pin { -webkit-text-security:disc; letter-spacing:6px; }
    .rules { display:flex; flex-direction:column; gap:14px; align-items:flex-start; }
    .limit { width:260px; }
    .error { color:var(--danger); font-weight:600; margin:0; }
    .list { list-style:none; margin:0; padding:0; }
    .list li { padding:12px 0; border-bottom:1px solid var(--border-light); }
    .list li.alert { border-left:4px solid var(--warning); padding-left:12px; }
    .main { display:flex; flex-direction:column; gap:2px; overflow-wrap:anywhere; }
    .main small { color:var(--text-secondary); }
  `],
})
export class ApprovalsComponent implements OnInit {
  private readonly approvals = inject(ApprovalService);
  private readonly snackBar = inject(MatSnackBar);

  readonly settings = this.approvals.settings;
  readonly managerNames = computed(() => this.settings().managers.map(manager => manager.name).join(', '));
  readonly history = signal<Approval[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly pinError = signal('');
  readonly rulesError = signal('');
  readonly historyError = signal('');

  pin = '';
  pinAgain = '';
  rules: ApprovalRules = { enabled: false, discountLimitPercent: 10, guardRemoval: true, reviewOffline: true, guardCredit: true };
  start = dateInput(new Date(Date.now() - 6 * DAY_MS));
  end = dateInput(new Date());

  ngOnInit(): void {
    this.loadSettings();
    this.loadHistory();
  }

  label(item: Approval): string {
    return ACTION_LABELS[item.action];
  }

  savePin(): void {
    const problem = this.pin === this.pinAgain ? pinProblem(this.pin) : 'Os dois PINs precisam ser iguais.';
    this.pinError.set(problem ?? '');
    if (problem) return;
    this.saving.set(true);
    this.approvals.savePin(this.pin).subscribe({
      next: () => {
        this.saving.set(false);
        this.pin = '';
        this.pinAgain = '';
        this.snackBar.open('PIN salvo.', 'OK', { duration: 2500 });
        this.approvals.load().subscribe();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.pinError.set(err.error?.message || 'Não foi possível salvar o PIN.');
      },
    });
  }

  saveRules(): void {
    const limit = Number(this.rules.discountLimitPercent);
    if (!Number.isInteger(limit) || limit < 0 || limit > 100) {
      this.rulesError.set('O limite de desconto precisa ser um número inteiro de 0 a 100.');
      return;
    }
    this.rulesError.set('');
    this.saving.set(true);
    this.approvals.update({ ...this.rules, discountLimitPercent: limit }).subscribe({
      next: () => {
        this.saving.set(false);
        this.snackBar.open('Regras salvas.', 'OK', { duration: 2500 });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.rulesError.set(err.error?.message || 'Não foi possível salvar as regras.');
      },
    });
  }

  loadHistory(): void {
    this.loading.set(true);
    this.historyError.set('');
    this.approvals.list(this.start, this.end).subscribe({
      next: list => {
        this.history.set(list);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.historyError.set(err.error?.message || 'Não foi possível carregar o histórico.');
      },
    });
  }

  private loadSettings(): void {
    this.approvals.load().subscribe({
      next: ({ enabled, discountLimitPercent, guardRemoval, reviewOffline, guardCredit }) =>
        (this.rules = { enabled, discountLimitPercent, guardRemoval, reviewOffline, guardCredit }),
      error: () => this.rulesError.set('Não foi possível carregar as regras.'),
    });
  }
}
