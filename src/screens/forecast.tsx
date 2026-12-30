import { router } from 'expo-router';

import { MeterPicker, RateChange, RatesFooter } from '@/components/notices';
import { Screen } from '@/components/screen';
import { Btn, Card, Gauge, Row, Txt } from '@/components/ui';
import { fmt, formatDate, formatMoney, formatPace, formatUnits } from '@/lib/i18n';
import { forecast, MIN_DAYS, readingsOf, target, track, type Forecast, type Meter } from '@/lib/power';
import { useMeter, useStore, useToday } from '@/lib/store';

export function ForecastScreen() {
  const { state, t } = useStore();
  const today = useToday();
  const meter = useMeter();
  if (!meter) return null;
  const f = forecast(state, meter, today);
  const readings = readingsOf(state, meter.id);
  const broken = readings.find((r) => r.id === track(readings).broken.at(-1));
  const day = (key: string) => formatDate(state.lang, key);

  return (
    <Screen title={t.tabForecast}>
      <MeterPicker />
      {broken && (
        <Card tone="warnSoft">
          <Txt style={{ fontWeight: '600' }}>{fmt(t.brokenTitle, { d: day(broken.date) })}</Txt>
          <Txt>{t.brokenText}</Txt>
          <Btn label={t.fix} onPress={() => router.push({ pathname: '/reading', params: { id: broken.id } })} />
        </Card>
      )}
      {'units' in f ? <ForecastCard f={f} /> : (
        <Card tone="accentSoft">
          <Txt kind="heading">{fmt(t.waitTitle, { d: day(f.readFrom) })}</Txt>
          <Txt>{fmt(t.waitText, { n: MIN_DAYS, d: day(f.cycle.start) })}</Txt>
        </Card>
      )}
      <Btn kind="main" icon="add" label={t.addReading} onPress={() => router.push('/reading')} />
      <BudgetCard meter={meter} f={'units' in f ? f : null} />
      <RatesFooter />
    </Screen>
  );
}

function ForecastCard({ f }: { f: Forecast }) {
  const { state, t } = useStore();
  const day = (key: string) => formatDate(state.lang, key);
  return (
    <Card>
      <Txt color="muted">{fmt(t.expected, { d: day(f.cycle.end) })}</Txt>
      {f.cost ? (
        <Txt style={{ fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{formatMoney(f.cost.totalCents)}</Txt>
      ) : (
        <Txt style={{ fontWeight: '600' }}>{t.noRates}</Txt>
      )}
      <Row label={t.expectedUnits} value={fmt(t.kwh, { n: formatUnits(f.units) })} />
      {f.cost && (
        <>
          <Row label={t.energy} value={formatMoney(f.cost.energyCents)} />
          <Row label={t.rent} value={formatMoney(f.cost.rentCents)} />
          <RateChange cost={f.cost} />
        </>
      )}
      <Txt kind="small" color="muted">
        {`${fmt(t.basis, { a: day(f.from), b: day(f.to), n: formatPace(f.perDay) })} ${t.otherLines}`}
      </Txt>
    </Card>
  );
}

function BudgetCard({ meter, f }: { meter: Meter; f: Forecast | null }) {
  const { state, t } = useStore();
  const edit = () => router.push('/budget');
  if (meter.budgetCents === null) return <Btn icon="savings" label={t.setBudget} onPress={edit} />;
  const x = f?.cost ? target(state, meter, f, meter.budgetCents) : null;
  const over = !!f?.cost && f.cost.totalCents > meter.budgetCents;
  return (
    <Card>
      <Row label={t.budget} value={formatMoney(meter.budgetCents)} strong />
      {f?.cost && <Row label={t.expectedShort} value={formatMoney(f.cost.totalCents)} strong color={over ? 'warn' : 'ok'} />}
      {/* The budget sits two thirds of the way along. */}
      {f?.cost && <Gauge value={f.cost.totalCents / (meter.budgetCents * 1.5)} mark={2 / 3} color={over ? 'warn' : 'ok'} />}
      {f?.cost && !x && <Txt color="warn">{t.budgetLow}</Txt>}
      {f && x && (
        <>
          <Txt style={{ fontWeight: '600' }}>
            {x.perDayLeft > 0 ? fmt(t.budgetFits, { n: formatPace(x.perDayLeft), d: formatDate(state.lang, f.cycle.end) }) : t.budgetUsed}
          </Txt>
          <Row label={t.budgetMax} value={fmt(t.budgetMaxValue, { u: formatUnits(x.units), n: formatPace(x.perDay) })} />
        </>
      )}
      <Btn label={t.edit} onPress={edit} />
    </Card>
  );
}
