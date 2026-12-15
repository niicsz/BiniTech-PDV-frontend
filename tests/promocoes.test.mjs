import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestPromotion, lineAfterPromotion, promotionPrice, runningPromotions, runsAt } from '../src/app/shared/utils/promotions.ts';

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
