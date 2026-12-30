import { useColorScheme } from 'react-native';

const light = {
  bg: '#FAF6EE',
  card: '#FFFFFF',
  ink: '#2A2013',
  muted: '#6A5C48',
  line: '#E3D9C7',
  accent: '#8A4B00',
  onAccent: '#FFFFFF',
  accentSoft: '#FBE7C6',
  warn: '#A3341F',
  warnSoft: '#FAE4DE',
  ok: '#23693F',
};
const dark: typeof light = {
  bg: '#16120B',
  card: '#231D14',
  ink: '#F5EDE0',
  muted: '#BFB09A',
  line: '#463B2A',
  accent: '#FFBE5C',
  onAccent: '#3A2200',
  accentSoft: '#4A3512',
  warn: '#FF9C85',
  warnSoft: '#40211B',
  ok: '#7CCB98',
};

export type Theme = typeof light;
export const useDark = () => useColorScheme() === 'dark';
export const useTheme = (): Theme => (useDark() ? dark : light);
