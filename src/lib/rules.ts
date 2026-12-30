// Every number that comes from CEB's tariff notices, with its date and source.

export const TARIFFS = ['110A', '110', '120', '140'] as const;
export type Tariff = (typeof TARIFFS)[number];
export type Phase = 'single' | 'three';

/** `upTo` is the last unit of the step in the month, or null for the last step. */
export type Step = { upTo: number | null; rateCents: number };
export type TariffTable = {
  id: string;
  tariff: Tariff;
  effectiveDate: string;
  minimumCents: number;
  /** Meter rental a month. */
  rentCents: Record<Phase, number>;
  steps: Step[];
  source: string;
};

export const CHECKED_ON = '2026-12-30';

const LIMITS = [25, 50, 75, 100, 200, 250, 300, 500, 1000, 1500, 2000, null];
const steps = (rates: number[]): Step[] => rates.map((rateCents, i) => ({ upTo: LIMITS[i], rateCents }));

/** Meter Rental Rates from 1 February 2023, left unchanged by GN 473 of 2026. */
const RENT = { single: 2000, three: 12000 };

const social = steps([218, 304, 328, 545, 615, 702, 790, 1046, 1068, 1091, 1113, 1136]);
const from2023 = steps([316, 438, 474, 545, 615, 702, 790, 1046, 1068, 1091, 1113, 1136]);
const from2026 = steps([363, 504, 545, 627, 707, 807, 909, 1203, 1228, 1255, 1280, 1306]);

const table = (tariff: Tariff, effectiveDate: string, minimumCents: number, list: Step[], source: string): TariffTable => ({
  id: `${tariff}-${effectiveDate}`, tariff, effectiveDate, minimumCents, rentCents: RENT, steps: list, source,
});
const GN_2022 = 'GN 1804 of 2022';
const GN_2026 = 'GN 473 of 2026';

export const TABLES: TariffTable[] = [
  // GN 473 of 2026 left 110A unchanged.
  table('110A', '2023-02-01', 3100, social, GN_2022),
  table('110', '2023-02-01', 4400, from2023, GN_2022),
  table('120', '2023-02-01', 18400, from2023, GN_2022),
  table('140', '2023-02-01', 36900, from2023, GN_2022),
  table('110', '2026-05-01', 5060, from2026, GN_2026),
  table('120', '2026-05-01', 21160, from2026, GN_2026),
  table('140', '2026-05-01', 42435, from2026, GN_2026),
];

export const TARIFF_URL = 'https://ceb.mu/customer-corner/electricity-tariffs-and-applicable-rates';
