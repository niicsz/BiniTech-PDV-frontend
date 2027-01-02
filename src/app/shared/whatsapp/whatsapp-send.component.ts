import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AnalyticsService } from '../../core/analytics.service';
import { formatPhoneInput, phoneDigits } from '../../customers/customer-rules';
import { NfceDocument, canPrintNfce } from '../../fiscal/fiscal.service';
import { StoreService } from '../../stores/store.service';
import { SaleDTO } from '../models/api.models';
import { nfceMessage, receiptText, whatsappPhone, whatsappUrl } from './whatsapp-message';

@Component({
  selector: 'app-whatsapp-send',
  imports: [FormsModule, MatButtonModule, MatIconModule],
  template: `
    <div class="send">
      <label>
        <span>WhatsApp do cliente</span>
        <input type="tel" name="whatsappPhone" inputmode="tel" autocomplete="off" maxlength="15" placeholder="(11) 91234-5678"
               aria-describedby="whatsapp-hint" [ngModel]="phone()" (ngModelChange)="phone.set(format($event))" />
      </label>
      @if (incomplete()) {
        <button mat-stroked-button type="button" disabled><mat-icon>chat</mat-icon> {{ label() }}</button>
      } @else {
        <a mat-stroked-button target="_blank" rel="noopener noreferrer" [href]="url()"
           (click)="opened()" (keydown.enter)="$event.stopPropagation()"><mat-icon>chat</mat-icon> {{ label() }}</a>
      }
    </div>
    <p id="whatsapp-hint">{{ hint() }}</p>
  `,
  styles: [`
    :host { display:block; margin-top:14px; text-align:left; }
    .send { display:flex; flex-wrap:wrap; align-items:flex-end; gap:10px; }
    label { flex:1 1 170px; display:flex; flex-direction:column; gap:4px; font-size:13px; font-weight:600; color:var(--text); }
    input { box-sizing:border-box; width:100%; min-height:44px; padding:0 12px; border:1.5px solid var(--border); border-radius:var(--radius); background:var(--surface); color:var(--text); font:inherit; font-size:15px; }
    a, button { min-height:44px; }
    p { margin:6px 0 0; font-size:12.5px; line-height:1.45; color:var(--text-secondary); }
    @media print { :host { display:none; } }
  `],
})
export class WhatsappSendComponent {
  private readonly stores = inject(StoreService);
  private readonly analytics = inject(AnalyticsService);

  readonly sale = input.required<SaleDTO>();
  readonly nfce = input<NfceDocument | null>(null);
  readonly storeName = input<string | null>(null);
  readonly waitingNfce = input(false);

  readonly phone = linkedSignal(() => formatPhoneInput(this.sale().customerPhone));
  readonly hasNfce = computed(() => canPrintNfce(this.nfce()));
  readonly incomplete = computed(() => phoneDigits(this.phone()).length > 0 && !whatsappPhone(this.phone()));
  readonly label = computed(() => (this.hasNfce() ? 'Enviar nota' : 'Enviar comprovante'));
  readonly hint = computed(() => {
    if (this.incomplete()) return 'Digite o número com DDD.';
    if (this.waitingNfce() && !this.hasNfce()) return 'A nota ainda não foi autorizada. Por enquanto, vai só o comprovante da compra.';
    return 'A mensagem abre pronta no WhatsApp. Sem o número, você escolhe a conversa por lá.';
  });
  readonly url = computed(() => {
    const store = this.storeName() || this.stores.current()?.name;
    const nfce = this.nfce();
    const text = nfce && this.hasNfce() ? nfceMessage(nfce, this.sale().customerName, store) : receiptText(this.sale(), store);
    return whatsappUrl(this.phone(), text);
  });

  format(value: string): string {
    return formatPhoneInput(value);
  }

  opened(): void {
    this.analytics.track('whatsapp_opened', { kind: this.hasNfce() ? 'nfce' : 'receipt' });
  }
}
