import { router } from 'expo-router';
import { useState } from 'react';

import { Screen } from '@/components/screen';
import { Btn, Field } from '@/components/ui';
import { moneyError } from '@/lib/forms';
import { moneyText } from '@/lib/i18n';
import { parseMoney } from '@/lib/power';
import { useMeter, useStore } from '@/lib/store';

export function BudgetScreen() {
  const { t, update } = useStore();
  const meter = useMeter();
  const old = meter?.budgetCents ?? null;
  const [amount, setAmount] = useState(old === null ? '' : moneyText(old));
  const [tried, setTried] = useState(false);
  const error = moneyError(t, amount) ?? (parseMoney(amount) ? null : t.badMoney);
  const store = (budgetCents: number | null) => {
    update((s) => ({ ...s, meters: s.meters.map((m) => (m.id === s.meterId ? { ...m, budgetCents } : m)) }));
    router.back();
  };
  const save = () => {
    setTried(true);
    if (!error) store(parseMoney(amount));
  };
  return (
    <Screen
      footer={
        <>
          <Btn kind="main" label={t.save} onPress={save} />
          {old !== null && <Btn kind="danger" label={t.removeBudget} onPress={() => store(null)} />}
        </>
      }>
      <Field label={t.budgetField} hint={t.budgetHint} value={amount} onChange={setAmount} error={tried ? error : null} />
    </Screen>
  );
}
