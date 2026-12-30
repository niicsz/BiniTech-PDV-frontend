import type { FiscalReturnStatus, NfceStatus } from './fiscal.service';

export type DocumentKind = 'nfce' | 'returns';

export interface StatusOption {
  value: string;
  label: string;
}

const NFCE_LABELS: Record<NfceStatus, string> = {
  AUTHORIZED: 'Autorizada',
  CONTINGENCY: 'Em contingência',
  PENDING: 'Enviando',
  REJECTED: 'Rejeitada',
  CANCELLED: 'Cancelada',
  VOIDED: 'Número inutilizado',
  DENIED: 'Uso denegado',
  AWAITING_REQUEST: 'Venda sem nota pedida',
};

const RETURN_LABELS: Record<FiscalReturnStatus, string> = {
  AUTHORIZED: 'Autorizada',
  PENDING: 'Enviando',
  WAITING_ORIGINAL: 'Esperando a nota da venda',
  REJECTED: 'Rejeitada',
  NFCE_CANCELLED: 'NFC-e da venda cancelada',
  VOIDED: 'Número inutilizado',
  NOT_REQUIRED: 'Sem nota a emitir',
};

export function statusOptions(kind: DocumentKind): StatusOption[] {
  return Object.entries(kind === 'nfce' ? NFCE_LABELS : RETURN_LABELS).map(([value, label]) => ({ value, label }));
}

export function statusLabel(kind: DocumentKind, status: string): string {
  return statusOptions(kind).find(option => option.value === status)?.label ?? status;
}

export function statusTone(status: string): 'ok' | 'bad' | 'wait' | 'off' {
  if (status === 'AUTHORIZED') return 'ok';
  if (status === 'REJECTED' || status === 'DENIED') return 'bad';
  if (status === 'PENDING' || status === 'CONTINGENCY' || status === 'WAITING_ORIGINAL') return 'wait';
  return 'off';
}

export function canPrint(kind: DocumentKind, status: string): boolean {
  return status === 'AUTHORIZED' || (kind === 'nfce' && (status === 'CONTINGENCY' || status === 'CANCELLED'));
}

export function documentNumber(text: string | number | null): number | null {
  const value = Number(text);
  return text !== null && text !== '' && Number.isInteger(value) && value > 0 ? value : null;
}

export function filterProblem(start: string, end: string, number: string | number | null): string {
  if (!start || !end) return 'Informe as duas datas.';
  if (end < start) return 'A data final precisa ser igual ou depois da inicial.';
  if (number !== null && number !== '' && documentNumber(number) === null) return 'O número da nota precisa ser inteiro e maior que zero.';
  return '';
}

export function reasonProblem(reason: string): string {
  const size = reason.trim().replaceAll(/\s+/g, ' ').length;
  return size < 15 || size > 255 ? 'Escreva o motivo com 15 a 255 caracteres, uma exigência da SEFAZ.' : '';
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}
