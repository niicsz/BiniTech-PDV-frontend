import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  EXTRA_USER_MONTHLY_PRICE,
  PAID_PLANS,
  PLAN_MONTHLY_PRICE,
  PLAN_NAMES,
  brl,
  cycleAmount,
  cycleSummary,
  isPaidPlan,
  operatorsLabel,
  parseCycle,
  productsLabel,
  yearlyLinkNotice,
  yearlyPrice,
} from '../src/app/core/plans.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('o anual custa 10 mensalidades do plano escolhido', () => {
  assert.equal(cycleAmount('starter', 'MONTHLY'), 99);
  assert.equal(cycleAmount('pro', 'YEARLY'), 1490);
  assert.equal(cycleAmount('enterprise', 'YEARLY'), 3490);
});

test('o link só pré-seleciona o anual com ciclo=anual ou YEARLY', () => {
  assert.equal(parseCycle('anual'), 'YEARLY');
  assert.equal(parseCycle(' Anual '), 'YEARLY');
  assert.equal(parseCycle('yearly'), 'YEARLY');
  assert.equal(parseCycle('mensal'), 'MONTHLY');
  assert.equal(parseCycle(null), 'MONTHLY');
  assert.equal(parseCycle('qualquer'), 'MONTHLY');
});

test('o aviso do link mostra o valor anual do plano', () => {
  assert.equal(
    yearlyLinkNotice('pro'),
    'Plano anual selecionado: R$ 1.490 cobrados uma vez por ano depois do teste grátis.',
  );
});

test('o resumo perto do botão mostra plano, ciclo e valor', () => {
  assert.match(cycleSummary('pro', 'YEARLY'), /^Pro anual: R\$ 1\.490 cobrados uma vez por ano/);
  assert.match(cycleSummary('starter', 'MONTHLY'), /^Starter mensal: R\$ 99 por mês/);
  assert.match(cycleSummary('enterprise', 'YEARLY'), /Nada é cobrado agora\.$/);
});

test('plano fora da tabela não gera resumo nem aviso com R$ 0', () => {
  for (const plan of ['free', 'enterprise-x', '__proto__', 'constructor', '']) {
    assert.equal(isPaidPlan(plan), false);
    assert.equal(cycleSummary(plan, 'YEARLY'), '');
    assert.equal(cycleSummary(plan, 'MONTHLY'), '');
    assert.equal(yearlyLinkNotice(plan), '');
  }
  assert.equal(isPaidPlan('pro'), true);
  assert.match(cycleSummary('pro', 'YEARLY'), /^Pro anual: R\$ 1\.490/);
});

test('a página de preços para buscadores bate com a tabela de planos', () => {
  const page = read('public/precos.md');
  for (const plan of PAID_PLANS) {
    const title = `## ${PLAN_NAMES[plan]}: R$ ${brl(cycleAmount(plan, 'MONTHLY'))}/mês ou R$ ${brl(cycleAmount(plan, 'YEARLY'))}/ano`;
    const section = page.split(title)[1]?.split('\n## ')[0].toLowerCase();
    assert.ok(section, `falta "${title}"`);
    assert.ok(section.includes(productsLabel(plan)), `limite de produtos do ${plan}`);
    assert.ok(section.includes(`- ${operatorsLabel(plan)} de caixa`), `limite de operadores do ${plan}`);
  }
  const extra = `R$ ${EXTRA_USER_MONTHLY_PRICE}/mês ou R$ ${brl(yearlyPrice(EXTRA_USER_MONTHLY_PRICE))}/ano`;
  assert.ok(page.includes(`Operador adicional: ${extra}`));
});

test('o resumo em llms.txt usa o menor e o maior preço da tabela', () => {
  const prices = PAID_PLANS.map((plan) => PLAN_MONTHLY_PRICE[plan]);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const summary = read('public/llms.txt');
  assert.ok(summary.includes(`R$ ${brl(low)} a R$ ${brl(high)} por mês`));
  assert.ok(summary.includes(`R$ ${brl(yearlyPrice(low))} a R$ ${brl(yearlyPrice(high))} por ano`));
});

test('os dados estruturados do index.html trazem os preços da tabela', () => {
  const html = read('src/index.html');
  const found = [...html.matchAll(/"price": "(\d+)"/g)].map((match) => Number(match[1]));
  const expected = PAID_PLANS.flatMap((plan) => [cycleAmount(plan, 'MONTHLY'), cycleAmount(plan, 'YEARLY')]);
  assert.deepEqual([...new Set(found)].sort((a, b) => a - b), expected.sort((a, b) => a - b));
  assert.ok(html.includes(`"lowPrice": "${Math.min(...expected)}"`));
  assert.ok(html.includes(`"highPrice": "${Math.max(...expected)}"`));
});
