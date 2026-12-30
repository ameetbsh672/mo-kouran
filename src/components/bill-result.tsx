import { View } from 'react-native';

import { fmt, formatDate, formatMoney, formatUnits } from '@/lib/i18n';
import type { Bill, BillCheck, Cost } from '@/lib/power';
import { useStore } from '@/lib/store';
import { RateChange } from './notices';
import { Card, Icon, Row, Txt } from './ui';

/** What the amount is compared with: the whole bill, or its energy line. */
const figure = (b: Bill, c: Cost) => (b.whole ? c.totalCents : c.energyCents);

export function BillResult({ bill: b, r }: { bill: Bill; r: BillCheck }) {
  const { state, t } = useStore();
  const near = r.nearer === 'spread' ? r.spread! : r.one;
  const difference = b.amountCents - figure(b, near);
  const good = r.verdict === 'match';
  const basis = r.nearer && (r.nearer === 'one' ? t.asOne : fmt(t.asSpread, { n: r.months })).toLowerCase();
  return (
    <>
      <Card>
        <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10 }}>
          <Icon name={good && !r.askAboutSteps ? 'check_circle' : 'flag'} color={good && !r.askAboutSteps ? 'ok' : 'warn'} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt kind="heading">{`${fmt(t[`verdict_${r.verdict}`], { x: formatMoney(Math.abs(difference)) })}${basis ? ` (${basis})` : ''}`}</Txt>
            <Txt>{t[`text_${r.verdict}`]}</Txt>
          </View>
        </View>
        <Row label={t.billPeriod} value={fmt(t.days, { n: r.days })} />
        <Row label={t.units} value={fmt(t.kwh, { n: formatUnits(r.units) })} />
        <Row label={t.energy} value={formatMoney(near.energyCents)} strong={!b.whole} />
        {b.whole && (
          <>
            <Row label={t.rent} value={formatMoney(near.rentCents)} />
            <Row label={t.ourTotal} value={formatMoney(near.totalCents)} strong />
          </>
        )}
        <Row label={t.onBill} value={formatMoney(b.amountCents)} strong />
        <Row label={t.difference} value={formatMoney(difference)} strong color={good ? 'ok' : 'warn'} />
        <RateChange cost={near} />
        {b.whole && <Txt kind="small" color="muted">{t.otherLines}</Txt>}
      </Card>
      {r.spread && (
        <Card tone="accentSoft">
          <Txt kind="heading">{fmt(t.catchUp, { n: r.months })}</Txt>
          <Row label={t.asOne} value={formatMoney(figure(b, r.one))} strong />
          <Row label={fmt(t.asSpread, { n: r.months })} value={formatMoney(figure(b, r.spread))} strong />
          {r.one.energyCents > r.spread.energyCents && (
            <Txt>{fmt(t.catchUpText, { n: r.months, x: formatMoney(r.one.energyCents - r.spread.energyCents) })}</Txt>
          )}
          {(r.nearer === 'spread' || r.askAboutSteps) && <Txt style={{ fontWeight: '600' }}>{fmt(t[`nearer_${r.nearer!}`], { n: r.months })}</Txt>}
        </Card>
      )}
      {(b.estimated || r.ownLower) && (
        <Card tone="warnSoft">
          {r.ownLower && <Txt>{fmt(t.ownLower, { n: formatUnits(r.ownLower.value), d: formatDate(state.lang, r.ownLower.date) })}</Txt>}
          {b.estimated && <Txt>{t.estimatedNote}</Txt>}
        </Card>
      )}
    </>
  );
}
