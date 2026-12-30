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

export const PLAN_LIMITS: Record<string, { operators: number; products: number | null }> = {
  starter: { operators: 1, products: 3000 },
  pro: { operators: 3, products: 10000 },
  enterprise: { operators: 10, products: null },
};

export function operatorsLabel(plan: string): string {
  const { operators } = PLAN_LIMITS[plan];
  return `${operators} ${operators === 1 ? 'operador' : 'operadores'}`;
}

export function productsLabel(plan: string): string {
  const { products } = PLAN_LIMITS[plan];
  return products === null ? 'produtos ilimitados' : `${products.toLocaleString('pt-BR')} produtos`;
}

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

export const PLAN_NAMES: Record<string, string> = {
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

export const PAID_PLANS: readonly string[] = ['starter', 'pro', 'enterprise'];

export function isPaidPlan(plan: unknown): plan is string {
  return typeof plan === 'string' && PAID_PLANS.includes(plan);
}

export function cycleAmount(plan: string, cycle: BillingCycle): number {
  const monthly = PLAN_MONTHLY_PRICE[plan] ?? 0;
  return cycle === 'YEARLY' ? yearlyPrice(monthly) : monthly;
}

export function cycleSummary(plan: string, cycle: BillingCycle): string {
  if (!isPaidPlan(plan)) {
    return '';
  }
  const name = PLAN_NAMES[plan];
  const amount = brl(cycleAmount(plan, cycle));
  return cycle === 'YEARLY'
    ? `${name} anual: R$ ${amount} cobrados uma vez por ano, depois dos 7 dias grátis. Nada é cobrado agora.`
    : `${name} mensal: R$ ${amount} por mês, depois dos 7 dias grátis. Nada é cobrado agora.`;
}

export function yearlyLinkNotice(plan: string): string {
  if (!isPaidPlan(plan)) {
    return '';
  }
  return `Plano anual selecionado: R$ ${brl(cycleAmount(plan, 'YEARLY'))} cobrados uma vez por ano depois do teste grátis.`;
}
