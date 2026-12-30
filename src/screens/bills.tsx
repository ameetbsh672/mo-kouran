import { router } from 'expo-router';

import { MeterPicker, RatesFooter } from '@/components/notices';
import { Screen } from '@/components/screen';
import { Btn, Card, ListItem, Txt } from '@/components/ui';
import { fmt, formatDate, formatMoney } from '@/lib/i18n';
import { checkBill, type Bill } from '@/lib/power';
import { useStore } from '@/lib/store';

export function BillsScreen() {
  const { state, t } = useStore();
  const bills = state.bills.filter((b) => b.meterId === state.meterId).sort((a, b) => b.endDate.localeCompare(a.endDate));

  const item = (b: Bill) => {
    const r = checkBill(state, b);
    const known = typeof r !== 'string';
    const difference = known ? Math.abs(r.nearer === 'spread' ? r.spreadDifferenceCents! : r.differenceCents) : 0;
    const good = known && r.verdict === 'match' && !r.askAboutSteps;
    return (
      <ListItem
        key={b.id}
        icon={good ? 'check_circle' : 'flag'}
        color={good ? 'ok' : known ? 'warn' : 'muted'}
        title={formatDate(state.lang, b.endDate)}
        detail={!known ? t.noRates : r.askAboutSteps ? fmt(t.catchUp, { n: r.months }) : fmt(t[`verdict_${r.verdict}`], { x: formatMoney(difference) })}
        value={formatMoney(b.amountCents)}
        onPress={() => router.push({ pathname: '/bill', params: { id: b.id } })}
      />
    );
  };

  return (
    <Screen title={t.tabBills}>
      <MeterPicker />
      <Btn kind="main" icon="add" label={t.checkBill} onPress={() => router.push('/bill')} />
      <Card>
        {bills.length ? bills.map(item) : (
          <>
            <Txt kind="heading">{t.noBills}</Txt>
            <Txt color="muted">{t.noBillsText}</Txt>
          </>
        )}
      </Card>
      {bills.length > 0 && <RatesFooter />}
    </Screen>
  );
}
