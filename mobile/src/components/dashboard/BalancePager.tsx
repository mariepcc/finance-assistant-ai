import { useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import type { Dashboard } from '@/lib/types';

import { colors, spacing } from '../theme';
import { AccountCard, BalanceCard } from './BalanceCard';

export function BalancePager({ data }: { data: Dashboard }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const pages = data.account
    ? [<AccountCard key="account" data={data} />, <BalanceCard key="month" data={data} />]
    : [<BalanceCard key="month" data={data} />, <AccountCard key="account" data={data} />];

  return (
    <View onLayout={onLayout} style={{ gap: spacing.sm }}>
      {width > 0 ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          style={styles.bleed}
          contentContainerStyle={{ alignItems: 'stretch' }}
        >
          {pages.map((card, i) => (
            <View key={i} style={{ width: width + spacing.md * 2, paddingHorizontal: spacing.md }}>
              {card}
            </View>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
        {pages.map((_, i) => (
          <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D4D8E5' },
  dotActive: { width: 18, backgroundColor: colors.primary },
});
