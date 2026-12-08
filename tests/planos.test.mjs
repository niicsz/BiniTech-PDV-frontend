import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cycleAmount, cycleSummary, isPaidPlan, parseCycle, yearlyLinkNotice } from '../src/app/core/plans.ts';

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
