import type { PaymentMethodEnum } from '../shared/models/api.models';

export type ReceiptPrint = 'ASK' | 'ALWAYS' | 'NEVER';

export interface PosSettings {
  receiptPrint: ReceiptPrint;
  paymentMethods: PaymentMethodEnum[];
  serviceFeePercent: number;
}

export interface MethodInfo {
  label: string;
  icon: string;
  key: string;
  css: string;
}

export const ALL_METHODS: PaymentMethodEnum[] = ['CASH', 'CREDIT_CARD', 'DEBIT_CARD', 'PIX', 'CREDIARIO'];

export const METHOD_INFO: Record<PaymentMethodEnum, MethodInfo> = {
  CASH: { label: 'Dinheiro', icon: 'payments', key: 'F4', css: 'cash-btn' },
  CREDIT_CARD: { label: 'Crédito', icon: 'credit_card', key: 'F7', css: 'credit-btn' },
  DEBIT_CARD: { label: 'Débito', icon: 'credit_card', key: 'F8', css: 'debit-btn' },
  PIX: { label: 'PIX', icon: 'pix', key: 'F9', css: 'pix-btn' },
  CREDIARIO: { label: 'Crediário', icon: 'account_balance_wallet', key: 'F10', css: 'crediario-btn' },
  STORE_CREDIT: { label: 'Crédito na loja', icon: 'redeem', key: '', css: '' },
};

export const DEFAULT_POS_SETTINGS: PosSettings = { receiptPrint: 'ASK', paymentMethods: [...ALL_METHODS], serviceFeePercent: 0 };
export const MAX_SERVICE_FEE = 30;

const RECEIPT_MODES = new Set<ReceiptPrint>(['ASK', 'ALWAYS', 'NEVER']);

export function normalizeSettings(raw: unknown): PosSettings {
  const value = raw && typeof raw === 'object' ? (raw as Partial<PosSettings>) : {};
  const receiptPrint = RECEIPT_MODES.has(value.receiptPrint as ReceiptPrint) ? (value.receiptPrint as ReceiptPrint) : 'ASK';
  const methods = Array.isArray(value.paymentMethods)
    ? value.paymentMethods.filter((method, index, list) => ALL_METHODS.includes(method) && list.indexOf(method) === index)
    : [];
  return { receiptPrint, paymentMethods: methods.length > 0 ? methods : [...ALL_METHODS], serviceFeePercent: feePercent(value.serviceFeePercent) };
}

export function feePercent(value: unknown): number {
  const number = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(number) && number >= 0 && number <= MAX_SERVICE_FEE ? Math.round(number * 100) / 100 : 0;
}

export function serviceFeeAmount(total: number, discount: number, percent: number): number {
  const base = Math.max(0, total - discount);
  return percent > 0 ? Math.round(((base * percent) / 100 + Number.EPSILON) * 100) / 100 : 0;
}

export interface MethodRow {
  method: PaymentMethodEnum;
  on: boolean;
}

export function editorRows(settings: PosSettings): MethodRow[] {
  const off = ALL_METHODS.filter(method => !settings.paymentMethods.includes(method));
  return [...settings.paymentMethods.map(method => ({ method, on: true })), ...off.map(method => ({ method, on: false }))];
}

export function moveRow(rows: MethodRow[], index: number, delta: number): MethodRow[] {
  const target = index + delta;
  if (index < 0 || index >= rows.length || target < 0 || target >= rows.length) return rows;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function rowsToSettings(rows: MethodRow[], receiptPrint: ReceiptPrint, serviceFeePercent = 0): PosSettings {
  return { receiptPrint, paymentMethods: rows.filter(row => row.on).map(row => row.method), serviceFeePercent };
}

export function methodForKey(key: string, settings: PosSettings): { method: PaymentMethodEnum; enabled: boolean } | null {
  const method = ALL_METHODS.find(candidate => METHOD_INFO[candidate].key === key);
  return method ? { method, enabled: settings.paymentMethods.includes(method) } : null;
}

export interface Shortcut {
  keys: string;
  label: string;
}

export interface ShortcutGroup {
  title: string;
  items: Shortcut[];
}

export function shortcutGroups(settings: PosSettings): ShortcutGroup[] {
  return [
    {
      title: 'Venda',
      items: [
        { keys: 'Enter', label: 'Adicionar o produto lido ou buscado' },
        { keys: '↑ ↓', label: 'Escolher na lista da busca' },
        { keys: 'F2', label: 'Alterar a quantidade ou o peso do último item' },
        { keys: 'Del', label: 'Remover o item selecionado' },
        { keys: '-3 Enter', label: 'Remover o item pelo número da linha (no exemplo, o 3)' },
        { keys: 'F1', label: 'Identificar o cliente' },
        { keys: 'F3', label: 'Abrir uma comanda' },
        { keys: 'Esc', label: 'Fechar a janela aberta' },
      ],
    },
    {
      title: 'Pagamento',
      items: [
        ...settings.paymentMethods.map(method => ({ keys: METHOD_INFO[method].key, label: `Pagar em ${METHOD_INFO[method].label}` })),
        ...(settings.paymentMethods.includes('CASH') ? [{ keys: 'Ctrl + Enter', label: 'Fechar em dinheiro, com o valor exato' }] : []),
        { keys: 'F6', label: 'Desconto ou acréscimo, com a janela de pagamento aberta' },
      ],
    },
    {
      title: 'Depois da venda',
      items: settings.receiptPrint === 'ASK'
        ? [{ keys: 'S', label: 'Imprimir o comprovante' }, { keys: 'N ou Enter', label: 'Começar a próxima venda' }]
        : [{ keys: 'Enter', label: 'Começar a próxima venda' }],
    },
    { title: 'Correção', items: [{ keys: 'Ctrl + Del', label: 'Cancelar a última venda' }] },
    { title: 'Ajuda', items: [{ keys: '?', label: 'Abrir esta lista de atalhos' }] },
  ];
}

function folded(text: string): string {
  return text.normalize('NFD').replaceAll(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function filterShortcuts(groups: ShortcutGroup[], term: string): ShortcutGroup[] {
  const wanted = folded(term.trim());
  if (!wanted) return groups;
  return groups
    .map(group => ({ ...group, items: group.items.filter(item => folded(`${item.keys} ${item.label}`).includes(wanted)) }))
    .filter(group => group.items.length > 0);
}
