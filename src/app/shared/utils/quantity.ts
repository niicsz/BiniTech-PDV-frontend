export type ProductUnit = 'UN' | 'KG';

export const SCALE_LABEL_PATTERN = /^2\d{12}$/;

export function isWeighed(unit: ProductUnit | null | undefined): boolean {
  return unit === 'KG';
}

export function roundQuantity(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function lineSubtotal(unitPrice: number, quantity: number): number {
  const cents = Math.round((unitPrice ?? 0) * 100);
  const thousandths = Math.round((quantity ?? 0) * 1000);
  const product = cents * thousandths;
  const sign = product < 0 ? -1 : 1;
  return (sign * Math.floor((Math.abs(product) + 500) / 1000)) / 100;
}

export function unitLabel(unit: ProductUnit | null | undefined): string {
  return isWeighed(unit) ? 'kg' : 'un.';
}

export function formatQuantity(value: number | null | undefined, unit: ProductUnit | null | undefined): string {
  const quantity = value ?? 0;
  if (isWeighed(unit)) {
    return quantity.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' kg';
  }
  return quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

export function formatStock(value: number | null | undefined, unit: ProductUnit | null | undefined): string {
  const quantity = value ?? 0;
  if (isWeighed(unit)) {
    return quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' kg';
  }
  return quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' un.';
}

export function parseQuantity(text: string | number | null | undefined, unit: ProductUnit | null | undefined): number | null {
  if (text === null || text === undefined) {
    return null;
  }
  const normalized = String(text).trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const decimals = normalized.includes('.') ? normalized.split('.')[1].length : 0;
  if (decimals > 3) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  if (!isWeighed(unit) && !Number.isInteger(value)) {
    return null;
  }
  return roundQuantity(value);
}

export function quantityInputValue(value: number | null | undefined, unit: ProductUnit | null | undefined): string {
  const quantity = value ?? 0;
  return isWeighed(unit)
    ? quantity.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3, useGrouping: false })
    : String(quantity);
}
