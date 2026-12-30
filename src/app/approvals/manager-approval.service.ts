import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../auth/services/auth.service';
import { exceedsLimit } from '../shared/utils/approval';
import { OfflineSaleQueueService } from '../pos/services/offline-sale-queue.service';
import { Approval, ApprovalAction, ApprovalService } from './approval.service';
import { OfflineRemovalsService } from './offline-removals.service';

export type ApprovalAnswer =
  | { status: 'approved'; approval: Approval }
  | { status: 'cancelled' }
  | { status: 'offline' };

export type CancellationAnswer =
  | { status: 'approved'; approvalId?: string }
  | { status: 'cancelled' }
  | { status: 'denied'; reason: string };

export interface ApprovalPrompt {
  action: ApprovalAction;
  title: string;
  description: string;
  total?: number;
  discount?: number;
  customerName?: string;
  saleId?: string;
  answer: (answer: ApprovalAnswer) => void;
}

@Injectable({ providedIn: 'root' })
export class ManagerApprovalService {
  private readonly auth = inject(AuthService);
  private readonly approvals = inject(ApprovalService);
  private readonly queue = inject(OfflineSaleQueueService);
  private readonly removals = inject(OfflineRemovalsService);

  readonly prompt = signal<ApprovalPrompt | null>(null);

  discountNeedsApproval(total: number, discount: number): boolean {
    return this.applies() && exceedsLimit(total, discount, this.approvals.settings().discountLimitPercent);
  }

  creditNeedsApproval(): boolean {
    return this.applies() && this.approvals.settings().guardCredit;
  }

  removalNeedsApproval(): boolean {
    return this.applies() && this.approvals.settings().guardRemoval;
  }

  askDiscount(total: number, discount: number, description: string): Promise<ApprovalAnswer> {
    return this.ask({ action: 'DISCOUNT', title: 'Liberar desconto', description, total, discount });
  }

  askCredit(total: number, customerName: string): Promise<ApprovalAnswer> {
    return this.ask({ action: 'CREDIT', title: 'Liberar fiado', description: `Fiado para ${customerName}`, total, customerName });
  }

  async askCancellation(saleId: string, total: number, description: string): Promise<CancellationAnswer> {
    if (this.auth.canManageTenantUsers()) return { status: 'approved' };
    if (!this.approvals.settings().enabled) {
      return { status: 'denied', reason: 'Só o administrador da loja pode cancelar vendas. Ele pode ligar a liberação do gerente para autorizar aqui no caixa.' };
    }
    const answer = await this.ask({ action: 'CANCEL_SALE', title: 'Liberar cancelamento', description, total, saleId });
    if (answer.status === 'offline') return { status: 'denied', reason: 'Sem internet não dá para cancelar a venda.' };
    return answer.status === 'approved' ? { status: 'approved', approvalId: answer.approval.id } : { status: 'cancelled' };
  }

  async confirmRemoval(action: ApprovalAction, title: string, description: string): Promise<boolean> {
    if (!this.removalNeedsApproval()) return true;
    const answer = await this.ask({ action, title, description });
    if (answer.status === 'offline') this.removals.add(action, description);
    return answer.status !== 'cancelled';
  }

  private applies(): boolean {
    return this.approvals.settings().enabled && !this.auth.canManageTenantUsers();
  }

  private ask(request: Omit<ApprovalPrompt, 'answer'>): Promise<ApprovalAnswer> {
    if (!navigator.onLine || !this.queue.online()) return Promise.resolve({ status: 'offline' });
    this.prompt()?.answer({ status: 'cancelled' });
    return new Promise(resolve =>
      this.prompt.set({
        ...request,
        answer: answer => {
          this.prompt.set(null);
          resolve(answer);
        }
      })
    );
  }
}
