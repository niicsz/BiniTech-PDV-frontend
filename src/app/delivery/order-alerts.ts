export interface AlertPrefs {
  sound: boolean;
  repeat: boolean;
  notify: boolean;
  autoPrint: boolean;
  copies: number;
}

export const DEFAULT_ALERT_PREFS: AlertPrefs = { sound: true, repeat: true, notify: false, autoPrint: false, copies: 1 };
export const MAX_COPIES = 3;
export const MAX_REMEMBERED = 200;

export function parsePrefs(raw: string | null | undefined): AlertPrefs {
  let value: Partial<AlertPrefs> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') value = parsed as Partial<AlertPrefs>;
  } catch {
    value = {};
  }
  const flag = (key: keyof Omit<AlertPrefs, 'copies'>) => (typeof value[key] === 'boolean' ? value[key] : DEFAULT_ALERT_PREFS[key]);
  return { sound: flag('sound'), repeat: flag('repeat'), notify: flag('notify'), autoPrint: flag('autoPrint'), copies: clampCopies(value.copies) };
}

export function clampCopies(value: unknown): number {
  const number = typeof value === 'number' ? Math.floor(value) : Number.NaN;
  return Number.isFinite(number) ? Math.min(MAX_COPIES, Math.max(1, number)) : DEFAULT_ALERT_PREFS.copies;
}

export interface AlertPlan<T> {
  fresh: T[];
  toPrint: T[];
  ring: boolean;
}

export function planAlerts<T extends { id: string }>(
  received: T[],
  seen: ReadonlySet<string>,
  printed: readonly string[],
  prefs: AlertPrefs,
): AlertPlan<T> {
  const fresh = received.filter(order => !seen.has(order.id));
  const toPrint = prefs.autoPrint ? received.filter(order => !printed.includes(order.id)) : [];
  const ring = prefs.sound && (fresh.length > 0 || (prefs.repeat && received.length > 0));
  return { fresh, toPrint, ring };
}

export function remember(list: readonly string[], ids: readonly string[]): string[] {
  const merged = [...list.filter(id => !ids.includes(id)), ...ids];
  return merged.slice(-MAX_REMEMBERED);
}

export function notificationText(orders: { number: number; customerName: string; total: number }[]): { title: string; body: string } {
  if (orders.length === 1) {
    const [order] = orders;
    const total = order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return { title: `Pedido novo #${order.number}`, body: `${order.customerName} · ${total}` };
  }
  return { title: `${orders.length} pedidos novos`, body: orders.map(order => `#${order.number}`).join(', ') };
}
