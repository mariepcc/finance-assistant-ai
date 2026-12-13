import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export const DANGER = '#B4234A';
const ROSE = '#B9566F';

export function DangerButton({
  title,
  icon,
  loading,
  onPress,
  filled,
}: {
  title: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  onPress: () => void;
  filled?: boolean;
}) {
  const ink = filled ? '#FFFFFF' : DANGER;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: !!loading, disabled: !!loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, filled && styles.filled, pressed && { opacity: 0.7 }]}
    >
      {loading ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon && filled ? (
            <View style={styles.badge}>
              <Ionicons name={icon} size={14} color={ROSE} />
            </View>
          ) : icon ? (
            <Ionicons name={icon} size={18} color={ink} />
          ) : null}
          <Text style={[styles.text, { color: ink }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(180,35,74,0.25)',
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { backgroundColor: ROSE, borderColor: ROSE },
  text: { fontSize: 16, fontWeight: '700' },
});
