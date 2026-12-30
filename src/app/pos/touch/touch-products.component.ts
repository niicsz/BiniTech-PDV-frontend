import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ProductDTO } from '../../shared/models/api.models';
import { touchCategories, touchProducts } from './touch-rules';

const PAGE = 60;

@Component({
  selector: 'app-touch-products',
  imports: [CurrencyPipe],
  template: `
    <div class="actions">
      <button type="button" (click)="preSale.emit()">Comanda</button>
      <button type="button" [disabled]="!hasItems()" (click)="quantity.emit()">Mudar quantidade</button>
    </div>
    @if (categories().length > 1) {
      <div class="categories" role="group" aria-label="Categorias">
        <button type="button" [class.on]="!category()" [attr.aria-pressed]="!category()" (click)="category.set('')">Todos</button>
        @for (name of categories(); track name) {
          <button type="button" [class.on]="category() === name" [attr.aria-pressed]="category() === name" (click)="category.set(name)">{{ name }}</button>
        }
      </div>
    }
    <div class="grid">
      @for (product of shown(); track product.id) {
        <button type="button" class="tile" [class.empty]="(product.stockQuantity ?? 0) <= 0" (click)="picked.emit(product)">
          <span class="name">{{ product.description }}</span>
          <span class="price">{{ product.price | currency: 'BRL' }}{{ product.unit === 'KG' ? '/kg' : '' }}</span>
        </button>
      } @empty {
        <p>Nenhum produto encontrado.</p>
      }
      @if (found().length > shown().length) {
        <button type="button" class="tile more" (click)="limit.set(limit() + page)">Mostrar mais</button>
      }
    </div>
  `,
  styles: [`
    :host { display:flex; flex-direction:column; gap:10px; flex:1 1 55%; min-height:180px; overflow:hidden; }
    button { font:inherit; color:var(--text); cursor:pointer; touch-action:manipulation; }
    .actions { display:flex; gap:10px; flex:none; }
    .actions button { flex:1; min-height:50px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); font-weight:600; }
    .actions button:disabled { opacity:.5; cursor:default; }
    .categories { display:flex; gap:8px; overflow-x:auto; flex:none; padding-bottom:4px; }
    .categories button { flex:none; min-height:46px; padding:0 18px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); font-weight:600; }
    .categories button.on { border-color:var(--primary); box-shadow:inset 0 -3px 0 var(--primary); }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); grid-auto-rows:minmax(92px, auto); gap:10px; overflow-y:auto; align-content:start; }
    .tile { display:flex; flex-direction:column; justify-content:space-between; gap:8px; padding:12px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); text-align:left; }
    .tile:active { border-color:var(--primary); }
    .tile.empty .name { color:var(--text-secondary); }
    .name { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; font-size:15px; font-weight:600; line-height:1.25; overflow-wrap:anywhere; }
    .price { font-weight:700; }
    .more { align-items:center; justify-content:center; font-weight:600; }
    p { grid-column:1 / -1; color:var(--text-secondary); }
  `],
})
export class TouchProductsComponent {
  readonly products = input.required<ProductDTO[]>();
  readonly term = input('');
  readonly hasItems = input(false);
  readonly picked = output<ProductDTO>();
  readonly preSale = output<void>();
  readonly quantity = output<void>();

  readonly page = PAGE;
  readonly category = signal('');
  readonly categories = computed(() => touchCategories(this.products()));
  readonly found = computed(() => touchProducts(this.products(), this.category(), this.term()));
  readonly limit = linkedSignal({ source: () => [this.category(), this.term()], computation: () => PAGE });
  readonly shown = computed(() => this.found().slice(0, this.limit()));
}
