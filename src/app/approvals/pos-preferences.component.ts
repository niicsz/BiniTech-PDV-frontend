import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PosSettingsService } from '../pos/pos-settings.service';
import { TouchModeService } from '../pos/touch/touch-mode.service';
import { MAX_SERVICE_FEE, METHOD_INFO, MethodRow, ReceiptPrint, editorRows, feePercent, moveRow, rowsToSettings } from '../pos/pos-settings';

@Component({
  selector: 'app-pos-preferences',
  imports: [FormsModule, CdkDropList, CdkDrag, CdkDragHandle, MatButtonModule, MatIconModule, MatSlideToggleModule, MatSnackBarModule],
  template: `
    <section class="card">
      <h2>Preferências do caixa</h2>

      <h3>Neste computador</h3>
      <mat-slide-toggle [checked]="touch.on()" (change)="touch.set($event.checked)">Modo toque no caixa</mat-slide-toggle>
      <p class="hint">Mostra os produtos em botões grandes, por categoria, e um teclado numérico na tela. Vale na hora e só para este aparelho.</p>

      <fieldset>
        <legend>Comprovante ao finalizar a venda</legend>
        @for (option of receiptOptions; track option.value) {
          <label class="option">
            <input type="radio" name="receiptPrint" [value]="option.value" [ngModel]="receiptPrint()" (ngModelChange)="receiptPrint.set($event)" />
            <span><strong>{{ option.label }}</strong> {{ option.hint }}</span>
          </label>
        }
      </fieldset>

      <h3>Taxa de serviço</h3>
      <label class="fee">
        <input type="number" name="serviceFee" min="0" [max]="maxFee" step="0.5" inputmode="decimal"
               [ngModel]="serviceFee()" (ngModelChange)="serviceFee.set($event)" aria-label="Taxa de serviço em percentual" />
        <span>% sobre os produtos</span>
      </label>
      <p class="hint">Para bar e lanchonete. O pagamento já vem com a taxa, e o caixa tira com um clique quando o cliente não quer pagar. Deixe 0 para não usar.</p>

      <h3>Formas de pagamento no caixa</h3>
      <p class="hint">Arraste ou use as setas para mudar a ordem dos botões. Desligue as que a loja não usa. A tecla de cada forma não muda.</p>
      <ol cdkDropList (cdkDropListDropped)="drop($event)" class="methods">
        @for (row of rows(); track row.method; let i = $index) {
          <li cdkDrag [class.off]="!row.on">
            <mat-icon cdkDragHandle class="handle" aria-hidden="true">drag_indicator</mat-icon>
            <mat-icon aria-hidden="true">{{ info[row.method].icon }}</mat-icon>
            <span class="name">{{ info[row.method].label }} <kbd>{{ info[row.method].key }}</kbd></span>
            <button mat-icon-button type="button" (click)="move(i, -1)" [disabled]="i === 0" [attr.aria-label]="'Subir ' + info[row.method].label">
              <mat-icon>arrow_upward</mat-icon>
            </button>
            <button mat-icon-button type="button" (click)="move(i, 1)" [disabled]="i === rows().length - 1" [attr.aria-label]="'Descer ' + info[row.method].label">
              <mat-icon>arrow_downward</mat-icon>
            </button>
            <mat-slide-toggle [checked]="row.on" (change)="toggle(i, $event.checked)" [aria-label]="'Mostrar ' + info[row.method].label"></mat-slide-toggle>
          </li>
        }
      </ol>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <div class="row">
        <button mat-flat-button color="primary" type="button" (click)="save()" [disabled]="saving()">{{ saving() ? 'Salvando...' : 'Salvar preferências' }}</button>
      </div>
    </section>
  `,
  styles: [`
    h3 { font-size:15px; margin:18px 0 4px; }
    fieldset { margin:0; padding:0; border:0; display:flex; flex-direction:column; gap:8px; }
    legend { font-weight:600; margin-bottom:6px; }
    .option { display:flex; gap:10px; align-items:flex-start; font-size:14px; cursor:pointer; }
    .option input { margin-top:3px; }
    .methods { list-style:none; margin:8px 0 0; padding:0; display:flex; flex-direction:column; gap:6px; }
    .methods li { display:flex; align-items:center; gap:8px; padding:4px 8px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); }
    .methods li.off .name { color:var(--text-tertiary); text-decoration:line-through; }
    .methods .handle { cursor:grab; color:var(--text-tertiary); }
    .methods .name { flex:1; display:flex; align-items:center; gap:8px; font-weight:600; }
    kbd { font-family:var(--font-mono); font-size:11px; padding:1px 5px; border:1px solid var(--border); border-radius:4px; font-weight:500; }
    .cdk-drag-preview { box-shadow:0 6px 18px rgba(0,0,0,.2); }
    .cdk-drag-placeholder { opacity:.3; }
    .row { margin-top:14px; }
    .fee { display:flex; align-items:center; gap:8px; font-size:14px; }
    .fee input { width:90px; min-height:40px; padding:0 10px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; text-align:right; }
  `],
})
export class PosPreferencesComponent implements OnInit {
  private readonly service = inject(PosSettingsService);
  private readonly snackBar = inject(MatSnackBar);

  readonly touch = inject(TouchModeService);
  readonly info = METHOD_INFO;
  readonly receiptOptions: { value: ReceiptPrint; label: string; hint: string }[] = [
    { value: 'ASK', label: 'Perguntar', hint: 'O caixa mostra a pergunta, com S para imprimir e N para seguir.' },
    { value: 'ALWAYS', label: 'Sempre imprimir', hint: 'Imprime sozinho assim que a venda termina.' },
    { value: 'NEVER', label: 'Nunca imprimir', hint: 'Não pergunta. O botão Imprimir continua lá para quando o cliente pedir.' },
  ];
  readonly receiptPrint = signal<ReceiptPrint>('ASK');
  readonly serviceFee = signal<number | null>(0);
  readonly maxFee = MAX_SERVICE_FEE;
  readonly rows = signal<MethodRow[]>([]);
  readonly saving = signal(false);
  readonly error = signal('');

  constructor() {
    effect(() => {
      const settings = this.service.settings();
      if (this.saving()) return;
      this.receiptPrint.set(settings.receiptPrint);
      this.serviceFee.set(settings.serviceFeePercent);
      this.rows.set(editorRows(settings));
    });
  }

  ngOnInit(): void {
    this.service.load();
  }

  drop(event: CdkDragDrop<MethodRow[]>): void {
    const next = [...this.rows()];
    moveItemInArray(next, event.previousIndex, event.currentIndex);
    this.rows.set(next);
  }

  move(index: number, delta: number): void {
    this.rows.set(moveRow(this.rows(), index, delta));
  }

  toggle(index: number, on: boolean): void {
    this.rows.set(this.rows().map((row, i) => (i === index ? { ...row, on } : row)));
  }

  save(): void {
    const fee = Number(this.serviceFee() ?? 0);
    if (!Number.isFinite(fee) || fee < 0 || fee > MAX_SERVICE_FEE) {
      this.error.set(`A taxa de serviço precisa ficar entre 0% e ${MAX_SERVICE_FEE}%.`);
      return;
    }
    const settings = rowsToSettings(this.rows(), this.receiptPrint(), feePercent(fee));
    if (settings.paymentMethods.length === 0) {
      this.error.set('Deixe pelo menos uma forma de pagamento ligada.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    this.service.save(settings).subscribe({
      next: () => {
        this.saving.set(false);
        this.snackBar.open('Preferências do caixa salvas.', 'OK', { duration: 2500 });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message || 'Não foi possível salvar as preferências.');
      },
    });
  }
}
