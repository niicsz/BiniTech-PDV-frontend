import { Component, computed, effect, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { KeypadKey, pressMoney, pressQuantity } from './touch-rules';

@Component({
  selector: 'app-numeric-keypad',
  imports: [MatIconModule],
  template: `
    <div class="keypad" role="group" aria-label="Teclado numérico">
      @for (key of digits; track key) {
        <button type="button" (click)="press(key)">{{ key }}</button>
      }
      <button type="button" [disabled]="extra() === null" (click)="press(extra() ?? 'clear')">{{ extra() ?? '' }}</button>
      <button type="button" (click)="press('0')">0</button>
      <button type="button" aria-label="Apagar o último número" (click)="press('back')"><mat-icon aria-hidden="true">backspace</mat-icon></button>
      <button type="button" class="wide" (click)="press('clear')">Limpar</button>
    </div>
  `,
  styles: [`
    .keypad { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin:4px 0 14px; }
    button { min-height:56px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; font-size:22px; font-weight:700; cursor:pointer; touch-action:manipulation; }
    button:active { background:var(--surface-elevated, var(--border-light)); }
    button:disabled { opacity:.35; cursor:default; }
    .wide { grid-column:1 / -1; min-height:46px; font-size:15px; }
  `],
})
export class NumericKeypadComponent {
  readonly mode = input.required<'money' | 'units' | 'weight'>();
  readonly value = input.required<number | string | null>();
  readonly field = input<unknown>(null);
  readonly money = output<number>();
  readonly quantity = output<string>();

  readonly digits: KeypadKey[] = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];
  readonly extra = computed<KeypadKey | null>(() => {
    if (this.mode() === 'money') return '00';
    return this.mode() === 'weight' ? ',' : null;
  });
  private readonly fresh = signal(true);

  constructor() {
    effect(() => {
      this.field();
      this.fresh.set(true);
    });
  }

  press(key: KeypadKey): void {
    const fresh = this.fresh();
    this.fresh.set(false);
    if (this.mode() === 'money') this.money.emit(pressMoney(Number(this.value() ?? 0), key, fresh));
    else this.quantity.emit(pressQuantity(String(this.value() ?? ''), key, fresh, this.mode() === 'weight'));
  }
}
