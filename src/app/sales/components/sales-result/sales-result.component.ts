import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AnalyticsService } from '../../../core/analytics.service';
import { localIsoDate } from '../../../core/local-date';
import { SaleService } from '../../../pos/services/sale.service';
import { formatQuantity } from '../../../shared/utils/quantity';
import { MAX_OUTFLOW_DAYS, firstDayOfMonth, periodDays } from '../product-outflow/product-outflow-csv';
import { AbcClass, AbcCriterion, IncomeStatement, SalesResult, abcGroups, abcRows, percentOf } from './abc-curve';
import { StatementLine, buildAbcCsv, buildStatementCsv } from './sales-result-csv';

export type SalesResultView = 'abc' | 'result';

const GROUP_HINTS: Record<AbcClass, string> = {
  A: 'Os que sustentam a loja: não deixe faltar.',
  B: 'Importância média: acompanhe o estoque.',
  C: 'Pesam pouco: cuidado com dinheiro parado.'
};

function statementLines(s: IncomeStatement): StatementLine[] {
  const line = (label: string, value: number, extra: Partial<StatementLine> = {}): StatementLine => ({
    label,
    value: value === 0 ? 0 : value,
    percent: percentOf(value, s.netRevenue),
    ...extra
  });
  return [
    line('Vendas pelo preço normal', s.grossSales),
    line('Promoções', -s.promotions),
    line('Descontos', -s.discounts),
    ...(s.surcharges > 0 ? [line('Acréscimos', s.surcharges)] : []),
    line('Devoluções', -s.returns),
    line('Receita líquida', s.netRevenue, { total: true }),
    line('Custo dos produtos vendidos', -s.costOfGoods),
    ...(s.returnLosses > 0
      ? [line('Perdas em devoluções', -s.returnLosses, { note: 'Custo do que foi devolvido e não voltou ao estoque' })]
      : []),
    line('Lucro bruto', s.grossProfit, { total: true, note: 'Antes de despesas e impostos' })
  ];
}

@Component({
  selector: 'app-sales-result',
  imports: [CurrencyPipe, DecimalPipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './sales-result.component.html',
  styleUrls: ['../product-outflow/product-outflow.component.scss', './sales-result.component.scss']
})
export class SalesResultComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly analytics = inject(AnalyticsService);

  readonly view = input.required<SalesResultView>();
  readonly maxDays = MAX_OUTFLOW_DAYS;
  readonly groupHints = GROUP_HINTS;
  readonly formatQuantity = formatQuantity;
  readonly criterion = signal<AbcCriterion>('revenue');
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly result = signal<SalesResult | null>(null);
  readonly statement = computed(() => this.result()?.statement ?? null);
  readonly lines = computed(() => {
    const statement = this.statement();
    return statement ? statementLines(statement) : [];
  });
  readonly rows = computed(() => abcRows(this.result()?.products ?? [], this.criterion()));
  readonly groups = computed(() => abcGroups(this.rows()));
  readonly hasSales = computed(() => (this.statement()?.salesCount ?? 0) > 0);

  startDate = localIsoDate(firstDayOfMonth());
  endDate = localIsoDate();
  private loadedStart = '';
  private loadedEnd = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const problem = this.periodProblem();
    this.error.set(problem);
    if (problem) return;
    const start = this.startDate;
    const end = this.endDate;
    this.loading.set(true);
    this.analytics.track('sales_result_viewed', { view: this.view(), days: periodDays(start, end) });
    this.saleService.salesResult(start, end).subscribe({
      next: result => {
        this.loadedStart = start;
        this.loadedEnd = end;
        this.result.set(result);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.result.set(null);
        this.loading.set(false);
        this.error.set(err.error?.message || 'Não foi possível carregar o resultado.');
      }
    });
  }

  exportCsv(): void {
    const abc = this.view() === 'abc';
    const content = abc
      ? buildAbcCsv(this.rows(), this.criterion())
      : buildStatementCsv(this.lines(), this.loadedStart, this.loadedEnd);
    const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${abc ? 'curva-abc' : 'resultado'}_${this.loadedStart}_a_${this.loadedEnd}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    this.analytics.track('sales_result_exported', { view: this.view() });
  }

  private periodProblem(): string {
    if (!this.startDate || !this.endDate) return 'Informe a data inicial e a final.';
    if (this.startDate > this.endDate) return 'A data inicial precisa ser anterior ou igual à final.';
    if (periodDays(this.startDate, this.endDate) > MAX_OUTFLOW_DAYS) return `Escolha um período de até ${MAX_OUTFLOW_DAYS} dias.`;
    return '';
  }
}
