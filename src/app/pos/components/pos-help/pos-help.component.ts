import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PosSettings, filterShortcuts, shortcutGroups } from '../../pos-settings';

@Component({
  selector: 'app-pos-help',
  imports: [FormsModule, MatButtonModule, MatIconModule],
  template: `
    <div class="overlay" (click)="closed.emit()">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="pos-help-title" (click)="$event.stopPropagation()">
        <header>
          <mat-icon aria-hidden="true">keyboard</mat-icon>
          <h3 id="pos-help-title">Atalhos do caixa</h3>
          <button mat-icon-button type="button" (click)="closed.emit()" aria-label="Fechar"><mat-icon>close</mat-icon></button>
        </header>
        <input type="search" class="search" placeholder="Buscar atalho" aria-label="Buscar atalho" autofocus
               [ngModel]="term()" (ngModelChange)="term.set($event)" />
        @for (group of groups(); track group.title) {
          <h4>{{ group.title }}</h4>
          <dl>
            @for (item of group.items; track item.keys + item.label) {
              <div><dt><kbd>{{ item.keys }}</kbd></dt><dd>{{ item.label }}</dd></div>
            }
          </dl>
        } @empty {
          <p class="empty">Nenhum atalho com "{{ term() }}".</p>
        }
        <p class="hint">Aperte Esc para voltar ao caixa.</p>
      </section>
    </div>
  `,
  styles: [`
    .overlay { position:fixed; inset:0; z-index:1100; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.6); }
    .dialog { width:min(560px, 100%); max-height:calc(100dvh - 32px); overflow-y:auto; padding:20px 22px; border-radius:var(--radius-md); background:var(--surface); color:var(--text); }
    header { display:flex; align-items:center; gap:10px; }
    header mat-icon { color:var(--primary); }
    h3 { flex:1; margin:0; font-size:18px; font-weight:700; }
    .search { width:100%; box-sizing:border-box; margin:12px 0 4px; min-height:40px; padding:0 12px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; }
    h4 { margin:14px 0 6px; font-size:13px; text-transform:uppercase; letter-spacing:.04em; color:var(--text-secondary); }
    dl { margin:0; display:flex; flex-direction:column; gap:4px; }
    dl div { display:grid; grid-template-columns:130px 1fr; gap:10px; align-items:center; }
    dt { margin:0; }
    dd { margin:0; font-size:14px; }
    kbd { display:inline-block; font-family:var(--font-mono); font-size:12px; padding:2px 7px; border:1px solid var(--border); border-bottom-width:2px; border-radius:5px; background:var(--surface-elevated, var(--surface)); }
    .empty, .hint { margin:12px 0 0; font-size:13px; color:var(--text-secondary); }
  `],
})
export class PosHelpComponent {
  readonly settings = input.required<PosSettings>();
  readonly closed = output<void>();
  readonly term = signal('');
  readonly groups = computed(() => filterShortcuts(shortcutGroups(this.settings()), this.term()));
}
