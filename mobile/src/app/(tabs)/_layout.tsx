import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, router } from 'expo-router';
import type { ComponentProps } from 'react';
import { BlurView } from 'expo-blur';
import { type ColorValue, Pressable, StyleSheet, View } from 'react-native';

import { TAB_BAR_HEIGHT, useTabBarBottom } from '@/components/tabBar';
import { colors } from '@/components/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => (
    <Ionicons
      name={name}
      color={typeof color === 'number' ? undefined : (color ?? undefined)}
      size={size + 2}
    />
  );

export default function TabsLayout() {
  const bottom = useTabBarBottom();
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#8A93A8',
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          marginHorizontal: 20,
          bottom,
          height: TAB_BAR_HEIGHT,
          paddingTop: 10,
          paddingBottom: 10,
          borderRadius: TAB_BAR_HEIGHT / 2,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          shadowColor: '#0F172A',
          shadowOpacity: 0.08,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 6 },
          elevation: 0,
        },
        tabBarBackground: () => (
          <View style={styles.background}>
            <BlurView tint="light" intensity={45} style={StyleSheet.absoluteFill} />
            <View style={styles.tint} />
          </View>
        ),
        tabBarLabelStyle: { fontSize: 12, fontWeight: '500', marginTop: 2 },
        tabBarIconStyle: { marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Pulpit', headerShown: false, tabBarIcon: icon('home-outline') }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Czat',
          tabBarIcon: icon('chatbubble-outline'),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Co potrafi asystent"
              hitSlop={8}
              style={{ paddingHorizontal: 16 }}
              onPress={() => router.push('/assistant-info')}
            >
              <Ionicons name="information-circle-outline" size={24} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transakcje',
          tabBarIcon: icon('list-outline'),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stałe płatności"
              hitSlop={8}
              style={{ paddingHorizontal: 16 }}
              onPress={() => router.push('/recurring')}
            >
              <Ionicons name="repeat" size={24} color={colors.primary} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{ title: 'Budżety', tabBarIcon: icon('pie-chart-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: icon('person-outline') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  background: {
    ...StyleSheet.absoluteFill,
    borderRadius: TAB_BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  tint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.45)' },
});
