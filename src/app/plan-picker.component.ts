import { Component, EventEmitter, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BillingService, PlanOptionDTO, PlanOverviewDTO } from './billing.service';
import { AuthService } from './auth/services/auth.service';
import { AnalyticsService } from './core/analytics.service';
import { BillingCycle } from './core/plans';
import { CycleSwitchComponent } from './shared/cycle-switch.component';

const PLAN_NAMES: Record<string, string> = { starter: 'Starter', pro: 'Pro', enterprise: 'Enterprise' };

const SUPPORT_URL =
  'https://wa.me/5511921829979?text=Ol%C3%A1%2C%20quero%20mudar%20meu%20plano%20anual%20do%20BiniTech%20PDV.';

interface Pending {
  kind: 'plan' | 'users' | 'cycle';
  planId?: string;
  quantity?: number;
  cycle: BillingCycle;
  amount: number;
  title: string;
}

@Component({
  selector: 'app-plan-picker',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule, MatSnackBarModule, CycleSwitchComponent],
  template: `
    @if (overview(); as o) {
      @if (o.currentPlan !== 'free') {
        <section class="card">
          <h2>Plano e usuários</h2>

          <div class="cycle">
            <span class="cycle-label">Cobrança</span>
            <app-cycle-switch [cycle]="o.billingCycle" [freeMonths]="freeMonths(o)" label="Cobrança"
                              [disabled]="!canChange(o) || saving()" (picked)="askCycle($event, o)"></app-cycle-switch>
            @if (o.billingCycle === 'MONTHLY') {
              <span class="cycle-hint">No anual você paga {{ o.yearlyMonthsCharged }} mensalidades e usa 12 meses.</span>
            }
          </div>

          @if (o.changesAvailableFrom) {
            <p class="lock" role="note">
              <mat-icon>lock_clock</mat-icon>
              <span>
                Seu plano anual está pago até {{ date(o.paidUntil) }}. Mudanças de plano, de usuários e de ciclo ficam
                liberadas a partir de {{ date(o.changesAvailableFrom) }}, 30 dias antes da renovação.
                Precisa antes? <a [href]="supportUrl" target="_blank" rel="noopener">Fale com o suporte</a>.
              </span>
            </p>
          }

          <div class="plans">
            @for (plan of o.plans; track plan.id) {
              <article class="plan" [class.current]="plan.id === o.currentPlan">
                <header>
                  <span class="name">{{ name(plan.id) }}</span>
                  @if (plan.id === o.currentPlan) { <span class="tag">Seu plano</span> }
                </header>
                @if (o.billingCycle === 'YEARLY') {
                  <p class="price">R$ {{ plan.yearlyPrice | number:'1.2-2' }}<small>/ano</small></p>
                  <p class="equiv">R$ {{ plan.yearlyPrice / 12 | number:'1.2-2' }} por mês</p>
                } @else {
                  <p class="price">R$ {{ plan.price | number:'1.2-2' }}<small>/mês</small></p>
                  <p class="equiv">ou R$ {{ plan.yearlyPrice | number:'1.2-2' }} no anual</p>
                }
                <ul>
                  <li>{{ plan.maxOperators }} {{ plan.maxOperators === 1 ? 'operador' : 'operadores' }}</li>
                  <li>{{ plan.maxSalesPerMonth === null ? 'Vendas ilimitadas' : 'Até ' + (plan.maxSalesPerMonth | number) + ' vendas/mês' }}</li>
                  <li>{{ plan.maxProducts === null ? 'Produtos ilimitados' : 'Até ' + (plan.maxProducts | number) + ' produtos' }}</li>
                </ul>
                @if (plan.id !== o.currentPlan && canManage) {
                  <button mat-stroked-button type="button" (click)="askPlan(plan, o)" [disabled]="saving() || !canChange(o)">
                    {{ isUpgrade(plan, o) ? 'Fazer upgrade' : 'Mudar para ' + name(plan.id) }}
                  </button>
                }
              </article>
            }
          </div>

          <div class="users">
            <div>
              <strong>Usuários adicionais</strong>
              <p>
                Você usa {{ o.operatorsInUse }} de {{ o.operatorLimit }} operador(es) de caixa; o administrador não conta.
                Cada usuário além do plano custa R$ {{ o.extraUserPrice | number:'1.2-2' }}/mês
                (R$ {{ o.extraUserYearlyPrice | number:'1.2-2' }}/ano no anual) e entra na mesma fatura.
              </p>
            </div>
            <div class="stepper" [class.locked]="!canChange(o)">
              <button type="button" (click)="draftUsers.set(draftUsers() - 1)" [disabled]="!canChange(o) || draftUsers() <= minUsers()" aria-label="Menos um usuário">−</button>
              <span aria-live="polite">{{ draftUsers() }}</span>
              <button type="button" (click)="draftUsers.set(draftUsers() + 1)" [disabled]="!canChange(o) || draftUsers() >= 50" aria-label="Mais um usuário">+</button>
            </div>
            @if (canChange(o) && draftUsers() !== o.extraUsers) {
              <button mat-flat-button color="primary" type="button" (click)="askUsers(o)" [disabled]="saving()">
                {{ draftUsers() > o.extraUsers ? 'Contratar' : 'Reduzir' }}
              </button>
            }
          </div>

          <p class="total">Total {{ cycleWord(o.billingCycle) }}: <strong>R$ {{ amount(o) | number:'1.2-2' }}</strong></p>
          <p class="hint">Vendas ilimitadas em todos os planos. No limite de produtos, inative os que não vende mais ou mude de plano; não há cobrança por produto a mais.</p>
          @if (!canManage) { <p class="hint">Só o administrador da loja muda o plano.</p> }

          @if (pending(); as p) {
            <div class="confirm" role="alertdialog" aria-labelledby="confirm-title">
              <strong id="confirm-title">{{ p.title }}</strong>
              <p>
                Novo total {{ cycleWord(p.cycle) }}: <b>R$ {{ p.amount | number:'1.2-2' }}</b>.
                @if (o.recurringCard) {
                  Você vai para o pagamento seguro do Asaas. A nova assinatura é cobrada no cartão hoje e o
                  próximo ciclo de {{ p.cycle === 'YEARLY' ? '12 meses' : '30 dias' }} começa agora. Assim que o
                  pagamento for aprovado, os novos limites passam a valer, a assinatura antiga é cancelada e o
                  valor que faltava usar no período atual vira dias a mais no novo ciclo.
                } @else if (p.kind === 'cycle') {
                  Nada é cobrado agora. O próximo pagamento, no cartão ou no Pix, já sai
                  {{ p.cycle === 'YEARLY' ? 'anual, com 12 meses de uso' : 'mensal' }}.
                } @else {
                  Os novos limites valem na hora. O novo valor vale a partir do próximo pagamento.
                }
              </p>
              <div class="row">
                <button mat-stroked-button type="button" (click)="pending.set(null)" [disabled]="saving()">Voltar</button>
                <button mat-flat-button color="primary" type="button" (click)="confirm(p)" [disabled]="saving()">
                  {{ o.recurringCard ? 'Ir para o pagamento' : 'Confirmar' }}
                </button>
              </div>
            </div>
          }
        </section>
      }
    }
  `,
  styles: [`
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px;
      box-shadow:6px 6px 0 var(--shadow-hard-color); margin-bottom:22px; }
    h2 { font-family:var(--font-display); font-size:20px; font-weight:700; margin:0 0 16px; color:var(--text); }
    .plans { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12px; }
    .plan { border:1.5px solid var(--border); border-radius:var(--radius-md); padding:16px; display:flex; flex-direction:column; gap:8px; }
    .plan.current { border:2px solid var(--primary); background:var(--primary-bg); }
    .plan header { display:flex; justify-content:space-between; align-items:center; gap:6px; }
    .name { font-family:var(--font-mono); font-size:12px; text-transform:uppercase; letter-spacing:.6px; color:var(--text-secondary); font-weight:700; }
    .tag { font-family:var(--font-mono); font-size:10.5px; font-weight:700; color:var(--primary-text); border:1.5px solid currentColor; border-radius:100px; padding:2px 8px; }
    .price { font-family:var(--font-display); font-size:24px; font-weight:800; margin:0; color:var(--text); font-variant-numeric:tabular-nums; }
    .price small { font-family:var(--font-mono); font-size:12px; font-weight:500; color:var(--text-tertiary); margin-left:3px; }
    .plan ul { list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:3px; font-size:13.5px; color:var(--text-secondary); flex:1; }
    .plan button { margin-top:6px; }
    .users { display:flex; align-items:center; gap:16px; flex-wrap:wrap; margin-top:20px; padding-top:18px; border-top:2px dashed var(--border); }
    .users > div:first-child { flex:1; min-width:220px; }
    .users strong { color:var(--text); }
    .users p { margin:4px 0 0; font-size:13.5px; color:var(--text-secondary); }
    .stepper { display:inline-flex; align-items:center; border:1.5px solid var(--text); border-radius:100px; overflow:hidden; }
    .stepper button { width:38px; height:38px; border:none; background:var(--surface); color:var(--text); font-size:20px; cursor:pointer; }
    .stepper button:disabled { opacity:.35; cursor:not-allowed; }
    .stepper span { min-width:34px; text-align:center; font-weight:800; font-variant-numeric:tabular-nums; color:var(--text); }
    .cycle { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin:0 0 16px; }
    .cycle-label { font-family:var(--font-mono); font-size:12px; text-transform:uppercase; letter-spacing:.6px; color:var(--text-secondary); font-weight:700; }
    .cycle-hint { font-size:13px; color:var(--text-tertiary); }
    .lock { display:flex; gap:10px; align-items:flex-start; margin:0 0 16px; padding:12px 14px; border:1.5px solid var(--accent);
      background:var(--warning-bg); border-radius:var(--radius-md); font-size:13.5px; color:var(--text); }
    .lock mat-icon { color:var(--accent); flex-shrink:0; }
    .lock a { color:var(--primary-text); font-weight:700; }
    .equiv { margin:-4px 0 0; font-size:12.5px; color:var(--text-tertiary); font-variant-numeric:tabular-nums; }
    .total { margin:18px 0 0; color:var(--text-secondary); }
    .total strong { color:var(--text); font-size:18px; }
    .hint { font-size:13px; color:var(--text-tertiary); margin:6px 0 0; }
    .confirm { margin-top:16px; padding:16px; border:1.5px solid var(--accent); background:var(--warning-bg); border-radius:var(--radius-md); color:var(--text); }
    .confirm p { margin:6px 0 12px; font-size:14px; color:var(--text-secondary); }
    .confirm .row { display:flex; justify-content:flex-end; gap:8px; }
    @media (max-width: 640px) { .plans { grid-template-columns:1fr; } }
  `],
})
export class PlanPickerComponent implements OnInit {
  @Output() changed = new EventEmitter<PlanOverviewDTO>();
  @Output() loaded = new EventEmitter<PlanOverviewDTO>();

  private readonly billingService = inject(BillingService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly analytics = inject(AnalyticsService);
  readonly canManage = inject(AuthService).canManageTenantUsers();
  readonly supportUrl = SUPPORT_URL;

  overview = signal<PlanOverviewDTO | null>(null);
  draftUsers = signal(0);
  pending = signal<Pending | null>(null);
  saving = signal(false);

  minUsers = computed(() => {
    const o = this.overview();
    if (!o || o.operatorLimit === null) return 0;
    const planOperators = o.operatorLimit - o.extraUsers;
    return Math.max(0, o.operatorsInUse - planOperators);
  });

  ngOnInit(): void {
    this.billingService.getPlan().subscribe({
      next: (overview) => {
        this.apply(overview);
        this.loaded.emit(overview);
      },
      error: () => {},
    });
  }

  name(id: string): string {
    return PLAN_NAMES[id] ?? id;
  }

  isUpgrade(plan: PlanOptionDTO, o: PlanOverviewDTO): boolean {
    const current = o.plans.find((p) => p.id === o.currentPlan);
    return !current || plan.price > current.price;
  }

  canChange(o: PlanOverviewDTO): boolean {
    return this.canManage && !o.changesAvailableFrom;
  }

  freeMonths(o: PlanOverviewDTO): number {
    return 12 - o.yearlyMonthsCharged;
  }

  cycleWord(cycle: BillingCycle): string {
    return cycle === 'YEARLY' ? 'anual' : 'mensal';
  }

  amount(o: PlanOverviewDTO): number {
    return o.billingCycle === 'YEARLY' ? o.yearlyAmount : o.monthlyAmount;
  }

  date(value: string | null): string {
    const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
  }

  private priceFor(plan: PlanOptionDTO | undefined, extraUsers: number, o: PlanOverviewDTO): number {
    if (o.billingCycle === 'YEARLY') {
      return (plan?.yearlyPrice ?? 0) + extraUsers * o.extraUserYearlyPrice;
    }
    return (plan?.price ?? 0) + extraUsers * o.extraUserPrice;
  }

  askCycle(cycle: BillingCycle, o: PlanOverviewDTO): void {
    if (cycle === o.billingCycle || !this.canChange(o)) return;
    this.pending.set({
      kind: 'cycle',
      cycle,
      amount: cycle === 'YEARLY' ? o.yearlyAmount : o.monthlyAmount,
      title: cycle === 'YEARLY' ? `Passar para o anual, com ${this.freeMonths(o)} meses grátis?` : 'Voltar para a cobrança mensal?',
    });
  }

  askPlan(plan: PlanOptionDTO, o: PlanOverviewDTO): void {
    this.pending.set({
      kind: 'plan',
      planId: plan.id,
      cycle: o.billingCycle,
      amount: this.priceFor(plan, o.extraUsers, o),
      title: `${this.isUpgrade(plan, o) ? 'Fazer upgrade' : 'Mudar'} para o plano ${this.name(plan.id)}?`,
    });
  }

  askUsers(o: PlanOverviewDTO): void {
    const quantity = this.draftUsers();
    const current = o.plans.find((p) => p.id === o.currentPlan);
    this.pending.set({
      kind: 'users',
      quantity,
      cycle: o.billingCycle,
      amount: this.priceFor(current, quantity, o),
      title:
        quantity > o.extraUsers
          ? `Contratar ${quantity - o.extraUsers} usuário(s) adicional(is)?`
          : `Ficar com ${quantity} usuário(s) adicional(is)?`,
    });
  }

  confirm(p: Pending): void {
    this.saving.set(true);
    const request = this.requestFor(p);
    if (p.kind === 'cycle') {
      this.analytics.track('billing_cycle_selected', { billing_cycle: p.cycle.toLowerCase() });
    }
    request.subscribe({
      next: (overview) => {
        if (overview.checkoutUrl) {
          if (isTrustedCheckout(overview.checkoutUrl)) {
            window.location.href = overview.checkoutUrl;
            return;
          }
          this.saving.set(false);
          this.snackBar.open('Link de pagamento inválido. Entre em contato com o suporte.', 'OK', { duration: 7000 });
          return;
        }
        this.saving.set(false);
        this.pending.set(null);
        this.apply(overview);
        this.changed.emit(overview);
        this.snackBar.open(
          this.doneMessage(p, overview),
          'OK',
          { duration: 4000 },
        );
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.snackBar.open(error.error?.message || 'Não foi possível alterar agora.', 'OK', { duration: 7000 });
      },
    });
  }

  private requestFor(p: Pending): Observable<PlanOverviewDTO> {
    if (p.kind === 'plan') return this.billingService.changePlan(p.planId!);
    if (p.kind === 'cycle') return this.billingService.changeCycle(p.cycle);
    return this.billingService.setExtraUsers(p.quantity!);
  }

  private doneMessage(p: Pending, overview: PlanOverviewDTO): string {
    if (p.kind === 'plan') return `Plano alterado para ${this.name(overview.currentPlan)}.`;
    if (p.kind === 'cycle') return `Cobrança ${this.cycleWord(overview.billingCycle)} escolhida.`;
    return 'Usuários adicionais atualizados.';
  }

  private apply(overview: PlanOverviewDTO): void {
    this.overview.set(overview);
    this.draftUsers.set(overview.extraUsers);
  }
}

export function isTrustedCheckout(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'asaas.com' || url.hostname.endsWith('.asaas.com'))
    );
  } catch {
    return false;
  }
}
