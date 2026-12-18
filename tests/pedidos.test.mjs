import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_ALERT_PREFS, clampCopies, notificationText, parsePrefs, planAlerts, remember } from '../src/app/delivery/order-alerts.ts';
import { buildDeliveryOrderTicket } from '../src/app/delivery/order-ticket.ts';

const order = (id, extra = {}) => ({ id, number: Number(id.replace(/\D/g, '')) || 1, customerName: 'Ana', total: 42.5, ...extra });

test('lê as preferências salvas e cai no padrão quando estão quebradas', () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_ALERT_PREFS);
  assert.deepEqual(parsePrefs('{quebrado'), DEFAULT_ALERT_PREFS);
  assert.deepEqual(parsePrefs('{"sound":false,"autoPrint":true,"copies":2,"notify":"sim"}'), {
    sound: false, repeat: true, notify: false, autoPrint: true, copies: 2,
  });
  assert.deepEqual([0, 1, 2.7, 3, 9, '2', null].map(clampCopies), [1, 1, 2, 3, 3, 1, 1]);
});

test('toca quando chega pedido novo e repete enquanto tiver pedido sem aceitar', () => {
  const prefs = DEFAULT_ALERT_PREFS;
  const first = planAlerts([order('p1')], new Set(), [], prefs);
  assert.deepEqual([first.fresh.map(o => o.id), first.ring], [['p1'], true]);
  const again = planAlerts([order('p1')], new Set(['p1']), [], prefs);
  assert.deepEqual([again.fresh.length, again.ring], [0, true]);
  assert.equal(planAlerts([order('p1')], new Set(['p1']), [], { ...prefs, repeat: false }).ring, false);
  assert.equal(planAlerts([], new Set(['p1']), [], prefs).ring, false);
  assert.equal(planAlerts([order('p2')], new Set(), [], { ...prefs, sound: false }).ring, false);
});

test('imprime só o que ainda não saiu neste computador, e só com a opção ligada', () => {
  const list = [order('p1'), order('p2')];
  assert.deepEqual(planAlerts(list, new Set(), ['p1'], DEFAULT_ALERT_PREFS).toPrint, []);
  assert.deepEqual(planAlerts(list, new Set(), ['p1'], { ...DEFAULT_ALERT_PREFS, autoPrint: true }).toPrint.map(o => o.id), ['p2']);
  const ids = Array.from({ length: 205 }, (_, i) => `x${i}`);
  const kept = remember(['p1'], ids);
  assert.equal(kept.length, 200);
  assert.equal(kept.at(-1), 'x204');
  assert.deepEqual(remember(['a', 'b'], ['a']), ['b', 'a']);
});

test('texto da notificação para um pedido e para vários', () => {
  const one = notificationText([order('p7')]);
  assert.equal(one.title, 'Pedido novo #7');
  assert.match(one.body, /^Ana · R\$\s42,50$/);
  assert.deepEqual(notificationText([order('p7'), order('p8')]), { title: '2 pedidos novos', body: '#7, #8' });
});

test('o pedido impresso traz cliente, endereço, itens, total e troco, sem acento', () => {
  const lines = buildDeliveryOrderTicket({
    id: 'p12', number: 12, status: 'RECEIVED', fulfillment: 'DELIVERY', customerName: 'José Antônio', customerPhone: '11988887777',
    address: { street: 'Rua das Flores', number: '10', complement: 'Apto 2', district: 'Centro', reference: 'Perto da padaria' },
    items: [{ productId: 'a', description: 'Pão francês', unitPrice: 1, quantity: 10, subtotal: 10, notes: 'bem assado' }],
    subtotal: 10, couponCode: 'BEMVINDO', discount: 1, deliveryFee: 5, total: 14, paymentMethod: 'CASH', changeFor: 50,
    notes: 'Tocar a campainha', createdAt: '2026-12-18T13:00:00Z',
  }, 'Padaria São José');
  const text = lines.join('\n');
  for (const piece of ['PADARIA SAO JOSE', 'PEDIDO #12', 'ENTREGA', 'Cliente: Jose Antonio', 'Telefone: (11) 98888-7777',
    'Endereco: Rua das Flores, 10 - Apto 2', 'Bairro: Centro', 'Ref.: Perto da padaria', '10x Pao frances', 'Obs: bem assado',
    'Cupom BEMVINDO', '-1,00', 'Taxa de entrega', 'TOTAL R$', '14,00', 'Pagamento: Dinheiro - troco p/ 50,00', 'Obs: Tocar a campainha']) {
    assert.ok(text.includes(piece), `faltou "${piece}"\n${text}`);
  }
  assert.ok(lines.every(line => line.length <= 48), 'linha maior que 48 colunas');
  assert.ok(/^[\x20-\x7E\n]*$/.test(text), 'caractere fora do ASCII');
  const pickup = buildDeliveryOrderTicket({ id: 'p13', number: 13, status: 'RECEIVED', fulfillment: 'PICKUP', customerName: 'Bia', customerPhone: '',
    items: [], subtotal: 0, deliveryFee: 0, total: 0, paymentMethod: 'PIX', paidAt: '2026-12-18T13:01:00Z', createdAt: '2026-12-18T13:00:00Z',
    scheduledFor: '2026-12-20T15:00:00Z' }, null).join('\n');
  assert.ok(pickup.includes('RETIRADA NA LOJA') && pickup.includes('Retirar em') && pickup.includes('Pagamento: Pix (pago)') && !pickup.includes('Taxa de entrega'), pickup);
});
