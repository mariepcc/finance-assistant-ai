import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, spacing } from '@/components/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ABILITIES: { icon: IconName; title: string; text: string; example: string }[] = [
  {
    icon: 'receipt-outline',
    title: 'Dodaje wydatki i przychody',
    text: 'Napisz albo powiedz zwykłym zdaniem, także kilka naraz i z datą.',
    example: 'Kawa 17 zł i bilet 4,40 zł',
  },
  {
    icon: 'search-outline',
    title: 'Wyszukuje transakcje',
    text: 'Znajdzie konkretne zakupy po opisie, kategorii albo okresie.',
    example: 'Pokaż wydatki w kawiarniach z tego miesiąca',
  },
  {
    icon: 'stats-chart-outline',
    title: 'Analizuje wydatki',
    text: 'Podsumuje miesiąc, rozbije wydatki na kategorie, porówna okresy i wskaże nietypowe wydatki.',
    example: 'Na co wydaję najwięcej?',
  },
  {
    icon: 'trending-up-outline',
    title: 'Prognozuje i sprawdza zakupy',
    text: 'Oszacuje wydatki do końca miesiąca i policzy, jak zakup wpłynie na Twoje saldo.',
    example: 'Czy stać mnie na buty za 300 zł?',
  },
  {
    icon: 'wallet-outline',
    title: 'Pilnuje budżetów',
    text: 'Pokaże, ile zostało w budżetach, i zaproponuje nowy limit.',
    example: 'Jak stoją moje budżety?',
  },
  {
    icon: 'repeat-outline',
    title: 'Zna stałe płatności',
    text: 'Wypisze subskrypcje i rachunki oraz doda nową stałą płatność.',
    example: 'Netflix 49 zł co miesiąc',
  },
  {
    icon: 'document-text-outline',
    title: 'Przygotowuje raporty',
    text: 'Podsumuje ostatni tydzień albo miesiąc i pokaże, co się zmieniło.',
    example: 'Podsumuj mój ostatni tydzień',
  },
];

export default function AssistantInfoScreen() {
  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={styles.container}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.card}>
          {ABILITIES.map((item) => (
            <View key={item.title} style={styles.item}>
              <View style={styles.itemIcon}>
                <Ionicons name={item.icon} size={18} color="#475569" />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemText}>{item.text}</Text>
                <Text style={styles.example}>„{item.example}”</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.note}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#1F2937" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.noteTitle}>Ty decydujesz o zapisie</Text>
            <Text style={styles.noteText}>
              Asystent sam niczego nie zapisuje. Każdą transakcję, budżet czy stałą płatność
              najpierw pokazuje na karcie do zatwierdzenia.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  card: {
    padding: spacing.md,
    gap: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  itemText: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  example: { fontSize: 13, color: colors.text, fontStyle: 'italic', marginTop: 2 },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(229,231,235,0.7)',
  },
  noteTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  noteText: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
