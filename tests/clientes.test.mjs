import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  amountProblem, creditApprovalCovers, debtorGroups, formatPhoneInput, isCompletePhone, openCreditOf, parseAmount, receiptMessage,
  selectedTotal, toOpenCreditSale,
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

test('lê o valor recebido do jeito que o caixa digita', () => {
  assert.deepEqual(['20', '20,5', '20,50', 'R$ 1.234,56', '1234.5', '1.234', ' 7,1 ', '0,01'].map(parseAmount), [
    20, 20.5, 20.5, 1234.56, 1234.5, 1234, 7.1, 0.01,
  ]);
  assert.deepEqual(['', 'abc', '20,555', '1,2,3', '-5'].map(parseAmount), [null, null, null, null, null]);
});

test('só aceita valor entre um centavo e o que o cliente deve', () => {
  assert.equal(amountProblem(30, 50), '');
  assert.equal(amountProblem(50, 50), '');
  assert.match(amountProblem(null, 50), /válido/);
  assert.match(amountProblem(0, 50), /maior que zero/);
  assert.match(amountProblem(50.01, 50), /passa do que o cliente deve, que é R\$\s50,00/);
});

test('avisa quanto ainda falta depois de receber parte', () => {
  assert.match(receiptMessage({ amount: 20, remaining: 30 }), /^R\$\s20,00 recebidos\. Ainda deve R\$\s30,00\.$/);
  assert.match(receiptMessage({ amount: 50, remaining: 0 }), /^R\$\s50,00 recebidos\.$/);
  assert.match(receiptMessage({ amount: 50 }), /^R\$\s50,00 recebidos\.$/);
});

test('mostra quanto da venda o cliente já pagou', () => {
  const partial = sale('a', { creditPayments: [{ amount: 10.1 }, { amount: 5.2 }] });
  assert.equal(toOpenCreditSale(partial).paid, 15.3);
  assert.equal(toOpenCreditSale(sale('b')).paid, 0);
});
