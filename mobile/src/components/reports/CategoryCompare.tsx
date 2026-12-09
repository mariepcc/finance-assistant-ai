import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { mix } from '@/lib/colors';
import { formatMoney, formatPct } from '@/lib/format';
import type { CategoryChange } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

const HEIGHT = 150;
const BAR = 28;
const COLUMN = 60;
const MARK = '#475069';

function changeText(c: CategoryChange): string {
  if (c.change_pct === null) return Number(c.amount) > 0 ? 'nowa' : '';
  const value = Number(c.change_pct);
  if (value === 0) return 'bez zmian';
  return `${value > 0 ? '↑' : '↓'} ${formatPct(String(Math.round(Math.abs(value))))}`;
}

function Bar({
  item,
  max,
  progress,
  active,
  dimmed,
  onPress,
  currency,
}: {
  item: CategoryChange;
  max: number;
  progress: Animated.Value;
  active: boolean;
  dimmed: boolean;
  onPress: () => void;
  currency: string;
}) {
  const color = item.color ?? colors.primary;
  const current = (Number(item.amount) / max) * HEIGHT;
  const previous = (Number(item.previous_amount) / max) * HEIGHT;
  const height = progress.interpolate({ inputRange: [0, 1], outputRange: [0, current] });
  const id = `cat-${item.category_id}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${item.name}: ${formatMoney(item.amount, currency)}, wcześniej ${formatMoney(item.previous_amount, currency)}`}
      onPress={onPress}
      style={[styles.column, dimmed && { opacity: 0.4 }]}
    >
      <Text style={[styles.change, active && { color: colors.text }]} numberOfLines={1}>
        {changeText(item)}
      </Text>
      <View style={styles.plot}>
        <Animated.View style={[styles.bar, { height }]}>
          <Svg width={BAR} height={Math.max(current, 1)} style={styles.barSvg}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={mix(color, 0.35)} />
                <Stop offset="1" stopColor={color} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={BAR} height={Math.max(current, 1)} fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
        {Number(item.previous_amount) > 0 ? (
          <View style={[styles.mark, { bottom: Math.max(previous - 1, 0) }]} />
        ) : null}
      </View>
      <Text style={[styles.name, active && styles.nameActive]} numberOfLines={1}>
        {item.name}
      </Text>
    </Pressable>
  );
}

export function CategoryCompare({
  items,
  currency,
  currentLabel,
  previousLabel,
}: {
  items: CategoryChange[];
  currency: string;
  currentLabel: string;
  previousLabel: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const max = Math.max(...items.flatMap((c) => [Number(c.amount), Number(c.previous_amount)]), 1);
  const active = items.find((c) => c.category_id === selected) ?? items[0];
  const money = (v: string) => formatMoney(v, currency);

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, items]);

  if (!active) return null;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={[styles.readout, { backgroundColor: mix(active.color ?? colors.primary, 0.9) }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.readoutName} numberOfLines={1}>
            {active.name}
          </Text>
          <Text style={styles.readoutMeta}>
            {previousLabel}: {money(active.previous_amount)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.readoutAmount}>{money(active.amount)}</Text>
          <Text style={styles.readoutMeta}>{changeText(active)}</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.row}
      >
        {items.map((c) => (
          <Bar
            key={c.category_id}
            item={c}
            max={max}
            progress={progress}
            currency={currency}
            active={c.category_id === active.category_id}
            dimmed={selected !== null && c.category_id !== selected}
            onPress={() => setSelected(c.category_id === selected ? null : c.category_id)}
          />
        ))}
      </ScrollView>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.swatch} />
          <Text style={styles.legendText}>{currentLabel}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.markSwatch} />
          <Text style={styles.legendText}>{previousLabel}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  readoutName: { fontSize: 16, fontWeight: '700', color: colors.text },
  readoutAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  readoutMeta: { fontSize: 12, color: '#475069', fontVariant: ['tabular-nums'] },
  bleed: { marginHorizontal: -spacing.md },
  row: { paddingHorizontal: spacing.sm, alignItems: 'flex-end' },
  column: { width: COLUMN, alignItems: 'center', gap: 6 },
  change: { fontSize: 11, fontWeight: '600', color: colors.muted, fontVariant: ['tabular-nums'] },
  plot: { width: COLUMN, height: HEIGHT, alignItems: 'center', justifyContent: 'flex-end' },
  bar: {
    width: BAR,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    overflow: 'hidden',
  },
  barSvg: { position: 'absolute', bottom: 0 },
  mark: {
    position: 'absolute',
    width: BAR + 14,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: MARK,
  },
  name: { fontSize: 11, color: colors.muted, maxWidth: COLUMN - 4 },
  nameActive: { color: colors.text, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 14, borderRadius: radius.pill, backgroundColor: colors.primary },
  markSwatch: { width: 16, height: 2.5, borderRadius: 2, backgroundColor: MARK },
  legendText: { fontSize: 12, color: colors.muted },
});
