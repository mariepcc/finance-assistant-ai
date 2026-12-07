import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCategories } from '@/hooks/queries';
import { mix } from '@/lib/colors';
import type { Category, TransactionType } from '@/lib/types';

import { colors, radius, spacing } from './theme';
import { Chip, ErrorText } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

const FALLBACK = '#94A3B8';

export interface PickedCategory {
  id: string;
  category: string;
  subcategory: string | null;
}

function iconOf(c: Category): IconName {
  return c.icon && c.icon in Ionicons.glyphMap ? (c.icon as IconName) : 'pricetag-outline';
}

export function CategoryPicker({
  kind,
  value,
  onChange,
  error,
  layout = 'wrap',
}: {
  kind: TransactionType;
  value: string | null;
  onChange: (picked: PickedCategory) => void;
  error?: string;
  layout?: 'wrap' | 'carousel';
}) {
  const categories = useCategories(kind);
  if (categories.isPending) return <ActivityIndicator />;

  const all = categories.data ?? [];
  const selected = all.find((c) => c.id === value);
  const parentId = selected?.parent_id ?? selected?.id ?? null;
  const parents = all.filter((c) => c.parent_id === null);
  const parent = parents.find((c) => c.id === parentId);
  const children = all.filter((c) => c.parent_id !== null && c.parent_id === parentId);

  const pick = (c: Category, main: Category) =>
    onChange({ id: c.id, category: main.name, subcategory: c.id === main.id ? null : c.name });

  if (layout === 'carousel') {
    return (
      <View style={styles.container}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={styles.carousel}
        >
          {parents.map((c) => {
            const color = c.color ?? FALLBACK;
            const active = parentId === c.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={c.name}
                onPress={() => pick(c, c)}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
              >
                <View
                  style={[styles.circle, { backgroundColor: active ? color : mix(color, 0.85) }]}
                >
                  <Ionicons
                    name={iconOf(c)}
                    size={22}
                    color={active ? colors.primaryText : color}
                  />
                </View>
                <Text style={[styles.name, active && styles.nameActive]} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {parent && children.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.subRow}
          >
            {children.map((c) => {
              const active = value === c.id;
              const color = parent.color ?? FALLBACK;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => pick(active ? parent : c, parent)}
                  style={[
                    styles.sub,
                    active && { backgroundColor: mix(color, 0.85), borderColor: color },
                  ]}
                >
                  <Text style={[styles.subText, active && styles.nameActive]}>{c.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
        <ErrorText>{error ?? categories.error?.message}</ErrorText>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.wrap}>
        {parents.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            color={c.color ?? undefined}
            selected={parentId === c.id}
            onPress={() => pick(c, c)}
          />
        ))}
      </View>
      {parent && children.length > 0 ? (
        <>
          <Text style={styles.label}>Podkategoria</Text>
          <View style={styles.wrap}>
            {children.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                color={parent.color ?? undefined}
                selected={value === c.id}
                onPress={() => pick(value === c.id ? parent : c, parent)}
              />
            ))}
          </View>
        </>
      ) : null}
      <ErrorText>{error ?? categories.error?.message}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  bleed: { marginHorizontal: -spacing.md },
  carousel: { paddingHorizontal: spacing.md, gap: 4 },
  tile: { width: 76, alignItems: 'center', gap: 6, paddingVertical: 2 },
  circle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 12, color: colors.muted, maxWidth: 74 },
  nameActive: { color: colors.text, fontWeight: '700' },
  subRow: { paddingHorizontal: spacing.md, gap: spacing.sm },
  sub: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  subText: { fontSize: 14, color: colors.text },
});
