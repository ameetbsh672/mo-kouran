import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ChangeFields, changeDraft, readChange } from '@/components/change-fields';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Btn, Card, Field, Txt } from '@/components/ui';
import { confirm, dateError, useLeaveGuard, wholeError } from '@/lib/forms';
import { fmt, formatDate, formatPace, formatUnits } from '@/lib/i18n';
import { daysBetween, drop, MAX_VALUE, newId, parseNumber, put, readingsOf, toKey, unitsBetween, type Reading } from '@/lib/power';
import { deletePhoto, keepPhoto, photosSupported, photoUri, takePhoto } from '@/lib/photos';
import { useStore, useToday } from '@/lib/store';

type Photo = { value: string; isNew: boolean } | null;

export function ReadingForm({ id }: { id?: string }) {
  const { state, t, update } = useStore();
  const today = useToday();
  const old = state.readings.find((r) => r.id === id);
  const [initial] = useState(() => ({
    value: old ? String(old.value) : '',
    date: old?.date ?? toKey(new Date()),
    change: changeDraft(old),
    // A photo not yet copied into the app has isNew.
    photo: (old?.photo ? { value: old.photo, isNew: false } : null) as Photo,
  }));
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const leave = useLeaveGuard(t, JSON.stringify(form) !== JSON.stringify(initial));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));

  const meterId = old?.meterId ?? state.meterId;
  const others = readingsOf(state, meterId).filter((r) => r.id !== id);
  const before = others.findLast((r) => r.date < form.date);
  const after = others.find((r) => r.date > form.date);
  const value = wholeError(t, form.value, 0, MAX_VALUE) ? null : parseNumber(form.value)!;
  const day = (key: string) => formatDate(state.lang, key);

  const change = value === null ? null : readChange(form.change, before?.value ?? 0, value);
  const lower = value !== null && !!before && value < before.value;
  const tooHigh = value !== null && after?.change === 'none' && value > after.value;
  const errors = {
    value: wholeError(t, form.value, 0, MAX_VALUE) ?? (tooHigh ? fmt(t.aboveNext, { n: formatUnits(after.value), d: day(after.date) }) : null),
    date: dateError(t, form.date, today) ?? (others.some((r) => r.date === form.date) ? t.dateTaken : null),
  };
  const used = before && value !== null && change ? unitsBetween(before.value, value, change) : null;
  const since = before && used !== null && !errors.date
    ? fmt(t.since, { n: formatUnits(used), d: day(before.date), x: formatPace(used / daysBetween(before.date, form.date)) })
    : null;

  const addPhoto = async (from: 'camera' | 'library') => {
    try {
      const uri = await takePhoto(from);
      if (uri === 'refused') Alert.alert(t.cameraRefused);
      else if (uri) set({ photo: { value: uri, isNew: true } });
    } catch {
      Alert.alert(t.failed);
    }
  };

  const save = async () => {
    setTried(true);
    if (errors.value || errors.date || !change || value === null || !meterId || busy) return;
    setBusy(true);
    let photo: string | null;
    try {
      photo = form.photo?.isNew ? await keepPhoto(form.photo.value) : (form.photo?.value ?? null);
    } catch {
      setBusy(false);
      Alert.alert(t.failed);
      return;
    }
    const reading: Reading = { ...change, id: old?.id ?? newId(), meterId, date: form.date, value, photo };
    update((s) => ({ ...s, readings: put(s.readings, reading) }));
    if (old && old.photo !== photo) deletePhoto(old.photo);
    leave();
  };
  const remove = () =>
    confirm(t, t.deleteAsk, t.cannotUndo, t.delete, () => {
      update((s) => ({ ...s, readings: drop(s.readings, id!) }));
      deletePhoto(old!.photo);
      leave();
    });

  return (
    <>
      <Stack.Screen options={{ title: old ? t.editReading : t.newReading }} />
      <Screen
        footer={
          <>
            {tried && lower && !change && <Txt kind="small" color="warn">{t.checkFields}</Txt>}
            <Btn kind="main" label={t.save} disabled={busy} onPress={save} />
            {old && <Btn kind="danger" label={t.delete} disabled={busy} onPress={remove} />}
          </>
        }>
        <Field
          label={t.value}
          value={form.value}
          onChange={(v) => set({ value: v })}
          hint={since ?? t.valueHint}
          error={tried || tooHigh ? errors.value : null}
        />
        {lower && <ChangeFields draft={form.change} onChange={(c) => set({ change: c })} before={before.value} after={value} tried={tried} />}
        <DateField label={t.date} value={form.date} onChange={(date) => set({ date })} error={errors.date} />
        {photosSupported && (
          <Card>
            <Txt style={{ fontWeight: '600' }}>{t.photo}</Txt>
            {form.photo && (
              <Image
                source={{ uri: form.photo.isNew ? form.photo.value : photoUri(form.photo.value) }}
                accessibilityLabel={t.photo}
                contentFit="contain"
                style={{ width: '100%', aspectRatio: 4 / 3 }}
              />
            )}
            <Btn icon="photo_camera" label={t.takePhoto} onPress={() => addPhoto('camera')} />
            <Btn icon="photo_library" label={t.choosePhoto} onPress={() => addPhoto('library')} />
            {form.photo && <Btn kind="danger" label={t.removePhoto} onPress={() => set({ photo: null })} />}
          </Card>
        )}
      </Screen>
    </>
  );
}
