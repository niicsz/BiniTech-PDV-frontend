export type WeekDay = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface DeliverySchedule {
  enabled: boolean;
  minHours: number;
  maxDays: number;
  opensAt: string;
  closesAt: string;
  days: WeekDay[];
}

export interface ScheduleDay {
  date: string;
  label: string;
  times: string[];
}

export const PREORDER_MAX_QUANTITY = 99;

export const WEEK_DAYS: readonly { value: WeekDay; label: string }[] = [
  { value: 'MONDAY', label: 'Segunda' },
  { value: 'TUESDAY', label: 'Terça' },
  { value: 'WEDNESDAY', label: 'Quarta' },
  { value: 'THURSDAY', label: 'Quinta' },
  { value: 'FRIDAY', label: 'Sexta' },
  { value: 'SATURDAY', label: 'Sábado' },
  { value: 'SUNDAY', label: 'Domingo' },
];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const BRASILIA_OFFSET = 3 * HOUR;
const SLOT = 30 * MINUTE;
const CHECKOUT_MARGIN = 15 * MINUTE;

const BY_UTC_DAY: readonly WeekDay[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export function defaultSchedule(): DeliverySchedule {
  return {
    enabled: false,
    minHours: 24,
    maxDays: 30,
    opensAt: '08:00',
    closesAt: '18:00',
    days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  };
}

export function brasiliaDate(instant: number | string): string {
  return brasilia(instant).toISOString().slice(0, 10);
}

export function scheduleDays(schedule: DeliverySchedule, now = Date.now()): ScheduleDay[] {
  const earliest = now - BRASILIA_OFFSET + schedule.minHours * HOUR + CHECKOUT_MARGIN;
  const today = Date.parse(`${brasiliaDate(now)}T00:00:00Z`);
  const first = milliseconds(schedule.opensAt);
  const last = milliseconds(schedule.closesAt);
  const days: ScheduleDay[] = [];
  for (let offset = 0; offset <= schedule.maxDays; offset++) {
    const day = today + offset * DAY;
    if (!schedule.days.includes(weekDay(day))) continue;
    const times: string[] = [];
    for (let slot = first; slot <= last; slot += SLOT) {
      if (day + slot >= earliest) times.push(new Date(slot).toISOString().slice(11, 16));
    }
    if (times.length > 0) {
      days.push({ date: new Date(day).toISOString().slice(0, 10), label: dayLabel(day), times });
    }
  }
  return days;
}

export function scheduledInstant(date: string, time: string): string {
  return `${date}T${time}:00-03:00`;
}

export function scheduleLabel(instant: string): string {
  const local = brasilia(instant);
  return `${dayLabel(local.getTime())}, às ${local.toISOString().slice(11, 16)}`;
}

export function leadTimeLabel(hours: number): string {
  if (hours % 24 === 0) return hours === 24 ? '1 dia' : `${hours / 24} dias`;
  return hours === 1 ? '1 hora' : `${hours} horas`;
}

function brasilia(instant: number | string): Date {
  return new Date(new Date(instant).getTime() - BRASILIA_OFFSET);
}

function milliseconds(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * HOUR + minutes * MINUTE;
}

function weekDay(day: number): WeekDay {
  return BY_UTC_DAY[new Date(day).getUTCDay()];
}

function dayLabel(day: number): string {
  const name = WEEK_DAYS.find((entry) => entry.value === weekDay(day))!.label.toLowerCase();
  const [, month, date] = new Date(day).toISOString().slice(0, 10).split('-');
  return `${name}, ${date}/${month}`;
}
