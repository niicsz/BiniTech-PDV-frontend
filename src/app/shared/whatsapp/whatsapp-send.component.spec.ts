import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NfceDocument } from '../../fiscal/fiscal.service';
import { SaleDTO } from '../models/api.models';
import { WhatsappSendComponent } from './whatsapp-send.component';

const sale: SaleDTO = { id: 'v1', totalAmount: 20, customerPhone: '(11) 98888-7777', items: [], payments: [] };
const nfce = {
  saleId: 'v1', status: 'AUTHORIZED', environment: 1, numero: 12, total: 20, qrCode: 'https://sefaz.exemplo/qrcode?p=1|3|1',
} as NfceDocument;

describe('WhatsappSendComponent', () => {
  let fixture: ComponentFixture<WhatsappSendComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [WhatsappSendComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(WhatsappSendComponent);
    fixture.componentRef.setInput('sale', sale);
    fixture.detectChanges();
  });

  const link = () => (fixture.nativeElement as HTMLElement).querySelector('a');
  const message = () => new URL(link()!.href).searchParams.get('text') ?? '';

  it('já vem com o telefone do cliente e envia o comprovante quando não há nota', () => {
    expect(link()!.href).toContain('https://wa.me/5511988887777?');
    expect(link()!.textContent).toContain('Enviar comprovante');
    expect(message()).toContain('não é documento fiscal');
  });

  it('troca o comprovante pela nota assim que ela é autorizada', () => {
    fixture.componentRef.setInput('waitingNfce', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ainda não foi autorizada');
    fixture.componentRef.setInput('nfce', nfce);
    fixture.detectChanges();
    expect(link()!.textContent).toContain('Enviar nota');
    expect(message()).toContain('https://sefaz.exemplo/qrcode?p=1%7C3%7C1');
  });

  it('número pela metade não abre o WhatsApp', () => {
    fixture.componentInstance.phone.set('(11) 9888');
    fixture.detectChanges();
    expect(link()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Digite o número com DDD');
  });

  it('Enter no botão não chega nos atalhos do caixa', () => {
    const shortcut = vi.fn();
    window.addEventListener('keydown', shortcut);
    link()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    window.removeEventListener('keydown', shortcut);
    expect(shortcut).not.toHaveBeenCalled();
  });
});
