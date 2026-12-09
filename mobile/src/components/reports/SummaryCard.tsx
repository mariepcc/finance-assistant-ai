import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';

import { GradientBackdrop } from '../GradientBackdrop';
import { colors, spacing } from '../theme';

function Skeleton() {
  const [pulse] = useState(() => new Animated.Value(0.4));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={{ gap: 8, opacity: pulse }}>
      <View style={[styles.line, { width: '95%' }]} />
      <View style={[styles.line, { width: '88%' }]} />
      <View style={[styles.line, { width: '60%' }]} />
    </Animated.View>
  );
}

export function SummaryCard({
  closed,
  loading,
  text,
  error,
}: {
  closed: boolean;
  loading: boolean;
  text: string | null | undefined;
  error: string | null;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  let body;
  if (!closed) {
    body = (
      <Text style={styles.muted}>
        Okres jeszcze trwa. Podsumowanie od asystenta pojawi się po jego zakończeniu, a liczby
        poniżej aktualizują się na bieżąco.
      </Text>
    );
  } else if (loading) {
    body = (
      <>
        <Skeleton />
        <Text style={styles.muted}>Asystent pisze podsumowanie…</Text>
      </>
    );
  } else if (error) {
    body = <Text style={styles.muted}>{error}</Text>;
  } else if (text) {
    body = <Text style={styles.text}>{text}</Text>;
  } else {
    body = (
      <Text style={styles.muted}>
        Nie udało się przygotować opisu, który zgadzałby się z danymi. Wszystkie liczby są poniżej.
      </Text>
    );
  }

  return (
    <View style={styles.card} onLayout={onLayout}>
      <GradientBackdrop width={size.width} height={size.height} />
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="sparkles" size={13} color={colors.primaryText} />
        </View>
        <Text style={styles.title}>Podsumowanie asystenta</Text>
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: spacing.md,
    gap: spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 13, fontWeight: '700', color: colors.primary, textTransform: 'uppercase' },
  text: { fontSize: 16, lineHeight: 23, color: colors.text },
  muted: { fontSize: 14, lineHeight: 20, color: '#5B6478' },
  line: { height: 12, borderRadius: 6, backgroundColor: 'rgba(79, 70, 229, 0.14)' },
});
