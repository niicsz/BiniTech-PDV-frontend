import { HttpErrorResponse } from '@angular/common/http';
import { StoreSwitchError } from './store.service';

export function storeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof StoreSwitchError) return error.message;
  const message: unknown = error instanceof HttpErrorResponse ? error.error?.message : null;
  return typeof message === 'string' && message.trim() ? message : fallback;
}
