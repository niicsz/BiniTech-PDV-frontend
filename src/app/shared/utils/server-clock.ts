const HALF_SECOND_MS = 500;

export function clockOffset(dateHeader: string | null | undefined, sentAt: number, receivedAt: number): number | null {
  const server = dateHeader ? Date.parse(dateHeader) : Number.NaN;
  if (!Number.isFinite(server)) return null;
  return Math.round(server + HALF_SECOND_MS - (sentAt + receivedAt) / 2);
}
