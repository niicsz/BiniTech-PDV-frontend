import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { cleanDocument, formatDocument, isValidDocument } from '../shared/utils/documento';
import { formatPhoneInput, isCompletePhone } from './customer-rules';
import { CustomerAccount, CustomerService, customerErrorMessage } from './customer.service';

@Component({
  selector: 'app-customer-form',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <form (ngSubmit)="save()">
      <mat-form-field appearance="outline" class="wide">
        <mat-label>Nome</mat-label>
        <input matInput name="customerName" [(ngModel)]="name" maxlength="120" required autocomplete="off" />
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>Telefone</mat-label>
        <input matInput name="customerPhone" type="tel" [ngModel]="phone" (ngModelChange)="phone = mask($event)" maxlength="15"
               autocomplete="off" placeholder="(00) 00000-0000" />
        <mat-hint>Necessário para vender no fiado</mat-hint>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>CPF ou CNPJ (opcional)</mat-label>
        <input matInput name="customerDocument" [ngModel]="document" (ngModelChange)="document = formatDoc($event)" maxlength="18"
               autocapitalize="characters" autocomplete="off" />
      </mat-form-field>
      <mat-form-field appearance="outline" class="wide">
        <mat-label>Observação (opcional)</mat-label>
        <input matInput name="customerNotes" [(ngModel)]="notes" maxlength="300" autocomplete="off" />
      </mat-form-field>
      @if (error()) { <p class="error wide" role="alert">{{ error() }}</p> }
      <div class="actions wide">
        <button mat-stroked-button type="button" (click)="cancelled.emit()">Cancelar</button>
        <button mat-flat-button color="primary" type="submit" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar cliente' }}</button>
      </div>
    </form>
  `,
  styles: [`
    form { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px 12px; }
    .wide { grid-column:1 / -1; }
    .error { margin:0; color:var(--danger); font-weight:600; font-size:13.5px; }
    .actions { display:flex; justify-content:flex-end; gap:8px; }
  `],
})
export class CustomerFormComponent implements OnInit {
  private readonly customers = inject(CustomerService);

  readonly customer = input<CustomerAccount | null>(null);
  readonly typed = input('');
  readonly saved = output<CustomerAccount>();
  readonly cancelled = output<void>();
  readonly saving = signal(false);
  readonly error = signal('');
  readonly mask = formatPhoneInput;
  readonly formatDoc = formatDocument;

  name = '';
  phone = '';
  document = '';
  notes = '';

  ngOnInit(): void {
    const customer = this.customer();
    if (customer) {
      this.name = customer.name;
      this.phone = customer.phone ?? '';
      this.document = formatDocument(customer.document);
      this.notes = customer.notes ?? '';
      return;
    }
    const typed = this.typed().trim();
    if (/[a-zA-ZÀ-ÿ]/.test(typed)) this.name = typed;
    else this.phone = formatPhoneInput(typed);
  }

  save(): void {
    const problem = this.problem();
    this.error.set(problem);
    if (problem || this.saving()) return;
    this.saving.set(true);
    const draft = {
      name: this.name.trim(),
      phone: this.phone || null,
      document: cleanDocument(this.document) || null,
      notes: this.notes.trim() || null,
    };
    this.customers.save(draft, this.customer()?.id).subscribe({
      next: account => {
        this.saving.set(false);
        this.saved.emit(account);
      },
      error: err => {
        this.saving.set(false);
        this.error.set(customerErrorMessage(err, 'Não foi possível salvar o cliente.'));
      },
    });
  }

  private problem(): string {
    if (this.name.trim().length < 2) return 'Escreva o nome do cliente.';
    if (this.phone && !isCompletePhone(this.phone)) return 'Telefone inválido. Use o formato (00) 00000-0000.';
    if (this.document && !isValidDocument(this.document)) return 'CPF ou CNPJ inválido.';
    return '';
  }
}
