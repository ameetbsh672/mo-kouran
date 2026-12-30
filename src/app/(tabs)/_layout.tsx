import { NativeTabs } from 'expo-router/native-tabs';

import { useStore } from '@/lib/store';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useStore();
  return (
    <NativeTabs
      backgroundColor={theme.card}
      indicatorColor={theme.accentSoft}
      iconColor={{ default: theme.muted, selected: theme.accent }}
      labelStyle={{ default: { color: theme.muted }, selected: { color: theme.ink } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.tabForecast}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="bolt" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="readings">
        <NativeTabs.Trigger.Label>{t.tabReadings}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="speed" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bills">
        <NativeTabs.Trigger.Label>{t.tabBills}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t.tabSettings}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
