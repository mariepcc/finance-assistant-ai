import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { formatMoney, formatPct, MONTHS_SHORT, shortDate } from '@/lib/format';
import { useMe } from '@/hooks/queries';
import type { Dashboard } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

type Money = (value: string) => string;

function signedMoney(value: string, money: Money): string {
  const n = Number(value);
  return `${n < 0 ? '−' : ''}${money(String(Math.abs(n)))}`;
}

const CARD_TONES = {
  account: ['#0F172A', '#1F2937', '#374151'],
  month: ['#A21C52', '#E4527A', '#F8A5A0'],
} as const;

type CardTone = keyof typeof CARD_TONES;

function CardBackdrop({ width, height, tone }: { width: number; height: number; tone: CardTone }) {
  const stops = CARD_TONES[tone];
  const id = `credit-${tone}`;
  const sheen = `sheen-${tone}`;
  if (width === 0 || height === 0) return null;
  return (
    <Svg style={styles.backdrop} width={width} height={height + 4}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={width} y2={height} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.55" stopColor={stops[1]} />
          <Stop offset="1" stopColor={stops[2]} />
        </LinearGradient>
        <LinearGradient
          id={sheen}
          x1="0"
          y1="0"
          x2={width}
          y2={height}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0.25" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.12} />
          <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height + 4} fill={`url(#${id})`} />
      <Rect x={0} y={0} width={width} height={height + 4} fill={`url(#${sheen})`} />
      {[0, 1, 2, 3].map((k) => (
        <Circle
          key={k}
          cx={width + 20}
          cy={height + 30}
          r={110 + k * 34}
          stroke="#FFFFFF"
          strokeOpacity={0.07}
          strokeWidth={1.2}
          fill="none"
        />
      ))}
    </Svg>
  );
}

function CreditCard({
  children,
  onPress,
  label,
  tone = 'account',
  badge,
}: {
  children: ReactNode;
  onPress?: () => void;
  label: string;
  tone?: CardTone;
  badge?: ReactNode;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => [
        styles.card,
        styles.credit,
        { backgroundColor: CARD_TONES[tone][2] },
        pressed && { transform: [{ scale: 0.99 }] },
      ]}
    >
      <CardBackdrop width={size.width} height={size.height} tone={tone} />
      <View style={styles.creditTop}>
        <View style={styles.chip}>
          <View style={styles.chipLineH} />
          <View style={styles.chipLineV} />
        </View>
        <View style={styles.creditTopRight}>
          {badge}
          <Ionicons
            name="wifi"
            size={22}
            color="rgba(255,255,255,0.75)"
            style={{ transform: [{ rotate: '90deg' }] }}
          />
        </View>
      </View>
      {children}
    </Pressable>
  );
}

export function AccountCard({ data }: { data: Dashboard }) {
  const money: Money = (v) => formatMoney(v, data.currency);
  const account = data.account;
  const name = useMe().data?.display_name?.trim() || 'Twoje konto';
  const edit = () => router.push('/opening-balance');

  if (!account) {
    return (
      <CreditCard onPress={edit} label="Ustaw saldo początkowe">
        <View style={{ gap: 2 }}>
          <Text style={styles.creditLabel}>NA KONCIE</Text>
          <Text style={styles.creditMask}>•••• •••• zł</Text>
        </View>
        <View style={styles.creditBottom}>
          <Text style={styles.creditName} numberOfLines={1}>
            {name.toUpperCase()}
          </Text>
          <View style={styles.invite}>
            <Ionicons name="add" size={16} color={colors.primary} />
            <Text style={styles.inviteButton}>Ustaw saldo</Text>
          </View>
        </View>
      </CreditCard>
    );
  }

  return (
    <CreditCard
      onPress={edit}
      label={`Na koncie ${money(account.balance)}. Dotknij, aby zmienić saldo początkowe`}
    >
      <View style={{ gap: 2 }}>
        <Text style={styles.creditLabel}>NA KONCIE</Text>
        <Text style={styles.creditBalance} adjustsFontSizeToFit numberOfLines={1}>
          {signedMoney(account.balance, money)}
        </Text>
      </View>
      <View style={styles.creditBottom}>
        <Text style={styles.creditName} numberOfLines={1}>
          {name.toUpperCase()}
        </Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.creditSmall}>STAN OD</Text>
          <Text style={styles.creditDate}>
            {shortDate(account.opening_balance_on).toUpperCase()}
          </Text>
        </View>
      </View>
    </CreditCard>
  );
}

function CardFigure({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
}) {
  return (
    <View style={{ flexShrink: 1 }}>
      <Text style={[styles.creditSmall, styles.monthLabel]}>{label}</Text>
      <View style={styles.figureRow}>
        {icon ? <Ionicons name={icon} size={15} color={colors.primaryText} /> : null}
        <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

export function BalanceCard({ data }: { data: Dashboard }) {
  const money: Money = (v) => formatMoney(v, data.currency);
  const pct = data.expense_change_pct !== null ? Number(data.expense_change_pct) : null;
  const previousMonth = MONTHS_SHORT[(Number(data.previous_month.split('-')[1]) || 1) - 1];
  const progress = data.days_elapsed / data.days_in_month;

  const badge =
    pct !== null ? (
      <View
        style={styles.badge}
        accessibilityLabel={`Wydatki ${pct > 0 ? 'wyższe' : 'niższe'} o ${formatPct(
          Math.abs(pct).toFixed(1),
        )} niż w tym samym momencie poprzedniego miesiąca`}
      >
        <Ionicons
          name={pct > 0 ? 'trending-up' : 'trending-down'}
          size={13}
          color={colors.primaryText}
        />
        <Text style={styles.badgeText}>
          {formatPct(Math.abs(pct).toFixed(1))} vs {previousMonth}
        </Text>
      </View>
    ) : null;

  return (
    <CreditCard tone="month" label={`Saldo miesiąca ${money(data.balance)}`} badge={badge}>
      <View style={{ gap: 2 }}>
        <Text style={[styles.creditLabel, styles.monthLabel]}>SALDO MIESIĄCA</Text>
        <Text style={styles.creditBalance} adjustsFontSizeToFit numberOfLines={1}>
          {signedMoney(data.balance, money)}
        </Text>
      </View>
      <View style={{ gap: spacing.sm }}>
        <View style={styles.figures}>
          <CardFigure label="PRZYCHODY" value={money(data.income)} icon="arrow-down" />
          <CardFigure label="WYDATKI" value={money(data.expense)} icon="arrow-up" />
        </View>
        <View
          style={styles.progress}
          accessible
          accessibilityLabel={`${data.days_elapsed}. dzień z ${data.days_in_month}`}
        >
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={[styles.creditSmall, styles.monthLabel]}>
            {data.days_elapsed}/{data.days_in_month} DNI
          </Text>
        </View>
      </View>
    </CreditCard>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0 },
  card: {
    flex: 1,
    borderRadius: 20,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
    backgroundColor: colors.primary,
  },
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
  track: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.primaryText },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.primaryText,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  inviteButton: { fontSize: 14, fontWeight: '700', color: colors.primary },
  credit: { justifyContent: 'space-between', minHeight: 210, gap: spacing.md },
  creditTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
    width: 40,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#E5C07B',
    borderWidth: 1,
    borderColor: '#F3D9A4',
    overflow: 'hidden',
  },
  chipLineH: {
    position: 'absolute',
    top: 14,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(120,80,20,0.45)',
  },
  chipLineV: {
    position: 'absolute',
    left: 19,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(120,80,20,0.45)',
  },
  creditLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.78)',
    letterSpacing: 1.6,
  },
  creditBalance: {
    fontSize: 36,
    fontWeight: '700',
    color: colors.primaryText,
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  creditMask: {
    fontSize: 30,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 2,
  },
  creditBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  creditName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 1.8,
  },
  creditSmall: {
    fontSize: 9,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.78)',
    letterSpacing: 1.2,
  },
  creditDate: { fontSize: 14, fontWeight: '600', color: colors.primaryText, letterSpacing: 1.2 },
  creditTopRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  figureRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  figureValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
  },
  figures: { flexDirection: 'row', gap: 32 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  monthLabel: { color: 'rgba(76,5,25,0.62)' },
});
