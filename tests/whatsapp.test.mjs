import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creditReminder, nfceMessage, receiptText, whatsappPhone, whatsappUrl } from '../src/app/shared/whatsapp/whatsapp-message.ts';

const flat = text => text.replaceAll('\u00a0', ' ');
const QR = 'https://www.homologacao.nfce.fazenda.sp.gov.br/qrcode?p=35270100000000000000650010000000121000000120|3|2';
const note = extra => ({ status: 'AUTHORIZED', environment: 1, numero: 12, total: 20, qrCode: QR, chave: '3527', urlChave: 'www.nfce.fazenda.sp.gov.br/consulta', ...extra });

test('o telefone vira o formato do WhatsApp só quando está completo', () => {
  assert.deepEqual(['(11) 98888-7777', '1133334444', '5511988887777', '55 11 3333-4444', '(55) 98888-7777'].map(whatsappPhone),
    ['5511988887777', '551133334444', '5511988887777', '551133334444', '5555988887777']);
  assert.deepEqual(['', null, '988887777', '119888877771234'].map(whatsappPhone), [null, null, null, null]);
});

test('sem telefone o link abre a escolha da conversa, com a mensagem inteira', () => {
  const url = whatsappUrl('', 'Olá & até\nlogo #1');
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.equal(new URL(url).searchParams.get('text'), 'Olá & até\nlogo #1');
});

test('o lembrete do fiado lista as compras da mais antiga para a mais nova, com o total', () => {
  const text = flat(creditReminder('Dona Maria', [
    { saleId: 'b', amount: 20.2, timestamp: '2026-12-20T15:00:00Z', products: ['Arroz'] },
    { saleId: 'a', amount: 10.1, timestamp: '2026-12-02T01:30:00Z', products: ['Café'] },
  ], 'Mercado *Bini*'));
  assert.match(text, /^Olá, Dona Maria! Aqui é Mercado Bini\./);
  assert.match(text, /\*R\$ 30,30\*/);
  assert.match(text, /• 01\/12\/2026: R\$ 10,10\n• 20\/12\/2026: R\$ 20,20/);
  assert.doesNotMatch(text, /Arroz|Café/);
});

test('cliente sem nome e lista longa não quebram o lembrete', () => {
  const sales = Array.from({ length: 23 }, (_, i) => ({ saleId: String(i), amount: 1, timestamp: '2026-12-10T15:00:00Z', products: [] }));
  const text = flat(creditReminder('Sem nome', sales));
  assert.match(text, /^Olá!\n/);
  assert.equal(text.match(/•/g).length, 20);
  assert.match(text, /e mais 3 compras/);
  assert.match(text, /R\$ 23,00/);
});

test('a nota vai com o link da Sefaz inteiro', () => {
  const text = flat(nfceMessage(note(), 'João', 'Mercado Bini'));
  assert.match(text, /NFC-e nº 12\), no valor de \*R\$ 20,00\*/);
  assert.ok(text.includes(QR.replaceAll('|', '%7C')));
  assert.doesNotMatch(text, /\||teste|fora do ar/);
});

test('a nota avisa contingência, teste e usa a chave quando não há link', () => {
  const text = nfceMessage(note({ status: 'CONTINGENCY', environment: 2, qrCode: 'javascript:alert(1)' }));
  assert.match(text, /fora do ar/);
  assert.match(text, /sem valor fiscal/);
  assert.match(text, /Consulte em www\.nfce\.fazenda\.sp\.gov\.br\/consulta\nChave de acesso: 3527/);
  assert.doesNotMatch(text, /javascript/);
});

test('o comprovante traz itens, peso, desconto, troco e o aviso de que não é nota', () => {
  const text = flat(receiptText({
    timestamp: '2027-01-02T13:05:00Z', totalAmount: 33, discount: 1, change: 7,
    items: [
      { productDescription: 'Café *forte*', quantity: 2, subtotal: 20, unit: 'UN' },
      { productDescription: 'Queijo', quantity: 0.35, subtotal: 14, unit: 'KG' },
    ],
    payments: [{ method: 'CASH', amount: 40 }],
  }, 'Mercado Bini'));
  assert.match(text, /^\*Mercado Bini\*\nCompra de 02\/01\/2027,? 10:05/);
  assert.match(text, /2x Café forte: R\$ 20,00\n0,350 kg Queijo: R\$ 14,00/);
  assert.match(text, /Desconto: - R\$ 1,00\n\*Total: R\$ 33,00\*\nDinheiro: R\$ 40,00\nTroco: R\$ 7,00/);
  assert.match(text, /não é documento fiscal/);
});
