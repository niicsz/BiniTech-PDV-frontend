import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { SaleService } from '../pos/services/sale.service';
import { PaymentMethodEnum } from '../shared/models/api.models';
import { OpenCreditSale } from './customer-rules';

export interface CustomerSummary {
  id: string;
  name: string;
  phone?: string | null;
}

export interface CustomerAccount extends CustomerSummary {
  document?: string | null;
  notes?: string | null;
  openCredit: number;
  openSales: OpenCreditSale[];
  storeCredit?: number;
}

export interface StoreCreditEntry {
  type: 'RETURN' | 'SALE' | 'GRANT' | 'REMOVAL';
  amount: number;
  saleId?: string | null;
  reason?: string | null;
  at: string;
  username?: string | null;
}

export interface StoreCredit {
  balance: number;
  entries: StoreCreditEntry[];
}

export interface StoreCreditAdjustment {
  operation: 'ADD' | 'REMOVE';
  amount: number;
  reason: string;
  requestId: string;
}

export interface CustomerDraft {
  name: string;
  phone?: string | null;
  document?: string | null;
  notes?: string | null;
}

export interface CreditReceipt {
  amount: number;
  salesCount: number;
  remaining?: number;
}

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly sales = inject(SaleService);
  private readonly baseUrl = '/api/customers';

  search(term: string, limit = 10): Observable<CustomerSummary[]> {
    return this.http.get<CustomerSummary[]>(this.baseUrl, { params: { q: term, limit } });
  }

  get(id: string): Observable<CustomerAccount> {
    return this.http.get<CustomerAccount>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  save(draft: CustomerDraft, id?: string): Observable<CustomerAccount> {
    return id
      ? this.http.put<CustomerAccount>(`${this.baseUrl}/${encodeURIComponent(id)}`, draft)
      : this.http.post<CustomerAccount>(this.baseUrl, draft);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  storeCredit(id: string): Observable<StoreCredit> {
    return this.http.get<StoreCredit>(`${this.baseUrl}/${encodeURIComponent(id)}/store-credit`);
  }

  adjustStoreCredit(id: string, adjustment: StoreCreditAdjustment): Observable<StoreCredit> {
    return this.http.post<StoreCredit>(`${this.baseUrl}/${encodeURIComponent(id)}/store-credit`, adjustment);
  }

  receive(saleIds: string[], method: PaymentMethodEnum, requestId: string, amount?: number): Observable<CreditReceipt> {
    return this.http
      .post<CreditReceipt>('/api/sales/credit-payments', { saleIds, method, requestId, ...(amount === undefined ? {} : { amount }) })
      .pipe(tap(() => this.sales.debtsChanged.next()));
  }
}

export function customerErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Sem internet. Tente de novo quando a conexão voltar.';
    const message: unknown = error.error?.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}
