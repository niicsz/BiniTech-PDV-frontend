import type { CashSessionSummaryDTO, SaleChannel } from '../models/api.models';

const CHANNEL_LABELS: Record<SaleChannel, string> = { COUNTER: 'Balcão', DELIVERY: 'Delivery' };

export interface ChannelLine {
  label: string;
  salesCount: number;
  salesTotal: number;
}

export function creditReceivedCash(summary: CashSessionSummaryDTO | null | undefined): number {
  return (summary?.creditReceived ?? []).find(total => total.method === 'CASH')?.amount ?? 0;
}

export function channelLines(summary: CashSessionSummaryDTO | null | undefined): ChannelLine[] {
  const channels = summary?.channels ?? [];
  if (!channels.some(entry => entry.channel === 'DELIVERY' && entry.salesCount > 0)) return [];
  return (['COUNTER', 'DELIVERY'] as SaleChannel[])
    .map(channel => channels.find(entry => entry.channel === channel))
    .filter(entry => !!entry && entry.salesCount > 0)
    .map(entry => ({ label: CHANNEL_LABELS[entry!.channel], salesCount: entry!.salesCount, salesTotal: entry!.salesTotal }));
}
