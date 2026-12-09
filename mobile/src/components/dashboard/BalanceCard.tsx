import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { formatMoney, formatPct, MONTHS_SHORT, shortDate } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

type Money = (value: string) => string;

function Backdrop({ width, height }: { width: number; height: number }) {
  if (width === 0 || height === 0) return null;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      <Defs>
        <LinearGradient
          id="hero"
          x1="0"
          y1="0"
          x2={width}
          y2={height}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor="#4338CA" />
          <Stop offset="0.6" stopColor="#5B4BEA" />
          <Stop offset="1" stopColor="#8B5CF6" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#hero)" />
      <Circle cx={width - 30} cy={-10} r={90} fill="#FFFFFF" opacity={0.07} />
      <Circle cx={width - 4} cy={height * 0.55} r={52} fill="#FFFFFF" opacity={0.06} />
      <Circle cx={-30} cy={height + 10} r={80} fill="#FFFFFF" opacity={0.05} />
    </Svg>
  );
}

function Hero({ children }: { children: ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  return (
    <View style={styles.card} onLayout={onLayout}>
      <Backdrop width={size.width} height={size.height} />
      {children}
    </View>
  );
}

function Flows({ income, expense, money }: { income: string; expense: string; money: Money }) {
  return (
    <View style={styles.flows}>
      <View style={styles.flow}>
        <View style={[styles.flowIcon, { backgroundColor: '#DCFCE7' }]}>
          <Ionicons name="arrow-down" size={14} color={colors.income} />
        </View>
        <View>
          <Text style={styles.flowLabel}>Przychody</Text>
          <Text style={styles.flowValue}>{money(income)}</Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.flow}>
        <View style={[styles.flowIcon, { backgroundColor: '#FEE2E2' }]}>
          <Ionicons name="arrow-up" size={14} color={colors.expense} />
        </View>
        <View>
          <Text style={styles.flowLabel}>Wydatki</Text>
          <Text style={styles.flowValue}>{money(expense)}</Text>
        </View>
      </View>
    </View>
  );
}

function signedMoney(value: string, money: Money): string {
  const n = Number(value);
  return `${n < 0 ? '−' : ''}${money(String(Math.abs(n)))}`;
}

export function AccountCard({ data }: { data: Dashboard }) {
  const money: Money = (v) => formatMoney(v, data.currency);
  const account = data.account;
  const edit = () => router.push('/opening-balance');

  if (!account) {
    return (
      <Hero>
        <Text style={styles.label}>Na koncie</Text>
        <Text style={styles.inviteTitle}>Ile masz łącznie?</Text>
        <Text style={styles.inviteText}>
          Dodaj saldo początkowe, a aplikacja będzie liczyć stan konta razem z Twoimi transakcjami.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={edit}
          style={({ pressed }) => [styles.invite, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="add" size={16} color={colors.primary} />
          <Text style={styles.inviteButton}>Ustaw saldo początkowe</Text>
        </Pressable>
      </Hero>
    );
  }

  return (
    <Hero>
      <View style={styles.top}>
        <Text style={styles.label}>Na koncie</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zmień saldo początkowe"
          hitSlop={10}
          onPress={edit}
          style={styles.badge}
        >
          <Ionicons name="pencil" size={12} color={colors.primaryText} />
          <Text style={styles.badgeText}>Zmień</Text>
        </Pressable>
      </View>
      <Text
        style={styles.balance}
        adjustsFontSizeToFit
        numberOfLines={1}
        accessibilityLabel={`Na koncie ${money(account.balance)}`}
      >
        {signedMoney(account.balance, money)}
      </Text>
      <Flows income={account.income} expense={account.expense} money={money} />
      <Text style={styles.progressText}>
        Saldo początkowe {signedMoney(account.opening_balance, money)} ·{' '}
        {shortDate(account.opening_balance_on)}
      </Text>
    </Hero>
  );
}

export function BalanceCard({ data }: { data: Dashboard }) {
  const money: Money = (v) => formatMoney(v, data.currency);
  const pct = data.expense_change_pct !== null ? Number(data.expense_change_pct) : null;
  const previousMonth = MONTHS_SHORT[(Number(data.previous_month.split('-')[1]) || 1) - 1];
  const progress = data.days_elapsed / data.days_in_month;

  return (
    <Hero>
      <View style={styles.top}>
        <Text style={styles.label}>Saldo miesiąca</Text>
        {pct !== null ? (
          <View
            style={styles.badge}
            accessibilityLabel={`Wydatki ${pct > 0 ? 'wyższe' : 'niższe'} o ${formatPct(
              Math.abs(pct).toFixed(1),
            )} niż w tym samym momencie poprzedniego miesiąca`}
          >
            <Ionicons
              name={pct > 0 ? 'trending-up' : 'trending-down'}
              size={14}
              color={colors.primaryText}
            />
            <Text style={styles.badgeText}>
              {formatPct(Math.abs(pct).toFixed(1))} vs {previousMonth}
            </Text>
          </View>
        ) : null}
      </View>
      <Text
        style={styles.balance}
        adjustsFontSizeToFit
        numberOfLines={1}
        accessibilityLabel={`Saldo miesiąca ${money(data.balance)}`}
      >
        {signedMoney(data.balance, money)}
      </Text>

      <Flows income={data.income} expense={data.expense} money={money} />

      <View
        style={styles.progress}
        accessible
        accessibilityLabel={`${data.days_elapsed}. dzień z ${data.days_in_month}`}
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {data.days_elapsed}/{data.days_in_month} dni
        </Text>
      </View>
    </Hero>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 20,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
    backgroundColor: colors.primary,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600', color: '#DDD6FE' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: colors.primaryText },
  balance: {
    fontSize: 42,
    fontWeight: '800',
    color: colors.primaryText,
    letterSpacing: -1,
    marginTop: -spacing.sm,
  },
  flows: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    padding: 12,
  },
  flow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flowIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowLabel: { fontSize: 12, color: '#DDD6FE' },
  flowValue: { fontSize: 16, fontWeight: '700', color: colors.primaryText },
  divider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 12,
  },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.primaryText },
  progressText: { fontSize: 12, fontWeight: '600', color: '#DDD6FE' },
  inviteTitle: { fontSize: 26, fontWeight: '800', color: colors.primaryText, letterSpacing: -0.5 },
  inviteText: { fontSize: 14, lineHeight: 20, color: '#E0E7FF' },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.primaryText,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 'auto',
  },
  inviteButton: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
