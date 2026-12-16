import type { IncomeStatement } from '../sales/components/sales-result/abc-curve';

export type StoreSituation = 'ACTIVE' | 'TRIAL' | 'TRIAL_ENDED' | 'SUSPENDED';

export interface Store {
  id: string;
  name: string;
  planId: string;
  situation: StoreSituation;
  trialEndsAt?: string | null;
  current: boolean;
}

export interface StoresSummary {
  stores: { storeId: string; name: string; statement: IncomeStatement }[];
  total: IncomeStatement;
}

export interface SummaryRow {
  id: string;
  name: string;
  salesCount: number;
  netRevenue: number;
  averageTicket: number | null;
  grossProfit: number;
  margin: number | null;
}

export function summaryRow(id: string, name: string, statement: IncomeStatement): SummaryRow {
  const { salesCount, netRevenue, grossProfit } = statement;
  return {
    id,
    name,
    salesCount,
    netRevenue,
    averageTicket: salesCount > 0 ? Math.round((netRevenue / salesCount) * 100) / 100 : null,
    grossProfit,
    margin: netRevenue > 0 ? (grossProfit / netRevenue) * 100 : null,
  };
}

export function summaryRows(summary: StoresSummary): SummaryRow[] {
  return summary.stores
    .map(store => summaryRow(store.storeId, store.name, store.statement))
    .sort((a, b) => b.netRevenue - a.netRevenue);
}

export function isOpen(store: Store): boolean {
  return store.situation === 'ACTIVE' || store.situation === 'TRIAL';
}

export function situationLabel(store: Store): string {
  switch (store.situation) {
    case 'TRIAL':
      return store.trialEndsAt ? `Teste grátis até ${store.trialEndsAt.split('-').reverse().slice(0, 2).join('/')}` : 'Teste grátis';
    case 'TRIAL_ENDED':
      return 'Teste encerrado: falta assinar';
    case 'SUSPENDED':
      return 'Assinatura suspensa';
    default:
      return 'Assinatura em dia';
  }
}

export function switchProblem(waitingSales: number): string {
  if (waitingSales === 0) return '';
  return waitingSales === 1
    ? 'Uma venda feita sem internet ainda está sendo enviada. Espere terminar para trocar de loja.'
    : `${waitingSales} vendas feitas sem internet ainda estão sendo enviadas. Espere terminar para trocar de loja.`;
}
