import { DestroyRef, Directive, ElementRef, OnInit, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgModel } from '@angular/forms';

@Directive({
  selector: 'input[appTwoDecimals]',
  host: { '(blur)': 'format()' },
})
export class TwoDecimalsDirective implements OnInit {
  readonly enabled = input.required<boolean>({ alias: 'appTwoDecimals' });

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly model = inject(NgModel, { self: true });
  private readonly destroyRef = inject(DestroyRef);
  private typing = false;

  ngOnInit(): void {
    const markTyping = () => (this.typing = true);
    this.element.addEventListener('input', markTyping, { capture: true });
    this.destroyRef.onDestroy(() => this.element.removeEventListener('input', markTyping, { capture: true }));
    this.model.control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (!this.typing) this.format();
      this.typing = false;
    });
  }

  format(): void {
    const value = this.element.valueAsNumber;
    if (this.enabled() && Number.isFinite(value)) this.element.value = value.toFixed(2);
  }
}
