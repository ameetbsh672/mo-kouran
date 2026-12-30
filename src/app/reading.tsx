import { useLocalSearchParams } from 'expo-router';

import { ReadingForm } from '@/screens/reading-form';

export default function ReadingRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ReadingForm key={id} id={id} />;
}
