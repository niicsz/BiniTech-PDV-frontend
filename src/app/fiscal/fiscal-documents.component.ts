import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import {
  DocumentKind, canPrint, documentNumber, filterProblem, pageCount, reasonProblem, statusLabel, statusOptions, statusTone,
} from './document-rules';
import { DocumentPage, FiscalReturnDocument, FiscalService, NfceDocument } from './fiscal.service';

type Row = NfceDocument | FiscalReturnDocument;
type Action = 'cancel' | 'void';

const DAY_MS = 24 * 60 * 60 * 1000;
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000;

function brasiliaDay(daysAgo: number): string {
  return new Date(Date.now() - BRASILIA_OFFSET_MS - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-fiscal-documents',
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <div class="page">
      <header>
        <a routerLink="/fiscal" class="back">← Configuração da nota fiscal</a>
        <h1>Notas emitidas</h1>
      </header>

      <div class="tabs" role="group" aria-label="Tipo de documento">
        <button type="button" [class.on]="kind() === 'nfce'" [attr.aria-pressed]="kind() === 'nfce'" (click)="show('nfce')">NFC-e</button>
        <button type="button" [class.on]="kind() === 'returns'" [attr.aria-pressed]="kind() === 'returns'" (click)="show('returns')">NF-e de devolução</button>
      </div>

      <form class="filters" (ngSubmit)="search(0)">
        <mat-form-field appearance="outline">
          <mat-label>De</mat-label>
          <input matInput type="date" name="start" [(ngModel)]="start" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Até</mat-label>
          <input matInput type="date" name="end" [(ngModel)]="end" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Situação</mat-label>
          <mat-select name="status" [(ngModel)]="status">
            <mat-option value="">Todas as notas</mat-option>
            @for (option of options(); track option.value) { <mat-option [value]="option.value">{{ option.label }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" class="number">
          <mat-label>Número</mat-label>
          <input matInput type="number" min="1" step="1" name="numero" [(ngModel)]="numero" />
        </mat-form-field>
        <button mat-flat-button color="primary" type="submit" [disabled]="loading()">Buscar</button>
      </form>

      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }

      @if (loading()) {
        <p class="hint" role="status">Carregando...</p>
      } @else if (result(); as page) {
        <p class="hint">{{ page.total === 1 ? '1 nota' : page.total + ' notas' }} no período</p>
        <ul class="list">
          @for (row of page.items; track key(row)) {
            <li>
              <div class="line">
                <strong>{{ row.numero ? 'Nº ' + row.numero + (row.serie ? ' · série ' + row.serie : '') : 'Sem número' }}</strong>
                <span class="status" [attr.data-tone]="tone(row.status)">{{ label(row.status) }}</span>
                <span class="value">{{ row.total | currency: 'BRL' }}</span>
              </div>
              <small>
                {{ row.createdAt | date: 'dd/MM/yyyy HH:mm' : '-0300' }} · venda #{{ row.saleId.slice(0, 8) }}
                @if (row.environment === 2) { · sem valor fiscal (homologação) }
              </small>
              @if (row.chave) { <small class="key">{{ row.chave }}</small> }
              @if (tone(row.status) === 'bad') { <small class="reason">{{ row.cStat }} {{ row.xMotivo || row.lastError }}</small> }
              <div class="actions">
                @if (printable(row.status)) {
                  <button mat-stroked-button type="button" (click)="print(row)"><mat-icon>print</mat-icon> Imprimir</button>
                }
                @if (kind() === 'nfce' && row.status === 'AUTHORIZED') {
                  <button mat-button type="button" (click)="ask(row, 'cancel')">Cancelar nota</button>
                }
                @if (row.status === 'REJECTED') {
                  <button mat-stroked-button type="button" [disabled]="busy()" (click)="retry(row)">Emitir de novo</button>
                  @if (kind() === 'nfce') {
                    <button mat-button type="button" (click)="ask(row, 'void')">Inutilizar número</button>
                  }
                }
              </div>
              @if (pending()?.saleId === row.saleId && kind() === 'nfce') {
                <form class="confirm" (ngSubmit)="confirm()">
                  <p>
                    {{ pending()?.action === 'cancel'
                      ? 'A SEFAZ só aceita o cancelamento dentro do prazo do seu estado. A venda continua no sistema: para devolver o dinheiro e o estoque, registre a devolução em Vendas.'
                      : 'O número deixa de poder ser usado e esta venda fica sem nota. Se der para corrigir o erro, prefira emitir de novo.' }}
                  </p>
                  <mat-form-field appearance="outline">
                    <mat-label>Motivo</mat-label>
                    <textarea matInput name="reason" rows="2" maxlength="255" [(ngModel)]="reason"></textarea>
                    <mat-hint>De 15 a 255 caracteres</mat-hint>
                  </mat-form-field>
                  @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
                  <div class="actions">
                    <button mat-stroked-button type="button" [disabled]="busy()" (click)="pending.set(null)">Voltar</button>
                    <button mat-flat-button color="warn" type="submit" [disabled]="busy()">
                      {{ busy() ? 'Enviando...' : pending()?.action === 'cancel' ? 'Cancelar a nota' : 'Inutilizar o número' }}
                    </button>
                  </div>
                </form>
              }
            </li>
          } @empty {
            <li class="hint">Nenhuma nota com esses filtros.</li>
          }
        </ul>
        @if (pages() > 1) {
          <nav class="pager" aria-label="Páginas">
            <button mat-stroked-button type="button" [disabled]="page.page === 0" (click)="search(page.page - 1)">Mais novas</button>
            <span>Página {{ page.page + 1 }} de {{ pages() }}</span>
            <button mat-stroked-button type="button" [disabled]="page.page + 1 >= pages()" (click)="search(page.page + 1)">Mais antigas</button>
          </nav>
        }
      }
    </div>
  `,
  styles: [`
    .page { max-width:1000px; margin:0 auto; padding:24px 16px 48px; display:flex; flex-direction:column; gap:14px; }
    .back { color:var(--text-secondary); font-size:14px; }
    h1 { font-family:var(--font-display); font-size:24px; margin:6px 0 0; color:var(--text); }
    .tabs { display:flex; gap:8px; flex-wrap:wrap; }
    .tabs button { min-height:42px; padding:0 16px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; font-weight:600; cursor:pointer; }
    .tabs button.on { border-color:var(--primary); box-shadow:inset 0 -3px 0 var(--primary); }
    .filters { display:flex; flex-wrap:wrap; gap:12px; align-items:flex-start; }
    .filters mat-form-field { flex:1 1 170px; }
    .filters button { height:56px; }
    .hint { margin:0; color:var(--text-secondary); font-size:13.5px; }
    .error { margin:0; color:var(--danger); font-weight:600; }
    .notice { margin:0; font-weight:600; color:var(--text); }
    .list { list-style:none; margin:0; padding:0; }
    li { display:flex; flex-direction:column; gap:4px; padding:14px 0; border-bottom:1px solid var(--border-light); overflow-wrap:anywhere; }
    .line { display:flex; flex-wrap:wrap; gap:6px 14px; align-items:baseline; }
    .value { margin-left:auto; font-weight:700; }
    .status { font-size:13px; font-weight:600; color:var(--text-secondary); }
    .status[data-tone='bad'], .reason { color:var(--danger); }
    .status[data-tone='ok'] { color:var(--text); }
    small { color:var(--text-secondary); }
    .key { font-family:var(--font-mono); }
    .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; }
    .confirm { display:flex; flex-direction:column; gap:8px; margin-top:8px; padding:14px; border:1.5px solid var(--border); border-radius:var(--radius); }
    .confirm p { margin:0; font-size:14px; }
    .pager { display:flex; align-items:center; justify-content:space-between; gap:12px; }
  `],
})
export class FiscalDocumentsComponent implements OnInit {
  private readonly fiscal = inject(FiscalService);

  readonly kind = signal<DocumentKind>('nfce');
  readonly options = computed(() => statusOptions(this.kind()));
  readonly result = signal<DocumentPage<Row> | null>(null);
  readonly pages = computed(() => pageCount(this.result()?.total ?? 0, this.result()?.size ?? 1));
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly actionError = signal('');
  readonly pending = signal<{ saleId: string; action: Action } | null>(null);
  readonly tone = statusTone;

  start = brasiliaDay(6);
  end = brasiliaDay(0);
  status = '';
  numero: number | null = null;
  reason = '';
  private request = 0;

  ngOnInit(): void {
    this.search(0);
  }

  label(status: string): string {
    return statusLabel(this.kind(), status);
  }

  printable(status: string): boolean {
    return canPrint(this.kind(), status);
  }

  key(row: Row): string {
    return 'returnId' in row ? row.returnId : row.saleId;
  }

  show(kind: DocumentKind): void {
    if (this.kind() === kind) return;
    this.kind.set(kind);
    this.status = '';
    this.search(0);
  }

  search(page: number, keepNotice = false): void {
    const problem = filterProblem(this.start, this.end, this.numero);
    this.error.set(problem);
    if (!keepNotice) this.notice.set('');
    if (problem) return;
    this.pending.set(null);
    this.loading.set(true);
    const request = ++this.request;
    const query = { start: this.start, end: this.end, status: this.status, numero: documentNumber(this.numero), page };
    const found: Observable<DocumentPage<Row>> = this.fiscal.searchDocuments(this.kind(), query);
    found.subscribe({
      next: result => {
        if (request !== this.request) return;
        this.result.set(result);
        this.loading.set(false);
      },
      error: (failure: HttpErrorResponse) => {
        if (request !== this.request) return;
        this.result.set(null);
        this.loading.set(false);
        this.error.set(failure.error?.message || 'Não foi possível carregar as notas.');
      },
    });
  }

  ask(row: Row, action: Action): void {
    this.reason = '';
    this.actionError.set('');
    this.pending.set({ saleId: row.saleId, action });
  }

  confirm(): void {
    const pending = this.pending();
    if (!pending || this.busy()) return;
    const problem = reasonProblem(this.reason);
    this.actionError.set(problem);
    if (problem) return;
    const cancelling = pending.action === 'cancel';
    const reason = this.reason.trim();
    this.busy.set(true);
    (cancelling ? this.fiscal.cancelNfce(pending.saleId, reason) : this.fiscal.voidNfce(pending.saleId, reason)).subscribe({
      next: () => this.done(cancelling ? 'Nota cancelada na SEFAZ.' : 'Número inutilizado na SEFAZ.'),
      error: (failure: HttpErrorResponse) => {
        this.busy.set(false);
        this.actionError.set(failure.error?.message || 'Não foi possível concluir. Busque de novo para ver a situação da nota.');
      },
    });
  }

  retry(row: Row): void {
    if (this.busy()) return;
    this.busy.set(true);
    const sent: Observable<Row> = 'returnId' in row ? this.fiscal.retryReturn(row.returnId) : this.fiscal.issueNfce(row.saleId, null);
    sent.subscribe({
      next: () => this.done('Nota enviada de novo. Busque em alguns segundos para ver o resultado.'),
      error: (failure: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(failure.error?.message || 'Não foi possível emitir de novo.');
      },
    });
  }

  print(row: Row): void {
    const popup = window.open('', '_blank');
    const file = 'returnId' in row ? this.fiscal.downloadReturnDanfe(row.returnId) : this.fiscal.downloadDanfe(row.saleId);
    file.subscribe({
      next: pdf => {
        const url = URL.createObjectURL(pdf);
        if (popup) popup.location.href = url;
        else window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => {
        popup?.close();
        this.error.set('Não foi possível abrir a nota para impressão.');
      },
    });
  }

  private done(message: string): void {
    this.busy.set(false);
    this.notice.set(message);
    this.search(this.result()?.page ?? 0, true);
  }
}
