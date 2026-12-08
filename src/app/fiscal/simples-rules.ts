import type { SimplesSettings } from './fiscal.service';

export const DEFAULT_SIMPLES: SimplesSettings = {
  activity: '01',
  classTrib: '000001',
  ibsRate: null,
  cbsRate: null,
  ratesPeriod: null,
};

export function currentPeriod(today: Date = new Date()): string {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

export function simplesValidationError(settings: SimplesSettings): string | null {
  if (!/^\d{6}$/.test(settings.classTrib ?? '')) {
    return 'A classificação tributária (cClassTrib) deve ter 6 dígitos.';
  }
  const ibs = settings.ibsRate;
  const cbs = settings.cbsRate;
  if ((ibs == null) !== (cbs == null)) {
    return 'Informe as duas alíquotas efetivas, do IBS e da CBS, ou deixe as duas em branco.';
  }
  for (const [rate, tax] of [[ibs, 'IBS'], [cbs, 'CBS']] as const) {
    if (rate == null) continue;
    if (rate < 0 || rate > 100) return `A alíquota efetiva da ${tax} deve estar entre 0 e 100%.`;
    if (!/^\d+(\.\d{1,4})?$/.test(String(rate))) {
      return `A alíquota efetiva da ${tax} aceita no máximo 4 casas decimais.`;
    }
  }
  if (ibs != null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(settings.ratesPeriod ?? '')) {
    return 'Informe o mês do PGDAS-D de onde vieram as alíquotas.';
  }
  return null;
}
