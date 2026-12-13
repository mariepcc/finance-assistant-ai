import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  type ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { colors } from '@/components/theme';
import { useCategories } from '@/hooks/queries';
import { categoryIcon } from '@/lib/categories';
import { OUTLOOK, outlookOf } from '@/lib/budgetOutlook';
import { mix, shade } from '@/lib/colors';
import { formatMoney, formatPct } from '@/lib/format';
import type { BudgetItem, BudgetsOverview } from '@/lib/types';

const FALLBACK = '#94A3B8';
const BIG = 168;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function useCountUp(target: number, duration = 650) {
  const [value] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = value.addListener(({ value: v }) => setShown(v));
    return () => value.removeListener(id);
  }, [value]);

  useEffect(() => {
    Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, target, duration]);

  return shown;
}

function AnimatedRing({
  id,
  used,
  color,
  size,
  stroke,
  delay,
}: {
  id: string;
  used: number;
  color: string;
  size: number;
  stroke: number;
  delay: number;
}) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: Math.min(Math.max(used, 0), 200),
      duration: 900,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, used, delay]);

  const r = (size - stroke) / 2 - 3;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const fillOffset = progress.interpolate({
    inputRange: [0, 100, 200],
    outputRange: [circumference, 0, 0],
  });
  const overOffset = progress.interpolate({
    inputRange: [0, 100, 200],
    outputRange: [circumference, circumference, 0],
  });
  const fillOpacity = progress.interpolate({
    inputRange: [0, 1, 200],
    outputRange: [0, 1, 1],
  });
  const overOpacity = progress.interpolate({
    inputRange: [0, 100, 101, 200],
    outputRange: [0, 0, 1, 1],
  });
  const gradient = `orbit-${id}`;

  return (
    <Svg width={size} height={size}>
      <Defs>
        <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={mix(color, 0.45)} />
          <Stop offset="1" stopColor={color} />
        </LinearGradient>
      </Defs>
      <Circle cx={c} cy={c} r={r} stroke={mix(color, 0.78)} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={c}
        cy={c}
        r={r}
        stroke={`url(#${gradient})`}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={fillOffset}
        strokeOpacity={fillOpacity}
        transform={`rotate(-90 ${c} ${c})`}
      />
      <AnimatedCircle
        cx={c}
        cy={c}
        r={r}
        stroke={shade(color, 0.35)}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={overOffset}
        strokeOpacity={overOpacity}
        transform={`rotate(-90 ${c} ${c})`}
      />
    </Svg>
  );
}

function DetailBody({ item, pct, currency }: { item: BudgetItem; pct: number; currency: string }) {
  const pace = OUTLOOK[outlookOf(item)];
  const remaining = Number(item.remaining);
  const color = item.color ?? FALLBACK;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Szczegóły budżetu ${item.category}`}
      onPress={() =>
        router.push({ pathname: '/budget/[categoryId]', params: { categoryId: item.category_id } })
      }
      style={({ pressed }) => [{ gap: 8 }, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.detailHead}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.detailTitle} numberOfLines={1}>
          {item.category}
        </Text>
        <Text style={styles.detailPct}>
          {Math.round(pct)}
          <Text style={styles.detailPctSign}>%</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[styles.trackFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: color }]}
        />
      </View>
      <Text style={styles.sub}>
        {formatMoney(item.spent, currency)} z {formatMoney(item.limit, currency)}
      </Text>
      <View style={styles.detailFoot}>
        <View style={styles.pill}>
          <Ionicons name={pace.icon} size={12} color={pace.color} />
          <Text style={styles.pillText} numberOfLines={1}>
            {remaining >= 0
              ? `zostało ${formatMoney(item.remaining, currency)}`
              : `ponad o ${formatMoney(String(-remaining), currency)}`}
          </Text>
        </View>
        <View style={styles.more}>
          <Text style={styles.moreText}>Szczegóły</Text>
          <Ionicons name="chevron-forward" size={13} color={colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

function Slide({
  item,
  index,
  itemWidth,
  scrollX,
  onPress,
}: {
  item: BudgetItem;
  index: number;
  itemWidth: number;
  scrollX: Animated.Value;
  onPress: () => void;
}) {
  const categories = useCategories('expense');
  const category = categories.data?.find((c) => c.id === item.category_id);
  const color = item.color ?? FALLBACK;
  const input = [(index - 1) * itemWidth, index * itemWidth, (index + 1) * itemWidth];
  const scale = scrollX.interpolate({
    inputRange: input,
    outputRange: [0.58, 1, 0.58],
    extrapolate: 'clamp',
  });
  const opacity = scrollX.interpolate({
    inputRange: input,
    outputRange: [0.45, 1, 0.45],
    extrapolate: 'clamp',
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.category}: ${formatPct(item.used_pct)} limitu`}
      onPress={onPress}
      style={[styles.slide, { width: itemWidth }]}
    >
      <Animated.View style={[styles.ring, { opacity, transform: [{ scale }] }]}>
        <AnimatedRing
          id={`carousel-${item.category_id}`}
          used={Number(item.used_pct)}
          color={color}
          size={BIG}
          stroke={11}
          delay={150 + Math.min(index, 3) * 90}
        />
        <View style={styles.ringCenter}>
          <Ionicons name={categoryIcon(category)} size={34} color={shade(color, 0.25)} />
          <Text style={styles.ringPct}>
            {Math.round(Number(item.used_pct))}
            <Text style={styles.ringPctSign}>%</Text>
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function BudgetCarousel({ data }: { data: BudgetsOverview }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [scrollX] = useState(() => new Animated.Value(0));
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const items = useMemo(
    () => [...data.items].sort((a, b) => Number(b.used_pct) - Number(a.used_pct)),
    [data.items],
  );
  const itemWidth = Math.round(width * 0.46);
  const side = (width - itemWidth) / 2;
  const active = items[Math.min(index, items.length - 1)] ?? null;
  const pct = useCountUp(Number(active?.used_pct ?? 0), 450);

  const remaining = Number(data.total_limit) - Number(data.total_spent);
  const shown = useCountUp(Math.abs(remaining));

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
    useNativeDriver: true,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (itemWidth <= 0) return;
      const next = Math.round(e.nativeEvent.contentOffset.x / itemWidth);
      if (next !== index && next >= 0 && next < items.length) setIndex(next);
    },
  });

  return (
    <View style={{ gap: 14 }} onLayout={onLayout}>
      <View style={styles.summary}>
        <Text style={styles.kicker}>{remaining >= 0 ? 'ZOSTAŁO' : 'PONAD LIMIT'}</Text>
        <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(shown.toFixed(2), data.currency)}
        </Text>
        <Text style={styles.sub}>
          z {formatMoney(data.total_limit, data.currency)}
          {data.is_current ? ` · dzień ${data.days_elapsed} z ${data.days_in_month}` : ''}
        </Text>
      </View>

      {width > 0 ? (
        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={itemWidth}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: side + 16 }}
          scrollEventThrottle={16}
          onScroll={onScroll}
          style={{ marginHorizontal: -16 }}
        >
          {items.map((item, i) => (
            <Slide
              key={item.category_id}
              item={item}
              index={i}
              itemWidth={itemWidth}
              scrollX={scrollX}
              onPress={() => scrollRef.current?.scrollTo({ x: i * itemWidth, animated: true })}
            />
          ))}
        </Animated.ScrollView>
      ) : (
        <View style={{ height: BIG + 16 }} />
      )}

      <View style={styles.dots}>
        {items.map((item, i) => (
          <View
            key={item.category_id}
            style={[styles.dotPage, i === index && styles.dotPageActive]}
          />
        ))}
      </View>

      {active ? (
        <View style={styles.card}>
          <DetailBody item={active} pct={pct} currency={data.currency} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  detailTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: colors.text },
  detailPct: {
    fontSize: 24,
    fontWeight: '300',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  detailPctSign: { fontSize: 14, color: colors.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(15,23,42,0.08)', overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3 },
  detailFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  summary: { alignItems: 'center', gap: 2, marginBottom: 18 },
  kicker: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 1.2 },
  big: {
    fontSize: 34,
    fontWeight: '300',
    color: colors.text,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  sub: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  slide: { height: BIG + 16, alignItems: 'center', justifyContent: 'center' },
  ring: {
    width: BIG,
    height: BIG,
    borderRadius: BIG / 2,
  },
  ringCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ringPct: {
    fontSize: 26,
    fontWeight: '300',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  ringPctSign: { fontSize: 15, color: colors.muted },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dotPage: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(15,23,42,0.15)' },
  dotPageActive: { width: 18, backgroundColor: colors.primary },
  card: {
    marginTop: 26,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
});
