import { AfterViewInit, Component, DestroyRef, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { CustomerFormComponent } from './customer-form.component';
import { CustomerAccount, CustomerService, CustomerSummary, customerErrorMessage } from './customer.service';

@Component({
  selector: 'app-customer-picker',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, CustomerFormComponent],
  template: `
    <div class="overlay">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="customer-picker-title">
        <header>
          <mat-icon aria-hidden="true">person_search</mat-icon>
          <h3 id="customer-picker-title">{{ adding() ? 'Novo cliente' : 'Identificar cliente' }}</h3>
          <button mat-icon-button type="button" aria-label="Fechar" (click)="closed.emit()"><mat-icon>close</mat-icon></button>
        </header>
        @if (adding()) {
          <app-customer-form [typed]="term()" (saved)="picked.emit($event)" (cancelled)="backToSearch()" />
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Nome, telefone ou CPF</mat-label>
            <input matInput #searchInput name="customerSearch" autocomplete="off" maxlength="120" [ngModel]="term()"
                   (ngModelChange)="onTerm($event)" (keydown.enter)="pickHighlighted($event)"
                   (keydown.arrowdown)="move(1, $event)" (keydown.arrowup)="move(-1, $event)" />
          </mat-form-field>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <ul aria-label="Clientes encontrados">
            @for (customer of results(); track customer.id; let i = $index) {
              <li>
                <button type="button" class="result" [class.on]="i === highlighted()" [disabled]="opening()" (click)="pick(customer)">
                  <strong>{{ customer.name }}</strong>
                  <span>{{ customer.phone || 'sem telefone' }}</span>
                </button>
              </li>
            }
          </ul>
          @if (searched() && results().length === 0 && !error()) { <p class="hint">Ninguém encontrado com "{{ term().trim() }}".</p> }
          <footer>
            <button mat-stroked-button type="button" (click)="adding.set(true)"><mat-icon>person_add</mat-icon> Cadastrar novo</button>
          </footer>
        }
      </section>
    </div>
  `,
  styles: [`
    .overlay { position:fixed; inset:0; z-index:1100; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.6); }
    .dialog { width:min(520px, 100%); max-height:calc(100dvh - 32px); overflow-y:auto; padding:22px; border-radius:var(--radius-md);
      background:var(--surface); color:var(--text); display:flex; flex-direction:column; gap:10px; }
    header { display:flex; align-items:center; gap:10px; }
    header mat-icon:first-child { color:var(--primary); }
    h3 { flex:1; margin:0; font-size:18px; font-weight:700; }
    ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:6px; }
    .result { width:100%; display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 14px; border:1px solid var(--border);
      border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; text-align:left; cursor:pointer; overflow-wrap:anywhere; }
    .result span { flex-shrink:0; font-size:13px; color:var(--text-secondary); }
    .result.on, .result:hover, .result:focus-visible { border-color:var(--primary); outline:none; }
    .hint { margin:0; color:var(--text-secondary); font-size:14px; }
    .error { margin:0; color:var(--danger); font-weight:600; font-size:13.5px; }
    footer { display:flex; justify-content:flex-end; }
  `],
  host: { '(window:keydown.escape)': 'escape($event)' },
})
export class CustomerPickerComponent implements AfterViewInit {
  private readonly customers = inject(CustomerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly terms = new Subject<string>();

  readonly picked = output<CustomerAccount>();
  readonly closed = output<void>();
  readonly term = signal('');
  readonly results = signal<CustomerSummary[]>([]);
  readonly highlighted = signal(0);
  readonly searched = signal(false);
  readonly adding = signal(false);
  readonly opening = signal(false);
  readonly error = signal('');

  constructor() {
    this.terms
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap(term =>
          term.length < 2
            ? of(null)
            : this.customers.search(term).pipe(
                catchError(err => {
                  this.error.set(customerErrorMessage(err, 'Não foi possível buscar os clientes.'));
                  return of(null);
                }),
              ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(found => {
        this.results.set(found ?? []);
        this.searched.set(found !== null);
        this.highlighted.set(0);
      });
  }

  ngAfterViewInit(): void {
    this.searchInput()?.nativeElement.focus();
  }

  onTerm(value: string): void {
    this.term.set(value);
    this.error.set('');
    this.terms.next(value.trim());
  }

  move(step: number, event: Event): void {
    event.preventDefault();
    const last = this.results().length - 1;
    this.highlighted.set(Math.min(Math.max(this.highlighted() + step, 0), Math.max(last, 0)));
  }

  pickHighlighted(event: Event): void {
    event.preventDefault();
    const customer = this.results()[this.highlighted()];
    if (customer) this.pick(customer);
  }

  pick(customer: CustomerSummary): void {
    if (this.opening()) return;
    this.opening.set(true);
    this.customers.get(customer.id).subscribe({
      next: account => this.picked.emit(account),
      error: err => {
        this.opening.set(false);
        this.error.set(customerErrorMessage(err, 'Não foi possível abrir o cliente.'));
      },
    });
  }

  backToSearch(): void {
    this.adding.set(false);
    setTimeout(() => this.searchInput()?.nativeElement.focus());
  }

  escape(event: Event): void {
    event.preventDefault();
    if (this.adding()) this.backToSearch();
    else this.closed.emit();
  }
}
