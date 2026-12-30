import type { ProductDTO } from '../../shared/models/api.models';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | ',' | 'back' | 'clear';

const MAX_CENTS = 99_999_999;
const MAX_QUANTITY_LENGTH = 9;
const DECIMAL_PLACES = 3;

export function pressMoney(value: number, key: KeypadKey, fresh: boolean): number {
  const cents = fresh ? 0 : Math.round(value * 100);
  if (key === 'clear') return 0;
  if (key === 'back') return Math.floor(Math.round(value * 100) / 10) / 100;
  if (key === ',') return cents / 100;
  const next = Number(`${cents}${key}`);
  return next > MAX_CENTS ? cents / 100 : next / 100;
}

export function pressQuantity(text: string, key: KeypadKey, fresh: boolean, decimal: boolean): string {
  if (key === 'clear') return '';
  if (key === 'back') return text.slice(0, -1);
  const current = fresh ? '' : text.replace('.', ',');
  if (key === ',') {
    if (!decimal || current.includes(',')) return current;
    return current === '' ? '0,' : `${current},`;
  }
  const next = current === '0' ? key : current + key;
  const places = next.split(',')[1]?.length ?? 0;
  return next.length > MAX_QUANTITY_LENGTH || places > DECIMAL_PLACES ? current : next;
}

function folded(text: string | null | undefined): string {
  return (text ?? '').normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase().trim();
}

export function touchCategories(products: ProductDTO[]): string[] {
  const names = new Map<string, string>();
  for (const product of products) {
    const key = folded(product.category);
    if (key && !names.has(key)) names.set(key, product.category!.trim());
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function touchProducts(products: ProductDTO[], category: string, term: string): ProductDTO[] {
  const wanted = folded(term);
  const chosen = folded(category);
  return products
    .filter(product => !chosen || folded(product.category) === chosen)
    .filter(product => !wanted || folded(product.description).includes(wanted) || (product.barcode ?? '').includes(wanted))
    .sort((a, b) => (a.description ?? '').localeCompare(b.description ?? '', 'pt-BR'));
}
