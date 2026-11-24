import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef, useState, useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { notificationService } from '../src/services/notificationService';
import { registerBackgroundSync, triggerManualSync } from '../src/services/backgroundSync';
import * as Network from 'expo-network';
import { Alert, DeviceEventEmitter } from 'react-native';
import { useTheme } from '../src/context/ThemeContext';
import * as Updates from 'expo-updates';
import PremiumLoadingScreen from '../src/components/PremiumLoadingScreen';
import PremiumUpdateModal from '../src/components/PremiumUpdateModal';
import { FontSizeProvider } from '../src/context/FontSizeContext';
import { notificationHistoryService } from '../src/components/NotificationCenterModal';
import ErrorBoundary from '../src/components/ErrorBoundary';

import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PermissionsAndroid, Platform, I18nManager } from 'react-native';

// Force LTR layout even if the device language is Arabic
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

function RootLayoutInner() {
  const { user, userRole, isDelivery, loading, logout } = useAuth();
  const { THEME } = useTheme();
  const notifSub = useRef(null);
  const responseSub = useRef(null);

  const appVersion = '4.0.0';

  const [otaState, setOtaState] = useState('idle'); // 'idle' | 'downloading' | 'ready'
  const [otaProgress, setOtaProgress] = useState(null);
  const [otaStatusText, setOtaStatusText] = useState('جاري فحص وتنزيل أحدث نسخة من التحديث...');

  // ─── Direct OTA Check & Fetch Function ───────────────────────────────────
  const runOtaCheck = useCallback(async (isManual = false) => {
    if (__DEV__) {
      if (isManual) Alert.alert('وضع التطوير', 'التحديثات الهوائية غير مفعلة في وضع التطوير المحلي.');
      return;
    }

    try {
      if (isManual) {
        setOtaState('downloading');
        setOtaStatusText('جاري فحص وجود تحديثات جديدة للسيرفر...');
      }

      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        setOtaState('downloading');
        setOtaStatusText('جاري تنزيل أحدث نسخة من التحديث...');
        setOtaProgress(null);

        const result = await Updates.fetchUpdateAsync();
        if (result.isNew) {
          setOtaProgress(1);
          setOtaState('ready');
          setOtaStatusText('تم تنزيل التحديث بنجاح! يرجى إعادة التشغيل لتطبيقه.');
        } else {
          setOtaState('idle');
        }
      } else {
        if (isManual) {
          setOtaState('idle');
          Alert.alert('✅ تطبيقك محدث', `أنت تستخدم بالفعل أحدث إصدار متاح (v${appVersion}).`);
        }
      }
    } catch (err) {
      console.log('[OTA] error:', err.message);
      setOtaState('idle');
      if (isManual) {
        Alert.alert('تعذر الفحص', 'تعذر الاتصال بخادم التحديثات. تأكد من اتصال الإنترنت.');
      }
    }
  }, [appVersion]);

  // Background check 1.5s after launch
  useEffect(() => {
    const timer = setTimeout(() => {
      runOtaCheck(false);
    }, 1500);

    const sub = DeviceEventEmitter.addListener('check-ota-update', () => {
      runOtaCheck(true);
    });

    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [runOtaCheck]);

  // ─── Permissions & Background Sync ─────────────────────────────────────────
  useEffect(() => {
    const requestPermissions = async () => {
      if (Platform.OS === 'android') {
        try {
          await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          ]);
        } catch (err) {
          console.warn('[Permissions]', err);
        }
      }
    };

    requestPermissions().then(() => {
      registerBackgroundSync();
    });

    notifSub.current = notificationService.addListener((n) => {
      const title = n.request.content.title;
      const body = n.request.content.body;
      const data = n.request.content.data || {};
      console.log('[Notification received]', title);
      // Automatically record to Notification Center history if not silent
      if (!data.silent) {
        notificationHistoryService.addNotification(title, body, data);
      }
    });

    responseSub.current = notificationService.addResponseListener((response) => {
      const content = response.notification.request.content;
      const data = content.data || {};
      const targetRoute = data?.url || data?.route;

      // Ensure notification is recorded in history
      if (!data.silent) {
        notificationHistoryService.addNotification(content.title, content.body, data);
      }

      if (targetRoute) {
        try {
          router.push(targetRoute);
        } catch (err) {
          console.warn('[Notification Router] Failed to push route:', err.message);
        }
      }
    });

    const checkAndSync = async () => {
      const state = await Network.getNetworkStateAsync();
      if (state.isConnected) {
        // Quietly run background queue sync & form metadata refresh on launch / reconnect
        triggerManualSync();
      }
    };
    checkAndSync();

    return () => {
      if (notifSub.current) notificationService.removeSubscription(notifSub.current);
      if (responseSub.current) notificationService.removeSubscription(responseSub.current);
    };
  }, []);

  // ─── Push Notifications ─────────────────────────────────────────────────────
  useEffect(() => {
    if (user) {
      notificationService.registerForPushNotifications();
    }
  }, [user]);

  // ─── Navigation Guard ───────────────────────────────────────────────────────
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const isLoginGroup = segments[0] === 'login';

    if (!user && !isLoginGroup) {
      router.replace('/login');
    } else if (user && isLoginGroup) {
      router.replace('/(tabs)');
    }
  }, [user, loading, segments]);

  // Show premium branded splash loader for auth loading
  if (loading) {
    return <PremiumLoadingScreen version={`v${appVersion}`} />;
  }

  return (
    <>
      <Stack
        key={user ? `auth_${userRole || user.role || 'user'}_${user._id || user.id || ''}` : 'guest'}
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: THEME.surface },
          headerTintColor: THEME.primary,
          headerTitleStyle: { color: THEME.text }
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen
          name="tickets/manage"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="tickets/add"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="tickets/[id]/edit"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="situation/manage-trips"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="situation/add-trip"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="admin-tasks/index"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="printer-test"
          options={{ headerShown: false }}
        />
      </Stack>

      {/* Premium OTA Update Modal */}
      <PremiumUpdateModal
        visible={otaState === 'downloading' || otaState === 'ready'}
        progress={otaProgress}
        statusText={otaStatusText}
        isDownloaded={otaState === 'ready'}
        onReload={async () => {
          await Updates.reloadAsync().catch(() => {});
        }}
        version={appVersion}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FontSizeProvider>
          <AuthProvider>
            <StatusBar hidden={true} style="auto" />
            <ErrorBoundary>
              <RootLayoutInner />
            </ErrorBoundary>
          </AuthProvider>
        </FontSizeProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
