import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../auth/services/auth.service';
import { ARTICLES, HelpLink, NEWS, NewsEntry } from './help-content';
import { formatNewsDate, isNew, searchArticles } from './help-rules';
import { NewsService } from './news.service';

type Tab = 'novidades' | 'ajuda';

@Component({
  selector: 'app-help-center',
  imports: [FormsModule, RouterLink, MatButtonModule, MatIconModule],
  template: `
    <div class="page">
      <header>
        <h1>Ajuda e novidades</h1>
        <p class="hint">Como usar o sistema e o que mudou nas últimas versões.</p>
      </header>

      <div class="tabs" role="tablist">
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'novidades'" [class.on]="tab() === 'novidades'" (click)="open('novidades')">
          <mat-icon aria-hidden="true">campaign</mat-icon> Novidades
          @if (dot()) { <span class="dot" aria-label="Tem novidade"></span> }
        </button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'ajuda'" [class.on]="tab() === 'ajuda'" (click)="open('ajuda')">
          <mat-icon aria-hidden="true">help</mat-icon> Como usar
        </button>
      </div>

      @if (tab() === 'novidades') {
        <ol class="news">
          @for (entry of news; track entry.id) {
            <li class="card" [class.fresh]="isNew(entry)">
              <div class="meta">
                <time [attr.datetime]="entry.date">{{ formatDate(entry.date) }}</time>
                @if (isNew(entry)) { <span class="tag">Novo</span> }
              </div>
              <h2>{{ entry.title }}</h2>
              <p>{{ entry.text }}</p>
              @if (visible(entry.link); as link) {
                <a mat-stroked-button [routerLink]="link.route">{{ link.label }}</a>
              }
            </li>
          }
        </ol>
      } @else {
        <input type="search" class="search" placeholder="Buscar: caixa, fiado, nota, produto..." aria-label="Buscar na ajuda"
               [ngModel]="term()" (ngModelChange)="term.set($event)" />
        @for (article of articles(); track article.id) {
          <details class="card" [open]="articles().length === 1">
            <summary><h2>{{ article.title }}</h2></summary>
            <ol>
              @for (step of article.steps; track $index) { <li>{{ step }}</li> }
            </ol>
            @if (visible(article.link); as link) {
              <a mat-stroked-button [routerLink]="link.route">{{ link.label }}</a>
            }
          </details>
        } @empty {
          <p class="empty">Nada encontrado para "{{ term() }}". Fale com a gente no botão Precisa de ajuda?</p>
        }
      }
    </div>
  `,
  styles: [`
    .page { max-width:820px; margin:0 auto; padding:24px 16px 48px; display:flex; flex-direction:column; gap:16px; }
    h1 { font-family:var(--font-display); font-size:24px; margin:0; color:var(--text); }
    .hint { margin:4px 0 0; color:var(--text-secondary); font-size:14px; }
    .tabs { display:flex; gap:8px; border-bottom:1.5px solid var(--border); }
    .tabs button { display:flex; align-items:center; gap:6px; padding:10px 14px; border:0; border-bottom:3px solid transparent; background:none; color:var(--text-secondary); font:inherit; font-weight:600; cursor:pointer; position:relative; }
    .tabs button.on { color:var(--primary); border-bottom-color:var(--primary); }
    .dot { width:8px; height:8px; border-radius:50%; background:var(--danger); }
    .news { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:12px; }
    .card { background:var(--surface); border:1.5px solid var(--border); border-radius:var(--radius-md); padding:16px 18px; }
    .card.fresh { border-color:var(--primary); }
    .meta { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--text-secondary); }
    .tag { padding:1px 8px; border-radius:999px; background:var(--primary); color:#fff; font-size:12px; font-weight:700; }
    h2 { margin:6px 0; font-size:17px; color:var(--text); }
    p { margin:0 0 10px; color:var(--text); line-height:1.5; }
    .search { min-height:44px; padding:0 14px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; }
    details summary { cursor:pointer; list-style:none; }
    details summary::-webkit-details-marker { display:none; }
    details summary h2 { display:inline; margin:0; }
    details ol { margin:10px 0 12px; padding-left:20px; display:flex; flex-direction:column; gap:6px; line-height:1.5; }
    .empty { color:var(--text-secondary); }
  `],
})
export class HelpCenterComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly newsService = inject(NewsService);
  private readonly auth = inject(AuthService);

  readonly news = NEWS;
  readonly tab = signal<Tab>((this.route.snapshot.data['tab'] as Tab | undefined) ?? 'ajuda');
  readonly term = signal('');
  readonly articles = computed(() => searchArticles(ARTICLES, this.term()));
  readonly dot = computed(() => this.newsService.showDot());
  readonly formatDate = formatNewsDate;
  private readonly snapshot = signal<{ seenUpTo: string | null } | null>(null);
  private readonly isAdmin = this.auth.canManageTenantUsers();

  constructor() {
    this.newsService.load();
    effect(() => {
      if (!this.newsService.ready()) return;
      untracked(() => {
        if (this.snapshot() === null) this.snapshot.set({ seenUpTo: this.newsService.seenUpTo() });
        if (this.tab() === 'novidades') this.newsService.markSeen();
      });
    });
  }

  open(tab: Tab): void {
    this.tab.set(tab);
    if (tab === 'novidades') this.newsService.markSeen();
  }

  isNew(entry: NewsEntry): boolean {
    const snapshot = this.snapshot();
    return snapshot !== null && isNew(entry, snapshot.seenUpTo);
  }

  visible(link: HelpLink | undefined): HelpLink | null {
    return link && (!link.adminOnly || this.isAdmin) ? link : null;
  }
}
