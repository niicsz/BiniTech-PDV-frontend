import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  creditApprovalCovers, debtorGroups, formatPhoneInput, isCompletePhone, openCreditOf, selectedTotal, toOpenCreditSale,
} from '../src/app/customers/customer-rules.ts';

const NOW = Date.parse('2026-12-16T15:00:00Z');
const sale = (id, extra) => ({ id, timestamp: '2026-12-10T15:00:00Z', totalAmount: 50, openCredit: 30, items: [], ...extra });

test('agrupa o fiado pelo cadastro, mesmo com o nome escrito diferente', () => {
  const groups = debtorGroups([
    sale('a', { customerId: 'c1', customerName: 'Dona Maria', timestamp: '2026-12-01T15:00:00Z', openCredit: 10.1 }),
    sale('b', { customerId: 'c1', customerName: 'Maria Souza', openCredit: 20.2 }),
    sale('c', { customerName: 'João', customerPhone: '(11) 98888-7777' }),
  ], NOW);
  assert.deepEqual(groups.map(g => [g.name, g.total, g.daysOpen, g.sales.map(s => s.id)]), [
    ['Maria Souza', 30.3, 15, ['a', 'b']],
    ['João', 30, 6, ['c']],
  ]);
});

test('o devido é a parte no fiado, e cai no valor da venda com a API antiga', () => {
  assert.equal(openCreditOf(sale('a')), 30);
  assert.equal(openCreditOf({ id: 'b', totalAmount: 50, returnedAmount: 12.5 }), 37.5);
  assert.equal(toOpenCreditSale(sale('a', { items: [{ productDescription: 'Arroz' }, {}] })).products.join(), 'Arroz,Produto');
});

test('formata o telefone enquanto digita, fixo e celular', () => {
  assert.deepEqual(['1', '11', '113', '1133334444', '11988887777', '119888877771234'].map(formatPhoneInput), [
    '(1', '(11', '(11) 3', '(11) 3333-4444', '(11) 98888-7777', '(11) 98888-7777',
  ]);
  assert.equal(formatPhoneInput(''), '');
  assert.deepEqual(['(11) 98888-7777', '(11) 3333-4444', '(11) 9888'].map(isCompletePhone), [true, true, false]);
});

test('soma só as vendas escolhidas para receber', () => {
  const open = [{ saleId: 'a', amount: 10.1 }, { saleId: 'b', amount: 20.2 }, { saleId: 'c', amount: 5 }];
  assert.equal(selectedTotal(open, new Set(['a', 'b'])), 30.3);
  assert.equal(selectedTotal(open, new Set()), 0);
});

test('a liberação do fiado vale até o valor aprovado e só para aquele cliente', () => {
  const approval = { amount: 60, customer: 'Maria' };
  assert.equal(creditApprovalCovers(approval, 60, 'Maria'), true);
  assert.equal(creditApprovalCovers(approval, 60.01, 'Maria'), false);
  assert.equal(creditApprovalCovers(approval, 10, 'João'), false);
  assert.equal(creditApprovalCovers(null, 10, 'Maria'), false);
});
