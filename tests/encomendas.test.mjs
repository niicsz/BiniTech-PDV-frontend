import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  brasiliaDate,
  defaultSchedule,
  leadTimeLabel,
  scheduleDays,
  scheduleLabel,
  scheduledInstant,
} from '../src/app/delivery/schedule.ts';

const MONDAY_NOON = Date.parse('2026-12-14T15:00:00Z');
const bakery = { ...defaultSchedule(), enabled: true };

test('oferece só dias e horários que a API aceita', () => {
  const days = scheduleDays(bakery, MONDAY_NOON);

  assert.equal(days[0].date, '2026-12-15');
  assert.equal(days[0].label, 'terça, 15/12');
  assert.equal(days[0].times[0], '12:30');
  assert.equal(days[0].times.at(-1), '18:00');
  assert.equal(days[1].times[0], '08:00');
  assert.equal(days.at(-1).date, '2027-01-13');
  assert.ok(days.every((day) => !day.label.startsWith('domingo')));
});

test('pula o dia que não tem mais horário e usa a data de Brasília perto da meia-noite', () => {
  const lateNight = Date.parse('2026-12-15T02:30:00Z');

  assert.equal(brasiliaDate(lateNight), '2026-12-14');
  assert.equal(scheduleDays({ ...bakery, minHours: 1 }, lateNight)[0].date, '2026-12-15');
  assert.equal(scheduleDays(bakery, lateNight)[0].date, '2026-12-16');
});

test('horário final quebrado não gera opção depois do fechamento', () => {
  const [day] = scheduleDays({ ...bakery, minHours: 1, opensAt: '09:15', closesAt: '10:30' }, MONDAY_NOON);

  assert.deepEqual(day.times, ['09:15', '09:45', '10:15']);
});

test('a data enviada e a data mostrada são a mesma', () => {
  const instant = scheduledInstant('2026-12-19', '15:00');

  assert.equal(new Date(instant).toISOString(), '2026-12-19T18:00:00.000Z');
  assert.equal(scheduleLabel(instant), 'sábado, 19/12, às 15:00');
  assert.equal(scheduleLabel('2026-12-20T00:30:00Z'), 'sábado, 19/12, às 21:30');
});

test('antecedência aparece em dias quando fecha em dias', () => {
  assert.equal(leadTimeLabel(1), '1 hora');
  assert.equal(leadTimeLabel(12), '12 horas');
  assert.equal(leadTimeLabel(24), '1 dia');
  assert.equal(leadTimeLabel(72), '3 dias');
});
