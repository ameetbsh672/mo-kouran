import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import { checkState, type State } from './power';

const VERSION = 1;
// Children first: rows go away before the ones they point to.
const TABLES = ['setting', 'reading', 'bill', 'meter', 'tariff_step', 'tariff'];
const SCHEMA = `
  CREATE TABLE setting (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE meter (
    id TEXT PRIMARY KEY NOT NULL, position INTEGER NOT NULL, name TEXT NOT NULL, tariff TEXT NOT NULL,
    phase TEXT NOT NULL, billing_day INTEGER NOT NULL, budget_cents INTEGER
  );
  CREATE TABLE reading (
    id TEXT PRIMARY KEY NOT NULL, meter TEXT NOT NULL REFERENCES meter(id), date TEXT NOT NULL, value INTEGER NOT NULL,
    photo TEXT, change TEXT NOT NULL, old_end INTEGER NOT NULL, new_start INTEGER NOT NULL, UNIQUE (meter, date)
  );
  CREATE TABLE bill (
    id TEXT PRIMARY KEY NOT NULL, meter TEXT NOT NULL REFERENCES meter(id), start_date TEXT NOT NULL, end_date TEXT NOT NULL,
    start_value INTEGER NOT NULL, end_value INTEGER NOT NULL, amount_cents INTEGER NOT NULL, whole INTEGER NOT NULL,
    estimated INTEGER NOT NULL, change TEXT NOT NULL, old_end INTEGER NOT NULL, new_start INTEGER NOT NULL
  );
  CREATE TABLE tariff (
    id TEXT PRIMARY KEY NOT NULL, tariff TEXT NOT NULL, effective_date TEXT NOT NULL, minimum_cents INTEGER NOT NULL,
    rent_single_cents INTEGER NOT NULL, rent_three_cents INTEGER NOT NULL, source TEXT NOT NULL
  );
  CREATE TABLE tariff_step (
    tariff TEXT NOT NULL REFERENCES tariff(id), position INTEGER NOT NULL, up_to_units INTEGER, rate_cents INTEGER NOT NULL,
    PRIMARY KEY (tariff, position)
  );
`;

let opening: Promise<SQLiteDatabase> | null = null;
function database() {
  opening ??= open().catch((e) => {
    opening = null; // so "Try again" really tries again
    throw e;
  });
  return opening;
}
async function open() {
  const db = await openDatabaseAsync('mo-kouran.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (version > VERSION) throw new Error('Data is from a newer version of the app');
  if (version < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA);
      await db.execAsync(`PRAGMA user_version = ${VERSION}`);
    });
  }
  return db;
}

/** null on first launch. Throws when saved data cannot be read. */
export async function loadState(): Promise<State | null> {
  const db = await database();
  const settings = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM setting');
  const setting = (key: string) => settings.find((x) => x.key === key)?.value;
  const lang = setting('lang');
  if (!lang) return null;
  const bills = await db.getAllAsync<{ whole: number; estimated: number }>(
    `SELECT id, meter AS meterId, start_date AS startDate, end_date AS endDate, start_value AS startValue, end_value AS endValue,
      amount_cents AS amountCents, whole, estimated, change, old_end AS oldEnd, new_start AS newStart FROM bill`,
  );
  const tariffs = await db.getAllAsync<{ id: string; single: number; three: number }>(
    `SELECT id, tariff, effective_date AS effectiveDate, minimum_cents AS minimumCents, rent_single_cents AS single,
      rent_three_cents AS three, source FROM tariff`,
  );
  const steps = await db.getAllAsync<{ tariff: string }>(
    'SELECT tariff, up_to_units AS upTo, rate_cents AS rateCents FROM tariff_step ORDER BY tariff, position',
  );
  return checkState({
    lang,
    meterId: setting('meter') ?? null,
    meters: await db.getAllAsync(
      'SELECT id, name, tariff, phase, billing_day AS billingDay, budget_cents AS budgetCents FROM meter ORDER BY position',
    ),
    readings: await db.getAllAsync(
      'SELECT id, meter AS meterId, date, value, photo, change, old_end AS oldEnd, new_start AS newStart FROM reading',
    ),
    bills: bills.map((b) => ({ ...b, whole: b.whole === 1, estimated: b.estimated === 1 })),
    tables: tariffs.map(({ single, three, ...x }) => ({
      ...x,
      rentCents: { single, three },
      steps: steps.filter((p) => p.tariff === x.id).map(({ tariff: _, ...p }) => p),
    })),
  });
}

/** Writes everything in one transaction: it all lands, or none of it does. */
export async function saveState(s: State) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    for (const table of TABLES) await db.execAsync(`DELETE FROM ${table}`);
    const insert = async (table: string, rows: SQLiteBindValue[][]) => {
      if (!rows.length) return;
      const statement = await db.prepareAsync(`INSERT INTO ${table} VALUES (${rows[0].map(() => '?').join(', ')})`);
      try {
        for (const row of rows) await statement.executeAsync(row);
      } finally {
        await statement.finalizeAsync();
      }
    };
    await insert('setting', [['lang', s.lang], ...(s.meterId === null ? [] : [['meter', s.meterId]])]);
    await insert('meter', s.meters.map((m, i) => [m.id, i, m.name, m.tariff, m.phase, m.billingDay, m.budgetCents]));
    await insert('reading', s.readings.map((r) => [r.id, r.meterId, r.date, r.value, r.photo, r.change, r.oldEnd, r.newStart]));
    await insert('bill', s.bills.map((b) => [
      b.id, b.meterId, b.startDate, b.endDate, b.startValue, b.endValue, b.amountCents, Number(b.whole), Number(b.estimated),
      b.change, b.oldEnd, b.newStart,
    ]));
    await insert('tariff', s.tables.map((x) => [
      x.id, x.tariff, x.effectiveDate, x.minimumCents, x.rentCents.single, x.rentCents.three, x.source,
    ]));
    await insert('tariff_step', s.tables.flatMap((x) => x.steps.map((p, i) => [x.id, i, p.upTo, p.rateCents])));
  });
}
