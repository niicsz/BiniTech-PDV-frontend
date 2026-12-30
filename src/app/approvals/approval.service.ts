import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';

export type ApprovalAction = 'DISCOUNT' | 'CREDIT' | 'REMOVE_ITEM' | 'CLEAR_CART' | 'CANCEL_SALE';

export interface ApprovalManager {
  id: string;
  name: string;
}

export interface ApprovalRules {
  enabled: boolean;
  discountLimitPercent: number;
  guardRemoval: boolean;
  reviewOffline: boolean;
  guardCredit: boolean;
}

export interface ApprovalSettings extends ApprovalRules {
  ownPin: boolean;
  managers: ApprovalManager[];
}

export interface ApprovalRequest {
  action: ApprovalAction;
  managerId: string;
  pin: string;
  total?: number;
  discount?: number;
  description?: string;
  customerName?: string;
  saleId?: string;
}

export interface Approval {
  id: string;
  action: ApprovalAction;
  operatorName?: string;
  managerName?: string | null;
  total: number;
  discount: number;
  description?: string | null;
  createdAt: string;
  expiresAt?: string | null;
  usedAt?: string | null;
  saleId?: string | null;
  customerName?: string | null;
}

export interface OfflineRemoval {
  id: string;
  action: ApprovalAction;
  description: string;
  at: string;
}

const REFRESH_MS = 5 * 60 * 1000;
const STORAGE_PREFIX = 'binitech.liberacao.';
const OFF: ApprovalSettings = {
  enabled: false,
  discountLimitPercent: 100,
  guardRemoval: false,
  reviewOffline: false,
  guardCredit: false,
  ownPin: false,
  managers: []
};

@Injectable({ providedIn: 'root' })
export class ApprovalService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private loadedAt = 0;

  readonly settings = signal<ApprovalSettings>(OFF);

  load(): Observable<ApprovalSettings> {
    return this.http.get<ApprovalSettings>('/api/approvals/settings').pipe(tap(settings => this.keep(settings)));
  }

  refreshIfStale(): void {
    if (Date.now() - this.loadedAt < REFRESH_MS) return;
    this.refresh();
  }

  refresh(): void {
    this.loadedAt = Date.now();
    this.load().subscribe({ error: () => (this.loadedAt = 0) });
  }

  useLastKnown(): void {
    const key = this.storageKey();
    if (!key) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (saved && typeof saved === 'object') this.settings.set({ ...OFF, ...saved });
    } catch {
      this.settings.set(OFF);
    }
  }

  update(rules: ApprovalRules): Observable<ApprovalSettings> {
    return this.http.put<ApprovalSettings>('/api/approvals/settings', rules).pipe(tap(settings => this.keep(settings)));
  }

  savePin(pin: string): Observable<void> {
    return this.http.put<void>('/api/approvals/pin', { pin });
  }

  approve(request: ApprovalRequest): Observable<Approval> {
    return this.http.post<Approval>('/api/approvals', request);
  }

  registerOfflineRemovals(removals: OfflineRemoval[]): Observable<void> {
    return this.http.post<void>('/api/approvals/offline-removals', removals);
  }

  list(startDate: string, endDate: string): Observable<Approval[]> {
    return this.http.get<Approval[]>('/api/approvals', { params: { startDate, endDate } });
  }

  private keep(settings: ApprovalSettings): void {
    this.loadedAt = Date.now();
    this.settings.set(settings);
    const key = this.storageKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch {
      console.warn('[Approval] Sem espaço para guardar a regra de liberação');
    }
  }

  private storageKey(): string | null {
    const tenantId = this.auth.getTenantId();
    return tenantId ? STORAGE_PREFIX + tenantId : null;
  }
}
