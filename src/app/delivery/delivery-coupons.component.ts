import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CouponKind, DeliveryCoupon, DeliveryService, SaveCouponRequest, brl } from './delivery.service';

interface CouponForm {
  code: string;
  kind: CouponKind;
  value: number | null;
  minimumOrder: number | null;
  startsOn: string;
  endsOn: string;
  maxUses: number | null;
  active: boolean;
}

@Component({
  selector: 'app-delivery-coupons',
  imports: [
    CommonModule, FormsModule, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatSlideToggleModule, MatSnackBarModule,
  ],
  template: `
    <section class="card">
      <h2>{{ editingId() ? 'Editar cupom' : 'Novo cupom' }}</h2>
      <p class="hint">O cliente digita o código no cardápio online. O desconto vale só para os produtos; a taxa de entrega continua.</p>
      <form class="grid" (ngSubmit)="save()">
        <mat-form-field appearance="outline">
          <mat-label>Código</mat-label>
          <input matInput [(ngModel)]="form.code" name="code" maxlength="20" required autocomplete="off" class="upper" placeholder="Ex.: BEMVINDO10" />
          <mat-hint>Letras, números ou hífen</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Desconto em</mat-label>
          <mat-select [(ngModel)]="form.kind" name="kind">
            <mat-option value="PERCENT">Porcentagem (%)</mat-option>
            <mat-option value="FIXED">Reais (R$)</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ form.kind === 'PERCENT' ? 'Desconto (%)' : 'Desconto (R$)' }}</mat-label>
          <input matInput type="number" [min]="form.kind === 'PERCENT' ? 1 : 0.01" [max]="form.kind === 'PERCENT' ? 90 : 100000"
                 [step]="form.kind === 'PERCENT' ? 1 : 0.01" [(ngModel)]="form.value" name="value" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Pedido mínimo em produtos (R$)</mat-label>
          <input matInput type="number" min="0" step="0.01" [(ngModel)]="form.minimumOrder" name="minimumOrder" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Vale a partir de</mat-label>
          <input matInput type="date" [(ngModel)]="form.startsOn" name="startsOn" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Vale até</mat-label>
          <input matInput type="date" [(ngModel)]="form.endsOn" name="endsOn" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Limite de usos</mat-label>
          <input matInput type="number" min="1" step="1" [(ngModel)]="form.maxUses" name="maxUses" />
          <mat-hint>Vazio = sem limite</mat-hint>
        </mat-form-field>
        <div class="toggle">
          <mat-slide-toggle [(ngModel)]="form.active" name="active">Cupom valendo</mat-slide-toggle>
        </div>
        @if (error()) { <p class="error wide" role="alert">{{ error() }}</p> }
        <div class="actions wide">
          @if (editingId()) {
            <button mat-stroked-button type="button" (click)="reset()">Cancelar edição</button>
          }
          <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
            <mat-icon>save</mat-icon> {{ editingId() ? 'Salvar cupom' : 'Criar cupom' }}
          </button>
        </div>
      </form>
    </section>

    <section class="card">
      <h2>Cupons criados</h2>
      @if (loading()) {
        <p class="hint">Carregando...</p>
      } @else if (coupons().length === 0) {
        <p class="hint">Nenhum cupom ainda. Crie o primeiro acima e divulgue o código para os clientes.</p>
      } @else {
        <ul class="list">
          @for (coupon of coupons(); track coupon.id) {
            <li [class.off]="!coupon.active">
              <div class="main">
                <strong class="code">{{ coupon.code }}</strong>
                <span>{{ describe(coupon) }}</span>
                <small>{{ details(coupon) }}</small>
              </div>
              <div class="side">
                <span class="status">{{ coupon.active ? 'Valendo' : 'Desativado' }}</span>
                <button mat-button type="button" (click)="edit(coupon)">Editar</button>
                <button mat-button type="button" (click)="toggle(coupon)" [disabled]="saving()">{{ coupon.active ? 'Desativar' : 'Ativar' }}</button>
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [`
    :host { display:flex; flex-direction:column; gap:18px; }
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px; }
    h2 { font-family:var(--font-display); font-size:18px; font-weight:700; margin:0 0 8px; color:var(--text); }
    .hint { color:var(--text-secondary); font-size:13.5px; margin:4px 0 16px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:14px 16px; }
    .wide { grid-column:1 / -1; }
    .toggle { display:flex; align-items:center; }
    .upper { text-transform:uppercase; }
    .error { color:var(--danger); font-weight:600; margin:0; }
    .actions { display:flex; justify-content:flex-end; gap:8px; }
    .list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
    .list li { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid var(--border-light); flex-wrap:wrap; }
    .list li.off .main { opacity:.55; }
    .main { display:flex; flex-direction:column; gap:2px; }
    .code { font-family:var(--font-mono); font-size:16px; letter-spacing:.5px; }
    .main small { color:var(--text-secondary); }
    .side { display:flex; align-items:center; gap:4px; }
    .status { font-size:12.5px; font-weight:700; color:var(--text-secondary); margin-right:6px; }
  `],
})
export class DeliveryCouponsComponent implements OnInit {
  private readonly deliveryService = inject(DeliveryService);
  private readonly snackBar = inject(MatSnackBar);

  coupons = signal<DeliveryCoupon[]>([]);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  editingId = signal<string | null>(null);
  form: CouponForm = this.empty();

  ngOnInit(): void {
    this.load();
  }

  describe(coupon: DeliveryCoupon): string {
    return coupon.kind === 'PERCENT' ? `${coupon.value}% de desconto` : `${brl(coupon.value)} de desconto`;
  }

  details(coupon: DeliveryCoupon): string {
    const parts: string[] = [];
    if (coupon.minimumOrder > 0) parts.push(`a partir de ${brl(coupon.minimumOrder)}`);
    if (coupon.startsOn || coupon.endsOn) {
      parts.push(`${coupon.startsOn ? 'de ' + this.date(coupon.startsOn) : ''}${coupon.endsOn ? ' até ' + this.date(coupon.endsOn) : ''}`.trim());
    }
    parts.push(coupon.maxUses ? `${coupon.uses} de ${coupon.maxUses} usos` : `${coupon.uses} usos`);
    return parts.join(' · ');
  }

  edit(coupon: DeliveryCoupon): void {
    this.editingId.set(coupon.id);
    this.error.set('');
    this.form = {
      code: coupon.code,
      kind: coupon.kind,
      value: coupon.value,
      minimumOrder: coupon.minimumOrder || null,
      startsOn: coupon.startsOn ?? '',
      endsOn: coupon.endsOn ?? '',
      maxUses: coupon.maxUses ?? null,
      active: coupon.active,
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset(): void {
    this.editingId.set(null);
    this.error.set('');
    this.form = this.empty();
  }

  save(): void {
    const problem = this.validate();
    if (problem) {
      this.error.set(problem);
      return;
    }
    const id = this.editingId();
    this.persist(id, this.request(this.form), id ? 'Cupom salvo.' : 'Cupom criado.');
  }

  toggle(coupon: DeliveryCoupon): void {
    this.persist(
      coupon.id,
      {
        code: coupon.code,
        kind: coupon.kind,
        value: coupon.value,
        minimumOrder: coupon.minimumOrder,
        startsOn: coupon.startsOn ?? null,
        endsOn: coupon.endsOn ?? null,
        maxUses: coupon.maxUses ?? null,
        active: !coupon.active,
      },
      coupon.active ? 'Cupom desativado.' : 'Cupom ativado.',
    );
  }

  private persist(id: string | null, request: SaveCouponRequest, done: string): void {
    this.saving.set(true);
    this.error.set('');
    const call = id ? this.deliveryService.updateCoupon(id, request) : this.deliveryService.createCoupon(request);
    call.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.coupons.update((list) => [saved, ...list.filter((c) => c.id !== saved.id)]);
        if (id === this.editingId() || !id) this.reset();
        this.snackBar.open(done, 'OK', { duration: 2500 });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message || 'Não foi possível salvar o cupom.');
      },
    });
  }

  private load(): void {
    this.deliveryService.listCoupons().subscribe({
      next: (coupons) => {
        this.coupons.set(coupons);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Não foi possível carregar os cupons.');
      },
    });
  }

  private validate(): string | null {
    const code = this.form.code.trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,20}$/.test(code)) return 'O código deve ter de 3 a 20 letras, números ou hífen, sem espaço.';
    const value = Number(this.form.value);
    if (!Number.isFinite(value)) return 'Informe o valor do desconto.';
    if (this.form.kind === 'PERCENT' && (value < 1 || value > 90)) return 'O desconto em porcentagem deve ficar entre 1% e 90%.';
    if (this.form.kind === 'FIXED' && value <= 0) return 'Informe um desconto em reais maior que zero.';
    if (this.form.startsOn && this.form.endsOn && this.form.endsOn < this.form.startsOn) return 'A data final não pode ser antes da inicial.';
    if (this.form.maxUses !== null && this.form.maxUses !== undefined && String(this.form.maxUses) !== '' && Number(this.form.maxUses) < 1) {
      return 'O limite de usos deve ser de pelo menos 1.';
    }
    return null;
  }

  private request(form: CouponForm): SaveCouponRequest {
    const maxUses = form.maxUses === null || form.maxUses === undefined || String(form.maxUses) === '' ? null : Math.floor(Number(form.maxUses));
    return {
      code: form.code.trim().toUpperCase(),
      kind: form.kind,
      value: Number(form.value),
      minimumOrder: Number(form.minimumOrder) || 0,
      startsOn: form.startsOn || null,
      endsOn: form.endsOn || null,
      maxUses,
      active: form.active,
    };
  }

  private date(value: string): string {
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
  }

  private empty(): CouponForm {
    return { code: '', kind: 'PERCENT', value: 10, minimumOrder: null, startsOn: '', endsOn: '', maxUses: null, active: true };
  }
}
