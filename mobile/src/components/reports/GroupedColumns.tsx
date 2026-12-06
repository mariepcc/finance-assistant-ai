import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { compactMoney, formatMoney } from '@/lib/format';

import { colors, spacing } from '../theme';

export type ColumnSeries = { name: string; color: string; values: number[] };

const HEIGHT = 180;
const PAD = { left: 44, right: 4, top: 12, bottom: 24 };
const GRID = '#EEF0F4';
const HIGHLIGHT = '#F1F3F8';
const BAR_MAX = 14;
const GAP = 2;
const RADIUS = 4;

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const raw = value / 3;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  return step * 3;
}

function column(x: number, base: number, width: number, height: number): string {
  const r = Math.min(RADIUS, width / 2, height);
  const top = base - height;
  return (
    `M${x},${base}L${x},${top + r}Q${x},${top} ${x + r},${top}` +
    `L${x + width - r},${top}Q${x + width},${top} ${x + width},${top + r}L${x + width},${base}Z`
  );
}

export function GroupedColumns({
  labels,
  titles,
  series,
  currency,
  totalLabel,
  summary,
}: {
  labels: string[];
  titles: string[];
  series: ColumnSeries[];
  currency: string;
  totalLabel?: string;
  summary: string;
}) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const money = (value: number) => formatMoney(String(value), currency);

  const count = labels.length;
  const top = niceMax(Math.max(...series.flatMap((s) => s.values), 1));
  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const base = PAD.top + plotH;
  const slot = plotW / count;
  const barW = Math.min(BAR_MAX, (slot * 0.75 - GAP * (series.length - 1)) / series.length);
  const groupW = barW * series.length + GAP * (series.length - 1);
  const y = (v: number) => (v / top) * plotH;
  const ticks = [0, top / 3, (2 * top) / 3, top];

  const shown = active ?? (totalLabel ? null : count - 1);
  const readTitle = shown === null ? (totalLabel ?? '') : titles[shown];
  const readValues = series.map((s) =>
    shown === null ? s.values.reduce((a, b) => a + b, 0) : (s.values[shown] ?? 0),
  );

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const pick = (locationX: number) => {
    const i = Math.floor((locationX - PAD.left) / slot);
    setActive(Math.min(Math.max(i, 0), count - 1));
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.readout}>
        <Text style={styles.readoutTitle}>{readTitle}</Text>
        {series.map((s, i) => (
          <View key={s.name} style={styles.readoutItem}>
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={i === 0 ? styles.readoutMain : styles.readoutRef}>
              {money(readValues[i] ?? 0)}
            </Text>
          </View>
        ))}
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
            {active !== null ? (
              <Rect
                x={PAD.left + active * slot + 2}
                y={PAD.top - 4}
                width={slot - 4}
                height={plotH + 4}
                rx={6}
                fill={HIGHLIGHT}
              />
            ) : null}
            {ticks.map((t) => (
              <Line
                key={`g${t}`}
                x1={PAD.left}
                x2={width - PAD.right}
                y1={base - y(t)}
                y2={base - y(t)}
                stroke={GRID}
                strokeWidth={1}
              />
            ))}
            {ticks.map((t) => (
              <SvgText
                key={`t${t}`}
                x={PAD.left - 6}
                y={base - y(t) + 4}
                fontSize={11}
                fill={colors.muted}
                textAnchor="end"
              >
                {compactMoney(t)}
              </SvgText>
            ))}
            {labels.map((label, i) => {
              const left = PAD.left + i * slot + (slot - groupW) / 2;
              return (
                <G key={`c${i}`}>
                  {series.map((s, j) => {
                    const h = y(s.values[i] ?? 0);
                    return h > 0 ? (
                      <Path
                        key={s.name}
                        d={column(left + j * (barW + GAP), base, barW, h)}
                        fill={s.color}
                      />
                    ) : null;
                  })}
                  <SvgText
                    x={PAD.left + i * slot + slot / 2}
                    y={HEIGHT - 6}
                    fontSize={11}
                    fontWeight={i === active ? '700' : '400'}
                    fill={i === active ? colors.text : colors.muted}
                    textAnchor="middle"
                  >
                    {label}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>

      <View style={styles.legend}>
        {series.map((s) => (
          <View key={s.name} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
            <Text style={styles.legendText}>{s.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  readoutTitle: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  readoutItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  readoutMain: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  readoutRef: { fontSize: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, color: colors.muted },
});
