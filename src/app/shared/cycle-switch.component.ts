import { Component, EventEmitter, Input, Output } from '@angular/core';
import { BillingCycle, FREE_MONTHS } from '../core/plans';

@Component({
  selector: 'app-cycle-switch',
  standalone: true,
  template: `
    <div class="switch" role="radiogroup" [attr.aria-label]="label">
      <button type="button" role="radio" [attr.aria-checked]="cycle === 'MONTHLY'" [class.on]="cycle === 'MONTHLY'"
              [disabled]="disabled" (click)="pick('MONTHLY')">Mensal</button>
      <button type="button" role="radio" [attr.aria-checked]="cycle === 'YEARLY'" [class.on]="cycle === 'YEARLY'"
              [disabled]="disabled" (click)="pick('YEARLY')">
        Anual <span class="save">{{ freeMonths }} meses grátis</span>
      </button>
    </div>
  `,
  styles: [`
    :host { display:inline-flex; }
    .switch { display:inline-flex; gap:4px; padding:4px; border:2px solid var(--text); border-radius:100px;
      background:var(--surface); box-shadow:4px 4px 0 var(--shadow-hard-color, rgba(36,26,18,.35)); }
    button { border:none; background:transparent; color:var(--text); font:inherit; font-weight:700; font-size:14.5px;
      padding:8px 18px; border-radius:100px; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
    button.on { background:var(--text); color:var(--surface); }
    button:focus-visible { outline:3px solid var(--primary); outline-offset:2px; }
    button:disabled { cursor:default; }
    button:disabled:not(.on) { opacity:.55; }
    .save { font-family:var(--font-mono, monospace); font-size:10.5px; font-weight:700; text-transform:uppercase;
      letter-spacing:.4px; background:var(--primary); color:#fff; border-radius:100px; padding:3px 8px; }
  `],
})
export class CycleSwitchComponent {
  @Input() cycle: BillingCycle = 'MONTHLY';
  @Input() freeMonths = FREE_MONTHS;
  @Input() disabled = false;
  @Input() label = 'Forma de cobrança';
  @Output() picked = new EventEmitter<BillingCycle>();

  pick(cycle: BillingCycle): void {
    if (cycle !== this.cycle && !this.disabled) {
      this.picked.emit(cycle);
    }
  }
}
