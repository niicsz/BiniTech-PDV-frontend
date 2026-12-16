import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { newClientSaleId, shouldRetryLater } from '../pos/offline-sales';
import { ApprovalAction, ApprovalService, OfflineRemoval } from './approval.service';

const STORAGE_PREFIX = 'binitech.retiradas-sem-internet.';
const BATCH = 100;
const MAX_STORED = 1000;
const MAX_DESCRIPTION = 300;

@Injectable({ providedIn: 'root' })
export class OfflineRemovalsService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly auth = inject(AuthService);
  private readonly approvals = inject(ApprovalService);
  private running = false;

  constructor() {
    if (this.browser) window.addEventListener('online', () => void this.flush());
  }

  add(action: ApprovalAction, description: string): void {
    const removal: OfflineRemoval = {
      id: newClientSaleId(),
      action,
      description: description.slice(0, MAX_DESCRIPTION),
      at: new Date().toISOString()
    };
    this.write([...this.read(), removal].slice(-MAX_STORED));
  }

  async flush(): Promise<void> {
    if (!this.browser || this.running || !this.auth.isLoggedIn()) return;
    this.running = true;
    try {
      for (let batch = this.read().slice(0, BATCH); batch.length > 0; batch = this.read().slice(0, BATCH)) {
        if (!(await this.send(batch))) return;
        const sent = new Set(batch.map(removal => removal.id));
        this.write(this.read().filter(removal => !sent.has(removal.id)));
      }
    } finally {
      this.running = false;
    }
  }

  private async send(batch: OfflineRemoval[]): Promise<boolean> {
    try {
      await firstValueFrom(this.approvals.registerOfflineRemovals(batch));
      return true;
    } catch (error) {
      return !shouldRetryLater(error instanceof HttpErrorResponse ? error.status : null);
    }
  }

  private storageKey(): string | null {
    const tenantId = this.auth.getTenantId();
    const userId = this.auth.getUserId();
    return this.browser && tenantId && userId ? `${STORAGE_PREFIX}${tenantId}.${userId}` : null;
  }

  private read(): OfflineRemoval[] {
    const key = this.storageKey();
    if (!key) return [];
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? (parsed as OfflineRemoval[]) : [];
    } catch {
      return [];
    }
  }

  private write(removals: OfflineRemoval[]): void {
    const key = this.storageKey();
    if (!key) return;
    try {
      if (removals.length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(removals));
    } catch {
      console.warn('[Approval] Sem espaço para guardar a retirada feita sem internet');
    }
  }
}
