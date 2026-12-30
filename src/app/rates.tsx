import { useLocalSearchParams } from 'expo-router';

import { RatesForm } from '@/screens/rates-form';

export default function RatesRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <RatesForm key={id} id={id} />;
}
