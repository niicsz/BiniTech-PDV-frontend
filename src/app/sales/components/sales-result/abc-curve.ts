import type { ProductUnit } from '../../../shared/utils/quantity';

export type AbcClass = 'A' | 'B' | 'C';
export type AbcCriterion = 'revenue' | 'profit';

export interface ProductResult {
  productId: string;
  description?: string | null;
  unit?: ProductUnit;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
  withoutCost: boolean;
  revenueClass: AbcClass;
  profitClass: AbcClass;
}

export interface IncomeStatement {
  salesCount: number;
  grossSales: number;
  promotions: number;
  discounts: number;
  surcharges: number;
  returns: number;
  netRevenue: number;
  costOfGoods: number;
  returnLosses: number;
  grossProfit: number;
  openCredit: number;
  revenueWithoutCost: number;
}

export interface SalesResult {
  statement: IncomeStatement;
  products: ProductResult[];
}

export interface AbcRow {
  position: number;
  product: ProductResult;
  abcClass: AbcClass;
  share: number;
  accumulated: number;
  margin: number | null;
}

export interface AbcGroup {
  abcClass: AbcClass;
  products: number;
  share: number;
}

const CLASSES: AbcClass[] = ['A', 'B', 'C'];

export function percentOf(part: number, total: number): number | null {
  return total > 0 ? (part / total) * 100 : null;
}

export function abcRows(products: ProductResult[], criterion: AbcCriterion): AbcRow[] {
  const value = (product: ProductResult) => Math.max(0, product[criterion]);
  const total = products.reduce((sum, product) => sum + value(product), 0);
  let accumulated = 0;
  return [...products]
    .sort((a, b) => b[criterion] - a[criterion] || (a.description ?? '').localeCompare(b.description ?? '', 'pt-BR'))
    .map((product, index) => {
      accumulated += value(product);
      return {
        position: index + 1,
        product,
        abcClass: criterion === 'revenue' ? product.revenueClass : product.profitClass,
        share: percentOf(value(product), total) ?? 0,
        accumulated: percentOf(accumulated, total) ?? 0,
        margin: percentOf(product.profit, product.revenue)
      };
    });
}

export function abcGroups(rows: AbcRow[]): AbcGroup[] {
  return CLASSES.map(abcClass => {
    const group = rows.filter(row => row.abcClass === abcClass);
    return { abcClass, products: group.length, share: group.reduce((sum, row) => sum + row.share, 0) };
  });
}
