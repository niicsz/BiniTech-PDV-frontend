interface SearchableProduct {
  id?: string;
  description?: string;
  barcode?: string;
  active?: boolean;
}

function rank(product: SearchableProduct, term: string): number {
  const barcode = (product.barcode ?? '').toLowerCase();
  const description = (product.description ?? '').toLowerCase();
  if (barcode === term) return 0;
  if (description === term) return 1;
  if (barcode.startsWith(term)) return 2;
  if (description.startsWith(term)) return 3;
  return barcode.includes(term) || description.includes(term) ? 4 : -1;
}

export function searchProducts<T extends SearchableProduct>(
  products: T[],
  search: string,
  chosenIds: string[],
  limit: number
): T[] {
  const term = search.trim().toLowerCase();
  if (!term) return [];
  const chosen = new Set(chosenIds);
  return products
    .filter(product => product.active !== false && !!product.id && !chosen.has(product.id))
    .map(product => ({ product, rank: rank(product, term) }))
    .filter(match => match.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(match => match.product);
}
