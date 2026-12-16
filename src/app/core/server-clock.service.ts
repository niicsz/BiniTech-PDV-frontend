import { Injectable, signal } from '@angular/core';
import { clockOffset } from '../shared/utils/server-clock';

const CLOCK_URL = '/robots.txt';
const TIMEOUT_MS = 3000;

@Injectable({ providedIn: 'root' })
export class ServerClockService {
  private readonly offset = signal(0);

  now(): Date {
    return new Date(Date.now() + this.offset());
  }

  async sync(): Promise<void> {
    const sentAt = Date.now();
    try {
      const response = await fetch(CLOCK_URL, {
        method: 'HEAD',
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
      const offset = clockOffset(response.headers.get('date'), sentAt, Date.now());
      if (offset !== null) this.offset.set(offset);
    } catch {
      console.warn('[ServerClock] Não foi possível conferir a hora do servidor');
    }
  }
}
