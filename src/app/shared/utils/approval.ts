const PIN_FORMAT = /^\d{6}$/;
const ASCENDING = '01234567890';
const DESCENDING = '09876543210';

function cents(value: number | null | undefined): number {
  return Math.round((value ?? 0) * 100);
}

export function exceedsLimit(total: number, discount: number, limitPercent: number): boolean {
  const given = cents(discount);
  return given > 0 && given * 100 > cents(total) * limitPercent;
}

export function pinProblem(pin: string): string | null {
  if (!PIN_FORMAT.test(pin)) return 'O PIN precisa ter 6 números.';
  if (new Set(pin).size < 3 || ASCENDING.includes(pin) || DESCENDING.includes(pin)) {
    return 'Escolha um PIN mais difícil: sem sequência como 123456 e com pelo menos 3 números diferentes.';
  }
  return null;
}
