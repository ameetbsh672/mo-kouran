const day = 86400000;
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ago = (n) => key(new Date(Date.now() - n * day));
// The billing month always began 16 days ago, so the forecast is the same on any day.
const start = new Date(Date.now() - 16 * day);
const monthsBack = (n) => key(new Date(start.getFullYear(), start.getMonth() - n, start.getDate(), 12));
const none = { change: 'none', oldEnd: 0, newStart: 0 };
const used = [212, 238, 251, 229, 263, 287, 305, 276];
let total = 45210;
const readings = used.map((n, i) => {
  const r = { ...none, id: `r${i}`, meterId: 'home', date: monthsBack(used.length - i), value: total, photo: i % 2 ? `p${i}.jpg` : null };
  total += n;
  return r;
});
readings.push({ ...none, id: 'last', meterId: 'home', date: monthsBack(0), value: total, photo: null });
readings.push({ ...none, id: 'now', meterId: 'home', date: ago(1), value: total + 141, photo: 'now.jpg' });
const bill = { ...none, meterId: 'home', whole: true, estimated: false };
const bills = [
  { ...bill, id: 'catchup', startDate: monthsBack(3), endDate: monthsBack(0), startValue: 1000, endValue: 1300, amountCents: 213500, estimated: true },
  { ...bill, id: 'ok', startDate: monthsBack(4), endDate: monthsBack(3), startValue: 800, endValue: 1000, amountCents: 123700 },
];
const meter = { id: 'home', name: 'Home', tariff: '110', phase: 'single', billingDay: start.getDate(), budgetCents: 180000 };
const steps = [[50, 4], [100, 6.5], [300, 9], [null, 12.5]].map(([upTo, r]) => ({ upTo, rateCents: r * 100 }));
const table = { id: 'own', tariff: '110', effectiveDate: ago(-40), minimumCents: 5500, rentCents: { single: 2000, three: 12000 }, steps, source: 'Example' };
const state = { lang: 'en', meterId: 'home', meters: [meter], readings, bills, tables: [table] };
const save = (over) => ({ 'mo-kouran/state': { ...state, ...over } });
const shop = { ...meter, id: 'shop', name: 'Shop', budgetCents: null };

export default {
  storage: save({}),
  shots: [
    { name: 'welcome', path: '/welcome', storage: {}, height: 1100 },
    { name: 'first-run', path: '/welcome', storage: {}, endsAt: '/', steps: [{ tap: '120' }, { type: '45210', into: 'Last bill’s reading (kWh)' }, { type: '14', into: 'Usual billing day' }, { tap: 'Start' }, { wait: 500 }] },
    { name: 'bill-saved', path: '/bills', endsAt: '/bills', storage: save({ bills: [] }), steps: [{ tap: 'Check a bill' }, { type: '1000', into: 'Previous reading (kWh)' }, { type: '1141', into: 'Current reading (kWh)' }, { type: '838', into: 'Amount on the bill (Rs)' }, { tap: 'Save' }, { wait: 500 }] },
    { name: 'forecast', path: '/', height: 1000, readme: 'What the next bill will cost' },
    { name: 'forecast-wait', path: '/', storage: save({ meters: [{ ...meter, budgetCents: null }, shop], readings: readings.slice(0, -1) }) },
    { name: 'forecast-lower', path: '/', storage: save({ readings: [...readings.slice(0, -1), { ...readings.at(-1), value: 90 }] }), height: 1100 },
    { name: 'readings', path: '/readings', height: 1500, readme: 'Units a month and every reading' },
    { name: 'reading', path: '/reading', steps: [{ type: String(total + 150), into: 'Number on the meter (kWh)' }] },
    { name: 'reading-lower', path: '/reading', steps: [{ type: '60', into: 'Number on the meter (kWh)' }, { tap: 'New meter' }], height: 1000 },
    { name: 'bills', path: '/bills' },
    { name: 'bills-empty', path: '/bills', storage: save({ bills: [] }) },
    { name: 'bill', path: '/bill?id=catchup', height: 2050, readme: 'A catch-up bill, checked both ways' },
    { name: 'bill-new', path: '/bill', height: 1400 },
    { name: 'budget', path: '/budget' },
    { name: 'settings', path: '/settings', height: 1700 },
    { name: 'meter', path: '/meter?id=home', height: 1000 },
    { name: 'rates', path: '/rates?id=own', height: 1500, readme: 'Type in new rates when they change' },
    { name: 'dark-fr', path: '/bill?id=catchup', storage: save({ lang: 'fr' }), dark: true, height: 2100 },
    { name: 'forecast-mfe', path: '/', storage: save({ lang: 'mfe' }), height: 1000 },
  ],
};
