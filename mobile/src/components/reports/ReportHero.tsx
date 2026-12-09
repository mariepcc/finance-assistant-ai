import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { formatMoney, formatPct } from '@/lib/format';
import type { Report } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

function Backdrop({ width, height }: { width: number; height: number }) {
  if (width === 0 || height === 0) return null;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      <Defs>
        <LinearGradient
          id="report-hero"
          x1="0"
          y1="0"
          x2={width}
          y2={height}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor="#3A3866" />
          <Stop offset="0.55" stopColor="#4F4C85" />
          <Stop offset="1" stopColor="#6E68A3" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#report-hero)" />
      {[0, 1, 2].map((k) => (
        <Circle
          key={k}
          cx={width - 10}
          cy={-20}
          r={70 + k * 36}
          stroke="#FFFFFF"
          strokeOpacity={0.05}
          strokeWidth={1.2}
          fill="none"
        />
      ))}
    </Svg>
  );
}

function ChangeChip({ pct, label }: { pct: string | null; label: string }) {
  if (pct === null) return null;
  const value = Number(pct);
  return (
    <View style={styles.chip}>
      <Ionicons
        name={value > 0 ? 'trending-up' : value < 0 ? 'trending-down' : 'remove'}
        size={13}
        color={colors.primaryText}
      />
      <Text style={styles.chipText}>
        {value === 0
          ? `bez zmian vs ${label}`
          : `${formatPct(String(Math.abs(value)))} vs ${label}`}
      </Text>
    </View>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <View style={styles.figureRight}>
        <Text style={styles.figureValue}>{value}</Text>
        {hint ? <Text style={styles.figureHint}>{hint}</Text> : null}
      </View>
    </View>
  );
}

export function ReportHero({ report }: { report: Report }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const money = (v: string) => formatMoney(v, report.currency);
  const incomeChange =
    report.income_change_pct === null
      ? undefined
      : Number(report.income_change_pct) === 0
        ? 'bez zmian'
        : `${Number(report.income_change_pct) > 0 ? '↑' : '↓'} ${formatPct(
            String(Math.abs(Number(report.income_change_pct))),
          )}`;

  return (
    <View style={styles.card} onLayout={onLayout}>
      <Backdrop width={size.width} height={size.height} />
      <View style={styles.top}>
        <Text style={styles.kicker}>
          {report.type === 'week' ? 'RAPORT TYGODNIOWY' : 'RAPORT MIESIĘCZNY'}
        </Text>
        {!report.closed ? (
          <View style={styles.live}>
            <View style={styles.liveDot} />
            <Text style={styles.chipText}>w toku</Text>
          </View>
        ) : null}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Wydatki</Text>
        <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
          {money(report.expense)}
        </Text>
        <ChangeChip pct={report.expense_change_pct} label={report.previous.label} />
      </View>
      <View style={styles.figures}>
        <Figure label="Przychody" value={money(report.income)} hint={incomeChange} />
        <View style={styles.rule} />
        <Figure
          label="Saldo"
          value={money(report.balance)}
          hint={`wcześniej ${money(report.previous.balance)}`}
        />
        <View style={styles.rule} />
        <Figure
          label="Oszczędzone"
          value={Number(report.balance) > 0 ? money(report.balance) : money('0')}
          hint={
            report.savings_rate_pct === null
              ? 'brak przychodów'
              : Number(report.balance) > 0
                ? `${formatPct(report.savings_rate_pct)} przychodów`
                : 'wydatki wyższe niż przychody'
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
    backgroundColor: '#4F4C85',
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 1.6 },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#86EFAC' },
  label: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  big: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.primaryText,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.primaryText },
  figures: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 10,
  },
  figureLabel: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  figureRight: { flexShrink: 1, alignItems: 'flex-end', gap: 1 },
  figureValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
  },
  figureHint: { fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)' },
});
