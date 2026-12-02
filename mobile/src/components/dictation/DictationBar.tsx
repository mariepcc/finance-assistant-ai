import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { type DictationPhase, LEVEL_COUNT, MAX_SECONDS } from '@/hooks/useDictation';

import { colors, radius, spacing } from '../theme';

const BAR_MIN = 3;
const BAR_MAX = 26;

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function Waveform({ levels }: { levels: number[] }) {
  const padded = [...Array<number>(Math.max(0, LEVEL_COUNT - levels.length)).fill(0), ...levels];
  return (
    <View style={styles.wave}>
      {padded.map((value, i) => (
        <View
          key={i}
          style={[
            styles.bar,
            {
              height: BAR_MIN + value * (BAR_MAX - BAR_MIN),
              backgroundColor: colors.primary,
              opacity: 0.35 + value * 0.65,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function DictationBar({
  phase,
  levels,
  seconds,
  armed,
}: {
  phase: DictationPhase;
  levels: number[];
  seconds: number;
  armed: boolean;
}) {
  if (phase === 'starting' || phase === 'transcribing') {
    return (
      <View style={[styles.container, styles.neutral]}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.label}>
          {phase === 'starting' ? 'Włączam mikrofon…' : 'Rozpoznaję mowę…'}
        </Text>
      </View>
    );
  }
  return (
    <View
      style={[styles.container, armed ? styles.cancel : styles.neutral]}
      accessibilityLiveRegion="polite"
    >
      {armed ? (
        <>
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <Text style={[styles.label, { color: colors.danger }]}>Puść, żeby anulować</Text>
        </>
      ) : (
        <>
          <View style={styles.slide}>
            <Ionicons name="chevron-back" size={14} color={colors.muted} />
            <Text style={styles.slideText}>anuluj</Text>
          </View>
          <Waveform levels={levels} />
          <Text style={styles.clock}>
            {clock(seconds)}
            <Text style={styles.clockMax}> / {clock(MAX_SECONDS)}</Text>
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  neutral: { backgroundColor: '#EEF2FF' },
  cancel: { backgroundColor: '#FEF2F2', justifyContent: 'center' },
  label: { fontSize: 15, color: colors.text },
  slide: { flexDirection: 'row', alignItems: 'center' },
  slideText: { fontSize: 13, color: colors.muted },
  wave: {
    flex: 1,
    height: BAR_MAX,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bar: { width: 3, borderRadius: 2 },
  clock: { fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  clockMax: { color: colors.muted },
});
