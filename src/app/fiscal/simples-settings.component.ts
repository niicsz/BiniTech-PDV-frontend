import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FiscalService, SIMPLES_ACTIVITIES, SimplesSettings } from './fiscal.service';
import { DEFAULT_SIMPLES, currentPeriod, simplesValidationError } from './simples-rules';

@Component({
  selector: 'app-simples-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  template: `
    <form class="card" (ngSubmit)="save()">
      <h2>5. IBS e CBS no Simples Nacional</h2>
      <p class="hint">
        A partir de janeiro de 2027, a NFC-e do Simples leva o IBS e a CBS de cada item, calculados pela
        calculadora oficial da Receita com as alíquotas efetivas do PGDAS-D da loja. Sem as alíquotas, a nota
        continua saindo normalmente, só sem esses valores.
      </p>

      <div *ngIf="loading()" class="loading"><mat-spinner diameter="28"></mat-spinner></div>

      <ng-container *ngIf="!loading()">
        <div class="grid">
          <mat-form-field appearance="outline" class="wide">
            <mat-label>Atividade no Simples (cAtivSN)</mat-label>
            <mat-select [(ngModel)]="form.activity" name="simplesActivity">
              <mat-option *ngFor="let activity of activities" [value]="activity.value">{{ activity.label }}</mat-option>
            </mat-select>
            <mat-hint>Padrão dos produtos da loja.</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Classificação tributária (cClassTrib)</mat-label>
            <input matInput [(ngModel)]="form.classTrib" name="simplesClassTrib" maxlength="6" inputmode="numeric" required />
            <mat-hint>000001 = tributação integral.</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Alíquota efetiva do IBS (%)</mat-label>
            <input matInput type="number" min="0" max="100" step="0.0001" [(ngModel)]="form.ibsRate" name="simplesIbsRate" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Alíquota efetiva da CBS (%)</mat-label>
            <input matInput type="number" min="0" max="100" step="0.0001" [(ngModel)]="form.cbsRate" name="simplesCbsRate" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Mês das alíquotas</mat-label>
            <input matInput type="month" [(ngModel)]="form.ratesPeriod" name="simplesRatesPeriod" />
            <mat-hint>Mês de apuração do PGDAS-D.</mat-hint>
          </mat-form-field>
        </div>

        <p class="notice" *ngIf="notice() as text">
          <mat-icon>info</mat-icon>
          <span>{{ text }}</span>
        </p>

        <div class="actions">
          <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
            <mat-spinner *ngIf="saving()" diameter="18"></mat-spinner>
            Salvar IBS e CBS
          </button>
        </div>
      </ng-container>
    </form>
  `,
  styles: [`
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px;
      box-shadow:6px 6px 0 var(--shadow-hard-color); margin-bottom:22px; display:block; }
    h2 { font-family:var(--font-display); font-size:18px; font-weight:700; margin:8px 0 16px; color:var(--text); }
    .hint { color:var(--text-secondary); font-size:13.5px; margin:0 0 20px; }
    .loading { display:flex; justify-content:center; padding:24px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:14px 16px; margin-bottom:12px; }
    .grid .wide { grid-column:span 2; }
    .notice { display:flex; gap:8px; align-items:flex-start; background:var(--warning-bg); border:1.5px solid var(--accent);
      border-radius:var(--radius-md); padding:10px 14px; font-size:13.5px; color:var(--text); }
    .notice mat-icon { font-size:20px; width:20px; height:20px; flex-shrink:0; }
    .actions { display:flex; justify-content:flex-end; margin-top:20px; }
    .actions button { display:flex; align-items:center; gap:8px; }
    @media (max-width: 640px) { .grid .wide { grid-column:auto; } }
  `]
})
export class SimplesSettingsComponent implements OnInit {
  private readonly fiscalService = inject(FiscalService);
  private readonly snackBar = inject(MatSnackBar);

  readonly activities = SIMPLES_ACTIVITIES;
  loading = signal(false);
  saving = signal(false);
  saved = signal<SimplesSettings>({ ...DEFAULT_SIMPLES });
  form: SimplesSettings = { ...DEFAULT_SIMPLES };

  ngOnInit(): void {
    this.loading.set(true);
    this.fiscalService.getSimples().subscribe({
      next: (settings) => {
        this.apply(settings ?? DEFAULT_SIMPLES);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Erro ao carregar o IBS e a CBS do Simples.', 'OK', { duration: 4000 });
      },
    });
  }

  notice = computed(() => {
    const saved = this.saved();
    if (saved.ibsRate == null || saved.cbsRate == null) {
      return 'Sem as alíquotas efetivas, a NFC-e sai sem o IBS e a CBS do Simples. Copie do PGDAS-D do mês.';
    }
    if (saved.ratesPeriod && saved.ratesPeriod !== currentPeriod()) {
      const [year, month] = saved.ratesPeriod.split('-');
      return `As alíquotas são de ${month}/${year}. Confira no PGDAS-D se mudaram neste mês.`;
    }
    return null;
  });

  save(): void {
    const payload: SimplesSettings = {
      activity: this.form.activity,
      classTrib: (this.form.classTrib ?? '').trim(),
      ibsRate: this.rate(this.form.ibsRate),
      cbsRate: this.rate(this.form.cbsRate),
      ratesPeriod: this.form.ratesPeriod || null,
    };
    const invalid = simplesValidationError(payload);
    if (invalid) {
      this.snackBar.open(invalid, 'OK', { duration: 7000 });
      return;
    }
    this.saving.set(true);
    this.fiscalService.saveSimples(payload).subscribe({
      next: (settings) => {
        this.saving.set(false);
        this.apply(settings);
        this.snackBar.open('IBS e CBS do Simples salvos.', 'OK', { duration: 4000 });
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const message = error.error?.message;
        this.snackBar.open(
          typeof message === 'string' && message.trim() ? message : 'Não foi possível salvar o IBS e a CBS do Simples.',
          'OK',
          { duration: 7000 },
        );
      },
    });
  }

  private rate(value: number | string | null): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private apply(settings: SimplesSettings): void {
    const normalized: SimplesSettings = {
      activity: settings.activity ?? DEFAULT_SIMPLES.activity,
      classTrib: settings.classTrib ?? DEFAULT_SIMPLES.classTrib,
      ibsRate: settings.ibsRate ?? null,
      cbsRate: settings.cbsRate ?? null,
      ratesPeriod: settings.ratesPeriod ?? null,
    };
    this.saved.set(normalized);
    this.form = { ...normalized };
  }
}
