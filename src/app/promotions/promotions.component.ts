import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../auth/services/auth.service';
import { ProductService } from '../pos/services/product.service';
import { ProductDTO } from '../shared/models/api.models';
import { Promotion, PromotionKind, Weekday, describePromotion, runsAt } from '../shared/utils/promotions';
import { ServerClockService } from '../core/server-clock.service';
import { searchProducts } from './product-search';
import { PromotionService, SavePromotionRequest } from './promotion.service';

interface PromotionForm {
  name: string;
  kind: PromotionKind;
  productIds: string[];
  price: number | null;
  percent: number | null;
  buyQuantity: number | null;
  payQuantity: number | null;
  startsAt: string;
  endsAt: string;
  weekdays: Weekday[];
  active: boolean;
}

const WEEKDAYS: { value: Weekday; label: string }[] = [
  { value: 'MONDAY', label: 'Seg' },
  { value: 'TUESDAY', label: 'Ter' },
  { value: 'WEDNESDAY', label: 'Qua' },
  { value: 'THURSDAY', label: 'Qui' },
  { value: 'FRIDAY', label: 'Sex' },
  { value: 'SATURDAY', label: 'Sáb' },
  { value: 'SUNDAY', label: 'Dom' },
];

const MAX_PRODUCTS = 300;
const SEARCH_LIMIT = 8;

@Component({
  selector: 'app-promotions',
  imports: [
    CommonModule, FormsModule, RouterLink, MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatSlideToggleModule, MatSnackBarModule,
  ],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1>Promoções</h1>
          <p class="hint">Valem sozinhas no caixa e no cardápio online, no período e nos dias que você escolher.</p>
        </div>
        <a mat-stroked-button routerLink="/products"><mat-icon>inventory_2</mat-icon> Produtos</a>
      </header>

      @if (canManage) {
        <section class="card">
          <h2>{{ editingId() ? 'Editar promoção' : 'Nova promoção' }}</h2>
          <form class="grid" (ngSubmit)="save()">
            <mat-form-field appearance="outline" class="wide-2">
              <mat-label>Nome</mat-label>
              <input matInput [(ngModel)]="form.name" name="name" maxlength="60" required autocomplete="off" placeholder="Ex.: Quarta verde" />
              <mat-hint>Aparece no carrinho e no comprovante</mat-hint>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Tipo</mat-label>
              <mat-select [(ngModel)]="form.kind" name="kind" (selectionChange)="onKindChange()">
                <mat-option value="PERCENT_OFF">Desconto em %</mat-option>
                <mat-option value="FIXED_PRICE">Preço promocional</mat-option>
                <mat-option value="BUY_X_PAY_Y">Leve e pague</mat-option>
              </mat-select>
            </mat-form-field>

            @switch (form.kind) {
              @case ('FIXED_PRICE') {
                <mat-form-field appearance="outline">
                  <mat-label>Preço promocional (R$)</mat-label>
                  <input matInput type="number" min="0.01" step="0.01" [(ngModel)]="form.price" name="price" required />
                  @if (regularPrice() !== null) { <mat-hint>Preço normal: {{ regularPrice() | currency:'BRL' }}</mat-hint> }
                </mat-form-field>
              }
              @case ('PERCENT_OFF') {
                <mat-form-field appearance="outline">
                  <mat-label>Desconto (%)</mat-label>
                  <input matInput type="number" min="1" max="90" step="1" [(ngModel)]="form.percent" name="percent" required />
                </mat-form-field>
              }
              @case ('BUY_X_PAY_Y') {
                <div class="pair">
                  <mat-form-field appearance="outline">
                    <mat-label>Leve</mat-label>
                    <input matInput type="number" min="2" max="100" step="1" [(ngModel)]="form.buyQuantity" name="buyQuantity" required />
                  </mat-form-field>
                  <mat-form-field appearance="outline">
                    <mat-label>Pague</mat-label>
                    <input matInput type="number" min="1" step="1" [(ngModel)]="form.payQuantity" name="payQuantity" required />
                  </mat-form-field>
                </div>
              }
            }

            <div class="wide products">
              <mat-form-field appearance="outline" class="search">
                <mat-label>{{ form.kind === 'FIXED_PRICE' ? 'Produto' : 'Produtos' }}</mat-label>
                <mat-icon matPrefix>search</mat-icon>
                <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" name="search" autocomplete="off"
                       placeholder="Nome ou código de barras" />
                <mat-hint>{{ productHint() }}</mat-hint>
              </mat-form-field>
              @if (matches().length > 0) {
                <ul class="matches" aria-label="Produtos encontrados">
                  @for (product of matches(); track product.id) {
                    <li>
                      <button type="button" class="match" (click)="addProduct(product)">
                        <span>{{ product.description }}</span>
                        <small>{{ product.price | currency:'BRL' }}{{ product.unit === 'KG' ? '/kg' : '' }}</small>
                      </button>
                    </li>
                  }
                </ul>
              } @else if (search().trim() && products().length > 0) {
                <p class="hint" role="status">Nenhum produto encontrado com esse nome ou código.</p>
              }
              @if (form.productIds.length > 0) {
                <ul class="chips" aria-label="Produtos da promoção">
                  @for (id of form.productIds; track id) {
                    <li>
                      {{ productName(id) }}
                      <button type="button" mat-icon-button (click)="removeProduct(id)" [attr.aria-label]="'Tirar ' + productName(id)">
                        <mat-icon>close</mat-icon>
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>

            <mat-form-field appearance="outline">
              <mat-label>Começa em</mat-label>
              <input matInput type="datetime-local" [(ngModel)]="form.startsAt" name="startsAt" required />
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Termina em</mat-label>
              <input matInput type="datetime-local" [(ngModel)]="form.endsAt" name="endsAt" />
              <mat-hint>Vazio = até você desativar</mat-hint>
            </mat-form-field>
            <fieldset class="weekdays wide-2">
              <legend>Dias da semana</legend>
              @for (day of weekdays; track day.value) {
                <button type="button" class="day" [class.on]="form.weekdays.includes(day.value)"
                        [attr.aria-pressed]="form.weekdays.includes(day.value)" (click)="toggleDay(day.value)">{{ day.label }}</button>
              }
              <small>{{ form.weekdays.length === 0 ? 'Todos os dias' : 'Só nos dias marcados' }}</small>
            </fieldset>
            <div class="toggle">
              <mat-slide-toggle [(ngModel)]="form.active" name="active">Promoção ligada</mat-slide-toggle>
            </div>
            @if (error()) { <p class="error wide" role="alert">{{ error() }}</p> }
            <div class="actions wide">
              @if (editingId()) {
                <button mat-stroked-button type="button" (click)="reset()">Cancelar edição</button>
              }
              <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
                <mat-icon>save</mat-icon> {{ editingId() ? 'Salvar promoção' : 'Criar promoção' }}
              </button>
            </div>
          </form>
        </section>
      }

      <section class="card">
        <h2>Promoções cadastradas</h2>
        @if (loading()) {
          <p class="hint">Carregando...</p>
        } @else if (promotions().length === 0) {
          <p class="hint">Nenhuma promoção ainda.</p>
        } @else {
          <ul class="list">
            @for (promotion of promotions(); track promotion.id) {
              <li [class.off]="status(promotion) !== 'Valendo agora'">
                <div class="main">
                  <strong>{{ promotion.name }}</strong>
                  <span>{{ describe(promotion) }} · {{ productsLabel(promotion) }}</span>
                  <small>{{ period(promotion) }}</small>
                </div>
                <div class="side">
                  <span class="status">{{ status(promotion) }}</span>
                  @if (canManage) {
                    <button mat-button type="button" (click)="edit(promotion)">Editar</button>
                    <button mat-button type="button" (click)="toggle(promotion)" [disabled]="saving()">{{ promotion.active ? 'Desligar' : 'Ligar' }}</button>
                  }
                </div>
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
  styles: [`
    .page { max-width:1100px; margin:0 auto; padding:24px 16px 48px; display:flex; flex-direction:column; gap:18px; }
    .page-header { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; }
    h1 { font-family:var(--font-display); font-size:24px; margin:0; color:var(--text); }
    .card { background:var(--surface); border:2px solid var(--text); border-radius:var(--radius-md); padding:26px; }
    h2 { font-family:var(--font-display); font-size:18px; font-weight:700; margin:0 0 12px; color:var(--text); }
    .hint { color:var(--text-secondary); font-size:13.5px; margin:4px 0 0; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:14px 16px; }
    .wide { grid-column:1 / -1; }
    .wide-2 { grid-column:span 2; }
    .pair { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .products { display:flex; flex-direction:column; gap:8px; }
    .search { width:100%; }
    .matches { list-style:none; margin:0; padding:0; border:1px solid var(--border); border-radius:var(--radius-sm, 8px); max-height:260px; overflow:auto; }
    .match { width:100%; display:flex; justify-content:space-between; gap:12px; padding:10px 12px; background:none; border:0; border-bottom:1px solid var(--border-light); cursor:pointer; color:var(--text); font:inherit; text-align:left; }
    .match:hover, .match:focus-visible { background:var(--primary-bg); }
    .match small { color:var(--text-secondary); white-space:nowrap; }
    .chips { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:6px; }
    .chips li { display:inline-flex; align-items:center; gap:2px; padding:0 0 0 12px; border-radius:999px; background:var(--success-bg); color:var(--text); font-size:13px; }
    .weekdays { border:0; padding:0; margin:0; display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
    .weekdays legend { font-size:13px; color:var(--text-secondary); margin-bottom:6px; }
    .day { min-width:44px; height:36px; border-radius:999px; border:1px solid var(--border); background:var(--surface); color:var(--text); cursor:pointer; font:inherit; font-weight:600; }
    .day.on { background:var(--primary); border-color:var(--primary); color:var(--primary-text, #fff); }
    .weekdays small { color:var(--text-secondary); margin-left:6px; }
    .toggle { display:flex; align-items:center; }
    .error { color:var(--danger); font-weight:600; margin:0; }
    .actions { display:flex; justify-content:flex-end; gap:8px; }
    .list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; }
    .list li { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid var(--border-light); flex-wrap:wrap; }
    .list li.off .main { opacity:.6; }
    .main { display:flex; flex-direction:column; gap:2px; }
    .main small { color:var(--text-secondary); }
    .side { display:flex; align-items:center; gap:4px; }
    .status { font-size:12.5px; font-weight:700; color:var(--text-secondary); margin-right:6px; }
    @media (max-width: 640px) { .wide-2 { grid-column:1 / -1; } }
  `],
})
export class PromotionsComponent implements OnInit {
  private readonly promotionService = inject(PromotionService);
  private readonly productService = inject(ProductService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly clock = inject(ServerClockService);
  readonly canManage = inject(AuthService).canManageTenantUsers();

  readonly weekdays = WEEKDAYS;
  readonly promotions = signal<Promotion[]>([]);
  readonly products = signal<ProductDTO[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly editingId = signal<string | null>(null);
  readonly search = signal('');
  readonly selectedIds = signal<string[]>([]);
  form: PromotionForm = this.empty();

  private readonly productsById = computed(() => new Map(this.products().map(p => [p.id ?? '', p])));

  readonly matches = computed(() => searchProducts(this.products(), this.search(), this.selectedIds(), SEARCH_LIMIT));

  readonly regularPrice = computed(() => {
    const id = this.selectedIds()[0];
    const product = id ? this.productsById().get(id) : undefined;
    return product?.price ?? null;
  });

  ngOnInit(): void {
    this.load();
    this.productService.listAllPages().subscribe({
      next: list => this.products.set(list),
      error: () => this.error.set('Não foi possível carregar os produtos.'),
    });
  }

  productName(id: string): string {
    return this.productsById().get(id)?.description ?? 'Produto removido';
  }

  productHint(): string {
    if (this.form.kind === 'FIXED_PRICE') return 'Um produto só. Para vários, use desconto em %.';
    if (this.form.kind === 'BUY_X_PAY_Y') return 'Só produtos vendidos por unidade. Conta cada produto separado.';
    return `${this.form.productIds.length} de até ${MAX_PRODUCTS} produtos`;
  }

  describe(promotion: Promotion): string {
    return describePromotion(promotion);
  }

  productsLabel(promotion: Promotion): string {
    const ids = promotion.productIds ?? [];
    if (ids.length === 1) return this.productName(ids[0]);
    return `${ids.length} produtos`;
  }

  period(promotion: Promotion): string {
    const parts = [`de ${this.dateTime(promotion.startsAt)}`];
    if (promotion.endsAt) parts.push(`até ${this.dateTime(promotion.endsAt)}`);
    const days = promotion.weekdays ?? [];
    if (days.length > 0) {
      parts.push(WEEKDAYS.filter(d => days.includes(d.value)).map(d => d.label).join(', '));
    }
    return parts.join(' · ');
  }

  status(promotion: Promotion): string {
    if (!promotion.active) return 'Desligada';
    const at = this.clock.now();
    const now = at.getTime();
    if (promotion.endsAt && Date.parse(promotion.endsAt) <= now) return 'Encerrada';
    if (promotion.startsAt && Date.parse(promotion.startsAt) > now) return 'Agendada';
    return runsAt(promotion, at) ? 'Valendo agora' : 'Fora dos dias marcados';
  }

  onKindChange(): void {
    if (this.form.kind === 'FIXED_PRICE' && this.form.productIds.length > 1) {
      this.setProducts(this.form.productIds.slice(0, 1));
    }
  }

  addProduct(product: ProductDTO): void {
    if (!product.id) return;
    if (this.form.kind === 'FIXED_PRICE') {
      this.setProducts([product.id]);
    } else if (this.form.productIds.length < MAX_PRODUCTS) {
      this.setProducts([...this.form.productIds, product.id]);
    }
    this.search.set('');
  }

  removeProduct(id: string): void {
    this.setProducts(this.form.productIds.filter(p => p !== id));
  }

  toggleDay(day: Weekday): void {
    this.form.weekdays = this.form.weekdays.includes(day)
      ? this.form.weekdays.filter(d => d !== day)
      : [...this.form.weekdays, day];
  }

  edit(promotion: Promotion): void {
    this.editingId.set(promotion.id ?? null);
    this.error.set('');
    this.form = {
      name: promotion.name ?? '',
      kind: promotion.kind ?? 'PERCENT_OFF',
      productIds: [...(promotion.productIds ?? [])],
      price: promotion.price || null,
      percent: promotion.percent || null,
      buyQuantity: promotion.buyQuantity || null,
      payQuantity: promotion.payQuantity || null,
      startsAt: this.toLocalInput(promotion.startsAt),
      endsAt: this.toLocalInput(promotion.endsAt),
      weekdays: [...(promotion.weekdays ?? [])],
      active: promotion.active ?? true,
    };
    this.selectedIds.set(this.form.productIds);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset(): void {
    this.editingId.set(null);
    this.error.set('');
    this.form = this.empty();
    this.selectedIds.set([]);
    this.search.set('');
  }

  save(): void {
    const problem = this.validate();
    if (problem) {
      this.error.set(problem);
      return;
    }
    const id = this.editingId();
    this.persist(id, this.request(this.form), id ? 'Promoção salva.' : 'Promoção criada.');
  }

  toggle(promotion: Promotion): void {
    if (!promotion.id) return;
    this.persist(
      promotion.id,
      {
        name: promotion.name,
        kind: promotion.kind,
        productIds: promotion.productIds ?? [],
        price: promotion.price,
        percent: promotion.percent,
        buyQuantity: promotion.buyQuantity,
        payQuantity: promotion.payQuantity,
        startsAt: promotion.startsAt,
        endsAt: promotion.endsAt,
        weekdays: promotion.weekdays ?? [],
        active: !promotion.active,
      },
      promotion.active ? 'Promoção desligada.' : 'Promoção ligada.',
    );
  }

  private setProducts(ids: string[]): void {
    this.form.productIds = ids;
    this.selectedIds.set(ids);
  }

  private persist(id: string | null, request: SavePromotionRequest, done: string): void {
    this.saving.set(true);
    this.error.set('');
    const call = id ? this.promotionService.update(id, request) : this.promotionService.create(request);
    call.subscribe({
      next: saved => {
        this.saving.set(false);
        this.promotions.update(list => [saved, ...list.filter(p => p.id !== saved.id)]);
        if (id === this.editingId() || !id) this.reset();
        this.snackBar.open(done, 'OK', { duration: 2500 });
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(err.error?.message || 'Não foi possível salvar a promoção.');
      },
    });
  }

  private load(): void {
    const suggestedStart = this.form.startsAt;
    this.promotionService.list().subscribe({
      next: list => {
        this.promotions.set(list);
        this.loading.set(false);
        if (!this.editingId() && this.form.startsAt === suggestedStart) {
          this.form.startsAt = this.toLocalInput(this.clock.now().toISOString());
        }
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Não foi possível carregar as promoções.');
      },
    });
  }

  private validate(): string | null {
    const form = this.form;
    if (!form.name.trim()) return 'Dê um nome para a promoção.';
    if (form.productIds.length === 0) return 'Escolha ao menos um produto.';
    const ruleProblem = this.validateRule(form);
    if (ruleProblem) return ruleProblem;
    if (!form.startsAt) return 'Informe quando a promoção começa.';
    if (form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) return 'O fim da promoção precisa ser depois do início.';
    return null;
  }

  private validateRule(form: PromotionForm): string | null {
    switch (form.kind) {
      case 'FIXED_PRICE':
        return this.validateFixedPrice(Number(form.price));
      case 'PERCENT_OFF': {
        const percent = Number(form.percent);
        return Number.isInteger(percent) && percent >= 1 && percent <= 90 ? null : 'O desconto precisa ficar entre 1% e 90%.';
      }
      case 'BUY_X_PAY_Y':
        return this.validateBuyAndPay(form);
      default:
        return 'Escolha o tipo da promoção.';
    }
  }

  private validateFixedPrice(price: number): string | null {
    if (!Number.isFinite(price) || price <= 0) return 'Informe o preço promocional.';
    const regular = this.regularPrice();
    return regular !== null && price >= regular ? 'O preço promocional precisa ser menor que o preço normal.' : null;
  }

  private validateBuyAndPay(form: PromotionForm): string | null {
    const buy = Number(form.buyQuantity);
    const pay = Number(form.payQuantity);
    if (!Number.isInteger(buy) || buy < 2 || buy > 100) return 'Informe quantas unidades o cliente leva, de 2 a 100.';
    if (!Number.isInteger(pay) || pay < 1 || pay >= buy) return 'O cliente precisa pagar menos unidades do que leva.';
    const weighed = form.productIds.find(id => this.productsById().get(id)?.unit === 'KG');
    return weighed ? `Leve e pague vale só para produto vendido por unidade: ${this.productName(weighed)}.` : null;
  }

  private request(form: PromotionForm): SavePromotionRequest {
    return {
      name: form.name.trim(),
      kind: form.kind,
      productIds: form.productIds,
      price: form.kind === 'FIXED_PRICE' ? Number(form.price) : undefined,
      percent: form.kind === 'PERCENT_OFF' ? Number(form.percent) : undefined,
      buyQuantity: form.kind === 'BUY_X_PAY_Y' ? Number(form.buyQuantity) : undefined,
      payQuantity: form.kind === 'BUY_X_PAY_Y' ? Number(form.payQuantity) : undefined,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      weekdays: form.weekdays,
      active: form.active,
    };
  }

  private toLocalInput(value: string | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  private dateTime(value: string | undefined): string {
    if (!value) return '';
    return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  private empty(): PromotionForm {
    return {
      name: '',
      kind: 'PERCENT_OFF',
      productIds: [],
      price: null,
      percent: 10,
      buyQuantity: 3,
      payQuantity: 2,
      startsAt: this.toLocalInput(this.clock.now().toISOString()),
      endsAt: '',
      weekdays: [],
      active: true,
    };
  }
}
