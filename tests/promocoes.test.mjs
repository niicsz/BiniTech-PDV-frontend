import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestPromotion, lineAfterPromotion, orderedPromotions, promotionPrice, runningPromotions, runsAt } from '../src/app/shared/utils/promotions.ts';
import { clockOffset } from '../src/app/shared/utils/server-clock.ts';
import { searchProducts } from '../src/app/promotions/product-search.ts';

const WEDNESDAY_NOON = new Date('2026-12-16T15:00:00Z');

function promotion(id, kind, productIds, extra = {}) {
  return {
    id,
    name: `Promo ${id}`,
    kind,
    productIds,
    startsAt: '2026-12-01T03:00:00Z',
    createdAt: '2026-12-01T03:00:00Z',
    active: true,
    ...extra,
  };
}

test('preço promocional troca o preço da unidade', () => {
  const price = promotionPrice(promotion('a', 'FIXED_PRICE', ['p1'], { price: 8.5 }), 10, 3, 'UN');
  assert.deepEqual(price, { unitPrice: 8.5, promotionDiscount: 0, saving: 4.5 });
  assert.equal(promotionPrice(promotion('a', 'FIXED_PRICE', ['p1'], { price: 12 }), 10, 1, 'UN'), null);
});

test('desconto em porcentagem arredonda igual ao servidor', () => {
  const ten = promotion('a', 'PERCENT_OFF', ['p1'], { percent: 10 });
  assert.equal(promotionPrice(ten, 8.55, 1, 'UN').unitPrice, 7.7);
  assert.equal(promotionPrice(ten, 12.34, 1, 'UN').unitPrice, 11.11);
  const weight = promotionPrice(promotion('b', 'PERCENT_OFF', ['p1'], { percent: 20 }), 39.9, 0.35, 'KG');
  assert.equal(weight.unitPrice, 31.92);
  assert.equal(weight.saving, 2.8);
});

test('leve 3 pague 2 dá uma unidade de graça a cada 3 e não vale por peso', () => {
  const buy = promotion('a', 'BUY_X_PAY_Y', ['p1'], { buyQuantity: 3, payQuantity: 2 });
  assert.equal(promotionPrice(buy, 4.99, 2, 'UN'), null);
  assert.deepEqual(promotionPrice(buy, 4.99, 7, 'UN'), { unitPrice: 4.99, promotionDiscount: 9.98, saving: 9.98 });
  assert.equal(promotionPrice(promotion('b', 'BUY_X_PAY_Y', ['p1'], { buyQuantity: 2, payQuantity: 1 }), 10, 3, 'KG'), null);
  assert.equal(lineAfterPromotion(4.99, 7, 9.98), 24.95);
});

test('promoção só vale no período, nos dias escolhidos e ativa', () => {
  const p = promotion('a', 'PERCENT_OFF', ['p1'], { percent: 10, endsAt: '2026-12-20T03:00:00Z' });
  assert.equal(runsAt(p, WEDNESDAY_NOON), true);
  assert.equal(runsAt(p, new Date('2026-12-20T03:00:00Z')), false);
  assert.equal(runsAt(p, new Date('2026-11-30T12:00:00Z')), false);
  assert.equal(runsAt({ ...p, weekdays: ['TUESDAY'] }, WEDNESDAY_NOON), false);
  assert.equal(runsAt({ ...p, weekdays: ['TUESDAY'] }, new Date('2026-12-17T02:30:00Z')), false);
  assert.equal(runsAt({ ...p, weekdays: ['WEDNESDAY'] }, new Date('2026-12-17T02:30:00Z')), true);
  assert.equal(runsAt({ ...p, active: false }, WEDNESDAY_NOON), false);
});

test('entre duas promoções vale a que dá mais desconto', () => {
  const running = runningPromotions(
    [
      promotion('b', 'BUY_X_PAY_Y', ['p1'], { buyQuantity: 3, payQuantity: 2 }),
      promotion('a', 'PERCENT_OFF', ['p1', 'p2'], { percent: 10 }),
    ],
    WEDNESDAY_NOON,
  );
  assert.equal(bestPromotion(running, 'p1', 10, 2, 'UN').promotionId, 'a');
  assert.equal(bestPromotion(running, 'p1', 10, 3, 'UN').promotionId, 'b');
  assert.equal(bestPromotion(running, 'p3', 10, 3, 'UN'), null);
});

test('o cardápio usa as promoções que o servidor mandou, sem olhar o relógio do aparelho', () => {
  const later = promotion('b', 'PERCENT_OFF', ['p1'], { percent: 10, createdAt: '2026-12-02T03:00:00Z', startsAt: '2099-01-01T03:00:00Z' });
  const first = promotion('a', 'PERCENT_OFF', ['p1'], { percent: 10 });
  const sent = [later, first];
  assert.deepEqual(orderedPromotions(sent).map((p) => p.id), ['a', 'b']);
  assert.deepEqual(sent.map((p) => p.id), ['b', 'a']);
  assert.deepEqual(orderedPromotions(undefined), []);
});

test('a hora do servidor corrige o relógio atrasado ou adiantado do computador', () => {
  const server = 'Wed, 16 Dec 2026 17:04:32 GMT';
  const serverMs = Date.parse(server);
  const late = serverMs - 34_000;
  assert.equal(clockOffset(server, late, late + 200), 34_400);
  const ahead = serverMs + 3_600_000;
  assert.equal(clockOffset(server, ahead, ahead + 200), -3_599_600);
  assert.equal(clockOffset(null, late, late), null);
  assert.equal(clockOffset('sem data', late, late), null);
});

test('com o relógio corrigido a promoção acaba na mesma hora do servidor', () => {
  const p = promotion('a', 'PERCENT_OFF', ['p1'], { percent: 10, endsAt: '2026-12-16T17:00:00Z' });
  const pc = Date.parse('2026-12-16T16:30:00Z');
  const offset = clockOffset('Wed, 16 Dec 2026 17:00:05 GMT', pc, pc + 100);
  assert.equal(runsAt(p, new Date(pc)), true);
  assert.equal(runsAt(p, new Date(pc + offset)), false);
});

test('a busca acha código de um caractere e põe o código exato primeiro', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, description: `Item 1${i}`, barcode: `789100000${i}`, active: true }));
  const products = [...many, { id: 'pao', description: 'Pão francês', barcode: '1', active: true }, { id: 'off', description: '1', barcode: '1', active: false }];
  const found = searchProducts(products, ' 1 ', [], 8);
  assert.equal(found[0].id, 'pao');
  assert.equal(found.length, 8);
  assert.equal(found.some((p) => p.id === 'off'), false);
  assert.deepEqual(searchProducts(products, 'PÃO', [], 8).map((p) => p.id), ['pao']);
  assert.deepEqual(searchProducts(products, 'pão', ['pao'], 8), []);
  assert.deepEqual(searchProducts(products, '   ', [], 8), []);
});
