import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { notificationService } from '../src/services/notificationService';
import { registerBackgroundSync, triggerManualSync } from '../src/services/backgroundSync';
import * as Network from 'expo-network';
import { Alert } from 'react-native';
import { useTheme } from '../src/context/ThemeContext';
import * as Updates from 'expo-updates';
import PremiumLoadingScreen from '../src/components/PremiumLoadingScreen';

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
  const appVersion = '3.0.0';

  // ─── Safe Background OTA Check ─────────────────────────────────────────
  useEffect(() => {
    if (__DEV__) return;

    let cancelled = false;

    async function checkOTA() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (cancelled) return;

        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          // Update downloaded silently — expo-updates will seamlessly apply on next launch
        }
      } catch (err) {
        console.log('[OTA] Background check:', err.message);
      }
    }

    // Run check after initial app mount so it never interferes with startup
    const timer = setTimeout(() => {
      checkOTA();
    }, 4000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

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
      console.log('[Notification received]', n.request.content.title);
    });

    responseSub.current = notificationService.addResponseListener((response) => {
      const data = response.notification.request.content.data;
      const targetRoute = data?.url || data?.route;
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
      notificationService.registerForPushNotifications().catch(() => {});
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
    } else if (user) {
      const allowedRoles = ['super-admin', 'superadmin', 'admin', 'photographer', 'delivery-responsible', 'photographer-responsible', 'delivery-coordinator', 'situation-responsible', 'accountant', 'editors', 'package', 'revisor', 'materials-responsible', 'equipment-responsible'];
      
      if (!allowedRoles.includes(userRole)) {
        Alert.alert(
          'خطأ الصلاحية',
          `عذراً! حسابك (${userRole}) لا يملك صلاحية الوصول. يرجى التواصل مع مدير النظام.`,
          [{ text: 'حسناً', onPress: async () => { await logout(); router.replace('/login'); } }]
        );
        return;
      }

      if (isLoginGroup) {
        router.replace('/(tabs)');
      }
    }
  }, [user, userRole, isDelivery, loading, segments]);

  // Show premium branded splash loader for auth loading
  if (loading) {
    return <PremiumLoadingScreen version={`v${appVersion}`} />;
  }

  return (
    <>
      <StatusBar hidden={true} style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: THEME.surface },
          headerTintColor: THEME.primary,
          headerTitleStyle: { color: THEME.text },
          contentStyle: { backgroundColor: THEME.bg }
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
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootLayoutInner />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
