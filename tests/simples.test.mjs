import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SIMPLES, currentPeriod, simplesValidationError } from '../src/app/fiscal/simples-rules.ts';

const valido = { activity: '01', classTrib: '000001', ibsRate: 1.25, cbsRate: 2.75, ratesPeriod: '2027-01' };

test('aceita o padrão sem alíquotas e as duas alíquotas com o mês', () => {
  assert.equal(simplesValidationError(DEFAULT_SIMPLES), null);
  assert.equal(simplesValidationError(valido), null);
  assert.equal(simplesValidationError({ ...valido, ibsRate: 0, cbsRate: 100 }), null);
  assert.equal(simplesValidationError({ ...valido, ibsRate: 1.2345 }), null);
});

test('recusa cClassTrib fora de 6 dígitos', () => {
  assert.match(simplesValidationError({ ...valido, classTrib: '00001' }), /6 dígitos/);
  assert.match(simplesValidationError({ ...valido, classTrib: '00000a' }), /6 dígitos/);
});

test('recusa só uma alíquota, fora de 0 a 100 ou com mais de 4 casas', () => {
  assert.match(simplesValidationError({ ...valido, cbsRate: null }), /duas alíquotas/);
  assert.match(simplesValidationError({ ...valido, ibsRate: -1 }), /entre 0 e 100/);
  assert.match(simplesValidationError({ ...valido, cbsRate: 100.5 }), /CBS deve estar entre 0 e 100/);
  assert.match(simplesValidationError({ ...valido, ibsRate: 1.23456 }), /4 casas/);
});

test('com alíquotas exige o mês do PGDAS-D', () => {
  assert.match(simplesValidationError({ ...valido, ratesPeriod: null }), /mês do PGDAS-D/);
  assert.match(simplesValidationError({ ...valido, ratesPeriod: '2027-13' }), /mês do PGDAS-D/);
});

test('mês corrente no formato AAAA-MM', () => {
  assert.equal(currentPeriod(new Date(2027, 0, 5)), '2027-01');
  assert.equal(currentPeriod(new Date(2026, 11, 31)), '2026-12');
});
