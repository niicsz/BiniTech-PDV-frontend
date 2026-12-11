import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { SaleService } from '../../../pos/services/sale.service';
import { AnalyticsService } from '../../../core/analytics.service';
import { localIsoDate } from '../../../core/local-date';
import { ProductSalesSummaryDTO } from '../../../shared/models/api.models';
import { round2 } from '../../sale-amounts';
import { formatQuantity, isWeighed, roundQuantity } from '../../../shared/utils/quantity';
import {
  MAX_OUTFLOW_DAYS, buildProductOutflowCsv, firstDayOfMonth, periodDays, productOutflowFileName,
} from './product-outflow-csv';

@Component({
  selector: 'app-product-outflow',
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule],
  templateUrl: './product-outflow.component.html',
  styleUrls: ['./product-outflow.component.scss']
})
export class ProductOutflowComponent implements OnInit {

  private readonly saleService = inject(SaleService);
  private readonly analytics = inject(AnalyticsService);

  readonly maxDays = MAX_OUTFLOW_DAYS;
  startDate = localIsoDate(firstDayOfMonth());
  endDate = localIsoDate();
  rows: ProductSalesSummaryDTO[] = [];
  loading = false;
  loaded = false;
  error = '';
  totalQuantity = 0;
  totalWeight = 0;
  readonly formatQuantity = formatQuantity;
  readonly isWeighed = isWeighed;
  totalAmount = 0;
  private loadedStart = '';
  private loadedEnd = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const problem = this.validatePeriod();
    if (problem) {
      this.error = problem;
      return;
    }
    this.error = '';
    this.loading = true;
    const start = this.startDate;
    const end = this.endDate;
    this.analytics.track('product_outflow_viewed', { days: periodDays(start, end) });
    this.saleService.productsSummary(start, end).subscribe({
      next: (rows) => {
        this.rows = rows;
        this.totalQuantity = rows.filter(row => !isWeighed(row.unit)).reduce((sum, row) => sum + (row.quantity ?? 0), 0);
        this.totalWeight = roundQuantity(rows.filter(row => isWeighed(row.unit)).reduce((sum, row) => sum + (row.quantity ?? 0), 0));
        this.totalAmount = round2(rows.reduce((sum, row) => sum + (row.totalAmount ?? 0), 0));
        this.loadedStart = start;
        this.loadedEnd = end;
        this.loading = false;
        this.loaded = true;
      },
      error: (err) => {
        this.rows = [];
        this.totalQuantity = 0;
        this.totalAmount = 0;
        this.loading = false;
        this.loaded = true;
        this.error = err.error?.message || 'Não foi possível carregar a saída por produto.';
      }
    });
  }

  exportCsv(): void {
    if (this.rows.length === 0) return;
    const blob = new Blob(['﻿', buildProductOutflowCsv(this.rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = productOutflowFileName(this.loadedStart, this.loadedEnd);
    anchor.click();
    URL.revokeObjectURL(url);
    this.analytics.track('product_outflow_exported', { products: this.rows.length });
  }

  private validatePeriod(): string {
    if (!this.startDate || !this.endDate) {
      return 'Informe a data inicial e a final.';
    }
    if (this.startDate > this.endDate) {
      return 'A data inicial precisa ser anterior ou igual à final.';
    }
    if (periodDays(this.startDate, this.endDate) > MAX_OUTFLOW_DAYS) {
      return `Escolha um período de até ${MAX_OUTFLOW_DAYS} dias.`;
    }
    return '';
  }
}
