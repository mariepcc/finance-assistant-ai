import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from './theme';

const HEIGHT = 54;

const TONES = {
  primary: { stops: ['#4338CA', '#5B4BEA', '#8B5CF6'], solid: colors.primary, shadow: '#4338CA' },
  neutral: { stops: ['#475569', '#64748B', '#94A3B8'], solid: '#64748B', shadow: '#475569' },
} as const;

export function GradientButton({
  title,
  icon,
  loading,
  onPress,
  tone = 'primary',
}: {
  title: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  onPress: () => void;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  const gradientId = `button-${tone}`;
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: !!loading, disabled: !!loading }}
      disabled={loading}
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: t.solid, shadowColor: t.shadow },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
      ]}
    >
      {width > 0 ? (
        <Svg style={StyleSheet.absoluteFill} width={width} height={HEIGHT}>
          <Defs>
            <LinearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2={width}
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={t.stops[0]} />
              <Stop offset="0.6" stopColor={t.stops[1]} />
              <Stop offset="1" stopColor={t.stops[2]} />
            </LinearGradient>
          </Defs>
          <Rect
            x={0}
            y={0}
            width={width}
            height={HEIGHT}
            rx={HEIGHT / 2}
            fill={`url(#${gradientId})`}
          />
        </Svg>
      ) : null}
      {loading ? (
        <ActivityIndicator color={colors.primaryText} />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <View style={styles.icon}>
              <Ionicons name={icon} size={16} color={t.solid} />
            </View>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: colors.primary,
    shadowColor: '#4338CA',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '700', color: colors.primaryText },
});
