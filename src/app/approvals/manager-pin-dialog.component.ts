import { AfterViewInit, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { isConnectionFailure } from '../pos/services/offline-sale-queue.service';
import { ApprovalService } from './approval.service';
import { ApprovalPrompt } from './manager-approval.service';

const PIN_LENGTH = 6;

@Component({
  selector: 'app-manager-pin-dialog',
  imports: [CurrencyPipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <div class="overlay">
      <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="manager-pin-title" (ngSubmit)="confirm()">
        <header>
          <mat-icon>admin_panel_settings</mat-icon>
          <h3 id="manager-pin-title">{{ prompt().title }}</h3>
        </header>
        <p class="what">{{ prompt().description }}</p>
        @if (prompt().action === 'DISCOUNT') {
          <p class="amount">{{ prompt().discount | currency: 'BRL' }} <small>de {{ prompt().total | currency: 'BRL' }}</small></p>
        } @else if (prompt().action === 'CREDIT') {
          <p class="amount">{{ prompt().total | currency: 'BRL' }}</p>
        }
        @if (managers().length === 0) {
          <p class="error" role="alert">Nenhum gerente com PIN nesta loja. O administrador cadastra em Usuários, Liberações do caixa.</p>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Gerente</mat-label>
            <mat-select [ngModel]="managerId()" (ngModelChange)="chosen.set($event)" name="manager">
              @for (manager of managers(); track manager.id) {
                <mat-option [value]="manager.id">{{ manager.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>PIN do gerente</mat-label>
            <input matInput #pinInput class="pin" type="text" inputmode="numeric" name="liberacao" autocomplete="off"
                   maxlength="6" [ngModel]="pin()" (ngModelChange)="onPin($event)" [disabled]="busy()" />
            <mat-hint>6 números</mat-hint>
          </mat-form-field>
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <footer>
          <button mat-stroked-button type="button" (click)="cancel()">Cancelar (Esc)</button>
          <button mat-flat-button color="primary" type="submit" [disabled]="busy() || pin().length !== 6 || !managerId()">
            {{ busy() ? 'Conferindo...' : 'Liberar' }}
          </button>
        </footer>
      </form>
    </div>
  `,
  styles: [`
    .overlay { position:fixed; inset:0; z-index:1200; display:flex; align-items:center; justify-content:center; background:rgba(0,0,0,.6); backdrop-filter:blur(4px); }
    .dialog { width:min(400px, calc(100vw - 32px)); max-height:calc(100vh - 32px); overflow-y:auto; padding:24px; border-radius:var(--radius-md); background:var(--surface); color:var(--text); display:flex; flex-direction:column; gap:10px; }
    header { display:flex; align-items:center; gap:10px; }
    header mat-icon { color:var(--primary); }
    h3 { margin:0; font-size:18px; font-weight:700; }
    .what { margin:0; font-size:14px; color:var(--text-secondary); overflow-wrap:anywhere; }
    .amount { margin:0; font-size:24px; font-weight:700; font-family:var(--font-mono); }
    .amount small { font-size:14px; font-weight:500; color:var(--text-secondary); }
    .pin { -webkit-text-security:disc; letter-spacing:8px; font-size:20px; }
    .error { margin:0; color:var(--danger); font-size:13.5px; font-weight:600; }
    footer { display:flex; justify-content:flex-end; gap:8px; margin-top:6px; }
  `],
  host: { '(window:keydown.escape)': 'cancel($event)' }
})
export class ManagerPinDialogComponent implements AfterViewInit {
  private readonly approvals = inject(ApprovalService);
  private readonly pinInput = viewChild<ElementRef<HTMLInputElement>>('pinInput');

  readonly prompt = input.required<ApprovalPrompt>();
  readonly managers = computed(() => this.approvals.settings().managers);
  readonly chosen = signal<string | null>(null);
  readonly managerId = computed(() => this.chosen() ?? this.managers()[0]?.id ?? null);
  readonly pin = signal('');
  readonly busy = signal(false);
  readonly error = signal('');

  ngAfterViewInit(): void {
    this.focusPin();
  }

  onPin(value: string): void {
    const digits = value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    this.pin.set(digits);
    const field = this.pinInput()?.nativeElement;
    if (field && field.value !== digits) field.value = digits;
  }

  cancel(event?: Event): void {
    event?.preventDefault();
    this.prompt().answer({ status: 'cancelled' });
  }

  confirm(): void {
    const managerId = this.managerId();
    if (!managerId || this.pin().length !== PIN_LENGTH || this.busy()) return;
    const { action, description, total, discount, customerName, saleId, answer } = this.prompt();
    this.busy.set(true);
    this.error.set('');
    this.approvals.approve({ action, managerId, pin: this.pin(), total, discount, description, customerName, saleId }).subscribe({
      next: approval => answer({ status: 'approved', approval }),
      error: err => {
        this.busy.set(false);
        this.pin.set('');
        if (isConnectionFailure(err)) {
          answer({ status: 'offline' });
          return;
        }
        this.error.set(err.error?.message || 'Não foi possível conferir o PIN.');
        this.focusPin();
      }
    });
  }

  private focusPin(): void {
    setTimeout(() => this.pinInput()?.nativeElement.focus(), 60);
  }
}
