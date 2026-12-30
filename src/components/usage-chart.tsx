import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { fmt, formatMoney, formatMonth, formatUnits, shortMonth } from '@/lib/i18n';
import type { Month } from '@/lib/power';
import { useStore } from '@/lib/store';
import { useTheme } from '@/theme';
import { Row, Txt } from './ui';

const HEIGHT = 140;

/** One bar for each billing month. Tapping one shows its figures; the last month is chosen at first. */
export function UsageChart({ months }: { months: Month[] }) {
  const theme = useTheme();
  const { state, t } = useStore();
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = months.find((m) => m.key === picked) ?? months[months.length - 1];
  const most = Math.max(1, ...months.map((m) => m.units));
  const tallest = months.findIndex((m) => m.units === most);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row' }}>
        {months.map((m, i) => {
          const on = m === chosen;
          return (
            <Pressable
              key={m.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatMonth(state.lang, m.key)}: ${fmt(t.kwh, { n: formatUnits(m.units) })}`}
              onPress={() => setPicked(m.key)}
              style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: HEIGHT + 24, width: '100%', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: theme.line }}>
                {(on || i === tallest) && (
                  <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: 12, fontWeight: on ? '700' : '400', fontVariant: ['tabular-nums'] }}>
                    {formatUnits(m.units)}
                  </Txt>
                )}
                <View
                  style={{
                    height: Math.max(2, (m.units / most) * HEIGHT),
                    width: '64%',
                    maxWidth: 28,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: theme.accent,
                    opacity: on ? 1 : 0.5,
                  }}
                />
              </View>
              {/* With many months, every other name leaves room for the rest. */}
              <Txt maxFontSizeMultiplier={1.2} numberOfLines={1} color={on ? 'ink' : 'muted'} style={{ fontSize: 12, marginTop: 6, fontWeight: on ? '700' : '400' }}>
                {months.length <= 8 || on || ((months.length - 1 - i) % 2 === 0 && months[i + 1] !== chosen && months[i - 1] !== chosen) ? shortMonth(state.lang, m.key) : ' '}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
        <Txt style={{ fontWeight: '600' }}>{formatMonth(state.lang, chosen.key)}</Txt>
        <Row label={t.units} value={fmt(t.kwh, { n: formatUnits(chosen.units) })} />
        {chosen.cost && <Row label={`${t.energy} + ${t.rent.toLowerCase()}`} value={formatMoney(chosen.cost.totalCents)} />}
      </View>
      {months.length > 1 && <Txt kind="small" color="muted">{t.tapMonth}</Txt>}
    </View>
  );
}
