import { router } from 'expo-router';
import { Alert, Linking } from 'react-native';

import { LanguageChoice } from '@/components/language-choice';
import { RatesFooter } from '@/components/notices';
import { Screen } from '@/components/screen';
import { Btn, Card, ListItem, Row, Txt } from '@/components/ui';
import { pickBackup, shareBackup } from '@/lib/files';
import { confirm } from '@/lib/forms';
import { fmt, formatDate, formatMoney } from '@/lib/i18n';
import { emptyState, tablesFor } from '@/lib/power';
import { deletePhoto, writePhotos } from '@/lib/photos';
import { meterName } from '@/lib/report';
import { TARIFF_URL, TARIFFS } from '@/lib/rules';
import { useStore } from '@/lib/store';

export function SettingsScreen() {
  const { state, t, update } = useStore();

  const save = () => shareBackup(t, state).catch(() => Alert.alert(t.failed));
  const restore = async () => {
    let next: Awaited<ReturnType<typeof pickBackup>>;
    try {
      next = await pickBackup();
    } catch {
      Alert.alert(t.badBackup);
      return;
    }
    if (!next) return;
    const { state: restored, photos } = next;
    confirm(t, t.restoreAsk, t.restoreAskText, t.replace, () => {
      writePhotos(photos).then(
        () => {
          update(() => restored);
          Alert.alert(t.restored);
        },
        () => Alert.alert(t.failed),
      );
    });
  };
  const erase = () =>
    confirm(t, t.eraseAsk, t.cannotUndo, t.delete, () => {
      state.readings.forEach((r) => deletePhoto(r.photo));
      update((s) => emptyState(s.lang));
    });

  const used = TARIFFS.filter((x) => state.meters.some((m) => m.tariff === x) || state.tables.some((r) => r.tariff === x));
  const own = new Set(state.tables.map((x) => x.id));
  const from = (d: string) => fmt(t.ratesFrom, { d: formatDate(state.lang, d) });
  const range = (cents: number[]) => `${formatMoney(cents[0])} – ${(cents[cents.length - 1] / 100).toFixed(2)}`;

  return (
    <Screen title={t.tabSettings}>
      <Card>
        <Txt kind="heading">{t.meters}</Txt>
        {state.meters.map((m) => (
          <ListItem
            key={m.id}
            title={meterName(t, state, m)}
            detail={`${t.tariff} ${m.tariff} · ${t[`phase_${m.phase}`]}`}
            onPress={() => router.push({ pathname: '/meter', params: { id: m.id } })}
          />
        ))}
        <Btn icon="add" label={t.addMeter} onPress={() => router.push('/meter')} />
      </Card>
      <Card>
        <Txt kind="heading">{t.language}</Txt>
        <LanguageChoice />
      </Card>
      <Card>
        <Txt kind="heading">{t.rates}</Txt>
        <Txt kind="small" color="muted">{t.ratesHint}</Txt>
        {used.flatMap((tariff) => tablesFor(state.tables, tariff)).map((x) => {
          const title = `${x.tariff} · ${from(x.effectiveDate)}`;
          const rates = range(x.steps.map((p) => p.rateCents));
          return own.has(x.id) ? (
            <ListItem key={x.id} title={title} detail={[rates, x.source].filter(Boolean).join(' · ')} onPress={() => router.push({ pathname: '/rates', params: { id: x.id } })} />
          ) : (
            <Row key={x.id} label={`${title} · ${x.source}`} value={rates} />
          );
        })}
        <Btn icon="add" label={t.addRates} onPress={() => router.push('/rates')} />
        <Btn icon="open_in_new" label={t.openTariff} onPress={() => Linking.openURL(TARIFF_URL).catch(() => Alert.alert(t.failed))} />
      </Card>
      <Card>
        <Txt kind="heading">{t.backup}</Txt>
        <Txt color="muted">{t.backupHint}</Txt>
        <Btn label={t.saveBackup} icon="save" onPress={save} />
        <Btn label={t.restore} icon="upload_file" onPress={restore} />
      </Card>
      <Btn kind="danger" label={t.erase} onPress={erase} />
      <Txt kind="small" color="muted">{t.about}</Txt>
      <RatesFooter />
    </Screen>
  );
}
