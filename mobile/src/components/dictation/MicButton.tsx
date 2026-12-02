import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  type GestureResponderEvent,
  StyleSheet,
  View,
} from 'react-native';

import type { DictationPhase } from '@/hooks/useDictation';

import { colors } from '../theme';

const CANCEL_DISTANCE = 70;
const SIZE = 44;

interface Props {
  phase: DictationPhase;
  level: number;
  armed: boolean;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
  onArmedChange: (armed: boolean) => void;
}

export function MicButton({
  phase,
  level,
  armed,
  onStart,
  onStop,
  onCancel,
  onArmedChange,
}: Props) {
  const startX = useRef(0);
  const [scale] = useState(() => new Animated.Value(1));
  const [halo] = useState(() => new Animated.Value(0));
  const active = phase === 'starting' || phase === 'recording';

  useEffect(() => {
    Animated.spring(scale, {
      toValue: active ? 1.2 : 1,
      friction: 6,
      useNativeDriver: true,
    }).start();
  }, [active, scale]);

  useEffect(() => {
    Animated.timing(halo, {
      toValue: active ? 0.35 + level * 0.65 : 0,
      duration: 90,
      useNativeDriver: true,
    }).start();
  }, [active, level, halo]);

  const offset = (event: GestureResponderEvent) => event.nativeEvent.pageX - startX.current;
  const updateArmed = (next: boolean) => {
    if (next !== armed) onArmedChange(next);
  };

  const tint = armed ? colors.danger : colors.primary;
  const haloScale = halo.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.9],
  });

  return (
    <View
      onStartShouldSetResponder={() => phase === 'idle'}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        startX.current = event.nativeEvent.pageX;
        updateArmed(false);
        onStart();
      }}
      onResponderMove={(event) => updateArmed(offset(event) < -CANCEL_DISTANCE)}
      onResponderRelease={(event) => {
        const cancel = offset(event) < -CANCEL_DISTANCE;
        updateArmed(false);
        if (cancel) onCancel();
        else onStop();
      }}
      onResponderTerminate={() => {
        updateArmed(false);
        onCancel();
      }}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Nagraj wiadomość głosową"
      accessibilityHint="Przytrzymaj i mów, puść, żeby wysłać. Przesuń w lewo, żeby anulować."
      accessibilityState={{ busy: phase === 'transcribing' }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => {
        if (phase === 'idle') onStart();
        else if (phase === 'recording') onStop();
      }}
      style={styles.wrap}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            backgroundColor: tint,
            opacity: halo,
            transform: [{ scale: haloScale }],
          },
        ]}
      />
      <Animated.View style={[styles.button, { backgroundColor: tint, transform: [{ scale }] }]}>
        {phase === 'transcribing' ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <Ionicons name={armed ? 'trash' : 'mic'} size={22} color={colors.primaryText} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
