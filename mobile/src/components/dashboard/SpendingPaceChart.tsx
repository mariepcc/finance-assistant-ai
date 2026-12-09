import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { compactMoney, formatMoney, MONTHS_SHORT } from '@/lib/format';
import type { Dashboard } from '@/lib/types';

import { colors, spacing } from '../theme';

const HEIGHT = 190;
const PAD = { left: 44, right: 16, top: 14, bottom: 24 };
const REFERENCE = '#B8BEC9';
const GRID = '#EEF0F4';

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const raw = value / 3;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  return step * 3;
}

function linePath(values: number[], x: (i: number) => number, y: (v: number) => number) {
  return values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join('');
}

function monthIndex(key: string): number {
  return (key.split('-').map(Number)[1] ?? 1) - 1;
}

function PaceChart({ data }: { data: Dashboard }) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const money = (value: number | string) => formatMoney(String(value), data.currency);
  const current = data.daily.map(Number);
  const previous = data.previous_daily.map(Number).slice(0, data.days_in_month);
  const forecast = data.forecast
    ? {
        low: Number(data.forecast.low),
        typical: Number(data.forecast.typical),
        high: Number(data.forecast.high),
      }
    : null;
  const lastValue = current.at(-1) ?? 0;

  const top = niceMax(Math.max(...current, ...previous, forecast?.high ?? 0, 1));
  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const last = data.days_in_month - 1;
  const x = (i: number) => PAD.left + (last > 0 ? (i / last) * plotW : 0);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const ticks = [0, top / 3, (2 * top) / 3, top];

  const cm = monthIndex(data.month);
  const pm = monthIndex(data.previous_month);
  const day = active ?? current.length - 1;
  const readCurrent = current[day];
  const readPrevious = previous[day];

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const pick = (locationX: number) => {
    const i = Math.round(((locationX - PAD.left) / plotW) * last);
    setActive(Math.min(Math.max(i, 0), last));
  };

  const summary =
    `Wydatki narastająco: ${money(lastValue)} do dnia ${current.length}` +
    (forecast ? `, prognoza na koniec miesiąca ${money(forecast.typical)}` : '');

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.readout}>
        <Text style={styles.readoutDay}>
          {day + 1} {MONTHS_SHORT[cm]}
        </Text>
        <Text style={styles.readoutValue}>
          {readCurrent !== undefined ? money(readCurrent) : '—'}
        </Text>
        {readPrevious !== undefined ? (
          <Text style={styles.readoutRef}>
            {MONTHS_SHORT[pm]}: {money(readPrevious)}
          </Text>
        ) : null}
      </View>

      <View
        onLayout={onLayout}
        style={{ height: HEIGHT }}
        accessible
        accessibilityLabel={summary}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setActive(null)}
        onResponderTerminate={() => setActive(null)}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {ticks.map((t) => (
              <Line
                key={`g${t}`}
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeWidth={1}
              />
            ))}
            {ticks.map((t) => (
              <SvgText
                key={`t${t}`}
                x={PAD.left - 6}
                y={y(t) + 4}
                fontSize={11}
                fill={colors.muted}
                textAnchor="end"
              >
                {compactMoney(t)}
              </SvgText>
            ))}
            {[0, 9, 19, last].map((i) => (
              <SvgText
                key={`d${i}`}
                x={x(i)}
                y={HEIGHT - 6}
                fontSize={11}
                fill={colors.muted}
                textAnchor="middle"
              >
                {i + 1}
              </SvgText>
            ))}

            {previous.length > 1 ? (
              <Path
                d={linePath(previous, x, y)}
                stroke={REFERENCE}
                strokeWidth={2}
                fill="none"
                strokeLinejoin="round"
              />
            ) : null}

            {forecast && current.length > 0 ? (
              <>
                <Line
                  x1={x(current.length - 1)}
                  y1={y(lastValue)}
                  x2={x(last)}
                  y2={y(forecast.typical)}
                  stroke={colors.primary}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  opacity={0.6}
                />
                <Line
                  x1={x(last)}
                  x2={x(last)}
                  y1={y(forecast.low)}
                  y2={y(forecast.high)}
                  stroke={colors.primary}
                  strokeWidth={8}
                  strokeLinecap="round"
                  opacity={0.2}
                />
                <Circle
                  cx={x(last)}
                  cy={y(forecast.typical)}
                  r={5}
                  fill={colors.primary}
                  stroke={colors.card}
                  strokeWidth={2}
                />
              </>
            ) : null}

            {current.length > 1 ? (
              <Path
                d={linePath(current, x, y)}
                stroke={colors.primary}
                strokeWidth={2.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {current.length > 0 ? (
              <Circle
                cx={x(current.length - 1)}
                cy={y(lastValue)}
                r={4.5}
                fill={colors.primary}
                stroke={colors.card}
                strokeWidth={2}
              />
            ) : null}

            {active !== null ? (
              <>
                <Line
                  x1={x(active)}
                  x2={x(active)}
                  y1={PAD.top}
                  y2={PAD.top + plotH}
                  stroke={colors.muted}
                  strokeWidth={1}
                />
                {readCurrent !== undefined ? (
                  <Circle
                    cx={x(active)}
                    cy={y(readCurrent)}
                    r={5}
                    fill={colors.primary}
                    stroke={colors.card}
                    strokeWidth={2}
                  />
                ) : null}
                {readPrevious !== undefined ? (
                  <Circle
                    cx={x(active)}
                    cy={y(readPrevious)}
                    r={4}
                    fill={REFERENCE}
                    stroke={colors.card}
                    strokeWidth={2}
                  />
                ) : null}
              </>
            ) : null}
          </Svg>
        ) : null}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.primary }]} />
          <Text style={styles.legendText}>{MONTHS_SHORT[cm]}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: REFERENCE }]} />
          <Text style={styles.legendText}>{MONTHS_SHORT[pm]}</Text>
        </View>
        {forecast ? (
          <View style={styles.legendItem}>
            <View style={styles.forecastSwatch} />
            <Text style={styles.legendText}>Prognoza ~{money(forecast.typical)}</Text>
          </View>
        ) : null}
      </View>
      {forecast ? (
        <Text style={styles.note}>
          Zakres prognozy na koniec miesiąca: {money(forecast.low)} – {money(forecast.high)}
        </Text>
      ) : null}
    </View>
  );
}

const SIMILAR_PCT = 5;

function verdict(pct: number | null): string {
  if (pct === null) return 'Za mało danych do porównania';
  if (pct >= SIMILAR_PCT) return 'Wydajesz szybciej niż miesiąc temu';
  if (pct <= -SIMILAR_PCT) return 'Wydajesz wolniej niż miesiąc temu';
  return 'Wydajesz podobnie jak miesiąc temu';
}

const COLUMN_H = 150;
const COLUMN_W = 64;

function useCountUp(progress: Animated.Value, target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const id = progress.addListener(({ value: p }) => setValue(target * p));
    return () => progress.removeListener(id);
  }, [progress, target]);
  return value;
}

function Column({
  progress,
  sofar,
  whole,
  max,
  amount,
  ghostLabel,
  label,
  colorsFrom,
  colorsTo,
  ghost,
  dashed,
  id,
}: {
  progress: Animated.Value;
  sofar: number;
  whole: number;
  max: number;
  amount: string;
  ghostLabel: string;
  label: string;
  colorsFrom: string;
  colorsTo: string;
  ghost: string;
  dashed?: boolean;
  id: string;
}) {
  const outer = Math.max((Math.max(whole, sofar) / max) * COLUMN_H, COLUMN_W * 0.5);
  const inner = (sofar / max) * COLUMN_H;
  const height = progress.interpolate({ inputRange: [0, 1], outputRange: [0, inner] });
  return (
    <View style={styles.column}>
      <Animated.Text style={[styles.ghostLabel, { opacity: progress }]} numberOfLines={1}>
        {ghostLabel}
      </Animated.Text>
      <View
        style={[
          styles.capsule,
          { height: outer, backgroundColor: ghost },
          dashed && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colorsFrom },
        ]}
      >
        <Animated.View style={[styles.fill, { height }]}>
          <Svg width={COLUMN_W} height={Math.max(inner, 1)} style={styles.fillSvg}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colorsFrom} />
                <Stop offset="1" stopColor={colorsTo} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={COLUMN_W} height={Math.max(inner, 1)} fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
      </View>
      <Text style={styles.columnAmount} numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </Text>
      <Text style={styles.columnLabel}>{label}</Text>
    </View>
  );
}

function PaceColumns({ data }: { data: Dashboard }) {
  const [progress] = useState(() => new Animated.Value(0));
  const expense = Number(data.expense);
  const previousSame = Number(data.previous_expense_same_point);
  const previousTotal = Number(data.previous_expense_total);
  const forecast = data.forecast ? Number(data.forecast.typical) : null;
  const max = Math.max(expense, previousSame, previousTotal, forecast ?? 0, 1);
  const money = (v: number) => formatMoney(String(Math.round(v)), data.currency);
  const pm = MONTHS_SHORT[monthIndex(data.previous_month)] ?? '';
  const cm = MONTHS_SHORT[monthIndex(data.month)] ?? '';

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, expense, previousSame]);

  const shownPrevious = useCountUp(progress, previousSame);
  const shownCurrent = useCountUp(progress, expense);

  return (
    <View
      style={styles.columns}
      accessible
      accessibilityLabel={`Do dziś ${money(expense)}, w poprzednim miesiącu do tego dnia ${money(
        previousSame,
      )}, cały poprzedni miesiąc ${money(previousTotal)}${
        forecast !== null ? `, prognoza ${money(forecast)}` : ''
      }`}
    >
      <Column
        progress={progress}
        sofar={previousSame}
        whole={previousTotal}
        max={max}
        amount={money(shownPrevious)}
        ghostLabel={`cały: ${money(previousTotal)}`}
        label={`${pm} · do ${data.days_elapsed}. dnia`}
        colorsFrom="#B8BEC9"
        colorsTo="#8A93A6"
        ghost="#EEF0F4"
        id="pace-previous"
      />
      <Column
        progress={progress}
        sofar={expense}
        whole={forecast ?? expense}
        max={max}
        amount={money(shownCurrent)}
        ghostLabel={forecast !== null ? `prognoza ~${money(forecast)}` : ' '}
        label={`${cm} · do dziś`}
        colorsFrom="#8B5CF6"
        colorsTo="#4338CA"
        ghost="#F1EEFF"
        id="pace-current"
        dashed={forecast !== null}
      />
    </View>
  );
}

export function SpendingPaceChart({ data }: { data: Dashboard }) {
  const [open, setOpen] = useState(false);
  const pct = data.expense_change_pct !== null ? Number(data.expense_change_pct) : null;
  const title = verdict(pct);

  return (
    <View style={{ gap: spacing.md }}>
      <Text style={styles.verdict}>{title}</Text>

      <PaceColumns data={data} />

      {open ? <PaceChart data={data} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        onPress={() => setOpen((v) => !v)}
        style={styles.toggle}
      >
        <Text style={styles.toggleText}>{open ? 'Ukryj wykres' : 'Pokaż wykres'}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  verdict: { fontSize: 16, fontWeight: '700', color: colors.text },
  columns: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 36 },
  column: { width: 120, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  ghostLabel: { fontSize: 11, color: colors.muted },
  capsule: {
    width: COLUMN_W,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  fill: { width: '100%', overflow: 'hidden', borderRadius: 18 },
  fillSvg: { position: 'absolute', bottom: 0 },
  columnAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  columnLabel: { fontSize: 12, color: colors.muted, marginTop: -4 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  toggleText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap' },
  readoutDay: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  readoutValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  readoutRef: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 3, borderRadius: 2 },
  forecastSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: '#C7D2FE',
  },
  legendText: { fontSize: 12, color: colors.muted },
  note: { fontSize: 12, color: colors.muted },
});
