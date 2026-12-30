import { fmt, formatDate } from '@/lib/i18n';
import type { Cost } from '@/lib/power';
import { meterName } from '@/lib/report';
import { CHECKED_ON } from '@/lib/rules';
import { useStore } from '@/lib/store';
import { Choices, Txt } from './ui';

/** Goes under every result that uses a rate. */
export function RatesFooter() {
  const { state, t } = useStore();
  return (
    <Txt kind="small" color="muted">
      {`${fmt(t.ratesChecked, { d: formatDate(state.lang, CHECKED_ON) })}. ${t.disclaimer}`}
    </Txt>
  );
}

/** Says so when the rates changed inside the period. */
export function RateChange({ cost }: { cost: Cost }) {
  const { state, t } = useStore();
  return cost.changedOn.map((d) => (
    <Txt key={d} kind="small" color="muted">{fmt(t.changedNote, { d: formatDate(state.lang, d) })}</Txt>
  ));
}

/** Shown only when there is a choice. */
export function MeterPicker() {
  const { state, t, update } = useStore();
  if (state.meters.length < 2) return null;
  return (
    <Choices
      label={t.meter}
      value={state.meterId}
      onChange={(meterId) => update((s) => ({ ...s, meterId }))}
      options={state.meters.map((m) => ({ value: m.id, label: meterName(t, state, m) }))}
    />
  );
}
