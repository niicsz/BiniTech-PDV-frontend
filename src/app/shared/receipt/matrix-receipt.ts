import { creditReceivedCash } from '../utils/cash';
import type { CashSessionDTO, PreSaleDTO, RefundMethod, SaleDTO, SaleItemDTO, SaleReturnDTO } from '../models/api.models';
import { cleanDocument, formatDocument } from '../utils/documento';
import { type ProductUnit, formatQuantity, isWeighed } from '../utils/quantity';

export const MATRIX_COLUMNS = 48;

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Dinheiro',
  CREDIT_CARD: 'Cartao de Credito',
  DEBIT_CARD: 'Cartao de Debito',
  PIX: 'PIX',
  CREDIARIO: 'Crediario / Fiado',
  STORE_CREDIT: 'Credito na loja',
};

const REFUND_LABELS: Record<RefundMethod, string> = {
  CASH: 'Dinheiro',
  PIX: 'PIX',
  CREDIT_CARD: 'Estorno cartao credito',
  DEBIT_CARD: 'Estorno cartao debito',
  DEBT_DEDUCTION: 'Abatido do fiado',
  STORE_CREDIT: 'Credito na loja',
};

export interface ReceiptOptions {
  operator?: string | null;
  storeName?: string | null;
  columns?: number;
}

export function plain(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replaceAll(/[̀-ͯ]/g, '')
    .replaceAll(/[^\x20-\x7E]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function receiptQuantity(quantity: number | null | undefined, unit: ProductUnit | null | undefined): string {
  return isWeighed(unit) ? formatQuantity(quantity, unit) : String(quantity ?? 0);
}

export function money(value: number | null | undefined): string {
  return (value ?? 0).toFixed(2).replace('.', ',');
}

export function center(text: string, width: number): string {
  const value = text.slice(0, width);
  const left = Math.floor((width - value.length) / 2);
  return ' '.repeat(left) + value;
}

export function columns(left: string, right: string, width: number): string {
  const available = width - right.length - 1;
  const leftPart = left.length > available ? left.slice(0, available) : left;
  return leftPart + ' '.repeat(width - leftPart.length - right.length) + right;
}

export function wrap(text: string, width: number, indent = ''): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const chunk = word.length > width - indent.length ? word.slice(0, width - indent.length) : word;
    const candidate = current ? `${current} ${chunk}` : chunk;
    if ((indent + candidate).length > width) {
      lines.push(indent + current);
      current = chunk;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(indent + current);
  }
  return lines;
}

export function formatDate(timestamp?: string): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function customerDocumentLine(value: string): string {
  const document = cleanDocument(value);
  if (document.length === 14) {
    return `CNPJ: ${formatDocument(document)}`;
  }
  const masked = document.length === 11 ? `${document.slice(0, 3)}.***.***-${document.slice(9)}` : document;
  return `CPF: ${masked}`;
}

export function buildSaleReceipt(sale: SaleDTO, options: ReceiptOptions = {}): string[] {
  const width = options.columns ?? MATRIX_COLUMNS;
  const rule = '-'.repeat(width);
  const doubleRule = '='.repeat(width);
  const lines: string[] = [
    doubleRule,
    center(plain(options.storeName || 'BiniTech PDV').toUpperCase(), width),
    center('COMPROVANTE DE VENDA', width),
    center('*** NAO E DOCUMENTO FISCAL ***', width),
    doubleRule,
    columns(`Venda: #${(sale.id ?? '').slice(0, 8)}`, formatDate(sale.timestamp), width),
  ];

  if (options.operator) {
    lines.push(`Operador: ${plain(options.operator)}`.slice(0, width));
  }
  if (sale.customerName) {
    lines.push(`Cliente: ${plain(sale.customerName)}`.slice(0, width));
  }
  if (sale.customerPhone) {
    lines.push(`Telefone: ${plain(sale.customerPhone)}`.slice(0, width));
  }
  if (sale.customerCpf) {
    lines.push(customerDocumentLine(sale.customerCpf));
  }
  lines.push(
    rule,
    columns('ITEM DESCRICAO', '', width).trimEnd(),
    columns('     QTD x VL.UNIT', 'SUBTOTAL', width),
    rule,
  );

  (sale.items ?? []).forEach((item, index) => {
    const number = String(index + 1).padStart(3, '0');
    const description = plain(item.productDescription).toUpperCase() || 'PRODUTO';
    const descriptionLines = wrap(`${number} ${description}`, width).map((line, i) =>
      i === 0 ? line : `    ${line.trimStart()}`.slice(0, width),
    );
    lines.push(
      ...descriptionLines,
      columns(`     ${receiptQuantity(item.quantity, item.unit)} x ${money(item.unitPrice)}`, money(item.subtotal), width),
      ...promotionLines(item, width),
    );
  });

  lines.push(rule);
  if ((sale.discount ?? 0) > 0 || (sale.surcharge ?? 0) > 0 || (sale.promotionDiscount ?? 0) > 0) {
    lines.push(columns('Subtotal', money(sale.itemsTotal), width));
    if ((sale.promotionDiscount ?? 0) > 0) lines.push(columns('Promocoes', `- ${money(sale.promotionDiscount)}`, width));
    if ((sale.discount ?? 0) > 0) lines.push(columns('Desconto', `- ${money(sale.discount)}`, width));
    if ((sale.surcharge ?? 0) > 0) lines.push(columns('Acrescimo', `+ ${money(sale.surcharge)}`, width));
  }
  lines.push(
    columns('TOTAL R$', money(sale.totalAmount), width),
    rule,
    ...(sale.payments ?? []).map((payment) =>
      columns(PAYMENT_LABELS[payment.method] ?? plain(payment.method), money(payment.amount), width),
    ),
    columns('Total pago', money(sale.totalPaid), width),
  );
  if ((sale.change ?? 0) > 0) {
    lines.push(columns('Troco', money(sale.change), width));
  }
  const returns = sale.returns ?? [];
  if (returns.length > 0) {
    lines.push(rule, center('DEVOLUCOES', width));
    for (const saleReturn of returns) {
      lines.push(
        columns(formatDate(saleReturn.timestamp), `- ${money(saleReturn.refundAmount)}`, width),
        ...returnItemLines(saleReturn, width),
      );
    }
    lines.push(
      rule,
      columns('VALOR LIQUIDO R$', money((sale.totalAmount ?? 0) - (sale.returnedAmount ?? 0)), width),
    );
  }
  lines.push(
    doubleRule,
    center('Obrigado pela preferencia!', width),
    center('BiniTech PDV', width),
    '',
  );
  return lines;
}

function returnItemLines(saleReturn: SaleReturnDTO, width: number): string[] {
  return (saleReturn.items ?? []).map((item) =>
    columns(
      `  ${receiptQuantity(item.quantity, item.unit)} x ${plain(item.productDescription).toUpperCase() || 'PRODUTO'}`,
      money(netSubtotal(item)),
      width,
    ),
  );
}

export function netSubtotal(item: SaleItemDTO): number {
  return (
    Math.round(
      ((item.subtotal ?? 0) - (item.promotionDiscount ?? 0) - (item.discount ?? 0) + (item.surcharge ?? 0)) * 100,
    ) / 100
  );
}

function promotionLines(item: SaleItemDTO, width: number): string[] {
  if (!item.promotionName) return [];
  const name = plain(item.promotionName).toUpperCase();
  if ((item.promotionDiscount ?? 0) > 0) {
    return [columns(`     ${name}`.slice(0, width - 12), `- ${money(item.promotionDiscount)}`, width)];
  }
  const regular = item.regularPrice ?? 0;
  if (regular > (item.unitPrice ?? 0)) {
    return [columns(`     ${name}`.slice(0, width - 12), `de ${money(regular)}`, width)];
  }
  return [];
}

function cashSalesLines(session: CashSessionDTO, width: number): string[] {
  const summary = session.summary;
  const lines = [
    columns('Vendas', String(summary?.salesCount ?? 0), width),
    columns('Total vendido', money(summary?.salesTotal), width),
    ...printedChannels(session, width),
  ];
  if ((summary?.discountTotal ?? 0) > 0) lines.push(columns('Descontos', `- ${money(summary?.discountTotal)}`, width));
  if ((summary?.surchargeTotal ?? 0) > 0) lines.push(columns('Acrescimos', `+ ${money(summary?.surchargeTotal)}`, width));
  lines.push('-'.repeat(width), center('RECEBIDO POR FORMA', width));
  for (const entry of summary?.receivedByMethod ?? []) {
    lines.push(columns(PAYMENT_LABELS[entry.method] ?? plain(entry.method), money(entry.amount), width));
  }
  return lines;
}

function printedChannels(session: CashSessionDTO, width: number): string[] {
  const channels = session.summary?.channels ?? [];
  if (!channels.some(entry => entry.channel === 'DELIVERY' && entry.salesCount > 0)) return [];
  return ['COUNTER', 'DELIVERY']
    .map(channel => channels.find(entry => entry.channel === channel && entry.salesCount > 0))
    .filter(entry => !!entry)
    .map(entry => columns(`  ${entry!.channel === 'DELIVERY' ? 'Delivery' : 'Balcao'} (${entry!.salesCount})`, money(entry!.salesTotal), width));
}

function differenceLabel(difference: number): string {
  if (difference < 0) return 'FALTA R$';
  if (difference > 0) return 'SOBRA R$';
  return 'DIFERENCA R$';
}

function cashDrawerLines(session: CashSessionDTO, width: number): string[] {
  const summary = session.summary;
  const counted = session.countedAmount !== null && session.countedAmount !== undefined;
  if (summary?.expectedCash === null || summary?.expectedCash === undefined) {
    return [
      center('DINHEIRO NA GAVETA', width),
      ...(counted ? [columns('CONTADO R$', money(session.countedAmount), width)] : []),
      ...wrap('Conferencia com o administrador.', width),
    ];
  }
  const lines = [
    center('DINHEIRO NA GAVETA', width),
    columns('Troco inicial', money(session.openingAmount), width),
    columns('Vendas em dinheiro', `+ ${money(summary?.cashSales)}`, width),
    ...(creditReceivedCash(summary) > 0 ? [columns('Fiado recebido', `+ ${money(creditReceivedCash(summary))}`, width)] : []),
    columns('Suprimentos', `+ ${money(summary?.supplies)}`, width),
    columns('Sangrias', `- ${money(summary?.withdrawals)}`, width),
    columns('Devolucoes em dinheiro', `- ${money(summary?.cashRefunds)}`, width),
    columns('ESPERADO R$', money(summary?.expectedCash), width),
  ];
  if (counted) {
    const difference = session.difference ?? 0;
    lines.push(
      columns('CONTADO R$', money(session.countedAmount), width),
      columns(differenceLabel(difference), money(Math.abs(difference)), width),
    );
  }
  return lines;
}

function cashMovementLines(session: CashSessionDTO, width: number, rule: string): string[] {
  if (session.movements.length === 0) return [];
  const lines = [rule, center('MOVIMENTOS', width)];
  for (const movement of session.movements) {
    const label = movement.type === 'WITHDRAWAL' ? 'Sangria' : 'Suprimento';
    lines.push(columns(`${formatDate(movement.timestamp).slice(11)} ${label}`, money(movement.amount), width));
    if (movement.reason) lines.push(...wrap(plain(movement.reason), width, '  '));
  }
  return lines;
}

export function buildCashSessionReport(session: CashSessionDTO, options: ReceiptOptions = {}): string[] {
  const width = options.columns ?? MATRIX_COLUMNS;
  const rule = '-'.repeat(width);
  const doubleRule = '='.repeat(width);
  const lines: string[] = [
    doubleRule,
    center(plain(options.storeName || 'BiniTech PDV').toUpperCase(), width),
    center(session.status === 'OPEN' ? 'RESUMO DO CAIXA (PARCIAL)' : 'FECHAMENTO DE CAIXA', width),
    center('*** NAO E DOCUMENTO FISCAL ***', width),
    doubleRule,
    `Operador: ${plain(session.operatorName || options.operator || '')}`.slice(0, width),
    columns('Abertura', formatDate(session.openedAt), width),
  ];
  if (session.closedAt) {
    lines.push(columns('Fechamento', formatDate(session.closedAt), width));
  }
  lines.push(
    rule,
    ...cashSalesLines(session, width),
    rule,
    ...cashDrawerLines(session, width),
    ...cashMovementLines(session, width, rule),
  );
  if (session.notes) {
    lines.push(rule, ...wrap(`Obs: ${plain(session.notes)}`, width));
  }
  lines.push(
    doubleRule,
    '',
    '',
    center('_'.repeat(Math.min(36, width)), width),
    center('Assinatura do operador', width),
    '',
  );
  return lines;
}

export function buildReturnReceipt(
  sale: SaleDTO,
  saleReturn: SaleReturnDTO,
  options: ReceiptOptions = {},
): string[] {
  const width = options.columns ?? MATRIX_COLUMNS;
  const rule = '-'.repeat(width);
  const doubleRule = '='.repeat(width);
  const lines: string[] = [
    doubleRule,
    center(plain(options.storeName || 'BiniTech PDV').toUpperCase(), width),
    center('COMPROVANTE DE DEVOLUCAO', width),
    center('*** NAO E DOCUMENTO FISCAL ***', width),
    doubleRule,
    columns(`Venda: #${(sale.id ?? '').slice(0, 8)}`, formatDate(sale.timestamp), width),
    columns('Devolucao:', formatDate(saleReturn.timestamp), width),
  ];
  if (options.operator) {
    lines.push(`Responsavel: ${plain(options.operator)}`.slice(0, width));
  }
  if (sale.customerName) {
    lines.push(`Cliente: ${plain(sale.customerName)}`.slice(0, width));
  }
  lines.push(
    rule,
    ...returnItemLines(saleReturn, width),
    rule,
    columns('TOTAL DEVOLVIDO R$', money(saleReturn.refundAmount), width),
    columns(
      'Reembolso',
      saleReturn.refundMethod ? REFUND_LABELS[saleReturn.refundMethod] : '',
      width,
    ),
    ...storeCreditLine(saleReturn, width),
    columns('Estoque', saleReturn.restocked ? 'Itens voltaram' : 'Nao voltou', width),
  );
  if (saleReturn.reason) {
    lines.push(rule, ...wrap(`Motivo: ${plain(saleReturn.reason)}`, width));
  }
  lines.push(
    doubleRule,
    '',
    '',
    center('_'.repeat(Math.min(36, width)), width),
    center('Assinatura do cliente', width),
    '',
  );
  return lines;
}

function storeCreditLine(saleReturn: SaleReturnDTO, width: number): string[] {
  const credit = saleReturn.storeCredit ?? 0;
  if (credit <= 0 || saleReturn.refundMethod === 'STORE_CREDIT') return [];
  return [columns('Voltou como credito na loja', money(credit), width)];
}

export function buildPreSaleTicket(preSale: PreSaleDTO, options: ReceiptOptions = {}): string[] {
  const width = options.columns ?? MATRIX_COLUMNS;
  const rule = '-'.repeat(width);
  const doubleRule = '='.repeat(width);
  const number = String(preSale.number);
  const lines: string[] = [
    doubleRule,
    center(plain(options.storeName || 'BiniTech PDV').toUpperCase(), width),
    center('COMANDA - PAGAR NO CAIXA', width),
    center('*** NAO E DOCUMENTO FISCAL ***', width),
    doubleRule,
    '',
    center(`*** COMANDA No ${number} ***`, width),
    '',
    columns('Emitida em', formatDate(preSale.createdAt), width),
  ];
  const attendant = preSale.attendantName || options.operator;
  if (attendant) {
    lines.push(`Atendente: ${plain(attendant)}`.slice(0, width));
  }
  lines.push(rule);
  for (const item of preSale.items) {
    lines.push(
      ...wrap(plain(item.description), width),
      columns(`  ${item.quantity} x ${money(item.unitPrice)}`, money(item.subtotal), width),
    );
  }
  lines.push(rule, columns('TOTAL R$', money(preSale.total), width));
  if (preSale.notes) {
    lines.push(rule, ...wrap(`Obs: ${plain(preSale.notes)}`, width));
  }
  lines.push(
    doubleRule,
    center('Apresente este numero no caixa', width),
    center(`COMANDA ${number}`, width),
    '',
  );
  return lines;
}

export function printMatrix(lines: string[], title = 'Comprovante', copies = 1): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.title = title;
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  const style = doc.createElement('style');
  style.textContent = [
    '@page { margin: 4mm; }',
    'html, body { margin: 0; padding: 0; background: #fff; color: #000; }',
    'pre { margin: 0; font-family: "Courier New", Courier, monospace; font-size: 12px; line-height: 1.25; white-space: pre; }',
    'pre + pre { break-before: page; page-break-before: always; }',
  ].join('\n');
  doc.head.append(meta, style);
  const pages = Array.from({ length: Math.max(1, Math.floor(copies)) }, () => {
    const pre = doc.createElement('pre');
    pre.textContent = lines.join('\n');
    return pre;
  });
  doc.body.replaceChildren(...pages);
  const win = frame.contentWindow;
  setTimeout(() => {
    win?.focus();
    win?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 50);
}
