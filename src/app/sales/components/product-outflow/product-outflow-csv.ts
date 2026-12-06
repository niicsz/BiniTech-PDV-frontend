import { ProductSalesSummaryDTO } from '../../../shared/models/api.models';

export const MAX_OUTFLOW_DAYS = 31;

const CSV_HEADER = ['Produto', 'Quantidade', 'Preço médio (R$)', 'Valor total (R$)'];
const FORMULA_START = /^(?:[\s\p{Cc}]*[=+\-@]|[\t\r])/u;

export function periodDays(startDate: string, endDate: string): number {
  const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
  const start = Date.UTC(startYear, startMonth - 1, startDay);
  const end = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.round((end - start) / 86_400_000) + 1;
}

export function firstDayOfMonth(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function money(value: number | undefined): string {
  return (value ?? 0).toFixed(2).replace('.', ',');
}

function text(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function buildProductOutflowCsv(rows: ProductSalesSummaryDTO[]): string {
  const lines = rows.map(row => [
    text(row.productDescription || 'Produto sem nome'),
    String(Math.trunc(Number(row.quantity) || 0)),
    money(row.averagePrice),
    money(row.totalAmount),
  ].join(';'));
  return [CSV_HEADER.join(';'), ...lines].join('\r\n') + '\r\n';
}

export function productOutflowFileName(startDate: string, endDate: string): string {
  return `saida-por-produto_${startDate}_a_${endDate}.csv`;
}
