import { View } from 'react-native';

import type { Category, Transaction } from '@/lib/types';

import { TransactionRow } from '../TransactionRow';

export function RecentTransactions({
  items,
  byId,
}: {
  items: Transaction[];
  byId: Map<string, Category>;
}) {
  return (
    <View>
      {items.map((tx) => (
        <TransactionRow key={tx.id} tx={tx} byId={byId} showDate />
      ))}
    </View>
  );
}
