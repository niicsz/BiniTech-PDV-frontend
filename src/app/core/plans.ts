export type BillingCycle = 'MONTHLY' | 'YEARLY';

export const YEARLY_MONTHS_CHARGED = 10;
export const FREE_MONTHS = 12 - YEARLY_MONTHS_CHARGED;
export const EXTRA_USER_MONTHLY_PRICE = 30;

export const PLAN_MONTHLY_PRICE: Record<string, number> = {
  starter: 99,
  pro: 149,
  enterprise: 349,
  free: 0,
};

export function yearlyPrice(monthly: number): number {
  return monthly * YEARLY_MONTHS_CHARGED;
}

export function monthlyEquivalent(yearly: number): number {
  return Math.round((yearly / 12) * 100) / 100;
}

export function parseCycle(value: string | null | undefined): BillingCycle {
  return value?.trim().toLowerCase() === 'anual' || value?.trim().toUpperCase() === 'YEARLY'
    ? 'YEARLY'
    : 'MONTHLY';
}

export function brl(value: number): string {
  const cents = Math.round(value * 100) % 100 !== 0;
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: 2,
  });
}
