import type { ProductUnit } from './quantity';

export type PromotionKind = 'FIXED_PRICE' | 'PERCENT_OFF' | 'BUY_X_PAY_Y';

export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface Promotion {
  id?: string;
  name?: string;
  kind?: PromotionKind;
  productIds?: string[];
  price?: number;
  percent?: number;
  buyQuantity?: number;
  payQuantity?: number;
  startsAt?: string;
  endsAt?: string;
  weekdays?: Weekday[];
  active?: boolean;
  createdAt?: string;
}

export interface AppliedPromotion {
  promotionId: string;
  promotionName: string;
  unitPrice: number;
  promotionDiscount: number;
  saving: number;
}

export const BUSINESS_TIME_ZONE = 'America/Sao_Paulo';

const WEEKDAY_BY_NAME: Record<string, Weekday> = {
  Monday: 'MONDAY',
  Tuesday: 'TUESDAY',
  Wednesday: 'WEDNESDAY',
  Thursday: 'THURSDAY',
  Friday: 'FRIDAY',
  Saturday: 'SATURDAY',
  Sunday: 'SUNDAY'
};

const weekdayFormat = new Intl.DateTimeFormat('en-US', { timeZone: BUSINESS_TIME_ZONE, weekday: 'long' });

function cents(value: number | undefined): number {
  return Math.round((value ?? 0) * 100);
}

function lineSubtotal(unitPrice: number, quantity: number): number {
  const product = cents(unitPrice) * Math.round((quantity ?? 0) * 1000);
  const sign = product < 0 ? -1 : 1;
  return (sign * Math.floor((Math.abs(product) + 500) / 1000)) / 100;
}

export function businessWeekday(at: Date): Weekday {
  return WEEKDAY_BY_NAME[weekdayFormat.format(at)];
}

export function runsAt(promotion: Promotion, at: Date): boolean {
  if (!promotion.active || !promotion.startsAt) return false;
  const time = at.getTime();
  if (time < Date.parse(promotion.startsAt)) return false;
  if (promotion.endsAt && time >= Date.parse(promotion.endsAt)) return false;
  const days = promotion.weekdays ?? [];
  return days.length === 0 || days.includes(businessWeekday(at));
}

function percentPrice(regularPrice: number, percent: number): number {
  const value = cents(regularPrice) * (100 - percent);
  return Math.max(1, Math.floor((value + 50) / 100)) / 100;
}

function withUnitPrice(unitPrice: number, regularPrice: number, quantity: number): Omit<AppliedPromotion, 'promotionId' | 'promotionName'> | null {
  if (cents(unitPrice) >= cents(regularPrice)) return null;
  const saving = cents(lineSubtotal(regularPrice, quantity)) - cents(lineSubtotal(unitPrice, quantity));
  if (saving <= 0) return null;
  return { unitPrice, promotionDiscount: 0, saving: saving / 100 };
}

export function promotionPrice(
  promotion: Promotion,
  regularPrice: number,
  quantity: number,
  unit: ProductUnit | null | undefined
): Omit<AppliedPromotion, 'promotionId' | 'promotionName'> | null {
  if (cents(regularPrice) < 1 || !Number.isFinite(quantity) || quantity <= 0) return null;
  switch (promotion.kind) {
    case 'FIXED_PRICE':
      return withUnitPrice(cents(promotion.price) / 100, regularPrice, quantity);
    case 'PERCENT_OFF':
      return withUnitPrice(percentPrice(regularPrice, promotion.percent ?? 0), regularPrice, quantity);
    case 'BUY_X_PAY_Y': {
      const buy = promotion.buyQuantity ?? 0;
      const pay = promotion.payQuantity ?? 0;
      if (unit === 'KG' || buy < 2 || pay < 1 || pay >= buy) return null;
      const free = Math.floor(Math.floor(quantity) / buy) * (buy - pay);
      if (free <= 0) return null;
      const discount = lineSubtotal(regularPrice, free);
      return { unitPrice: cents(regularPrice) / 100, promotionDiscount: discount, saving: discount };
    }
    default:
      return null;
  }
}

function byCreation(a: Promotion, b: Promotion): number {
  const left = a.createdAt ? Date.parse(a.createdAt) : Number.POSITIVE_INFINITY;
  const right = b.createdAt ? Date.parse(b.createdAt) : Number.POSITIVE_INFINITY;
  if (left !== right) return left < right ? -1 : 1;
  return (a.id ?? '').localeCompare(b.id ?? '');
}

export function orderedPromotions(promotions: Promotion[] | null | undefined): Promotion[] {
  return [...(promotions ?? [])].sort(byCreation);
}

export function runningPromotions(promotions: Promotion[] | null | undefined, at: Date): Promotion[] {
  return orderedPromotions(promotions).filter(p => runsAt(p, at));
}

export function bestPromotion(
  running: Promotion[],
  productId: string,
  regularPrice: number,
  quantity: number,
  unit: ProductUnit | null | undefined
): AppliedPromotion | null {
  let best: AppliedPromotion | null = null;
  for (const promotion of running) {
    if (!promotion.productIds?.includes(productId)) continue;
    const price = promotionPrice(promotion, regularPrice, quantity, unit);
    if (price && (!best || cents(price.saving) > cents(best.saving))) {
      best = { ...price, promotionId: promotion.id ?? '', promotionName: promotion.name ?? '' };
    }
  }
  return best;
}

export function offerFor(running: Promotion[], productId: string): Promotion | null {
  return running.find(p => p.productIds?.includes(productId)) ?? null;
}

export function describePromotion(promotion: Promotion): string {
  switch (promotion.kind) {
    case 'FIXED_PRICE':
      return `Por R$ ${(promotion.price ?? 0).toFixed(2).replace('.', ',')}`;
    case 'PERCENT_OFF':
      return `${promotion.percent ?? 0}% de desconto`;
    case 'BUY_X_PAY_Y':
      return `Leve ${promotion.buyQuantity ?? 0}, pague ${promotion.payQuantity ?? 0}`;
    default:
      return '';
  }
}

export function lineAfterPromotion(unitPrice: number, quantity: number, promotionDiscount: number | undefined): number {
  return (cents(lineSubtotal(unitPrice, quantity)) - cents(promotionDiscount)) / 100;
}
