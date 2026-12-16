import { Component, EventEmitter, Output, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { ManagerApprovalService } from '../../../approvals/manager-approval.service';
import { OfflineSaleQueueService } from '../../services/offline-sale-queue.service';

function savedLabel(waiting: number): string {
  if (waiting === 0) return '';
  return waiting === 1 ? ' 1 venda guardada.' : ` ${waiting} vendas guardadas.`;
}

@Component({
  selector: 'app-offline-sales-bar',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule],
  template: `
    <output *ngIf="message()" class="offline-bar" [class.problem]="queue.withProblem().length > 0">
      <mat-icon class="offline-bar-icon">{{ queue.online() ? 'cloud_upload' : 'cloud_off' }}</mat-icon>
      <span class="offline-bar-text">{{ message() }}</span>
      <button mat-button type="button" *ngIf="queue.sales().length > 0" (click)="open = true">Ver vendas</button>
    </output>

    <div class="modal-overlay" *ngIf="open" (click)="close()" (keydown.escape)="close()">
      <mat-card class="modal-content offline-modal" (click)="$event.stopPropagation()" appearance="outlined"
                role="dialog" aria-labelledby="offline-modal-title">
        <div class="modal-header">
          <mat-icon class="modal-header-icon">cloud_off</mat-icon>
          <h3 id="offline-modal-title">Vendas feitas sem internet</h3>
        </div>
        <mat-card-content>
          <p class="offline-hint">Ficam guardadas neste aparelho até entrarem no sistema. Entram sem NFC-e.</p>
          <ul class="offline-list">
            <li *ngFor="let sale of queue.sales()" [class.problem]="!!sale.problem">
              <div class="offline-line">
                <span>{{ sale.offlineAt | date: 'dd/MM HH:mm' }}</span>
                <strong>R$ {{ sale.total | number: '1.2-2' }}</strong>
                <span class="offline-state">{{ sale.problem ? 'Recusada' : 'Aguardando envio' }}</span>
              </div>
              <ng-container *ngIf="sale.problem">
                <p class="offline-problem">{{ sale.problem }}</p>
                <div class="offline-actions">
                  <button mat-stroked-button type="button" (click)="queue.retry(sale.clientSaleId)">Tentar de novo</button>
                  <button mat-button type="button" color="warn" (click)="discard(sale.clientSaleId)">Descartar</button>
                </div>
              </ng-container>
            </li>
          </ul>
        </mat-card-content>
        <mat-card-actions align="end">
          <button mat-flat-button color="primary" type="button" (click)="close()">Fechar</button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: [`
    .offline-bar {
      display: flex; align-items: center; gap: 8px; padding: 8px 12px 8px 16px; border-radius: var(--radius);
      background: var(--warning-bg); color: var(--text); border-left: 4px solid var(--warning); font-size: 13px; font-weight: 500;
    }
    .offline-bar.problem { background: var(--danger-bg); border-left-color: var(--danger); }
    .offline-bar-icon { font-size: 20px; height: 20px; width: 20px; flex-shrink: 0; }
    .offline-bar-text { flex: 1; }
    .modal-overlay {
      position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
      background: rgba(0, 0, 0, 0.6); backdrop-filter: blur(4px);
    }
    .modal-content { padding: 24px; border-radius: var(--radius-md); }
    .modal-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
    .modal-header h3 { margin: 0; font-size: 18px; font-weight: 700; color: var(--text); }
    .modal-header-icon { color: var(--primary); font-size: 28px; width: 28px; height: 28px; }
    .offline-modal { width: min(520px, calc(100vw - 32px)); max-height: calc(100vh - 64px); overflow-y: auto; }
    .offline-hint { margin: 0 0 12px; color: var(--text-secondary); font-size: 13px; }
    .offline-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .offline-list li { padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius); }
    .offline-list li.problem { border-color: var(--danger); }
    .offline-line { display: flex; align-items: center; gap: 12px; }
    .offline-line strong { margin-left: auto; }
    .offline-state { color: var(--text-secondary); font-size: 12px; min-width: 110px; text-align: right; }
    .offline-problem { margin: 6px 0 0; color: var(--danger); font-size: 13px; }
    .offline-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
  `]
})
export class OfflineSalesBarComponent {
  readonly queue = inject(OfflineSaleQueueService);
  private readonly managerApproval = inject(ManagerApprovalService);
  @Output() readonly closed = new EventEmitter<void>();
  open = false;

  readonly message = computed(() => {
    const waiting = this.queue.waiting().length;
    const refused = this.queue.withProblem().length;
    if (refused > 0) {
      return refused === 1
        ? '1 venda feita sem internet foi recusada pelo sistema. Veja o motivo.'
        : `${refused} vendas feitas sem internet foram recusadas pelo sistema. Veja o motivo.`;
    }
    if (!this.queue.online()) {
      return `Sem internet. Pode continuar vendendo: as vendas ficam guardadas neste aparelho e entram sem NFC-e.${savedLabel(waiting)}`;
    }
    if (waiting > 0) {
      return waiting === 1 ? 'Enviando 1 venda feita sem internet.' : `Enviando ${waiting} vendas feitas sem internet.`;
    }
    return '';
  });

  close(): void {
    this.open = false;
    this.closed.emit();
  }

  async discard(clientSaleId: string): Promise<void> {
    if (!confirm('Descartar esta venda? Ela não vai entrar no sistema nem no caixa.')) return;
    const sale = this.queue.sales().find(s => s.clientSaleId === clientSaleId);
    const total = (sale?.total ?? 0).toFixed(2).replace('.', ',');
    const description = `Venda feita sem internet de R$ ${total}, recusada pelo sistema`;
    if (!(await this.managerApproval.confirmRemoval('CLEAR_CART', 'Descartar venda', description))) return;
    this.queue.discard(clientSaleId);
    if (this.queue.sales().length === 0) this.close();
  }
}
