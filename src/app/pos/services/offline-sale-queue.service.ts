import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../auth/services/auth.service';
import { CreateSaleDTO, SaleDTO } from '../../shared/models/api.models';
import { isNoConnectionStatus, newClientSaleId, shouldRetryLater } from '../offline-sales';
import { SaleService } from './sale.service';

export interface OfflineSale {
  clientSaleId: string;
  offlineAt: string;
  total: number;
  request: CreateSaleDTO;
  problem?: string;
}

const STORAGE_PREFIX = 'binitech.vendas-sem-internet.';
const RETRY_INTERVAL_MS = 30_000;

export function isConnectionFailure(error: unknown): boolean {
  return error instanceof HttpErrorResponse && isNoConnectionStatus(error.status);
}

function shouldTryLater(error: unknown): boolean {
  return shouldRetryLater(error instanceof HttpErrorResponse ? error.status : null);
}

function problemMessage(error: unknown): string {
  const message = error instanceof HttpErrorResponse ? error.error?.message : null;
  return typeof message === 'string' && message.trim() ? message.trim() : 'O servidor recusou esta venda.';
}

@Injectable({ providedIn: 'root' })
export class OfflineSaleQueueService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly auth = inject(AuthService);
  private readonly saleService = inject(SaleService);
  private readonly entries = signal<OfflineSale[]>([]);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  readonly online = signal(this.browser ? navigator.onLine : true);
  readonly syncing = signal(false);
  readonly sales = this.entries.asReadonly();
  readonly waiting = computed(() => this.entries().filter(sale => !sale.problem));
  readonly withProblem = computed(() => this.entries().filter(sale => !!sale.problem));

  constructor() {
    if (!this.browser) return;
    window.addEventListener('online', () => {
      this.online.set(true);
      void this.sync();
    });
    window.addEventListener('offline', () => this.online.set(false));
    window.addEventListener('storage', event => {
      if (event.key === this.storageKey()) this.entries.set(this.read());
    });
  }

  start(): void {
    if (!this.browser) return;
    this.entries.set(this.read());
    if (!this.timer) this.timer = setInterval(() => void this.sync(), RETRY_INTERVAL_MS);
    void this.sync();
  }

  newClientSaleId(): string {
    return newClientSaleId();
  }

  enqueue(receipt: SaleDTO, request: CreateSaleDTO): boolean {
    const clientSaleId = receipt.id ?? request.clientSaleId;
    if (!clientSaleId) return false;
    const sale: OfflineSale = {
      clientSaleId,
      offlineAt: receipt.timestamp ?? new Date().toISOString(),
      total: receipt.totalAmount ?? 0,
      request: { ...request, clientSaleId }
    };
    const saved = this.update(list => [...list.filter(s => s.clientSaleId !== clientSaleId), sale]);
    if (saved) this.online.set(false);
    return saved;
  }

  retry(clientSaleId: string): void {
    this.update(list => list.map(s => (s.clientSaleId === clientSaleId ? { ...s, problem: undefined } : s)));
    void this.sync();
  }

  discard(clientSaleId: string): void {
    this.update(list => list.filter(s => s.clientSaleId !== clientSaleId));
  }

  async sync(): Promise<void> {
    if (!this.browser || this.running || !this.auth.isLoggedIn()) return;
    this.entries.set(this.read());
    if (this.waiting().length === 0) return;
    this.running = true;
    this.syncing.set(true);
    try {
      for (const sale of this.waiting()) {
        try {
          await firstValueFrom(
            this.saleService.create({ ...sale.request, clientSaleId: sale.clientSaleId, offlineAt: sale.offlineAt })
          );
          this.online.set(true);
          this.update(list => list.filter(s => s.clientSaleId !== sale.clientSaleId));
        } catch (error) {
          if (isConnectionFailure(error)) this.online.set(false);
          if (shouldTryLater(error)) break;
          this.online.set(true);
          const problem = problemMessage(error);
          this.update(list => list.map(s => (s.clientSaleId === sale.clientSaleId ? { ...s, problem } : s)));
        }
      }
    } finally {
      this.running = false;
      this.syncing.set(false);
    }
  }

  private storageKey(): string | null {
    const tenantId = this.auth.getTenantId();
    const userId = this.auth.getUserId();
    return tenantId && userId ? `${STORAGE_PREFIX}${tenantId}.${userId}` : null;
  }

  private read(): OfflineSale[] {
    const key = this.storageKey();
    if (!key) return [];
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? (parsed as OfflineSale[]) : [];
    } catch {
      return [];
    }
  }

  private update(change: (list: OfflineSale[]) => OfflineSale[]): boolean {
    const key = this.storageKey();
    if (!key) return false;
    const next = change(this.read());
    try {
      if (next.length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return false;
    }
    this.entries.set(next);
    return true;
  }
}
