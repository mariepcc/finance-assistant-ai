import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';
import { router, SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { colors } from '@/components/theme';
import { useMe } from '@/hooks/queries';
import { ApiError } from '@/lib/api';
import { reportTypeOf } from '@/lib/reportNotifications';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { session, loading } = useAuth();
  const me = useMe();
  const signedIn = !!session;
  const consented = !!me.data?.gdpr_consent_at;
  const ready = !loading && (!signedIn || !me.isPending);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  const response = useLastNotificationResponse();
  const reportType = response ? reportTypeOf(response) : null;

  useEffect(() => {
    if (!ready || !signedIn || !consented || !reportType) return;
    clearLastNotificationResponse();
    router.push({ pathname: '/reports', params: { type: reportType } });
  }, [ready, signedIn, consented, reportType]);

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !consented}>
        <Stack.Screen name="onboarding" options={{ title: 'Witaj' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && consented}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="transaction/new"
          options={{ title: 'Nowa transakcja', presentation: 'modal' }}
        />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Transakcja' }} />
        <Stack.Screen name="recurring/index" options={{ title: 'Stałe płatności' }} />
        <Stack.Screen name="budget/new" options={{ title: 'Nowy budżet', presentation: 'modal' }} />
        <Stack.Screen name="budget/[categoryId]" options={{ title: 'Budżet' }} />
        <Stack.Screen
          name="recurring/new"
          options={{ title: 'Nowa stała płatność', presentation: 'modal' }}
        />
        <Stack.Screen name="recurring/[id]" options={{ title: 'Stała płatność' }} />
        <Stack.Screen
          name="opening-balance"
          options={{ title: 'Saldo początkowe', presentation: 'modal' }}
        />
        <Stack.Screen name="account" options={{ title: 'Zarządzanie kontem' }} />
        <Stack.Screen
          name="assistant-info"
          options={{ title: 'Co potrafi asystent', presentation: 'modal' }}
        />
        <Stack.Screen name="reports/index" options={{ title: 'Raporty' }} />
        <Stack.Screen name="reports/[type]/[key]" options={{ title: 'Raport' }} />
      </Stack.Protected>
    </Stack>
  );
}
