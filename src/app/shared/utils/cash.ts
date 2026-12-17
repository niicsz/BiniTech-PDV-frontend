import type { CashSessionSummaryDTO } from '../models/api.models';

export function creditReceivedCash(summary: CashSessionSummaryDTO | null | undefined): number {
  return (summary?.creditReceived ?? []).find(total => total.method === 'CASH')?.amount ?? 0;
}
