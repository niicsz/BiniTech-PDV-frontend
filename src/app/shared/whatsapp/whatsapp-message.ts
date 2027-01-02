import { type OpenCreditSale, brl, cents, phoneDigits } from '../../customers/customer-rules';
import type { NfceDocument } from '../../fiscal/fiscal.service';
import type { SaleDTO, SaleItemDTO } from '../models/api.models';
import { formatQuantity, isWeighed } from '../utils/quantity';

const MAX_LINES = 20;
const NO_NAME = 'Sem nome';

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Dinheiro',
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito',
  PIX: 'Pix',
  CREDIARIO: 'Fiado',
  STORE_CREDIT: 'Crédito na loja',
};

export function whatsappPhone(value: string | null | undefined): string | null {
  const digits = phoneDigits(value);
  const national = digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits;
  return national.length === 10 || national.length === 11 ? `55${national}` : null;
}

export function whatsappUrl(phone: string | null | undefined, text: string): string {
  return `https://wa.me/${whatsappPhone(phone) ?? ''}?text=${encodeURIComponent(text)}`;
}

export function creditReminder(customer: string | null | undefined, sales: OpenCreditSale[], store?: string | null): string {
  const oldestFirst = [...sales].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const total = cents(sales.reduce((sum, sale) => sum + sale.amount, 0));
  return [
    opening(customer, store),
    `Passando para lembrar do seu fiado, que está em *${brl(total)}*:`,
    '',
    ...limited(oldestFirst.map(sale => `• ${day(sale.timestamp)}: ${brl(sale.amount)}`), 'compra', 'compras'),
    '',
    'Quando puder, passe na loja para acertar. Se já pagou, é só me avisar por aqui. Obrigado!',
  ].join('\n');
}

export function nfceMessage(nfce: NfceDocument, customer?: string | null, store?: string | null): string {
  const number = nfce.numero ? ` nº ${nfce.numero}` : '';
  const total = nfce.total ? `, no valor de *${brl(nfce.total)}*` : '';
  const lines = [
    `${opening(customer, store)} Obrigado pela compra.`,
    `Aqui está a sua nota fiscal (NFC-e${number})${total}:`,
    '',
    ...nfceAddress(nfce),
  ];
  if (nfce.status === 'CONTINGENCY') {
    lines.push('', 'A Sefaz está fora do ar agora. Se a nota ainda não aparecer no link, tente de novo mais tarde.');
  }
  if (nfce.environment !== 1) lines.push('', 'Nota de teste, sem valor fiscal.');
  return lines.join('\n');
}

export function receiptText(sale: SaleDTO, store?: string | null): string {
  const lines = [
    `*${clean(store) || 'Comprovante de venda'}*`,
    `Compra de ${moment(sale.timestamp)}`,
    '',
    ...limited((sale.items ?? []).map(itemLine), 'item', 'itens'),
    '',
  ];
  if ((sale.promotionDiscount ?? 0) > 0) lines.push(`Promoções: - ${brl(sale.promotionDiscount ?? 0)}`);
  if ((sale.discount ?? 0) > 0) lines.push(`Desconto: - ${brl(sale.discount ?? 0)}`);
  if ((sale.surcharge ?? 0) > 0) lines.push(`Acréscimo: ${brl(sale.surcharge ?? 0)}`);
  lines.push(`*Total: ${brl(sale.totalAmount ?? 0)}*`);
  for (const payment of sale.payments ?? []) {
    lines.push(`${PAYMENT_LABELS[payment.method] ?? 'Pagamento'}: ${brl(payment.amount)}`);
  }
  if ((sale.change ?? 0) > 0) lines.push(`Troco: ${brl(sale.change ?? 0)}`);
  if ((sale.returnedAmount ?? 0) > 0) lines.push(`Devolvido: ${brl(sale.returnedAmount ?? 0)}`);
  lines.push('', 'Obrigado pela preferência! Este comprovante não é documento fiscal.');
  return lines.join('\n');
}

function nfceAddress(nfce: NfceDocument): string[] {
  const link = nfce.qrCode?.trim() ?? '';
  if (/^https?:\/\/\S+$/i.test(link)) return [link.replaceAll('|', '%7C')];
  return [`Consulte em ${nfce.urlChave ?? 'nfe.fazenda.gov.br'}`, `Chave de acesso: ${nfce.chave ?? ''}`];
}

function itemLine(item: SaleItemDTO): string {
  const quantity = isWeighed(item.unit) ? formatQuantity(item.quantity, item.unit) : `${item.quantity ?? 0}x`;
  return `${quantity} ${clean(item.productDescription) || 'Produto'}: ${brl(item.subtotal ?? 0)}`;
}

function limited(lines: string[], one: string, many: string): string[] {
  const left = lines.length - MAX_LINES;
  if (left <= 0) return lines;
  return [...lines.slice(0, MAX_LINES), `e mais ${left} ${left === 1 ? one : many}`];
}

function opening(customer: string | null | undefined, store: string | null | undefined): string {
  const name = clean(customer);
  const from = clean(store);
  const hello = name && name !== NO_NAME ? `Olá, ${name}!` : 'Olá!';
  return from ? `${hello} Aqui é ${from}.` : hello;
}

function clean(value: string | null | undefined): string {
  return (value ?? '').replaceAll(/[*_~`]/g, '').replaceAll(/\s+/g, ' ').trim();
}

function day(timestamp: string | undefined): string {
  return format(timestamp, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function moment(timestamp: string | undefined): string {
  return format(timestamp, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function format(timestamp: string | undefined, options: Intl.DateTimeFormatOptions): string {
  const date = timestamp ? new Date(timestamp) : new Date();
  return Number.isNaN(date.getTime()) ? 'data não informada' : date.toLocaleString('pt-BR', { ...options, timeZone: 'America/Sao_Paulo' });
}
