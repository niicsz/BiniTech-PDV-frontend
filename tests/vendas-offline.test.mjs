import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNoConnectionStatus, newClientSaleId, offlineReceipt, shouldRetryLater } from '../src/app/pos/offline-sales.ts';

const ID = '0b6f3c1e-3d2a-4c55-9a77-2f1e5d8c9b01';
const AT = new Date('2026-12-15T13:45:00Z');

const cart = [
  { productId: 'p1', barcode: '1', description: 'Refrigerante 2L', quantity: 2, unitPrice: 9.99, subtotal: 19.98, unit: 'UN' },
  { productId: 'p2', barcode: '2', description: 'Queijo', quantity: 0.3456, unitPrice: 49.9, subtotal: 17.24, unit: 'KG' },
];

const request = {
  items: [
    { productId: 'p1', quantity: 2, unitPrice: 9.99 },
    { productId: 'p2', quantity: 0.346, unitPrice: 49.9 },
  ],
  payments: [{ method: 'CASH', amount: 50 }],
  discount: 2.22,
  customerName: 'Maria',
  clientSaleId: ID,
};

test('o comprovante da venda guardada tem os valores cobrados no caixa', () => {
  const receipt = offlineReceipt(request, cart, ID, AT);

  assert.equal(receipt.id, ID);
  assert.equal(receipt.timestamp, '2026-12-15T13:45:00.000Z');
  assert.equal(receipt.offline, true);
  assert.equal(receipt.itemsTotal, 37.22);
  assert.equal(receipt.totalAmount, 35);
  assert.equal(receipt.totalPaid, 50);
  assert.equal(receipt.change, 15);
  assert.equal(receipt.customerName, 'Maria');
  assert.deepEqual(
    receipt.items.map((item) => [item.productDescription, item.quantity, item.unitPrice, item.subtotal]),
    [
      ['Refrigerante 2L', 2, 9.99, 19.98],
      ['Queijo', 0.346, 49.9, 17.24],
    ],
  );
});

test('acréscimo entra no total e pagamento exato não tem troco', () => {
  const receipt = offlineReceipt(
    { ...request, discount: undefined, surcharge: 0.78, payments: [{ method: 'DEBIT_CARD', amount: 38 }] },
    cart,
    ID,
    AT,
  );

  assert.equal(receipt.totalAmount, 38);
  assert.equal(receipt.change, 0);
});

test('sem conexão e erro do servidor ficam para depois; recusa do servidor não', () => {
  for (const status of [0, 502, 503, 504, 522, 524]) assert.equal(isNoConnectionStatus(status), true, String(status));
  for (const status of [200, 400, 401, 404, 500]) assert.equal(isNoConnectionStatus(status), false, String(status));

  for (const status of [null, 0, 401, 402, 403, 408, 429, 500, 503]) assert.equal(shouldRetryLater(status), true, String(status));
  for (const status of [400, 404, 409, 422]) assert.equal(shouldRetryLater(status), false, String(status));
});

test('gera código de venda no formato UUID mesmo sem randomUUID no navegador', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const oldBrowser = { getRandomValues: (array) => globalThis.crypto.getRandomValues(array) };
  const first = newClientSaleId(oldBrowser);

  assert.match(first, uuid);
  assert.notEqual(first, newClientSaleId(oldBrowser));
  assert.match(newClientSaleId(), uuid);
});
