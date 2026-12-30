import type { RefundMethod, SaleDTO } from '../shared/models/api.models';

export type LineRemoval = { status: 'none' } | { status: 'invalid' } | { status: 'remove'; index: number };

export function lineRemoval(text: string, lines: number): LineRemoval {
  const match = /^-(\d{1,3})$/.exec(text.trim());
  if (!match) return { status: 'none' };
  const number = Number(match[1]);
  return number >= 1 && number <= lines ? { status: 'remove', index: number - 1 } : { status: 'invalid' };
}

export function refundChoices(sale: SaleDTO): RefundMethod[] {
  const openCredit = !sale.paid && !!sale.payments?.some(payment => payment.method === 'CREDIARIO');
  return openCredit ? ['DEBT_DEDUCTION'] : ['CASH', 'PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'STORE_CREDIT'];
}

export function suggestedRefund(sale: SaleDTO): RefundMethod | null {
  const choices = refundChoices(sale);
  if (choices.length === 1) return choices[0];
  const methods = new Set((sale.payments ?? []).map(payment => payment.method));
  if (methods.size !== 1) return null;
  const [method] = methods;
  return choices.find(choice => choice === method) ?? null;
}

export function cancellationBlock(sale: SaleDTO | null): string {
  if (!sale) return 'Você não fez nenhuma venda nas últimas 24 horas.';
  if (sale.status === 'RETURNED') return 'A sua última venda já foi cancelada ou devolvida.';
  if (sale.status === 'PARTIALLY_RETURNED') {
    return 'A sua última venda já teve devolução. Devolva o restante dos itens em Vendas.';
  }
  return '';
}
