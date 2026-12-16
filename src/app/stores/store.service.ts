import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap, throwError } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { BillingCycle } from '../core/plans';
import { OfflineSaleQueueService } from '../pos/services/offline-sale-queue.service';
import { AuthResponse } from '../shared/models/api.models';
import { Store, StoresSummary, isOpen, switchProblem } from './store-summary';

export interface AddStoreRequest {
  name: string;
  planId: string;
  billingCycle: BillingCycle;
  copyProducts: boolean;
  termsVersion: string;
}

export interface AddedStore {
  store: Store;
  copiedProducts: number;
}

export class StoreSwitchError extends Error {}

@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly offlineQueue = inject(OfflineSaleQueueService);
  private readonly list = signal<Store[]>([]);

  readonly stores = this.list.asReadonly();
  readonly current = computed(() => this.list().find(store => store.current) ?? null);
  readonly hasSeveral = computed(() => this.list().length > 1);

  load(): Observable<Store[]> {
    return this.http.get<Store[]>('/api/auth/stores').pipe(tap(stores => this.list.set(stores)));
  }

  ensureLoaded(): Observable<Store[]> {
    return this.list().length > 0 ? of(this.list()) : this.load();
  }

  reset(): void {
    this.list.set([]);
  }

  add(request: AddStoreRequest): Observable<AddedStore> {
    return this.http.post<AddedStore>('/api/stores', request);
  }

  summary(startDate: string, endDate: string): Observable<StoresSummary> {
    return this.http.get<StoresSummary>('/api/stores/summary', { params: { startDate, endDate } });
  }

  open(store: Store): Observable<AuthResponse> {
    this.offlineQueue.start();
    const problem = switchProblem(this.offlineQueue.waiting().length);
    if (problem) return throwError(() => new StoreSwitchError(problem));
    return this.auth.switchStore(store.id).pipe(tap(() => window.location.assign(isOpen(store) ? '/pdv' : '/billing')));
  }
}
