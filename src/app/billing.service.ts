import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BillingCycle } from './core/plans';

export interface SubscriptionDTO {
  id: string;
  tenantId: string;
  asaasSubscriptionId: string | null;
  asaasCustomerId: string | null;
  planTier: string;
  billingType: string | null;
  cycle?: BillingCycle;
  status: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  nextBillingDate: string | null;
  lastPaymentDate: string | null;
  failedPaymentCount: number;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDTO {
  id: string;
  tenantId: string;
  subscriptionId: string;
  asaasPaymentId: string | null;
  amount: number;
  status: string;
  dueDate: string | null;
  paidAt: string | null;
  description: string;
  baseAmount: number;
  excessAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UrlDTO {
  url: string;
}

export interface PlanOptionDTO {
  id: string;
  maxProducts: number | null;
  maxSalesPerMonth: number | null;
  maxOperators: number;
  price: number;
  yearlyPrice: number;
}

export interface PlanOverviewDTO {
  currentPlan: string;
  extraUsers: number;
  operatorsInUse: number;
  operatorLimit: number | null;
  monthlyAmount: number;
  extraUserPrice: number;
  recurringCard: boolean;
  plans: PlanOptionDTO[];
  trialEndsAt: string | null;
  paid: boolean;
  checkoutUrl?: string | null;
  billingCycle: BillingCycle;
  yearlyAmount: number;
  extraUserYearlyPrice: number;
  yearlyMonthsCharged: number;
  paidUntil: string | null;
  changesAvailableFrom: string | null;
}

@Injectable({ providedIn: 'root' })
export class BillingService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/billing';

  getSubscription(): Observable<SubscriptionDTO> {
    return this.http.get<SubscriptionDTO>(`${this.base}/subscription`);
  }

  getInvoices(): Observable<InvoiceDTO[]> {
    return this.http.get<InvoiceDTO[]>(`${this.base}/invoices`);
  }

  getCheckoutUrl(): Observable<UrlDTO> {
    return this.http.get<UrlDTO>(`${this.base}/checkout`);
  }

  getPixCheckoutUrl(): Observable<UrlDTO> {
    return this.http.get<UrlDTO>(`${this.base}/checkout/pix`);
  }

  getPlan(): Observable<PlanOverviewDTO> {
    return this.http.get<PlanOverviewDTO>(`${this.base}/plan`);
  }

  changePlan(planId: string): Observable<PlanOverviewDTO> {
    return this.http.put<PlanOverviewDTO>(`${this.base}/plan`, { planId });
  }

  setExtraUsers(quantity: number): Observable<PlanOverviewDTO> {
    return this.http.put<PlanOverviewDTO>(`${this.base}/extra-users`, { quantity });
  }

  changeCycle(cycle: BillingCycle): Observable<PlanOverviewDTO> {
    return this.http.put<PlanOverviewDTO>(`${this.base}/cycle`, { cycle });
  }

  getPortalUrl(): Observable<UrlDTO> {
    return this.http.get<UrlDTO>(`${this.base}/portal`);
  }
}
