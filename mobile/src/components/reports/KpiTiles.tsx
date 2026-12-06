import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatMoney, formatPct } from '@/lib/format';
import type { Report } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

type Direction = 'up-good' | 'up-bad';

function Change({ pct, direction }: { pct: string | null; direction: Direction }) {
  if (pct === null) return <Text style={styles.caption}>brak porównania</Text>;
  const value = Number(pct);
  if (value === 0) return <Text style={styles.caption}>bez zmian</Text>;
  const up = value > 0;
  const good = up === (direction === 'up-good');
  return (
    <View style={styles.change}>
      <Ionicons
        name={up ? 'arrow-up' : 'arrow-down'}
        size={12}
        color={good ? colors.income : colors.expense}
      />
      <Text style={styles.caption}>{formatPct(pct.replace('-', ''))}</Text>
    </View>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <View style={styles.tile} accessible>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {children}
    </View>
  );
}

export function KpiTiles({ report }: { report: Report }) {
  const money = (v: string) => formatMoney(v, report.currency);
  const vs = `vs ${report.previous.label}`;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.grid}>
        <Tile label="Wydatki" value={money(report.expense)}>
          <Change pct={report.expense_change_pct} direction="up-bad" />
        </Tile>
        <Tile label="Przychody" value={money(report.income)}>
          <Change pct={report.income_change_pct} direction="up-good" />
        </Tile>
        <Tile label="Saldo" value={money(report.balance)}>
          <Text style={styles.caption}>wcześniej {money(report.previous.balance)}</Text>
        </Tile>
        <Tile
          label="Oszczędzone"
          value={report.savings_rate_pct !== null ? formatPct(report.savings_rate_pct) : '—'}
        >
          <Text style={styles.caption}>
            {report.savings_rate_pct !== null ? 'przychodów' : 'brak przychodów'}
          </Text>
        </Tile>
      </View>
      <Text style={styles.note}>Zmiany {vs}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  label: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  value: { fontSize: 20, fontWeight: '700', color: colors.text },
  change: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  caption: { fontSize: 12, color: colors.muted },
  note: { fontSize: 12, color: colors.muted, marginLeft: spacing.xs },
});
