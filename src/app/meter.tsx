import { useLocalSearchParams } from 'expo-router';

import { MeterForm } from '@/screens/meter-form';

export default function MeterRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <MeterForm key={id} id={id} />;
}
