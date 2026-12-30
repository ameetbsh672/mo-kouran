/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  charge, checkBill, checkState, cost, cycleAt, emptyState, forecast, history, makeBackup, NO_CHANGE, parseNumber, readBackup,
  tableOn, target, track, unitsBetween, type Bill, type Forecast, type Meter, type Reading, type State,
} from './power.ts';
import type { Tariff } from './rules.ts';

const meter: Meter = { id: 'm', name: '', tariff: '110', phase: 'single', billingDay: 1, budgetCents: null };
const reading = (date: string, value: number, over: Partial<Reading> = {}): Reading => ({ ...NO_CHANGE, id: date, meterId: 'm', date, value, photo: null, ...over });
const state = (readings: Reading[] = [], over: Partial<State> = {}): State => ({ ...emptyState('en'), meterId: 'm', meters: [meter], readings, ...over });
const bill = (over: Partial<Bill>): Bill => ({
  ...NO_CHANGE, id: 'b', meterId: 'm', startDate: '2026-06-01', endDate: '2026-07-01', startValue: 1000, endValue: 1300,
  amountCents: 0, whole: false, estimated: false, ...over,
});
const at = (tariff: Tariff, units: number, date = '2026-06-01') => charge(tableOn([], tariff, date)!, units);
const checked = (s: State, b: Bill) => {
  const r = checkBill(s, b);
  if (typeof r === 'string') throw new Error(r);
  return r;
};

test('worked examples in the spec', () => {
  for (const [units, normal, social] of [
    [10, 5060, 3100], [100, 50975, 34875], [200, 121675, 96375], [300, 207475, 170975], [2100, 2460175, 2129775],
  ]) {
    assert.equal(at('110', units), normal);
    assert.equal(at('110A', units), social);
  }
});

test('minimum charges', () => {
  assert.deepEqual((['110A', '110', '120', '140'] as const).map((t) => at(t, 0)), [3100, 5060, 21160, 42435]);
  assert.deepEqual((['110A', '110', '120', '140'] as const).map((t) => at(t, 0, '2026-04-30')), [3100, 4400, 18400, 36900]);
  assert.equal(tableOn([], '110', '2023-01-31'), null);
});

test('catch-up bill: as one month or spread', () => {
  const r = checked(state(), bill({ startDate: '2026-06-01', endDate: '2026-09-01', amountCents: 207475 }));
  assert.equal(r.months, 3);
  assert.equal(r.one.energyCents, 207475);
  assert.equal(r.spread!.energyCents, 152925);
  assert.equal(r.one.rentCents, r.spread!.rentCents);
  assert.equal(r.one.rentCents, 6000);
  assert.equal(r.nearer, 'one');
  assert.equal(r.askAboutSteps, true);
  assert.equal(checked(state(), bill({ endDate: '2026-09-01', amountCents: 152925 })).askAboutSteps, false);
  assert.equal(r.verdict, 'match');
  assert.equal(r.spreadDifferenceCents, 54550);
});

test('forecast example, with meter rent and rounding', () => {
  const f = forecast(state([reading('2026-06-01', 500), reading('2026-06-15', 640)]), meter, '2026-06-15') as Forecast;
  assert.equal(f.days, 14);
  assert.equal(f.cycleDays, 30);
  assert.equal(f.units, 300);
  assert.deepEqual(f.cost, { energyCents: 207475, rentCents: 2000, totalCents: 209500, changedOn: [] });
});

test('forecast needs five days in this billing month', () => {
  const f = (today: string, ...r: Reading[]) => forecast(state(r), meter, today);
  assert.deepEqual(f('2026-06-04', reading('2026-06-01', 1), reading('2026-06-04', 9)), { cycle: { start: '2026-06-01', end: '2026-07-01' }, readFrom: '2026-06-06' });
  assert.ok('units' in f('2026-06-06', reading('2026-06-01', 1), reading('2026-06-06', 9)));
  // Old readings only.
  assert.ok('readFrom' in f('2026-06-20', reading('2026-05-01', 1), reading('2026-05-20', 9)));
  assert.ok('readFrom' in f('2026-06-20'));
});

test('a reading just before the billing month counts by the day', () => {
  // 10 a day throughout: the total on 1 June lies between two readings.
  const f = forecast(state([reading('2026-05-28', 0), reading('2026-06-11', 140)]), meter, '2026-06-12') as Forecast;
  assert.equal(f.from, '2026-06-01');
  assert.equal(f.units, 300);
  assert.equal(Math.round(f.soFar), 100);
});

test('target finds the most units that fit', () => {
  const s = state([reading('2026-06-01', 500), reading('2026-06-15', 640)]);
  const f = forecast(s, meter, '2026-06-15') as Forecast;
  const x = target(s, meter, f, 100000)!;
  const total = (u: number) => cost([], meter, f.cycle.start, f.cycle.end, u)!.totalCents;
  assert.ok(total(x.units) <= 100000 && total(x.units + 1) > 100000);
  assert.equal(x.perDayLeft, (x.units - 140) / 16);
  assert.equal(target(s, meter, f, 5000), null);
  assert.equal(target(s, meter, f, 30000)!.perDayLeft, 0);
});

test('billing months', () => {
  assert.deepEqual(cycleAt(15, '2026-06-14'), { start: '2026-05-15', end: '2026-06-15' });
  assert.deepEqual(cycleAt(15, '2026-06-15'), { start: '2026-06-15', end: '2026-07-15' });
  assert.deepEqual(cycleAt(31, '2027-02-10'), { start: '2027-01-31', end: '2027-02-28' });
  assert.deepEqual(cycleAt(31, '2027-02-28'), { start: '2027-02-28', end: '2027-03-31' });
  assert.deepEqual(cycleAt(20, '2027-01-05'), { start: '2026-12-20', end: '2027-01-20' });
});

test('lower readings', () => {
  assert.equal(unitsBetween(45210, 45100, NO_CHANGE), null);
  assert.equal(unitsBetween(99950, 30, { ...NO_CHANGE, change: 'rollover' }), 80);
  assert.equal(unitsBetween(45210, 60, { change: 'replaced', oldEnd: 45250, newStart: 10 }), 90);
  assert.equal(unitsBetween(45210, 60, { change: 'replaced', oldEnd: 45000, newStart: 10 }), null);
  const { points, broken } = track([reading('2026-06-01', 500), reading('2026-06-10', 90), reading('2026-06-20', 190)]);
  assert.deepEqual(broken, ['2026-06-10']);
  assert.deepEqual(points.at(-1), { date: '2026-06-20', total: 100 });
});

test('history covers finished months only', () => {
  const s = state([reading('2026-05-03', 0), reading('2026-06-01', 290), reading('2026-07-01', 440), reading('2026-07-20', 600)]);
  const months = history(s, meter, '2026-07-21');
  assert.deepEqual(months.map((m) => [m.key, m.units]), [['2026-05', 310], ['2026-06', 150]]);
  assert.deepEqual(history(state([reading('2026-06-01', 5)]), meter, '2026-07-21'), []);
});

test('a rate change inside a bill is shared by days', () => {
  // 15 April to 15 May: 16 days at the old rates, 14 at the new.
  const c = cost([], meter, '2026-04-15', '2026-05-15', 100)!;
  assert.deepEqual(c.changedOn, ['2026-05-01']);
  assert.equal(c.energyCents, Math.round((16 * at('110', 100, '2026-04-01') + 14 * at('110', 100)) / 30));
  assert.equal(cost([], meter, '2023-01-15', '2023-02-15', 100), null);
  assert.deepEqual(cost([], { ...meter, tariff: '110A' }, '2026-04-15', '2026-05-15', 100)!.changedOn, []);
});

test('bill check', () => {
  const s = state([reading('2026-07-02', 1250)]);
  assert.equal(checked(s, bill({ amountCents: 209500, whole: true })).verdict, 'match');
  assert.equal(checked(s, bill({ amountCents: 209500, whole: false })).differenceCents, 2025);
  assert.equal(checked(s, bill({ amountCents: 250000, whole: true })).verdict, 'above');
  assert.equal(checked(s, bill({ amountCents: 100000, whole: true })).verdict, 'below');
  assert.equal(checked(s, bill({})).ownLower?.value, 1250);
  assert.equal(checked(state([reading('2026-07-02', 1300)]), bill({})).ownLower, null);
  assert.equal(checkBill(s, bill({ endValue: 900 })), 'lower');
  assert.equal(checkBill(s, bill({ endDate: '2026-06-01' })), 'dates');
  assert.equal(checkBill(s, bill({ startDate: '2020-01-01', endDate: '2020-02-01' })), 'rates');
  // Bills of 28 to 33 days are one month, with the steps as they are.
  assert.equal(checked(s, bill({ endDate: '2026-06-29' })).months, 1);
  assert.equal(checked(s, bill({ endDate: '2026-07-04' })).one.energyCents, 207475);
});

test('a table typed in by the user applies from its date', () => {
  const own = { ...tableOn([], '110', '2026-06-01')!, id: 'x', effectiveDate: '2027-01-01', minimumCents: 9900 };
  assert.equal(charge(tableOn([own], '110', '2027-01-01')!, 0), 9900);
  assert.equal(charge(tableOn([own], '110', '2026-12-31')!, 0), 5060);
  assert.equal(charge(tableOn([own], '120', '2027-01-01')!, 0), 21160);
});

test('backup', () => {
  const s = state([reading('2026-06-01', 1, { photo: 'a1.jpg' })], { bills: [bill({})] });
  assert.deepEqual(readBackup(makeBackup(s, { 'a1.jpg': 'AAAA' })), { state: s, photos: { 'a1.jpg': 'AAAA' } });
  assert.equal(readBackup(makeBackup(s, {})).state.readings[0].photo, null);
  assert.throws(() => readBackup('{"app":"mo-lapey","version":1}'));
  assert.throws(() => checkState({ ...s, meters: [] }));
  assert.throws(() => checkState(state([reading('2026-06-01', 1), reading('2026-06-01', 2, { id: 'z' })])));
  const table = tableOn([], '110', '2026-06-01')!;
  assert.throws(() => checkState(state([], { tables: [{ ...table, steps: table.steps.slice(0, 3) }] })));
});

test('typed numbers', () => {
  assert.equal(parseNumber('45,210'), 45210);
  assert.equal(parseNumber('45 210'), 45210);
  assert.equal(parseNumber('abc'), null);
});
