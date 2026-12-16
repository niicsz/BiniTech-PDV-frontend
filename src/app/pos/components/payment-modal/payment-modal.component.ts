import { Component, Input, Output, EventEmitter, ViewChild, ElementRef, AfterViewInit, OnInit, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { PaymentDTO, PaymentMethodEnum, SaleDTO } from '../../../shared/models/api.models';
import { SaleService } from '../../services/sale.service';
import { cleanDocument, formatDocument, isValidDocument } from '../../../shared/utils/documento';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

import { ApprovalService } from '../../../approvals/approval.service';
import { ManagerApprovalService } from '../../../approvals/manager-approval.service';

export interface PaymentConfirmation {
  payments: PaymentDTO[];
  discount: number;
  surcharge: number;
  customerName?: string;
  customerPhone?: string;
  customerCpf?: string;
  approvalId?: string;
}

interface DiscountApproval {
  id: string;
  total: number;
  discount: number;
  managerName: string;
}

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule
  ],
  template: `
    <div class="modal-overlay" (click)="cancel.emit()">
      <mat-card class="modal-content modal-payment" (click)="$event.stopPropagation()" appearance="outlined">
        <div class="modal-header">
          <mat-icon class="modal-header-icon">payment</mat-icon>
          <h3>Finalizar Venda</h3>
        </div>

        <mat-card-content>
          <div class="payment-total">
            <span class="total-label">Total da Venda</span>
            <strong class="total-amount">R$ {{ finalTotal() | number:'1.2-2' }}</strong>
          </div>

          <div class="adjustment-lines" *ngIf="discount > 0 || surcharge > 0">
            <div class="summary-line">
              <span>Produtos</span>
              <strong>R$ {{ total | number:'1.2-2' }}</strong>
            </div>
            <div class="summary-line" *ngIf="discount > 0">
              <span>Desconto</span>
              <strong class="text-success">- R$ {{ discount | number:'1.2-2' }}</strong>
            </div>
            <div class="summary-line" *ngIf="surcharge > 0">
              <span>Acréscimo</span>
              <strong class="text-danger">+ R$ {{ surcharge | number:'1.2-2' }}</strong>
            </div>
          </div>

          <div class="adjustment-section">
            <button type="button" mat-stroked-button class="adjustment-toggle"
                    *ngIf="!adjustmentOpen" (click)="openAdjustment()">
              <mat-icon>percent</mat-icon>
              {{ discount > 0 || surcharge > 0 ? 'Alterar desconto / acréscimo' : 'Desconto / acréscimo' }}
              <kbd>F6</kbd>
            </button>
            <p class="approved-by" *ngIf="approval && discount > 0">Desconto liberado por {{ approval.managerName }}</p>
            <div class="adjustment-form" *ngIf="adjustmentOpen">
              <div class="segmented" role="group" aria-label="Tipo de ajuste">
                <button type="button" [class.active]="adjustmentType === 'discount'" (click)="adjustmentType = 'discount'">Desconto</button>
                <button type="button" [class.active]="adjustmentType === 'surcharge'" (click)="adjustmentType = 'surcharge'">Acréscimo</button>
              </div>
              <div class="segmented" role="group" aria-label="Unidade do ajuste">
                <button type="button" [class.active]="adjustmentMode === 'value'" (click)="adjustmentMode = 'value'">R$</button>
                <button type="button" [class.active]="adjustmentMode === 'percent'" (click)="adjustmentMode = 'percent'">%</button>
              </div>
              <mat-form-field appearance="outline" class="adjustment-input">
                <mat-label>{{ adjustmentMode === 'percent' ? 'Percentual' : 'Valor (R$)' }}</mat-label>
                <input matInput #adjustmentInput type="number" step="0.01" min="0"
                       [(ngModel)]="adjustmentValue" (keydown.enter)="applyAdjustment()" />
              </mat-form-field>
              <div class="adjustment-actions">
                <button type="button" mat-button (click)="clearAdjustment()">Remover</button>
                <button type="button" mat-flat-button color="primary" (click)="applyAdjustment()">Aplicar</button>
              </div>
              <p class="crediario-error" *ngIf="adjustmentError" role="alert">{{ adjustmentError }}</p>
            </div>
          </div>

          <div class="payments-list" *ngIf="payments.length > 0">
            <h4>Pagamentos adicionados</h4>
            <div class="payment-entry" *ngFor="let p of payments; let i = index">
              <mat-icon class="entry-icon">{{ getMethodIcon(p.method) }}</mat-icon>
              <span class="entry-label">{{ getPaymentLabel(p.method) }}</span>
              <strong class="entry-amount">R$ {{ p.amount | number:'1.2-2' }}</strong>
              <button mat-icon-button color="warn" (click)="removePayment(i)" class="entry-remove">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="payments-summary">
              <div class="summary-line">
                <span>Total pago</span>
                <strong>R$ {{ getTotalPaid() | number:'1.2-2' }}</strong>
              </div>
              <div class="summary-line remaining" *ngIf="getRemaining() > 0">
                <span>Falta pagar</span>
                <strong class="text-danger">R$ {{ getRemaining() | number:'1.2-2' }}</strong>
              </div>
              <div class="summary-line change" *ngIf="getTotalChange() > 0">
                <span>Troco</span>
                <strong class="text-success">R$ {{ getTotalChange() | number:'1.2-2' }}</strong>
              </div>
            </div>
          </div>

          <div class="add-payment-section">
            <h4>{{ payments.length > 0 ? 'Adicionar outro pagamento' : 'Forma de pagamento' }}</h4>
            <div class="method-buttons">
              <button mat-stroked-button
                *ngFor="let m of availableMethods"
                [class.active]="selectedMethod === m.value"
                (click)="selectMethod(m.value)"
                class="method-btn">
                <mat-icon>{{ m.icon }}</mat-icon>
                {{ m.label }}
              </button>
            </div>

            <div class="amount-section" *ngIf="selectedMethod">
              <div class="crediario-fields" *ngIf="selectedMethod === 'CREDIARIO'">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Nome do Cliente</mat-label>
                  <input maxlength="120" matInput #customerNameInput type="text"
                         [(ngModel)]="customerName"
                         (ngModelChange)="onCustomerNameChange($event)"
                         placeholder="Digite o nome do cliente"
                         autocomplete="off" />
                </mat-form-field>

                <div class="debtor-suggestions" *ngIf="filteredDebtors.length > 0 && showSuggestions">
                  <div class="suggestion-header">
                    <mat-icon>people</mat-icon>
                    <span>Devedores cadastrados</span>
                  </div>
                  <div class="suggestion-item" *ngFor="let d of filteredDebtors"
                       (click)="selectDebtor(d)">
                    <div class="suggestion-info">
                      <strong>{{ d.name }}</strong>
                      <span *ngIf="d.phone" class="suggestion-phone">{{ d.phone }}</span>
                    </div>
                    <span class="suggestion-debt">R$ {{ d.totalDebt | number:'1.2-2' }}</span>
                  </div>
                </div>

                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Telefone do Cliente</mat-label>
                  <input matInput type="tel"
                         [(ngModel)]="customerPhone"
                         (ngModelChange)="onPhoneChange($event)"
                         placeholder="(00) 00000-0000"
                         (keydown.enter)="addPayment()"
                         maxlength="15" />
                  <mat-hint *ngIf="customerPhone && !isPhoneValid()" class="phone-error">
                    Telefone inválido. Use: (00) 00000-0000
                  </mat-hint>
                </mat-form-field>

                <div class="duplicate-warning" *ngIf="duplicatePhoneWarning">
                  <mat-icon>warning</mat-icon>
                  <span>{{ duplicatePhoneWarning }}</span>
                </div>

                <p class="crediario-error" *ngIf="crediarioError" role="alert">{{ crediarioError }}</p>
              </div>

              <mat-form-field appearance="outline" class="full-width" *ngIf="selectedMethod === 'CASH'">
                <mat-label>Valor Recebido (R$)</mat-label>
                <input matInput #amountInput type="number" step="0.01" min="0"
                       class="amount-input" [(ngModel)]="currentAmount"
                       (ngModelChange)="cashFromBills = false"
                       (keydown.enter)="addPayment()" autofocus />
              </mat-form-field>

              <div class="bills" *ngIf="selectedMethod === 'CASH'" role="group" aria-label="Cédulas recebidas">
                <button type="button" mat-stroked-button class="bill exact" (click)="exactCash()">Valor exato</button>
                <button type="button" mat-stroked-button class="bill" *ngFor="let bill of bills" (click)="addBill(bill)">
                  + R$ {{ bill }}
                </button>
              </div>
              <p class="bills-change" *ngIf="selectedMethod === 'CASH' && cashChangePreview() > 0">
                Troco: <strong>R$ {{ cashChangePreview() | number:'1.2-2' }}</strong>
              </p>

              <mat-form-field appearance="outline" class="full-width" *ngIf="selectedMethod !== 'CASH'">
                <mat-label>Valor (R$)</mat-label>
                <input matInput #amountInputCard type="number" step="0.01" min="0.01"
                       class="amount-input" [(ngModel)]="currentAmount"
                       (keydown.enter)="addPayment()" autofocus />
              </mat-form-field>

              <button mat-flat-button color="primary" (click)="addPayment()" class="btn-add">
                <mat-icon>add</mat-icon>
                Adicionar Pagamento
              </button>
            </div>
          </div>
        </mat-card-content>

        <mat-form-field appearance="outline" class="full-width cpf-field">
          <mat-label>CPF ou CNPJ na nota (opcional)</mat-label>
          <input matInput type="text" maxlength="18" autocapitalize="characters"
                 [(ngModel)]="customerCpf" (ngModelChange)="onCpfChange($event)"
                 placeholder="CPF ou CNPJ" autocomplete="off" />
          <mat-hint *ngIf="customerCpf && !isCpfValid()" class="phone-error">CPF ou CNPJ inválido.</mat-hint>
        </mat-form-field>

        <div class="error-banner" *ngIf="errorMessage">
          <mat-icon class="error-icon">error</mat-icon>
          <span>{{ errorMessage }}</span>
        </div>

        <p class="pix-note" *ngIf="pixIntegrated && hasPix()">
          <mat-icon>qr_code_2</mat-icon>
          Ao confirmar, o caixa mostra o QR do Pix. A venda só é registrada depois que o cliente pagar.
        </p>

        <mat-card-actions align="end">
          <button mat-stroked-button (click)="cancel.emit()">
            Cancelar (Esc)
          </button>
          <button mat-flat-button class="confirm-btn"
            (click)="confirmAll()"
            [disabled]="payments.length === 0 || getRemaining() > 0.001 || processing || (!!customerCpf && !isCpfValid())">
            <mat-icon>{{ processing ? 'hourglass_empty' : 'check' }}</mat-icon>
            {{ processing ? 'Processando...' : 'Confirmar Pagamento' }}
          </button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      animation: fadeIn 0.2s ease;
      backdrop-filter: blur(4px);
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .modal-content {
      animation: scaleIn 0.2s ease;
      max-height: 90vh;
      overflow-y: auto;
      padding: 24px;
      border-radius: var(--radius-md);
    }
    .modal-payment { width: 540px; max-width: 95vw; }
    @keyframes scaleIn {
      from { transform: scale(0.95); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .modal-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 20px;
    }
    .modal-header-icon {
      font-size: 28px;
      height: 28px;
      width: 28px;
      color: var(--primary);
    }
    .modal-header h3 {
      font-size: 20px;
      font-weight: 700;
      color: var(--text);
      margin: 0;
    }
    h4 {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .payment-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      background: var(--primary);
      color: #fff;
      border-radius: var(--radius);
      margin-bottom: 20px;
    }
    .total-label {
      font-size: 14px;
      font-weight: 500;
      opacity: 0.9;
    }
    .total-amount {
      font-size: 28px;
      font-family: var(--font-mono);
      letter-spacing: -0.5px;
    }
    .approved-by {
      margin: 6px 0 0;
      font-size: 13px;
      font-weight: 600;
      color: var(--success);
    }
    .payments-list {
      margin-bottom: 20px;
      padding: 16px;
      background: var(--surface-alt);
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }
    .payment-entry {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid var(--border);
    }
    .entry-icon { font-size: 20px; height: 20px; width: 20px; color: var(--primary); }
    .entry-label { flex: 1; font-size: 14px; color: var(--text); }
    .entry-amount { font-size: 15px; color: var(--text); font-weight: 600; font-family: var(--font-mono); }
    .entry-remove { transform: scale(0.85); }
    .payments-summary {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 2px solid var(--border);
    }
    .summary-line {
      display: flex;
      justify-content: space-between;
      font-size: 14px;
      padding: 4px 0;
      color: var(--text);
    }
    .summary-line.remaining { color: var(--danger); }
    .summary-line.change {
      padding: 10px 12px;
      background: var(--success-bg);
      border-radius: var(--radius);
      margin-top: 8px;
    }
    .text-danger { color: var(--danger); }
    .pix-note { display: flex; align-items: center; gap: 8px; margin: 8px 0 0; padding: 8px 12px; border-radius: var(--radius);
      background: var(--surface-alt); border: 1px solid var(--border); color: var(--text); font-size: 13px; }
    .pix-note mat-icon { color: #32bcad; flex: none; }
    .adjustment-lines {
      margin: -8px 0 16px;
      padding: 8px 12px;
      border: 1px dashed var(--border);
      border-radius: var(--radius);
    }
    .adjustment-section { margin-bottom: 16px; }
    .adjustment-toggle {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .adjustment-toggle kbd, .bill kbd {
      font-size: 11px;
      padding: 1px 6px;
      border: 1px solid var(--border);
      border-radius: 4px;
      margin-left: 6px;
    }
    .adjustment-form {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 12px;
      padding: 12px;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: var(--radius);
    }
    .adjustment-input, .adjustment-actions, .adjustment-form .crediario-error { grid-column: 1 / -1; }
    .adjustment-actions { display: flex; justify-content: flex-end; gap: 8px; }
    .segmented {
      display: flex;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
    }
    .segmented button {
      flex: 1;
      padding: 8px 6px;
      border: 0;
      background: transparent;
      color: var(--text);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .segmented button.active { background: var(--primary); color: #fff; }
    .bills {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }
    .bill { font-weight: 600; min-width: 0; padding: 0 6px; }
    .bill.exact { grid-column: span 2; }
    .bills-change {
      margin: 0;
      padding: 8px 12px;
      background: var(--success-bg);
      color: var(--success);
      border-radius: var(--radius);
      font-size: 15px;
    }
    @media (max-width: 480px) {
      .bills { grid-template-columns: repeat(3, 1fr); }
      .bill.exact { grid-column: span 3; }
    }
    .text-success { color: var(--success); }
    .method-buttons {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 16px;
    }
    .method-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: center;
      height: 48px;
      font-weight: 600;
      border-radius: var(--radius) !important;
      transition: all 0.15s;
      &.active {
        background: var(--primary) !important;
        color: #fff !important;
        border-color: var(--primary) !important;
      }
    }
    .amount-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .full-width { width: 100%; }
    .cpf-field { padding: 0 16px; box-sizing: border-box; }
    .amount-input {
      font-size: 24px !important;
      font-weight: 700;
      text-align: right;
      font-family: var(--font-mono) !important;
    }
    .btn-add { align-self: flex-end; }
    .crediario-error {
      margin: 0;
      color: var(--danger);
      font-size: 13px;
    }

    .crediario-fields {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 8px;
      padding: 12px 16px;
      background: var(--surface-alt, #f5f5f5);
      border-radius: var(--radius, 8px);
      border-left: 3px solid #8a4f2a;
    }
    .debtor-suggestions {
      margin: -4px 0 8px;
      border: 1px solid var(--border, #e0e0e0);
      border-radius: var(--radius, 8px);
      background: var(--surface, #fff);
      max-height: 180px;
      overflow-y: auto;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    .suggestion-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--text-secondary, #888);
      border-bottom: 1px solid var(--border, #e0e0e0);
    }
    .suggestion-header mat-icon {
      font-size: 16px; height: 16px; width: 16px;
    }
    .suggestion-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      cursor: pointer;
      transition: background 0.15s;
    }
    .suggestion-item:hover {
      background: var(--primary-bg, rgba(66,165,245,0.08));
    }
    .suggestion-item:not(:last-child) {
      border-bottom: 1px solid var(--border, #eee);
    }
    .suggestion-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .suggestion-info strong {
      font-size: 14px;
      color: var(--text, #333);
    }
    .suggestion-phone {
      font-size: 12px;
      color: var(--text-secondary, #888);
    }
    .suggestion-debt {
      font-size: 13px;
      font-weight: 600;
      color: var(--danger, #ef5350);
      font-family: var(--font-mono, monospace);
    }
    .phone-error {
      color: var(--danger, #ef5350) !important;
      font-weight: 500;
    }
    .duplicate-warning {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      background: rgba(200, 136, 31, 0.12);
      border: 1px solid rgba(200, 136, 31, 0.45);
      border-radius: var(--radius, 8px);
      color: #8a5a12;
      font-size: 13px;
      font-weight: 500;
      margin-top: 4px;
      animation: fadeIn 0.2s ease;
    }
    .duplicate-warning mat-icon {
      font-size: 20px;
      height: 20px;
      width: 20px;
      color: var(--accent);
      flex-shrink: 0;
    }
    .confirm-btn {
      background-color: var(--success) !important;
      color: #fff !important;
    }
    mat-card-actions {
      display: flex;
      gap: 10px;
      padding: 16px 0 0;
    }
    .add-payment-section {
      margin-bottom: 8px;
    }
    .error-banner {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      background: var(--danger-bg);
      color: var(--danger);
      border: 1px solid var(--danger);
      border-radius: var(--radius, 8px);
      margin: 12px 0 4px;
      font-size: 14px;
      font-weight: 500;
      animation: shakeIn 0.3s ease;
    }
    .error-banner .error-icon {
      font-size: 22px;
      height: 22px;
      width: 22px;
      color: var(--danger);
      flex-shrink: 0;
    }
    @keyframes shakeIn {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-6px); }
      40% { transform: translateX(6px); }
      60% { transform: translateX(-4px); }
      80% { transform: translateX(4px); }
    }

    @media (max-width: 1280px) {
      .modal-payment { width: 480px; }
      .total-amount { font-size: 24px; }
      .payment-total { padding: 12px 16px; }
      .amount-input { font-size: 20px !important; }
    }

    @media (max-height: 768px) {
      .modal-content { padding: 16px; }
      .modal-header { margin-bottom: 14px; }
      .payment-total { padding: 10px 14px; margin-bottom: 14px; }
      .total-amount { font-size: 22px; }
      .payments-list { margin-bottom: 14px; padding: 12px; }
      .method-btn { height: 42px; }
      mat-card-actions { padding: 12px 0 0; }
    }
  `]
})
export class PaymentModalComponent implements AfterViewInit, OnInit {
  @ViewChild('amountInput') amountInput!: ElementRef<HTMLInputElement>;
  @ViewChild('amountInputCard') amountInputCard!: ElementRef<HTMLInputElement>;
  @ViewChild('customerNameInput') customerNameInput!: ElementRef<HTMLInputElement>;
  @ViewChild('adjustmentInput') adjustmentInputRef?: ElementRef<HTMLInputElement>;

  @Input() total = 0;
  @Input() initialMethod: PaymentMethodEnum | null = null;
  @Input() getPaymentLabel!: (method: string) => string;
  @Input() errorMessage: string = '';
  @Input() processing: boolean = false;
  @Input() pixIntegrated = false;

  @Output() paymentsConfirmed = new EventEmitter<PaymentConfirmation>();
  @Output() cancel = new EventEmitter<void>();

  payments: PaymentDTO[] = [];
  selectedMethod: PaymentMethodEnum | null = null;
  currentAmount = 0;
  customerName = '';
  crediarioError = '';
  customerPhone = '';
  customerCpf = '';
  showSuggestions = false;

  existingDebtors: { name: string; phone: string; totalDebt: number }[] = [];
  filteredDebtors: { name: string; phone: string; totalDebt: number }[] = [];
  duplicatePhoneWarning = '';

  readonly bills = [2, 5, 10, 20, 50, 100];
  cashFromBills = false;
  discount = 0;
  surcharge = 0;
  adjustmentOpen = false;
  adjustmentType: 'discount' | 'surcharge' = 'discount';
  adjustmentMode: 'value' | 'percent' = 'value';
  adjustmentValue: number | null = null;
  adjustmentError = '';
  approval: DiscountApproval | null = null;
  private readonly managerApproval = inject(ManagerApprovalService);
  private readonly approvalSettings = inject(ApprovalService).settings;

  constructor(private saleService: SaleService) {}

  availableMethods = [
    { value: 'CASH' as PaymentMethodEnum, label: 'Dinheiro', icon: 'payments' },
    { value: 'CREDIT_CARD' as PaymentMethodEnum, label: 'Crédito', icon: 'credit_card' },
    { value: 'DEBIT_CARD' as PaymentMethodEnum, label: 'Débito', icon: 'credit_card' },
    { value: 'PIX' as PaymentMethodEnum, label: 'PIX', icon: 'pix' },
    { value: 'CREDIARIO' as PaymentMethodEnum, label: 'Crediário', icon: 'account_balance_wallet' },
  ];

  ngOnInit(): void {
    this.loadExistingDebtors();
  }

  ngAfterViewInit(): void {
    if (this.initialMethod) {
      setTimeout(() => this.selectMethod(this.initialMethod!), 50);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'F6' && !this.managerApproval.prompt()) {
      event.preventDefault();
      this.openAdjustment();
    }
  }

  finalTotal(): number {
    return round2(this.total - this.discount + this.surcharge);
  }

  openAdjustment(): void {
    this.adjustmentOpen = true;
    this.adjustmentError = '';
    if (this.surcharge > 0 && this.discount === 0) this.adjustmentType = 'surcharge';
    const current = this.adjustmentType === 'discount' ? this.discount : this.surcharge;
    this.adjustmentMode = 'value';
    this.adjustmentValue = current > 0 ? current : null;
    setTimeout(() => {
      this.adjustmentInputRef?.nativeElement?.focus();
      this.adjustmentInputRef?.nativeElement?.select();
    }, 50);
  }

  async applyAdjustment(): Promise<void> {
    const raw = Number(this.adjustmentValue ?? 0);
    if (!Number.isFinite(raw) || raw < 0) {
      this.adjustmentError = 'Informe um valor válido.';
      return;
    }
    if (this.adjustmentMode === 'percent' && raw > 100) {
      this.adjustmentError = 'O percentual não pode passar de 100%.';
      return;
    }
    const amount = round2(this.adjustmentMode === 'percent' ? (this.total * raw) / 100 : raw);
    if (this.adjustmentType === 'discount' && amount >= this.total) {
      this.adjustmentError = 'O desconto precisa ser menor que o total dos produtos.';
      return;
    }
    if (this.adjustmentType === 'discount') {
      if (!(await this.discountAllowed(amount))) return;
      this.discount = amount;
      this.surcharge = 0;
    } else {
      this.surcharge = amount;
      this.discount = 0;
      this.approval = null;
    }
    this.adjustmentError = '';
    this.adjustmentOpen = false;
    this.refreshSelectedAmount();
  }

  private async discountAllowed(amount: number): Promise<boolean> {
    const total = this.total;
    if (!this.managerApproval.discountNeedsApproval(total, amount)) {
      this.approval = null;
      return true;
    }
    if (this.approval && this.approval.total === total && amount <= this.approval.discount) return true;
    this.approval = null;
    const answer = await this.managerApproval.askDiscount(total, amount, 'O desconto passa do limite do caixa.');
    if (answer.status === 'approved') {
      const { id, managerName } = answer.approval;
      this.approval = { id, total, discount: amount, managerName: managerName ?? 'gerente' };
      return true;
    }
    const limit = this.approvalSettings().discountLimitPercent;
    this.adjustmentError = answer.status === 'offline'
      ? `Sem internet não dá para conferir o PIN do gerente. Sem liberação, o desconto vai até ${limit}%.`
      : `Desconto não liberado. Sem o gerente, ele vai até ${limit}%.`;
    return false;
  }

  clearAdjustment(): void {
    this.approval = null;
    this.discount = 0;
    this.surcharge = 0;
    this.adjustmentValue = null;
    this.adjustmentError = '';
    this.adjustmentOpen = false;
    this.refreshSelectedAmount();
  }

  private refreshSelectedAmount(): void {
    if (this.selectedMethod && !this.cashFromBills) {
      const remaining = this.getRemaining();
      this.currentAmount = remaining > 0 ? round2(remaining) : 0;
    }
  }

  exactCash(): void {
    this.cashFromBills = false;
    this.currentAmount = round2(this.getRemaining());
    this.addPayment();
  }

  addBill(bill: number): void {
    this.currentAmount = round2((this.cashFromBills ? this.currentAmount : 0) + bill);
    this.cashFromBills = true;
  }

  cashChangePreview(): number {
    return Math.max(0, round2(this.currentAmount - this.getRemaining()));
  }

  selectMethod(method: PaymentMethodEnum): void {
    this.crediarioError = '';
    this.cashFromBills = false;
    this.selectedMethod = method;
    const remaining = this.getRemaining();
    this.currentAmount = remaining > 0 ? round2(remaining) : this.finalTotal();

    setTimeout(() => {
      if (method === 'CREDIARIO') {
        this.customerNameInput?.nativeElement?.focus();
      } else if (method === 'CASH') {
        this.amountInput?.nativeElement?.focus();
        this.amountInput?.nativeElement?.select();
      } else {
        this.amountInputCard?.nativeElement?.focus();
        this.amountInputCard?.nativeElement?.select();
      }
    }, 100);
  }

  loadExistingDebtors(): void {
    this.saleService.listDebtors().subscribe({
      next: (sales: SaleDTO[]) => {
        const grouped = new Map<string, { name: string; phone: string; totalDebt: number }>();
        for (const sale of sales) {
          const key = (sale.customerName || 'Desconhecido') + '|' + (sale.customerPhone || '');
          if (!grouped.has(key)) {
            grouped.set(key, {
              name: sale.customerName || 'Desconhecido',
              phone: sale.customerPhone || '',
              totalDebt: 0
            });
          }
          grouped.get(key)!.totalDebt += sale.totalAmount || 0;
        }
        this.existingDebtors = Array.from(grouped.values());
      }
    });
  }

  onCustomerNameChange(value: string): void {
    this.checkDuplicatePhone();
    if (!value || value.trim().length < 2) {
      this.filteredDebtors = [];
      this.showSuggestions = false;
      return;
    }
    const term = value.trim().toLowerCase();
    this.filteredDebtors = this.existingDebtors.filter(d =>
      d.name.toLowerCase().includes(term) ||
      d.phone.includes(term)
    );
    this.showSuggestions = this.filteredDebtors.length > 0;
  }

  selectDebtor(debtor: { name: string; phone: string; totalDebt: number }): void {
    this.customerName = debtor.name;
    this.customerPhone = debtor.phone;
    this.showSuggestions = false;
    this.filteredDebtors = [];
  }

  onPhoneChange(value: string): void {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 2) {
      this.customerPhone = digits.length > 0 ? '(' + digits : '';
    } else if (digits.length <= 7) {
      this.customerPhone = '(' + digits.substring(0, 2) + ') ' + digits.substring(2);
    } else if (digits.length <= 11) {
      this.customerPhone = '(' + digits.substring(0, 2) + ') ' + digits.substring(2, 7) + '-' + digits.substring(7);
    } else {
      this.customerPhone = '(' + digits.substring(0, 2) + ') ' + digits.substring(2, 7) + '-' + digits.substring(7, 11);
    }
    this.checkDuplicatePhone();
  }

  private checkDuplicatePhone(): void {
    this.duplicatePhoneWarning = '';
    const phoneDigits = this.customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) return;

    const match = this.existingDebtors.find(d => {
      const existingDigits = d.phone.replace(/\D/g, '');
      return existingDigits === phoneDigits;
    });

    if (match) {
      const currentName = this.customerName.trim().toLowerCase();
      const matchName = match.name.trim().toLowerCase();
      if (currentName && matchName !== currentName) {
        this.duplicatePhoneWarning = `Este telefone já está cadastrado para "${match.name}" com dívida de R$ ${this.formatMoney(match.totalDebt)}. Verifique se é o mesmo cliente.`;
      } else {
        this.duplicatePhoneWarning = `Cliente "${match.name}" já possui dívida de R$ ${this.formatMoney(match.totalDebt)} neste telefone.`;
      }
    }
  }

  isPhoneValid(): boolean {
    if (!this.customerPhone || !this.customerPhone.trim()) return true;
    const digits = this.customerPhone.replace(/\D/g, '');
    return digits.length === 10 || digits.length === 11;
  }

  addPayment(): void {
    if (!this.selectedMethod || this.currentAmount <= 0) return;

    if (this.selectedMethod === 'CREDIARIO' && (!this.customerName.trim() || !this.customerPhone.trim())) {
      this.crediarioError = 'Informe o nome e o telefone do cliente para vender no crediário.';
      return;
    }

    if (this.selectedMethod === 'CREDIARIO' && !this.isPhoneValid()) {
      this.crediarioError = 'Telefone inválido. Use o formato (00) 00000-0000.';
      return;
    }
    this.crediarioError = '';

    this.payments.push({
      method: this.selectedMethod,
      amount: parseFloat(this.currentAmount.toFixed(2))
    });

    this.selectedMethod = null;
    this.currentAmount = 0;
    this.cashFromBills = false;
  }

  onCpfChange(value: string): void {
    this.customerCpf = formatDocument(value);
  }

  isCpfValid(): boolean {
    return isValidDocument(this.customerCpf);
  }

  removePayment(index: number): void {
    this.payments.splice(index, 1);
  }

  hasPix(): boolean {
    return this.payments.some(p => p.method === 'PIX');
  }

  getTotalPaid(): number {
    return this.payments.reduce((sum, p) => sum + p.amount, 0);
  }

  getRemaining(): number {
    return Math.max(0, round2(this.finalTotal() - this.getTotalPaid()));
  }

  getTotalChange(): number {
    return Math.max(0, round2(this.getTotalPaid() - this.finalTotal()));
  }

  async confirmAll(): Promise<void> {
    if (this.payments.length === 0 || this.getRemaining() > 0.001) return;
    if (this.customerCpf && !this.isCpfValid()) return;
    if (this.discount > 0 && !(await this.discountAllowed(this.discount))) {
      this.adjustmentOpen = true;
      return;
    }
    const cpfDigits = cleanDocument(this.customerCpf);
    const hasCrediario = this.payments.some(p => p.method === 'CREDIARIO');
    const confirmation: PaymentConfirmation = {
      payments: [...this.payments],
      discount: this.discount,
      surcharge: this.surcharge,
      ...(this.approval ? { approvalId: this.approval.id } : {}),
      ...(hasCrediario && this.customerName.trim() ? { customerName: this.customerName.trim() } : {}),
      ...(hasCrediario && this.customerPhone.trim() ? { customerPhone: this.customerPhone.trim() } : {}),
      ...(cpfDigits ? { customerCpf: cpfDigits } : {})
    };
    this.paymentsConfirmed.emit(confirmation);
  }

  getMethodIcon(method: PaymentMethodEnum): string {
    const icons: Record<string, string> = {
      'CASH': 'payments',
      'CREDIT_CARD': 'credit_card',
      'DEBIT_CARD': 'credit_card',
      'PIX': 'pix',
      'CREDIARIO': 'account_balance_wallet'
    };
    return icons[method] || 'payment';
  }

  private formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
