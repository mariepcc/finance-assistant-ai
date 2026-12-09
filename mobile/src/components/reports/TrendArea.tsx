import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { formatMoney, monthTitle } from '@/lib/format';
import type { TrendPoint } from '@/lib/types';

import { colors, spacing } from '../theme';

const HEIGHT = 170;
const PAD = { left: 14, right: 14, top: 16, bottom: 8 };
const EXPENSE = colors.primary;
const INCOME = colors.income;

type Point = { x: number; y: number };

function smooth(points: Point[]): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  if (!first) return '';
  let d = `M${first.x},${first.y}`;
  for (let i = 0; i < rest.length; i += 1) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

function area(points: Point[], base: number): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return '';
  return `${smooth(points)}L${last.x},${base}L${first.x},${base}Z`;
}

export function TrendArea({ trend, currency }: { trend: TrendPoint[]; currency: string }) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(trend.length - 1);
  const money = (v: number | string) => formatMoney(String(v), currency);

  const income = trend.map((t) => Number(t.income));
  const expense = trend.map((t) => Number(t.expense));
  const max = Math.max(...income, ...expense, 1) * 1.1;
  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const base = PAD.top + plotH;
  const x = (i: number) =>
    PAD.left + (trend.length > 1 ? (i / (trend.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const incomePoints = income.map((v, i) => ({ x: x(i), y: y(v) }));
  const expensePoints = expense.map((v, i) => ({ x: x(i), y: y(v) }));

  const point = trend[active];
  const pick = (locationX: number) => {
    const i = Math.round(((locationX - PAD.left) / plotW) * (trend.length - 1));
    setActive(Math.min(Math.max(i, 0), trend.length - 1));
  };

  return (
    <View style={{ gap: spacing.md }}>
      {point ? (
        <View style={styles.readout}>
          <Text style={styles.readoutTitle}>{monthTitle(point.key)}</Text>
          <View style={styles.readoutRow}>
            <View style={styles.readoutItem}>
              <View style={[styles.dot, { backgroundColor: INCOME }]} />
              <Text style={styles.readoutLabel}>Przychody</Text>
              <Text style={styles.readoutValue}>{money(point.income)}</Text>
            </View>
            <View style={styles.readoutItem}>
              <View style={[styles.dot, { backgroundColor: EXPENSE }]} />
              <Text style={styles.readoutLabel}>Wydatki</Text>
              <Text style={styles.readoutValue}>{money(point.expense)}</Text>
            </View>
          </View>
        </View>
      ) : null}

      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: HEIGHT }}
        accessible
        accessibilityLabel={`Przychody i wydatki w ostatnich ${trend.length} miesiącach`}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id="trend-income" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={INCOME} stopOpacity={0.28} />
                <Stop offset="1" stopColor={INCOME} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id="trend-expense" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={EXPENSE} stopOpacity={0.35} />
                <Stop offset="1" stopColor={EXPENSE} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top - 6}
              y2={base}
              stroke="#CBD2E1"
              strokeWidth={1}
              strokeDasharray="3 4"
            />
            <Path d={area(incomePoints, base)} fill="url(#trend-income)" />
            <Path d={area(expensePoints, base)} fill="url(#trend-expense)" />
            <Path
              d={smooth(incomePoints)}
              stroke={INCOME}
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d={smooth(expensePoints)}
              stroke={EXPENSE}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
            {[incomePoints, expensePoints].map((points, k) => {
              const p = points[active];
              return p ? (
                <Circle
                  key={k}
                  cx={p.x}
                  cy={p.y}
                  r={6}
                  fill={k === 0 ? INCOME : EXPENSE}
                  stroke={colors.card}
                  strokeWidth={3}
                />
              ) : null;
            })}
          </Svg>
        ) : null}
      </View>

      <View style={[styles.labels, { paddingHorizontal: PAD.left - 14 }]}>
        {trend.map((t, i) => (
          <Text
            key={t.key}
            style={[styles.label, i === active && styles.labelActive]}
            onPress={() => setActive(i)}
          >
            {t.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: {
    borderRadius: 16,
    padding: 12,
    gap: 8,
    backgroundColor: 'rgba(238,242,255,0.8)',
  },
  readoutTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  readoutRow: { flexDirection: 'row', gap: spacing.lg },
  readoutItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  readoutLabel: { fontSize: 12, color: colors.muted },
  readoutValue: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -spacing.sm },
  label: { width: 28, textAlign: 'center', fontSize: 12, color: colors.muted },
  labelActive: { color: colors.text, fontWeight: '700' },
});
