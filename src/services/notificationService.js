import { Platform } from 'react-native';
import Constants from 'expo-constants';
import api from './api';

// ─── Notification Channels ──────────────────────────────────────────────────────────────────
// Two channels with different UX behaviour:
//   'sharks-alerts-v2'  — Full banner + sound  → used for trip assignment (important)
//   'sharks-silent-v2'  — No banner + no sound → used for background sync/cache
//
// NOTE: Android channels are immutable once created on a device. The "-v2" suffix
// forces a fresh channel to be created on existing installs, overriding any old
// channel that may have had the wrong importance level set.

const CHANNEL_ALERTS = 'sharks-alerts-v2';  // high-importance: trip reminders
const CHANNEL_SILENT = 'sharks-silent-v2';  // low-importance: background sync results

export const notificationService = {
  registerForPushNotifications: async () => {
    // Notifications require native — skip on web
    if (Platform.OS === 'web') {
      console.log('[Notifications] Skipped on web');
      return null;
    }
    try {
      const Notifications = require('expo-notifications');
      const Device = require('expo-device');

      // Handler controls foreground notification behaviour.
      // Checks data.silent so iOS also suppresses sound/banner for background notifications.
      Notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          const isSilent = notification.request.content.data?.silent === true;
          return {
            shouldShowAlert: true,
            shouldShowBanner: !isSilent,  // silent notifs don't pop up
            shouldShowList: true,
            shouldPlaySound: !isSilent,   // silent notifs don't play sound on iOS
            shouldSetBadge: false,        // never auto-badge
          };
        },
      });

      if (!Device.isDevice) {
        console.warn('[Notifications] Not a real device - skipping token');
        return null;
      }

      // Push notification tokens are not supported in Expo Go on SDK 53+
      if (Constants.appOwnership === 'expo') {
        console.log('[Notifications] Skipped push token generation in Expo Go');
        return null;
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      console.log('[Notifications] Permission status:', existingStatus);
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
        console.log('[Notifications] Permission after request:', finalStatus);
      }
      if (finalStatus !== 'granted') {
        console.warn('[Notifications] Permission denied:', finalStatus);
        return null;
      }

      if (Platform.OS === 'android') {
        // HIGH importance channel for trip reminders — banner + sound
        await Notifications.setNotificationChannelAsync(CHANNEL_ALERTS, {
          name: 'تنبيهات الرحلات',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#0f4c81',
          sound: 'default',
          description: 'تنبيهات تعيين الرحلات اليومية',
        });

        // LOW importance channel for background sync results — no banner, no sound
        await Notifications.setNotificationChannelAsync(CHANNEL_SILENT, {
          name: 'مزامنة التذاكر',
          importance: Notifications.AndroidImportance.LOW,
          enableVibrate: false,
          sound: null,
          showBadge: false,
          description: 'إشعارات هادئة لنتائج المزامنة في الخلفية',
        });
      }

      const projectId = Constants.expoConfig?.extra?.eas?.projectId;
      console.log('[Notifications] Using projectId:', projectId);
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      console.log('[Notifications] Token obtained:', token);
      try {
        const res = await api.post('/push/expo-token', { token, platform: Platform.OS });
        console.log('[Notifications] Token saved to server:', res.status);
      } catch (err) {
        console.warn('[Notifications] Token registration failed:', err.message);
        console.warn('[Notifications] Server response:', err.response?.status, err.response?.data);
      }
      return token;
    } catch (err) {
      console.warn('[Notifications] Setup failed:', err.message);
      return null;
    }
  },

  addListener: (handler) => {
    if (Platform.OS === 'web') return { remove: () => {} };
    try {
      const Notifications = require('expo-notifications');
      return Notifications.addNotificationReceivedListener(handler);
    } catch { return { remove: () => {} }; }
  },

  addResponseListener: (handler) => {
    if (Platform.OS === 'web') return { remove: () => {} };
    try {
      const Notifications = require('expo-notifications');
      return Notifications.addNotificationResponseReceivedListener(handler);
    } catch { return { remove: () => {} }; }
  },

  /**
   * Schedule a local notification.
   *
   * @param {string}  title
   * @param {string}  body
   * @param {object}  data   — pass `{ silent: true }` for background sync notifs
   *                           so they're routed to the low-importance channel.
   */
  scheduleLocal: async (title, body, data = {}) => {
    if (Platform.OS === 'web') return;
    try {
      const Notifications = require('expo-notifications');
      // Route to silent channel for background/non-critical notifications
      const channelId = data?.silent ? CHANNEL_SILENT : CHANNEL_ALERTS;
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: data?.silent ? null : 'default',
          // Android: associate with correct channel
          ...(Platform.OS === 'android' ? { channelId } : {}),
        },
        trigger: null, // fire immediately
      });
    } catch {}
  },

  removeSubscription: (sub) => {
    if (!sub || Platform.OS === 'web') return;
    if (typeof sub.remove === 'function') {
      sub.remove();
      return;
    }
    try {
      const Notifications = require('expo-notifications');
      if (Notifications.removeNotificationSubscription) {
        Notifications.removeNotificationSubscription(sub);
      }
    } catch {}
  },
};
