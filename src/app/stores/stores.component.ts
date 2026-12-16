import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AnalyticsService } from '../core/analytics.service';
import { TERMS_VERSION } from '../core/legal';
import { localIsoDate } from '../core/local-date';
import { BillingCycle, FREE_MONTHS, PAID_PLANS, PLAN_NAMES, brl, cycleAmount, cycleSummary } from '../core/plans';
import { MAX_OUTFLOW_DAYS, firstDayOfMonth, periodDays } from '../sales/components/product-outflow/product-outflow-csv';
import { CycleSwitchComponent } from '../shared/cycle-switch.component';
import { storeErrorMessage } from './store-errors';
import { Store, StoresSummary, isOpen, situationLabel, summaryRow, summaryRows } from './store-summary';
import { AddedStore, StoreService } from './store.service';

@Component({
  selector: 'app-stores',
  imports: [
    CurrencyPipe, DecimalPipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatSelectModule, MatSlideToggleModule, MatSnackBarModule, CycleSwitchComponent,
  ],
  templateUrl: './stores.component.html',
  styleUrl: './stores.component.scss',
})
export class StoresComponent implements OnInit {
  readonly storeService = inject(StoreService);
  private readonly analytics = inject(AnalyticsService);
  private readonly snackBar = inject(MatSnackBar);

  readonly plans = PAID_PLANS;
  readonly freeMonths = FREE_MONTHS;
  readonly maxDays = MAX_OUTFLOW_DAYS;
  readonly label = situationLabel;
  readonly open = isOpen;
  readonly opening = signal(false);
  readonly listError = signal('');
  readonly adding = signal(false);
  readonly addError = signal('');
  readonly loadingSummary = signal(false);
  readonly summaryError = signal('');
  private readonly summary = signal<StoresSummary | null>(null);
  readonly total = computed(() => {
    const summary = this.summary();
    return summary ? summaryRow('total', 'Todas as lojas', summary.total) : null;
  });
  readonly rows = computed(() => {
    const summary = this.summary();
    const total = this.total();
    return summary && total ? [...summaryRows(summary), total] : [];
  });
  readonly withoutCost = computed(() => this.summary()?.total.revenueWithoutCost ?? 0);
  readonly leftOut = computed(() => this.storeService.stores().filter(store => !isOpen(store)).map(store => store.name).join(', '));

  name = '';
  plan = PAID_PLANS[0];
  cycle: BillingCycle = 'MONTHLY';
  copyProducts = true;
  startDate = localIsoDate(firstDayOfMonth());
  endDate = localIsoDate();

  ngOnInit(): void {
    this.refresh();
  }

  planName(plan: string): string {
    return PLAN_NAMES[plan] ?? 'Cortesia';
  }

  planOption(plan: string): string {
    const period = this.cycle === 'YEARLY' ? '/ano' : '/mês';
    return `${PLAN_NAMES[plan]}: R$ ${brl(cycleAmount(plan, this.cycle))}${period}`;
  }

  billingSummary(): string {
    return cycleSummary(this.plan, this.cycle);
  }

  switchTo(store: Store): void {
    this.opening.set(true);
    this.listError.set('');
    this.analytics.track('store_switched', { source: 'stores' });
    this.storeService.open(store).subscribe({
      error: err => {
        this.opening.set(false);
        this.listError.set(storeErrorMessage(err, 'Não foi possível abrir a loja. Tente de novo.'));
      },
    });
  }

  loadSummary(): void {
    const problem = this.periodProblem();
    this.summaryError.set(problem);
    if (problem) return;
    this.loadingSummary.set(true);
    this.storeService.summary(this.startDate, this.endDate).subscribe({
      next: summary => {
        this.summary.set(summary);
        this.loadingSummary.set(false);
      },
      error: err => {
        this.summary.set(null);
        this.loadingSummary.set(false);
        this.summaryError.set(storeErrorMessage(err, 'Não foi possível carregar o resumo.'));
      },
    });
  }

  add(): void {
    const name = this.name.trim();
    if (name.length < 2) {
      this.addError.set('Escreva o nome da loja.');
      return;
    }
    if (this.adding()) return;
    this.adding.set(true);
    this.addError.set('');
    this.storeService
      .add({ name, planId: this.plan, billingCycle: this.cycle, copyProducts: this.copyProducts, termsVersion: TERMS_VERSION })
      .subscribe({
        next: added => {
          this.adding.set(false);
          this.name = '';
          this.analytics.track('store_added', { plan: added.store.planId, copied_products: added.copiedProducts });
          this.refresh();
          this.announce(added);
        },
        error: err => {
          this.adding.set(false);
          this.addError.set(storeErrorMessage(err, 'Não foi possível adicionar a loja. Tente de novo.'));
        },
      });
  }

  private refresh(): void {
    this.storeService.load().subscribe({
      next: stores => {
        this.listError.set('');
        if (stores.length > 1) this.loadSummary();
      },
      error: err => this.listError.set(storeErrorMessage(err, 'Não foi possível carregar suas lojas.')),
    });
  }

  private announce(added: AddedStore): void {
    const products = added.copiedProducts === 1 ? '1 produto' : `${added.copiedProducts} produtos`;
    const copied = added.copiedProducts === 0 ? '' : ` com ${products}`;
    this.snackBar
      .open(`${added.store.name} criada${copied}. O teste grátis de 7 dias começou.`, 'Abrir loja', {
        duration: 12000,
        verticalPosition: 'top',
      })
      .onAction()
      .subscribe(() => this.switchTo(added.store));
  }

  private periodProblem(): string {
    if (!this.startDate || !this.endDate) return 'Informe a data inicial e a final.';
    if (this.startDate > this.endDate) return 'A data inicial precisa ser anterior ou igual à final.';
    if (periodDays(this.startDate, this.endDate) > MAX_OUTFLOW_DAYS) return `Escolha um período de até ${MAX_OUTFLOW_DAYS} dias.`;
    return '';
  }
}
