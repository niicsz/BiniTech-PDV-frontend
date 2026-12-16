import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../auth/services/auth.service';
import { AnalyticsService } from '../core/analytics.service';
import { storeErrorMessage } from './store-errors';
import { Store, isOpen, situationLabel } from './store-summary';
import { StoreService } from './store.service';

@Component({
  selector: 'app-store-chooser',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="shell">
      <section class="card">
        <h1>Qual loja você quer abrir?</h1>
        <p class="hint">Vendas, estoque e caixa ficam na loja que você escolher. Dá para trocar depois em Lojas.</p>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <ul>
          @for (store of storeService.stores(); track store.id) {
            <li>
              <button type="button" class="store" [disabled]="opening()" (click)="choose(store)">
                <mat-icon aria-hidden="true">storefront</mat-icon>
                <span>
                  <strong>{{ store.name }}</strong>
                  <small [class.warn]="!open(store)">{{ label(store) }}</small>
                </span>
                <mat-icon aria-hidden="true">chevron_right</mat-icon>
              </button>
            </li>
          }
        </ul>
        <button mat-button type="button" [disabled]="opening()" (click)="auth.logout()">Sair</button>
      </section>
    </div>
  `,
  styles: [`
    .shell { min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:24px 16px; background:var(--bg); }
    .card { width:100%; max-width:460px; background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px; }
    h1 { font-family:var(--font-display); font-size:24px; margin:0; color:var(--text); }
    .hint { color:var(--text-secondary); font-size:14px; margin:6px 0 18px; }
    .error { color:var(--danger); font-weight:600; margin:0 0 14px; }
    ul { list-style:none; margin:0 0 14px; padding:0; display:flex; flex-direction:column; gap:10px; }
    .store { width:100%; min-height:64px; display:flex; align-items:center; gap:14px; padding:12px 14px; border:1.5px solid var(--border);
      border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; text-align:left; cursor:pointer; }
    .store:hover:not(:disabled), .store:focus-visible { border-color:var(--primary); outline:none; }
    .store:disabled { opacity:.6; cursor:default; }
    .store span { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; overflow-wrap:anywhere; }
    .store small { color:var(--text-secondary); }
    .store small.warn { color:var(--danger); font-weight:600; }
  `],
})
export class StoreChooserComponent implements OnInit {
  readonly storeService = inject(StoreService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  readonly opening = signal(false);
  readonly error = signal('');
  readonly label = situationLabel;
  readonly open = isOpen;

  ngOnInit(): void {
    this.storeService.ensureLoaded().subscribe({
      next: stores => {
        if (stores.length < 2) this.router.navigate(['/pdv']);
      },
      error: () => this.router.navigate(['/pdv']),
    });
  }

  choose(store: Store): void {
    if (store.current) {
      this.router.navigate([isOpen(store) ? '/pdv' : '/billing']);
      return;
    }
    this.opening.set(true);
    this.error.set('');
    this.analytics.track('store_switched', { source: 'login' });
    this.storeService.open(store).subscribe({
      error: err => {
        this.opening.set(false);
        this.error.set(storeErrorMessage(err, 'Não foi possível abrir a loja. Tente de novo.'));
      },
    });
  }
}
