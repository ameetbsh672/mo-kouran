import { useLocalSearchParams } from 'expo-router';

import { BillForm } from '@/screens/bill-form';

export default function BillRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <BillForm key={id} id={id} />;
}
