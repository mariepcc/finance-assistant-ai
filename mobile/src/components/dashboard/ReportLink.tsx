import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthKey, monthTitle, shiftMonth } from '@/lib/format';

import { colors, radius, spacing } from '../theme';

const FRESH_DAYS = 7;

export function ReportLink() {
  const now = new Date();
  const fresh = now.getDate() <= FRESH_DAYS;
  const previous = shiftMonth(monthKey(now), -1);
  const open = () =>
    fresh
      ? router.push({ pathname: '/reports/[type]/[key]', params: { type: 'month', key: previous } })
      : router.push('/reports');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.card, fresh && styles.fresh, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.icon}>
        <Ionicons
          name={fresh ? 'sparkles' : 'document-text-outline'}
          size={18}
          color={colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {fresh ? `Raport za ${monthTitle(previous).toLowerCase()} jest gotowy` : 'Raporty'}
        </Text>
        <Text style={styles.text}>
          {fresh
            ? 'Podsumowanie, porównanie i najważniejsze zmiany'
            : 'Podsumowania tygodni i miesięcy'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  fresh: { backgroundColor: '#F3F2FF', borderColor: '#E0DEFB' },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#E6E9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  text: { fontSize: 13, color: colors.muted },
});
