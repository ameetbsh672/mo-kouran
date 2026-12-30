import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';

import { Btn, Txt } from '@/components/ui';
import { StoreProvider, useStore } from '@/lib/store';
import { useDark, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <StoreProvider renderFailed={(actions) => <LoadFailed {...actions} />}>
      <Navigation />
    </StoreProvider>
  );
}

function LoadFailed({ t, retry, startOver }: { t: ReturnType<typeof useStore>['t']; retry: () => void; startOver: () => void }) {
  const theme = useTheme();
  useEffect(() => SplashScreen.hide(), []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: theme.bg }}>
      <Txt kind="heading">{t.loadFailed}</Txt>
      <Btn kind="main" label={t.retry} onPress={retry} />
      <Btn
        kind="danger"
        label={t.startOver}
        onPress={() =>
          Alert.alert(t.eraseAsk, t.cannotUndo, [
            { text: t.cancel, style: 'cancel' },
            { text: t.startOver, style: 'destructive', onPress: startOver },
          ])
        }
      />
    </View>
  );
}

function Navigation() {
  const theme = useTheme();
  const { state, t } = useStore();
  const base = useDark() ? DarkTheme : DefaultTheme;

  useEffect(() => SplashScreen.hide(), []);

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: theme.accent, background: theme.bg, card: theme.bg, text: theme.ink, border: theme.line },
      }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShadowVisible: false }}>
        <Stack.Protected guard={state.meters.length === 0}>
          <Stack.Screen name="welcome" options={{ title: t.welcomeTitle }} />
        </Stack.Protected>
        <Stack.Protected guard={state.meters.length > 0}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="reading" options={{ title: '' }} />
          <Stack.Screen name="bill" options={{ title: '' }} />
          <Stack.Screen name="budget" options={{ title: t.budget }} />
          <Stack.Screen name="meter" options={{ title: '' }} />
          <Stack.Screen name="rates" options={{ title: t.ratesTitle }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
