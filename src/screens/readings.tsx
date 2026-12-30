import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { MeterPicker, RatesFooter } from '@/components/notices';
import { Screen } from '@/components/screen';
import { Btn, Card, ListItem, Txt } from '@/components/ui';
import { UsageChart } from '@/components/usage-chart';
import { shareReadings } from '@/lib/files';
import { fmt, formatDate, formatUnits } from '@/lib/i18n';
import { history, readingsOf, track, type Reading } from '@/lib/power';
import { useMeter, useStore, useToday } from '@/lib/store';

export function ReadingsScreen() {
  const { state, t } = useStore();
  const today = useToday();
  const meter = useMeter();
  const [busy, setBusy] = useState(false);
  if (!meter) return null;
  const readings = readingsOf(state, meter.id);
  const { units, broken } = track(readings);
  const months = history(state, meter, today);

  const share = async () => {
    setBusy(true);
    await shareReadings(t, state, meter).catch(() => Alert.alert(t.failed));
    setBusy(false);
  };
  const detail = (r: Reading, first: boolean) => {
    const used = units.get(r.id);
    const text = first ? t.readingFirst : used === undefined ? t.readingLower : fmt(t.readingItem, { n: formatUnits(used) });
    return [text, r.change !== 'none' && t[`change_${r.change}`], r.photo && t.hasPhoto].filter(Boolean).join(' · ');
  };

  return (
    <Screen title={t.tabReadings}>
      <MeterPicker />
      <Btn kind="main" icon="add" label={t.addReading} onPress={() => router.push('/reading')} />
      {readings.length === 0 ? (
        <Card>
          <Txt kind="heading">{t.noReadings}</Txt>
          <Txt color="muted">{t.noReadingsText}</Txt>
        </Card>
      ) : (
        <>
          <Card>
            <Txt kind="heading" accessibilityRole="header">{t.usage}</Txt>
            <Txt kind="small" color="muted">{months.length ? t.usageHint : t.noUsage}</Txt>
            {months.length > 0 && <UsageChart key={meter.id} months={months} />}
          </Card>
          <Card>
            <Txt kind="heading" accessibilityRole="header">{t.tabReadings}</Txt>
            {[...readings].reverse().map((r) => (
              <ListItem
                key={r.id}
                icon={broken.includes(r.id) ? 'flag' : r.photo ? 'photo_camera' : 'speed'}
                color={broken.includes(r.id) ? 'warn' : 'muted'}
                title={formatDate(state.lang, r.date)}
                detail={detail(r, r === readings[0])}
                value={formatUnits(r.value)}
                onPress={() => router.push({ pathname: '/reading', params: { id: r.id } })}
              />
            ))}
          </Card>
          <Btn icon="share" label={t.sharePdf} disabled={busy} onPress={share} />
          {months.length > 0 && <RatesFooter />}
        </>
      )}
    </Screen>
  );
}
