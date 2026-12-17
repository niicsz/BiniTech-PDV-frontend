import type { SaleDTO } from '../shared/models/api.models';

export interface OpenCreditSale {
  saleId: string;
  amount: number;
  paid?: number;
  timestamp: string;
  products: string[];
}

export interface DebtorGroup {
  key: string;
  customerId: string | null;
  name: string;
  phone: string;
  sales: SaleDTO[];
  total: number;
  daysOpen: number;
}

const DAY_MS = 86_400_000;

export function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function phoneDigits(value: string | null | undefined): string {
  return (value ?? '').replaceAll(/\D/g, '');
}

export function formatPhoneInput(value: string | null | undefined): string {
  const digits = phoneDigits(value).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  const split = digits.length > 10 ? 7 : 6;
  if (digits.length <= split) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, split)}-${digits.slice(split)}`;
}

export function isCompletePhone(value: string | null | undefined): boolean {
  const length = phoneDigits(value).length;
  return length === 10 || length === 11;
}

export function openCreditOf(sale: SaleDTO): number {
  if (sale.openCredit !== undefined) return sale.openCredit;
  return cents((sale.totalAmount ?? 0) - (sale.returnedAmount ?? 0));
}

export function toOpenCreditSale(sale: SaleDTO): OpenCreditSale {
  return {
    saleId: sale.id ?? '',
    amount: openCreditOf(sale),
    paid: cents((sale.creditPayments ?? []).reduce((sum, payment) => sum + payment.amount, 0)),
    timestamp: sale.timestamp ?? '',
    products: (sale.items ?? []).map(item => item.productDescription ?? 'Produto'),
  };
}

export function debtorGroups(sales: SaleDTO[], now = Date.now()): DebtorGroup[] {
  const groups = new Map<string, DebtorGroup>();
  const newestFirst = [...sales].sort((a, b) => timeOf(b, now) - timeOf(a, now));
  for (const sale of newestFirst) {
    const name = sale.customerName || 'Sem nome';
    const key = sale.customerId ?? `${name}|${sale.customerPhone ?? ''}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, customerId: sale.customerId ?? null, name, phone: sale.customerPhone ?? '', sales: [], total: 0, daysOpen: 0 };
      groups.set(key, group);
    }
    group.sales.unshift(sale);
    group.total = cents(group.total + openCreditOf(sale));
    group.daysOpen = Math.max(group.daysOpen, Math.floor((now - timeOf(sale, now)) / DAY_MS));
  }
  return [...groups.values()].sort((a, b) => b.daysOpen - a.daysOpen);
}

function timeOf(sale: SaleDTO, now: number): number {
  return sale.timestamp ? new Date(sale.timestamp).getTime() : now;
}

export function selectedTotal(sales: OpenCreditSale[], selected: ReadonlySet<string>): number {
  return cents(sales.filter(sale => selected.has(sale.saleId)).reduce((sum, sale) => sum + sale.amount, 0));
}

const GROUPED_AMOUNT = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN_AMOUNT = /^\d+([.,]\d{1,2})?$/;

export function parseAmount(text: string | null | undefined): number | null {
  const clean = (text ?? '').replaceAll(/R\$|\s/g, '');
  if (!GROUPED_AMOUNT.test(clean) && !PLAIN_AMOUNT.test(clean)) return null;
  const normal = clean.includes(',') ? clean.replaceAll('.', '').replace(',', '.') : clean.replace(/\.(?=\d{3}$)/, '');
  return cents(Number(normal));
}

export function amountProblem(amount: number | null, total: number): string {
  if (amount === null) return 'Digite um valor válido, como 20,50.';
  if (amount <= 0) return 'Digite um valor maior que zero.';
  if (amount > total) return `O valor passa do que o cliente deve, que é ${brl(total)}.`;
  return '';
}

export function receiptMessage(receipt: { amount: number; remaining?: number }): string {
  const left = receipt.remaining ?? 0;
  return `${brl(receipt.amount)} recebidos.` + (left > 0 ? ` Ainda deve ${brl(left)}.` : '');
}

export function brl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function creditApprovalCovers(
  approval: { amount: number; customer: string } | null,
  amount: number,
  customer: string,
): boolean {
  return !!approval && amount <= approval.amount && approval.customer === customer;
}
