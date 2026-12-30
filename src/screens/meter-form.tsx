import { Stack } from 'expo-router';
import { useState } from 'react';

import { DateField } from '@/components/date-field';
import { LanguageChoice } from '@/components/language-choice';
import { Screen } from '@/components/screen';
import { Btn, Choices, Field, Txt } from '@/components/ui';
import { confirm, dateError, useLeaveGuard, wholeError } from '@/lib/forms';
import { drop, MAX_VALUE, newId, NO_CHANGE, parseNumber, put, toKey, type Meter } from '@/lib/power';
import { deletePhoto } from '@/lib/photos';
import { TARIFFS, type Phase, type Tariff } from '@/lib/rules';
import { useStore, useToday } from '@/lib/store';

export const WelcomeScreen = () => <MeterForm welcome />;

export function MeterForm({ id, welcome = false }: { id?: string; welcome?: boolean }) {
  const { state, t, update } = useStore();
  const today = useToday();
  const old = state.meters.find((m) => m.id === id);
  const [initial] = useState(() => ({
    name: old?.name ?? '',
    tariff: old?.tariff ?? (null as Tariff | null),
    phase: old?.phase ?? ('single' as Phase),
    billingDay: old ? String(old.billingDay) : '',
    value: '',
    date: toKey(new Date()),
  }));
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const leave = useLeaveGuard(t, !welcome && JSON.stringify(form) !== JSON.stringify(initial));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));

  const errors = {
    tariff: form.tariff ? null : t.checkFields,
    billingDay: wholeError(t, form.billingDay, 1, 31),
    value: old ? null : wholeError(t, form.value, 0, MAX_VALUE),
    date: old ? null : dateError(t, form.date, today),
  };
  const valid = !Object.values(errors).some(Boolean);

  const save = () => {
    setTried(true);
    if (!valid || !form.tariff) return;
    const meter: Meter = {
      id: old?.id ?? newId(),
      name: form.name.trim(),
      tariff: form.tariff,
      phase: form.phase,
      billingDay: parseNumber(form.billingDay)!,
      budgetCents: old?.budgetCents ?? null,
    };
    const first = { ...NO_CHANGE, id: newId(), meterId: meter.id, date: form.date, value: parseNumber(form.value)!, photo: null };
    update((s) => ({
      ...s,
      meterId: old ? s.meterId : meter.id,
      meters: put(s.meters, meter),
      readings: old ? s.readings : [...s.readings, first],
    }));
    // After the welcome screen, the tabs take over by themselves.
    if (!welcome) leave();
  };
  const remove = () =>
    confirm(t, t.deleteMeterAsk, t.deleteMeterText, t.delete, () => {
      state.readings.filter((r) => r.meterId === id).forEach((r) => deletePhoto(r.photo));
      if (state.meters.length > 1) leave();
      update((s) => {
        const meters = drop(s.meters, id!);
        return {
          ...s,
          meters,
          meterId: s.meterId === id ? (meters[0]?.id ?? null) : s.meterId,
          readings: s.readings.filter((r) => r.meterId !== id),
          bills: s.bills.filter((b) => b.meterId !== id),
        };
      });
    });

  return (
    <>
      {!welcome && <Stack.Screen options={{ title: old ? t.editMeter : t.newMeter }} />}
      <Screen
        footer={
          <>
            {tried && !valid && <Txt kind="small" color="warn">{t.checkFields}</Txt>}
            <Btn kind="main" label={welcome ? t.start : t.save} onPress={save} />
            {old && <Btn kind="danger" label={t.delete} onPress={remove} />}
          </>
        }>
        {welcome && (
          <>
            <LanguageChoice />
            <Txt>{t.welcomeText}</Txt>
          </>
        )}
        <Txt style={{ fontWeight: '600' }} color={tried && errors.tariff ? 'warn' : 'ink'}>{t.tariff}</Txt>
        <Choices label={t.tariff} value={form.tariff} onChange={(tariff) => set({ tariff })} options={TARIFFS.map((v) => ({ value: v, label: v }))} />
        <Txt kind="small" color="muted">{form.tariff ? t[`tariff_${form.tariff}`] : t.tariffHint}</Txt>
        {!old && (
          <>
            <Field label={t.lastReading} hint={t.lastReadingHint} value={form.value} onChange={(value) => set({ value })} error={tried ? errors.value : null} />
            <DateField label={t.lastReadingDate} value={form.date} onChange={(date) => set({ date })} error={errors.date} />
          </>
        )}
        <Field label={t.billingDay} hint={t.billingDayHint} value={form.billingDay} onChange={(billingDay) => set({ billingDay })} error={tried ? errors.billingDay : null} />
        <Txt style={{ fontWeight: '600' }}>{t.phase}</Txt>
        <Choices
          label={t.phase}
          value={form.phase}
          onChange={(phase) => set({ phase })}
          options={(['single', 'three'] as const).map((v) => ({ value: v, label: t[`phase_${v}`] }))}
        />
        <Txt kind="small" color="muted">{t.phaseHint}</Txt>
        {!welcome && <Field label={t.meterName} hint={t.meterNameHint} value={form.name} onChange={(name) => set({ name })} numeric={false} />}
      </Screen>
    </>
  );
}
