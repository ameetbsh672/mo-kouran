import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Btn, Card, Choices, Field, IconBtn, Txt } from '@/components/ui';
import { confirm, moneyError, useLeaveGuard, wholeError } from '@/lib/forms';
import { fmt, moneyText } from '@/lib/i18n';
import { drop, goodSteps, newId, parseMoney, parseNumber, put, tablesFor, toKey, validDate } from '@/lib/power';
import { TARIFFS, type Tariff, type TariffTable } from '@/lib/rules';
import { useMeter, useStore } from '@/lib/store';

const MAX_UNITS = 1_000_000;
/** The figures of a table as typed text. A new table starts from the latest one, so only changes need typing. */
const figures = (x: TariffTable) => ({
  minimum: moneyText(x.minimumCents),
  single: moneyText(x.rentCents.single),
  three: moneyText(x.rentCents.three),
  steps: x.steps.map((p) => ({ id: newId(), upTo: p.upTo === null ? '' : String(p.upTo), rate: (p.rateCents / 100).toFixed(2) })),
});

export function RatesForm({ id }: { id?: string }) {
  const { state, t, update } = useStore();
  const meter = useMeter();
  const old = state.tables.find((x) => x.id === id);
  const [initial] = useState(() => {
    const tariff: Tariff = old?.tariff ?? meter?.tariff ?? '110';
    return {
      tariff,
      date: old?.effectiveDate ?? toKey(new Date()),
      source: old?.source ?? '',
      ...figures(old ?? tablesFor(state.tables, tariff)[0]),
    };
  });
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const leave = useLeaveGuard(t, JSON.stringify(form) !== JSON.stringify(initial));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const setStep = (key: string, change: { upTo?: string; rate?: string }) =>
    setForm((f) => ({ ...f, steps: f.steps.map((p) => (p.id === key ? { ...p, ...change } : p)) }));

  const isLast = (i: number) => i === form.steps.length - 1;
  const upToError = (i: number) => {
    if (isLast(i)) return null;
    const bad = wholeError(t, form.steps[i].upTo, 1, MAX_UNITS);
    return bad ?? (i > 0 && parseNumber(form.steps[i].upTo)! <= (parseNumber(form.steps[i - 1].upTo) ?? 0) ? t.badSteps : null);
  };
  const taken = state.tables.some((x) => x.id !== id && x.tariff === form.tariff && x.effectiveDate === form.date);
  const errors = {
    date: !validDate(form.date) ? t.badDate : taken ? t.rateTaken : null,
    minimum: moneyError(t, form.minimum),
    single: moneyError(t, form.single),
    three: moneyError(t, form.three),
  };
  const valid = !Object.values(errors).some(Boolean) && form.steps.every((p, i) => !upToError(i) && !moneyError(t, p.rate));
  const show = (e: string | null) => (tried ? e : null);

  /** The new step goes just before the last one, which has no limit. */
  const addStep = () => setForm((f) => ({ ...f, steps: [...f.steps.slice(0, -1), { id: newId(), upTo: '', rate: '' }, f.steps[f.steps.length - 1]] }));

  const save = () => {
    setTried(true);
    if (!valid) return;
    const steps = form.steps.map((p, i) => ({ upTo: isLast(i) ? null : parseNumber(p.upTo)!, rateCents: parseMoney(p.rate)! }));
    if (!goodSteps(steps)) return;
    const table: TariffTable = {
      id: old?.id ?? newId(),
      tariff: form.tariff,
      effectiveDate: form.date,
      minimumCents: parseMoney(form.minimum)!,
      rentCents: { single: parseMoney(form.single)!, three: parseMoney(form.three)! },
      steps,
      source: form.source.trim(),
    };
    update((s) => ({ ...s, tables: put(s.tables, table) }));
    leave();
  };
  const remove = () =>
    confirm(t, t.deleteAsk, t.cannotUndo, t.delete, () => {
      update((s) => ({ ...s, tables: drop(s.tables, id!) }));
      leave();
    });

  return (
    <Screen
      footer={
        <>
          {tried && !valid && <Txt kind="small" color="warn">{t.checkFields}</Txt>}
          <Btn kind="main" label={t.save} onPress={save} />
          {old && <Btn kind="danger" label={t.delete} onPress={remove} />}
        </>
      }>
      <Txt style={{ fontWeight: '600' }}>{t.tariff}</Txt>
      <Choices
        label={t.tariff}
        value={form.tariff}
        onChange={(tariff) => set(old ? { tariff } : { tariff, ...figures(tablesFor(state.tables, tariff)[0]) })}
        options={TARIFFS.map((v) => ({ value: v, label: v }))}
      />
      <DateField label={t.startDate} value={form.date} onChange={(date) => set({ date })} error={errors.date} />
      <Field label={t.minimum} value={form.minimum} onChange={(minimum) => set({ minimum })} error={show(errors.minimum)} />
      <Field label={t.rentSingle} value={form.single} onChange={(single) => set({ single })} error={show(errors.single)} />
      <Field label={t.rentThree} value={form.three} onChange={(three) => set({ three })} error={show(errors.three)} />
      <Card>
        <Txt kind="heading">{t.steps}</Txt>
        <Txt kind="small" color="muted">{t.stepsHint}</Txt>
        {form.steps.map((p, i) => (
          <View key={p.id} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
            <View style={{ flexGrow: 1, flexBasis: 100 }}>
              {isLast(i) ? (
                <Txt style={{ minHeight: 50, textAlignVertical: 'center', lineHeight: 50 }}>{t.above}</Txt>
              ) : (
                <Field label={t.upTo} value={p.upTo} onChange={(upTo) => setStep(p.id, { upTo })} error={show(upToError(i))} />
              )}
            </View>
            <View style={{ flexGrow: 1, flexBasis: 100 }}>
              <Field label={t.rate} value={p.rate} onChange={(rate) => setStep(p.id, { rate })} error={show(moneyError(t, p.rate))} />
            </View>
            {!isLast(i) && (
              <IconBtn label={fmt(t.removeStep, { n: i + 1 })} onPress={() => set({ steps: form.steps.filter((q) => q.id !== p.id) })} />
            )}
          </View>
        ))}
        <Btn icon="add" label={t.addStep} onPress={addStep} />
      </Card>
      <Field label={t.source} value={form.source} onChange={(source) => set({ source })} numeric={false} />
    </Screen>
  );
}
