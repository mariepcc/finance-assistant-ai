import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert } from 'react-native';

import { RecurringForm } from '@/components/RecurringForm';
import { Centered, ErrorText } from '@/components/ui';
import { useDeleteRecurring, useRecurring, useUpdateRecurring } from '@/hooks/queries';

export default function RecurringDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rule = useRecurring(id);
  const update = useUpdateRecurring();
  const remove = useDeleteRecurring();

  if (rule.isPending) {
    return (
      <Centered>
        <ActivityIndicator />
      </Centered>
    );
  }
  if (rule.isError) {
    return (
      <Centered>
        <ErrorText>{rule.error.message}</ErrorText>
      </Centered>
    );
  }

  function confirmDelete() {
    Alert.alert(
      'Usunąć stałą płatność?',
      'Nowe transakcje przestaną się zapisywać. Już zapisane zostaną na liście.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: () => remove.mutate(id, { onSuccess: () => router.back() }),
        },
      ],
    );
  }

  return (
    <RecurringForm
      initial={rule.data}
      submitLabel="Zapisz zmiany"
      submitting={update.isPending}
      serverError={update.error?.message ?? remove.error?.message}
      onSubmit={({ type: _type, ...input }) =>
        update.mutate({ id, input }, { onSuccess: () => router.back() })
      }
      onDelete={confirmDelete}
      deleting={remove.isPending}
    />
  );
}
