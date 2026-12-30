// All the calculations and the saved data. No React or native imports, so the tests run in Node.
import { TABLES, TARIFFS, type Phase, type Step, type Tariff, type TariffTable } from './rules.ts';

export type Lang = 'en' | 'fr' | 'mfe';
export type Meter = {
  id: string;
  name: string;
  tariff: Tariff;
  phase: Phase;
  /** Usual day of the month for the bill. Short months use their last day. */
  billingDay: number;
  budgetCents: number | null;
};
/** Why a reading can be lower than the one before it. `oldEnd` and `newStart` are only used for a replaced meter. */
export type Change = { change: 'none' | 'replaced' | 'rollover'; oldEnd: number; newStart: number };
export type Reading = Change & { id: string; meterId: string; date: string; value: number; photo: string | null };
export type Bill = Change & {
  id: string;
  meterId: string;
  startDate: string;
  endDate: string;
  startValue: number;
  endValue: number;
  amountCents: number;
  /** The amount is the whole bill, not only its energy line. */
  whole: boolean;
  estimated: boolean;
};
export type State = {
  lang: Lang;
  /** The meter on screen. */
  meterId: string | null;
  meters: Meter[];
  readings: Reading[];
  bills: Bill[];
  /** Tariff tables typed in by the user. */
  tables: TariffTable[];
};
export const emptyState = (lang: Lang): State => ({ lang, meterId: null, meters: [], readings: [], bills: [], tables: [] });
export const NO_CHANGE: Change = { change: 'none', oldEnd: 0, newStart: 0 };

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
/** Replaces the item with the same id in place, or adds it at the end. */
export const put = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
export const drop = <T extends { id: string }>(list: T[], id: string) => list.filter((x) => x.id !== id);

// ---- Dates ----

const pad = (n: number) => String(n).padStart(2, '0');
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon, so no clock change can move it to another day. */
export function fromKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
export const validDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && toKey(fromKey(v)) === v;
export function addDays(date: string, n: number) {
  const d = fromKey(date);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
export const daysBetween = (from: string, to: string) =>
  Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);

// ---- Numbers ----

/** Reads "17,745", "17 745.50" and "17745,50". null when it is not a positive number or zero. */
export function parseNumber(text: string): number | null {
  let s = text.replace(/[\s\u00a0\u202f]/g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}
export function parseMoney(text: string): number | null {
  const n = parseNumber(text);
  return n === null || n > 9_999_999 ? null : roundCents(n * 100);
}
/** Half a cent goes up, even when binary arithmetic lands a hair below it. */
const roundCents = (n: number) => Math.round(n + 1e-6);

// ---- Charges ----

/** The cost of one month's units at one table, never below its minimum. Steps are not scaled to the number of days. */
export function charge(table: TariffTable, units: number) {
  let sum = 0;
  let from = 0;
  for (const step of table.steps) {
    const to = step.upTo ?? Infinity;
    sum += Math.max(0, Math.min(units, to) - from) * step.rateCents;
    from = to;
  }
  return Math.max(table.minimumCents, roundCents(sum));
}

const newestFirst = (a: TariffTable, b: TariffTable) => b.effectiveDate.localeCompare(a.effectiveDate);
/** A table typed in by the user wins over a built-in one of the same date. */
export const tablesFor = (own: TariffTable[], tariff: Tariff) =>
  [...own, ...TABLES].filter((t) => t.tariff === tariff).sort(newestFirst);
export const tableOn = (own: TariffTable[], tariff: Tariff, date: string) =>
  tablesFor(own, tariff).find((t) => t.effectiveDate <= date) ?? null;

export type Cost = {
  energyCents: number;
  rentCents: number;
  /** Energy and meter rent, to the nearest rupee as on a bill. */
  totalCents: number;
  /** Dates inside the period on which the rates changed. */
  changedOn: string[];
};

/**
 * The cost of the units used from `start` to `end`, spread over `months` equal months.
 * When rates change on the way, each table counts for its share of the days: the 2026 notice
 * sets that rule for the bills of May 2026. null when a part has no known rates.
 */
export function cost(own: TariffTable[], meter: Pick<Meter, 'tariff' | 'phase'>, start: string, end: string, units: number, spread = 1, rentMonths = spread): Cost | null {
  const changedOn = [...new Set(tablesFor(own, meter.tariff).map((t) => t.effectiveDate))].filter((d) => d > start && d < end).sort();
  const days = daysBetween(start, end);
  if (days < 1) return null;
  let energy = 0;
  let rent = 0;
  const edges = [start, ...changedOn, end];
  for (let i = 0; i + 1 < edges.length; i++) {
    const table = tableOn(own, meter.tariff, edges[i]);
    if (!table) return null;
    const share = daysBetween(edges[i], edges[i + 1]) / days;
    energy += share * spread * charge(table, units / spread);
    rent += share * rentMonths * table.rentCents[meter.phase];
  }
  const energyCents = roundCents(energy);
  const rentCents = roundCents(rent);
  return { energyCents, rentCents, totalCents: Math.round((energyCents + rentCents) / 100) * 100, changedOn };
}

// ---- Readings ----

export const readingsOf = (s: State, meterId: string | null) =>
  s.readings.filter((r) => r.meterId === meterId).sort((a, b) => a.date.localeCompare(b.date));

/** Units used between two readings, or null when the second is lower and nothing explains it. */
export function unitsBetween(before: number, after: number, c: Change): number | null {
  if (c.change === 'replaced') {
    return c.oldEnd >= before && after >= c.newStart ? c.oldEnd - before + (after - c.newStart) : null;
  }
  if (after >= before) return after - before;
  // The counter went past its last number, such as 99,999.
  return c.change === 'rollover' ? 10 ** String(before).length - before + after : null;
}

export type Point = { date: string; total: number };
/** Running totals since the last break, and the readings that are lower with no reason given. */
export function track(readings: Reading[]) {
  let points: Point[] = [];
  const broken: string[] = [];
  const units = new Map<string, number>();
  readings.forEach((r, i) => {
    const used = i === 0 ? 0 : unitsBetween(readings[i - 1].value, r.value, r);
    if (used === null) {
      broken.push(r.id);
      points = [{ date: r.date, total: 0 }];
      return;
    }
    if (i > 0) units.set(r.id, used);
    points.push({ date: r.date, total: (points.at(-1)?.total ?? 0) + used });
  });
  return { points, broken, units };
}

/** The running total on a day, on a straight line between the readings around it. */
function totalAt(points: Point[], date: string) {
  const next = points.findIndex((p) => p.date >= date);
  if (points[next].date === date) return points[next].total;
  const [a, b] = [points[next - 1], points[next]];
  return a.total + ((b.total - a.total) * daysBetween(a.date, date)) / daysBetween(a.date, b.date);
}

export type Cycle = { start: string; end: string };
/** The billing month that holds a day. It ends on the day the next one starts. */
export function cycleAt(billingDay: number, date: string): Cycle {
  const [y, m] = date.split('-').map(Number);
  const day = (offset: number) => {
    const last = new Date(y, m + offset, 0, 12).getDate();
    return toKey(new Date(y, m - 1 + offset, Math.min(billingDay, last), 12));
  };
  return day(0) <= date ? { start: day(0), end: day(1) } : { start: day(-1), end: day(0) };
}

export const MIN_DAYS = 5;
export type Forecast = {
  cycle: Cycle;
  cycleDays: number;
  /** The figures come from the readings between these two days. */
  from: string;
  to: string;
  days: number;
  perDay: number;
  soFar: number;
  units: number;
  cost: Cost | null;
};
/** The bill at the end of this billing month, or the day from which a reading makes it possible. */
export function forecast(s: State, meter: Meter, today: string): Forecast | { cycle: Cycle; readFrom: string } {
  const cycle = cycleAt(meter.billingDay, today);
  const { points } = track(readingsOf(s, meter.id));
  const last = points.at(-1);
  if (!last) return { cycle, readFrom: today };
  const from = points[0].date > cycle.start ? points[0].date : cycle.start;
  const days = daysBetween(from, last.date);
  if (days < MIN_DAYS) return { cycle, readFrom: addDays(from, MIN_DAYS) };
  const used = last.total - totalAt(points, from);
  const perDay = used / days;
  const cycleDays = daysBetween(cycle.start, cycle.end);
  const units = Math.round(perDay * cycleDays);
  return {
    cycle, cycleDays, from, to: last.date, days, perDay, units,
    // Days before the first reading count at the same pace.
    soFar: perDay * daysBetween(cycle.start, last.date),
    cost: cost(s.tables, meter, cycle.start, cycle.end, units),
  };
}

export type Target = {
  /** The most units the budget pays for in the month. */
  units: number;
  perDay: number;
  /** Units a day that still fit until the end of the month. 0 when they are all used. */
  perDayLeft: number;
};
/** null when the budget is below the least a month can cost, or there are no rates. */
export function target(s: State, meter: Meter, f: Forecast, budgetCents: number): Target | null {
  const fits = (units: number) => {
    const c = cost(s.tables, meter, f.cycle.start, f.cycle.end, units);
    return c !== null && c.totalCents <= budgetCents;
  };
  if (!fits(0)) return null;
  let low = 0;
  let high = 1;
  while (fits(high) && high < 1e7) high *= 2;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid;
  }
  const daysLeft = daysBetween(f.to, f.cycle.end);
  return { units: low, perDay: low / f.cycleDays, perDayLeft: Math.max(0, low - f.soFar) / daysLeft };
}

export type Month = {
  /** YYYY-MM of the calendar month that holds most of it. */
  key: string;
  cycle: Cycle;
  units: number;
  cost: Cost | null;
};
/** Finished billing months, oldest first. A month needs readings over four fifths of its days. */
export function history(s: State, meter: Meter, today: string, max = 12): Month[] {
  const { points } = track(readingsOf(s, meter.id));
  if (points.length < 2) return [];
  const [first, last] = [points[0].date, points.at(-1)!.date];
  const months: Month[] = [];
  for (let c = cycleAt(meter.billingDay, today); c.end > first && months.length < max; c = cycleAt(meter.billingDay, addDays(c.start, -1))) {
    const from = c.start > first ? c.start : first;
    const to = c.end < last ? c.end : last;
    const days = daysBetween(c.start, c.end);
    const covered = daysBetween(from, to);
    if (c.end > today || covered < days * 0.8) continue;
    const units = Math.round(((totalAt(points, to) - totalAt(points, from)) * days) / covered);
    months.push({ key: addDays(c.start, 14).slice(0, 7), cycle: c, units, cost: cost(s.tables, meter, c.start, c.end, units) });
  }
  return months.reverse();
}

// ---- Bills ----

const DAYS_IN_MONTH = 365.25 / 12;
export type BillCheck = {
  units: number;
  days: number;
  /** Whole billing months covered, at least 1. */
  months: number;
  /** Steps used once for all the units. */
  one: Cost;
  /** Steps used again for each month, or null for a bill of one month. */
  spread: Cost | null;
  /** The bill's amount less our figure for the same thing. */
  differenceCents: number;
  spreadDifferenceCents: number | null;
  /** Within a rupee, since bills are rounded. */
  verdict: 'match' | 'above' | 'below';
  /** Which figure the amount is nearer to. */
  nearer: 'one' | 'spread' | null;
  /** Several months look billed as one, at a higher cost. */
  askAboutSteps: boolean;
  /** The user's own later reading that is lower than the bill's end reading. */
  ownLower: Reading | null;
};
export type BillProblem = 'dates' | 'lower' | 'rates';
export function checkBill(s: State, b: Bill): BillCheck | BillProblem {
  const meter = s.meters.find((m) => m.id === b.meterId);
  const days = daysBetween(b.startDate, b.endDate);
  if (!meter || days < 1) return 'dates';
  const units = unitsBetween(b.startValue, b.endValue, b);
  if (units === null) return 'lower';
  const months = Math.max(1, Math.round(days / DAYS_IN_MONTH));
  const one = cost(s.tables, meter, b.startDate, b.endDate, units, 1, months);
  const spread = months > 1 ? cost(s.tables, meter, b.startDate, b.endDate, units, months) : null;
  if (!one) return 'rates';
  const against = (c: Cost) => b.amountCents - (b.whole ? c.totalCents : c.energyCents);
  const differenceCents = against(one);
  const spreadDifferenceCents = spread && against(spread);
  const nearer = spreadDifferenceCents === null ? null : Math.abs(spreadDifferenceCents) < Math.abs(differenceCents) ? 'spread' : 'one';
  const nearest = nearer === 'spread' ? spreadDifferenceCents! : differenceCents;
  // Only readings of the same counter compare: stop at a replaced meter or a rollover.
  const later = readingsOf(s, b.meterId).filter((r) => r.date >= b.endDate);
  const next = later[0]?.change === 'none' ? later[0] : undefined;
  return {
    units, days, months, one, spread, differenceCents, spreadDifferenceCents, nearer,
    askAboutSteps: nearer === 'one' && one.energyCents > spread!.energyCents,
    verdict: Math.abs(nearest) <= 100 ? 'match' : nearest > 0 ? 'above' : 'below',
    ownLower: next && next.value < b.endValue ? next : null,
  };
}

// ---- Saved data and backup ----

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown, min = 0, max = 1e12) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isWhole = (min: number, max = 1e12) => (v: unknown) => isNumber(v, min, max) && Number.isInteger(v);
const isText = (v: unknown) => typeof v === 'string';
const isBoolean = (v: unknown) => typeof v === 'boolean';
const orNull = (test: (v: unknown) => boolean) => (v: unknown) => v === null || test(v);
const oneOf = (list: readonly unknown[]) => (v: unknown) => list.includes(v);

type Shape = Record<string, (v: unknown) => boolean>;
const fits = (shape: Shape) => (v: unknown) => isObject(v) && Object.entries(shape).every(([k, test]) => test(v[k]));
const listOf = (shape: Shape) => (v: unknown) => Array.isArray(v) && v.every(fits(shape));

export const MAX_VALUE = 9_999_999;
const isValue = isWhole(0, MAX_VALUE);
export const isPhotoName = (v: unknown): v is string => typeof v === 'string' && /^[\w-]+\.(jpe?g|png|webp|heic)$/i.test(v);
const isTariff = oneOf(TARIFFS);
const changeShape: Shape = { change: oneOf(['none', 'replaced', 'rollover']), oldEnd: isValue, newStart: isValue };

/** Limits must rise, and only the last step has none. */
export const goodSteps = (steps: Step[]) =>
  steps.length > 0 && steps.every((x, i) => (i === steps.length - 1 ? x.upTo === null : x.upTo !== null && x.upTo > (steps[i - 1]?.upTo ?? 0)));

const stateShape: Shape = {
  lang: oneOf(['en', 'fr', 'mfe']),
  meterId: orNull(isText),
  meters: listOf({
    id: isText, name: isText, tariff: isTariff, phase: oneOf(['single', 'three']),
    billingDay: isWhole(1, 31), budgetCents: orNull(isWhole(1)),
  }),
  readings: listOf({ ...changeShape, id: isText, meterId: isText, date: validDate, value: isValue, photo: orNull(isPhotoName) }),
  bills: listOf({
    ...changeShape, id: isText, meterId: isText, startDate: validDate, endDate: validDate, startValue: isValue, endValue: isValue,
    amountCents: isWhole(0), whole: isBoolean, estimated: isBoolean,
  }),
  tables: listOf({
    id: isText, tariff: isTariff, effectiveDate: validDate, minimumCents: isWhole(0),
    rentCents: fits({ single: isWhole(0), three: isWhole(0) }),
    steps: listOf({ upTo: orNull(isWhole(1)), rateCents: isWhole(0) }),
    source: isText,
  }),
};

/** Throws when the data is not a state this version can use. */
export function checkState(v: unknown): State {
  if (!fits(stateShape)(v)) throw new Error('Not a valid state');
  const s = v as State;
  const unique = (list: unknown[]) => new Set(list).size === list.length;
  for (const list of [s.meters, s.readings, s.bills, s.tables]) {
    if (!unique(list.map((x) => x.id))) throw new Error('Duplicate records');
  }
  const known = new Set(s.meters.map((m) => m.id));
  if (![...s.readings, ...s.bills].every((x) => known.has(x.meterId))) throw new Error('Record without a meter');
  if (!unique(s.readings.map((r) => `${r.meterId} ${r.date}`))) throw new Error('Two readings on one day');
  if (!s.tables.every((t) => goodSteps(t.steps))) throw new Error('Bad tariff steps');
  if (s.meterId === null ? s.meters.length > 0 : !known.has(s.meterId)) throw new Error('No meter chosen');
  return s;
}

const APP = 'mo-kouran';
/** Photo contents as base64, by file name. */
export type Photos = Record<string, string>;
export const makeBackup = (state: State, photos: Photos) => JSON.stringify({ app: APP, version: 1, state, photos });
export function readBackup(text: string): { state: State; photos: Photos } {
  const data: unknown = JSON.parse(text);
  if (!isObject(data) || data.app !== APP || data.version !== 1) throw new Error('Not a backup');
  const state = checkState(data.state);
  const photos = isObject(data.photos) ? data.photos : {};
  if (!Object.entries(photos).every(([name, body]) => isPhotoName(name) && isText(body))) throw new Error('Bad photo');
  // A photo that is not in the file must not leave a broken picture behind.
  return {
    state: { ...state, readings: state.readings.map((r) => (r.photo && !(r.photo in photos) ? { ...r, photo: null } : r)) },
    photos: photos as Photos,
  };
}
