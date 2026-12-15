import type { CreateSaleDTO, SaleDTO, SaleItemDTO } from '../shared/models/api.models';
import type { CartItem } from '../shared/models/cart.model';

const NO_CONNECTION = new Set([0, 502, 503, 504, 520, 521, 522, 523, 524, 525, 526]);
const TRY_LATER = new Set([401, 402, 403, 408, 425, 429]);

export function isNoConnectionStatus(status: number): boolean {
  return NO_CONNECTION.has(status);
}

export function shouldRetryLater(status: number | null): boolean {
  if (status === null) return true;
  return NO_CONNECTION.has(status) || TRY_LATER.has(status) || status >= 500;
}

export function newClientSaleId(source: Crypto = crypto): string {
  if (typeof source.randomUUID === 'function') return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function cents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function offlineReceipt(request: CreateSaleDTO, cart: CartItem[], clientSaleId: string, at = new Date()): SaleDTO {
  const items: SaleItemDTO[] = cart.map((item, index) => ({
    productId: item.productId,
    productDescription: item.description,
    quantity: request.items[index]?.quantity ?? item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    subtotal: cents(item.subtotal + (item.promotionDiscount ?? 0)),
    regularPrice: item.regularPrice ?? item.unitPrice,
    promotionDiscount: item.promotionDiscount ?? 0,
    promotionId: item.promotionId,
    promotionName: item.promotionName
  }));
  const itemsTotal = cents(items.reduce((sum, item) => sum + (item.subtotal ?? 0), 0));
  const promotionDiscount = cents(items.reduce((sum, item) => sum + (item.promotionDiscount ?? 0), 0));
  const discount = request.discount ?? 0;
  const surcharge = request.surcharge ?? 0;
  const totalAmount = cents(itemsTotal - promotionDiscount - discount + surcharge);
  const totalPaid = cents(request.payments.reduce((sum, payment) => sum + payment.amount, 0));
  return {
    id: clientSaleId,
    items,
    payments: request.payments,
    itemsTotal,
    promotionDiscount,
    discount,
    surcharge,
    totalAmount,
    totalPaid,
    change: Math.max(0, cents(totalPaid - totalAmount)),
    timestamp: at.toISOString(),
    customerName: request.customerName,
    customerPhone: request.customerPhone,
    customerCpf: request.customerCpf,
    offline: true
  };
}
