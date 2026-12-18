export const FOOTER_MAX = 500;
export const FOOTER_VARIABLES = '{loja}, {operador} e {data}';

function plainText(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll(/[^\x20-\x7E]/g, '')
    .replaceAll(/[<>&"']/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

export function complementaryPreview(
  footer: string | null | undefined,
  showOperator: boolean,
  store: string,
  operator: string,
  date: string,
): string {
  const parts: string[] = [];
  if (footer?.trim()) {
    parts.push(footer.replaceAll('{loja}', store).replaceAll('{operador}', operator).replaceAll('{data}', date));
  }
  if (showOperator && operator.trim()) {
    parts.push(`Operador: ${operator.trim()}`);
  }
  return plainText(parts.join(' | '));
}
