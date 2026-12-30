import assert from 'node:assert/strict';
import test from 'node:test';
import { storeCreditShare, storeCreditUsed } from '../src/app/sales/sale-amounts.ts';

const sale = (credit, cash, returns = []) => ({
  totalAmount: credit + cash,
  payments: [
    { method: 'STORE_CREDIT', amount: credit },
    { method: 'CASH', amount: cash },
  ],
  returns,
});

test('a parte paga com crédito só volta como crédito depois que o dinheiro acabou', () => {
  assert.equal(storeCreditUsed(sale(30, 70)), 30);
  assert.equal(storeCreditShare(sale(30, 70), 50), 0);
  assert.equal(storeCreditShare(sale(30, 70), 100), 30);
  assert.equal(storeCreditShare(sale(30, 70, [{ refundAmount: 50 }]), 50), 30);
  assert.equal(storeCreditShare(sale(30, 70, [{ refundAmount: 100, storeCredit: 30 }]), 0), 0);
});

test('venda sem crédito, inclusive com troco, nunca devolve em crédito', () => {
  assert.equal(storeCreditShare({ totalAmount: 50, payments: [{ method: 'CASH', amount: 100 }] }, 50), 0);
  assert.equal(storeCreditShare({ totalAmount: 50 }, 50), 0);
});
