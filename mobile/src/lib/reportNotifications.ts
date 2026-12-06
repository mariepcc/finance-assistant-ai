import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { ReportType } from './types';

const CHANNEL = 'reports';
const WEEKLY_ID = 'report-weekly';
const MONTHLY_ID = 'report-monthly';
const MONDAY = 2;
const HOUR = 9;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export function reportTypeOf(response: Notifications.NotificationResponse): ReportType | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const type = response.notification.request.content.data?.reportType;
  return type === 'week' || type === 'month' ? type : null;
}

export async function reportNotificationsEnabled(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.some((n) => n.identifier === WEEKLY_ID || n.identifier === MONTHLY_ID);
}

export async function disableReportNotifications(): Promise<void> {
  await Promise.all(
    [WEEKLY_ID, MONTHLY_ID].map((id) => Notifications.cancelScheduledNotificationAsync(id)),
  );
}

export async function enableReportNotifications(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Raporty',
      importance: AndroidImportance.DEFAULT,
    });
  }
  await disableReportNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: WEEKLY_ID,
    content: {
      title: 'Twój raport tygodniowy jest gotowy',
      body: 'Zobacz, jak minął ostatni tydzień.',
      data: { reportType: 'week' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: MONDAY,
      hour: HOUR,
      minute: 0,
      channelId: CHANNEL,
    },
  });
  await Notifications.scheduleNotificationAsync({
    identifier: MONTHLY_ID,
    content: {
      title: 'Twój raport miesięczny jest gotowy',
      body: 'Podsumowanie poprzedniego miesiąca czeka w aplikacji.',
      data: { reportType: 'month' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
      day: 1,
      hour: HOUR,
      minute: 0,
      channelId: CHANNEL,
    },
  });
  return true;
}
