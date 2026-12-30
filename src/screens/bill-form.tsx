import { Stack } from 'expo-router';
import { useState } from 'react';

import { BillResult } from '@/components/bill-result';
import { ChangeFields, changeDraft, readChange } from '@/components/change-fields';
import { DateField } from '@/components/date-field';
import { RatesFooter } from '@/components/notices';
import { Screen } from '@/components/screen';
import { Btn, Card, Choices, Field, Toggle, Txt } from '@/components/ui';
import { confirm, dateError, moneyError, useLeaveGuard, wholeError } from '@/lib/forms';
import { moneyText } from '@/lib/i18n';
import { checkBill, cycleAt, drop, MAX_VALUE, newId, parseMoney, parseNumber, put, toKey, type Bill, type State } from '@/lib/power';
import { useStore, useToday } from '@/lib/store';

function initialForm(s: State, old?: Bill) {
  const last = s.bills.filter((b) => b.meterId === s.meterId).sort((a, b) => a.endDate.localeCompare(b.endDate)).at(-1);
  const meter = s.meters.find((m) => m.id === s.meterId);
  const today = toKey(new Date());
  return {
    startDate: old?.startDate ?? last?.endDate ?? cycleAt(meter?.billingDay ?? 1, today).start,
    startValue: String(old?.startValue ?? last?.endValue ?? ''),
    endDate: old?.endDate ?? today,
    endValue: String(old?.endValue ?? ''),
    change: changeDraft(old),
    amount: old ? moneyText(old.amountCents) : '',
    whole: old?.whole ?? true,
    estimated: old?.estimated ?? false,
  };
}

export function BillForm({ id }: { id?: string }) {
  const { state, t, update } = useStore();
  const today = useToday();
  const old = state.bills.find((b) => b.id === id);
  const [initial] = useState(() => initialForm(state, old));
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const leave = useLeaveGuard(t, JSON.stringify(form) !== JSON.stringify(initial));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));

  const errors = {
    startDate: dateError(t, form.startDate, today),
    startValue: wholeError(t, form.startValue, 0, MAX_VALUE),
    endDate: dateError(t, form.endDate, today) ?? (form.endDate <= form.startDate ? t.billDates : null),
    endValue: wholeError(t, form.endValue, 0, MAX_VALUE),
    amount: moneyError(t, form.amount),
  };
  const values = errors.startValue || errors.endValue ? null : { start: parseNumber(form.startValue)!, end: parseNumber(form.endValue)! };
  const change = values && readChange(form.change, values.start, values.end);
  const amountCents = parseMoney(form.amount);
  const meterId = old?.meterId ?? state.meterId;
  const bill: Bill | null = meterId && change && amountCents !== null && !Object.values(errors).some(Boolean)
    ? {
        ...change, id: old?.id ?? 'new', meterId, startDate: form.startDate, endDate: form.endDate, startValue: values.start, endValue: values.end,
        amountCents, whole: form.whole, estimated: form.estimated,
      }
    : null;
  const result = bill && checkBill(state, bill);
  const show = (e: string | null) => (tried ? e : null);

  const save = () => {
    setTried(true);
    if (!bill) return;
    update((s) => ({ ...s, bills: put(s.bills, { ...bill, id: old?.id ?? newId() }) }));
    leave();
  };
  const remove = () =>
    confirm(t, t.deleteAsk, t.cannotUndo, t.delete, () => {
      update((s) => ({ ...s, bills: drop(s.bills, id!) }));
      leave();
    });

  return (
    <>
      <Stack.Screen options={{ title: old ? t.editBill : t.checkBill }} />
      <Screen
        footer={
          <>
            {tried && !bill && <Txt kind="small" color="warn">{t.checkFields}</Txt>}
            <Btn kind="main" label={t.save} onPress={save} />
            {old && <Btn kind="danger" label={t.delete} onPress={remove} />}
          </>
        }>
        {old && bill && result && <Result bill={bill} result={result} />}
        <Card>
          <DateField label={`${t.billStart} (${t.date.toLowerCase()})`} value={form.startDate} onChange={(startDate) => set({ startDate })} error={errors.startDate} />
          <Field label={`${t.billStart} (kWh)`} value={form.startValue} onChange={(startValue) => set({ startValue })} error={show(errors.startValue)} />
        </Card>
        <Card>
          <DateField label={`${t.billEnd} (${t.date.toLowerCase()})`} value={form.endDate} onChange={(endDate) => set({ endDate })} error={errors.endDate} />
          <Field label={`${t.billEnd} (kWh)`} value={form.endValue} onChange={(endValue) => set({ endValue })} error={show(errors.endValue)} />
          <Toggle label={t.estimated} hint={t.estimatedHint} value={form.estimated} onChange={(estimated) => set({ estimated })} />
        </Card>
        {values && values.end < values.start && (
          <ChangeFields draft={form.change} onChange={(c) => set({ change: c })} before={values.start} after={values.end} tried={tried} />
        )}
        <Card>
          <Field
            label={t.amount}
            value={form.amount}
            onChange={(amount) => set({ amount })}
            hint={form.whole ? t.amountHint_whole : t.amountHint_energy}
            error={show(errors.amount)}
          />
          <Txt style={{ fontWeight: '600' }}>{t.amountIs}</Txt>
          <Choices
            label={t.amountIs}
            value={form.whole ? 'whole' : 'energy'}
            onChange={(v) => set({ whole: v === 'whole' })}
            options={(['whole', 'energy'] as const).map((v) => ({ value: v, label: t[`amount_${v}`] }))}
          />
        </Card>
        {!old && (bill && result ? <Result bill={bill} result={result} /> : (
          <Card tone="accentSoft">
            <Txt>{t.resultEmpty}</Txt>
          </Card>
        ))}
        <RatesFooter />
      </Screen>
    </>
  );
}

function Result({ bill, result }: { bill: Bill; result: ReturnType<typeof checkBill> }) {
  const { t } = useStore();
  if (typeof result !== 'string') return <BillResult bill={bill} r={result} />;
  return (
    <Card tone="warnSoft">
      <Txt>{result === 'rates' ? t.noRates : t.checkFields}</Txt>
    </Card>
  );
}
