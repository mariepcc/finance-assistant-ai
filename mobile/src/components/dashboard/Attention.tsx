import Ionicons from '@expo/vector-icons/Ionicons';
import { type Href, router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  daysUntil,
  formatMoney,
  formatPct,
  inDays,
  monthKey,
  MONTHS_SHORT,
  shiftMonth,
} from '@/lib/format';
import type { Dashboard } from '@/lib/types';

import { colors, radius, spacing, status } from '../theme';

const MAX_ITEMS = 6;
const MAX_QUESTIONS = 3;
const SOON_DAYS = 3;
const REPORT_FRESH_DAYS = 7;
const NOTABLE_CHANGE_PCT = 10;

type Tone = 'critical' | 'warning' | 'info' | 'accent';

interface Item {
  key: string;
  tone: Tone;
  icon: ComponentProps<typeof Ionicons>['name'];
  value: string;
  label: string;
  a11y: string;
  href: Href;
}

const TONE: Record<Tone, { bg: string; icon: string; iconBg: string }> = {
  critical: { bg: '#FDECEC', icon: status.exceeded, iconBg: '#FBD5D5' },
  warning: { bg: '#FFF6E5', icon: '#C98500', iconBg: '#FDE7B8' },
  info: { bg: '#EEF2FF', icon: colors.primary, iconBg: '#DCE1FF' },
  accent: { bg: '#F3EDFF', icon: '#7C3AED', iconBg: '#E4D7FE' },
};

function attentionItems(data: Dashboard, today: Date): Item[] {
  const money = (v: string) => formatMoney(v, data.currency);
  const items: Item[] = [];
  for (const b of data.budgets.filter((b) => b.status === 'exceeded')) {
    const over = money(String(-Number(b.remaining)));
    items.push({
      key: `budget-${b.category_id}`,
      tone: 'critical',
      icon: 'flame',
      value: `+${over}`,
      label: `${b.category} ponad limit`,
      a11y: `Budżet ${b.category} przekroczony o ${over}`,
      href: { pathname: '/budget/[categoryId]', params: { categoryId: b.category_id } },
    });
  }
  if (today.getDate() <= REPORT_FRESH_DAYS) {
    const previous = shiftMonth(monthKey(today), -1);
    const name = MONTHS_SHORT[(Number(previous.split('-')[1]) || 1) - 1];
    items.push({
      key: 'report',
      tone: 'accent',
      icon: 'sparkles',
      value: 'Raport',
      label: `za ${name} jest gotowy`,
      a11y: 'Raport za poprzedni miesiąc jest gotowy',
      href: { pathname: '/reports/[type]/[key]', params: { type: 'month', key: previous } },
    });
  }
  for (const p of data.upcoming.filter((p) => daysUntil(p.due_on) <= SOON_DAYS)) {
    const amount = formatMoney(p.amount, p.currency);
    items.push({
      key: `upcoming-${p.id}`,
      tone: 'info',
      icon: 'calendar',
      value: inDays(p.due_on),
      label: `${p.name} · ${amount}`,
      a11y: `${p.name} ${inDays(p.due_on)}, ${amount}`,
      href: { pathname: '/recurring/[id]', params: { id: p.id } },
    });
  }
  for (const [i, u] of data.unusual.entries()) {
    items.push({
      key: `unusual-${i}`,
      tone: 'warning',
      icon: 'eye',
      value: money(u.amount),
      label: `${u.note || u.category}, zwykle ${money(u.median_amount)}`,
      a11y: `Nietypowy wydatek ${u.note || u.category}: ${money(u.amount)}, zwykle ${money(
        u.median_amount,
      )}`,
      href: { pathname: '/chat', params: { q: 'Czy w tym miesiącu było coś nietypowego?' } },
    });
  }
  for (const b of data.budgets.filter((b) => b.status === 'warning')) {
    items.push({
      key: `near-${b.category_id}`,
      tone: 'warning',
      icon: 'speedometer',
      value: formatPct(String(Math.round(Number(b.used_pct)))),
      label: `${b.category}, blisko limitu`,
      a11y: `Budżet ${b.category}: wykorzystano ${formatPct(b.used_pct)}`,
      href: { pathname: '/budget/[categoryId]', params: { categoryId: b.category_id } },
    });
  }
  return items.slice(0, MAX_ITEMS);
}

function questions(data: Dashboard): string[] {
  const result: string[] = [];
  const exceeded = data.budgets.find((b) => b.status === 'exceeded');
  if (exceeded) result.push(`Dlaczego budżet „${exceeded.category}” jest przekroczony?`);
  if (data.expense_change_pct !== null && Number(data.expense_change_pct) >= NOTABLE_CHANGE_PCT) {
    result.push('Dlaczego wydatki są wyższe niż miesiąc temu?');
  }
  if (data.unusual.length) result.push('Czy było coś nietypowego?');
  result.push('Ile wydam do końca miesiąca?', 'Na co wydaję najwięcej?');
  return result.slice(0, MAX_QUESTIONS);
}

export function Attention({ data }: { data: Dashboard }) {
  const items = attentionItems(data, new Date());

  return (
    <View style={{ gap: spacing.md }}>
      {items.length ? (
        <View style={{ gap: spacing.sm }}>
          <View style={styles.header}>
            <Text style={styles.title}>Na co zwrócić uwagę</Text>
            <View style={styles.count}>
              <Text style={styles.countText}>{items.length}</Text>
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
            style={styles.bleed}
          >
            {items.map((item) => {
              const tone = TONE[item.tone];
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={item.a11y}
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [
                    styles.tile,
                    { backgroundColor: tone.bg },
                    pressed && { transform: [{ scale: 0.97 }] },
                  ]}
                >
                  <View style={[styles.tileIcon, { backgroundColor: tone.iconBg }]}>
                    <Ionicons name={item.icon} size={16} color={tone.icon} />
                  </View>
                  <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
                    {item.value}
                  </Text>
                  <Text style={styles.tileLabel} numberOfLines={2}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={styles.bleed}
      >
        <View style={styles.assistant}>
          <Ionicons name="sparkles" size={16} color={colors.primaryText} />
        </View>
        {questions(data).map((q) => (
          <Pressable
            key={q}
            accessibilityRole="button"
            accessibilityLabel={`Zapytaj asystenta: ${q}`}
            onPress={() => router.push({ pathname: '/chat', params: { q } })}
            style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.chipText}>{q}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  count: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 12, fontWeight: '700', color: colors.primaryText },
  bleed: { marginHorizontal: -spacing.md },
  row: { paddingHorizontal: spacing.md, gap: 10, alignItems: 'center' },
  tile: { width: 148, height: 144, borderRadius: 18, padding: 14, gap: 6 },
  tileIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tileValue: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  tileLabel: { fontSize: 13, lineHeight: 17, color: '#475069' },
  assistant: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#DCE1FF',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipText: { fontSize: 14, color: colors.text, fontWeight: '500' },
});
