import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { notificationService } from '../src/services/notificationService';
import { registerBackgroundSync, triggerManualSync } from '../src/services/backgroundSync';
import * as Network from 'expo-network';
import { View, Alert, ActivityIndicator, Text, StyleSheet, Image } from 'react-native';
import { useTheme } from '../src/context/ThemeContext';
import * as Updates from 'expo-updates';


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

  const [otaState, setOtaState] = useState('checking'); // 'checking' | 'downloading' | 'idle'
  const [appVersion, setAppVersion] = useState('3.0.0');

  // ─── Visible OTA Background / Splash Check ─────────────────────────────────────────
  useEffect(() => {
    if (__DEV__) {
      setOtaState('idle');
      return;
    }

    let cancelled = false;

    async function checkOTA() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (cancelled) return;

        if (update.isAvailable) {
          setOtaState('downloading');
          await Updates.fetchUpdateAsync();
          if (cancelled) return;
          await Updates.reloadAsync();
        } else {
          setOtaState('idle');
        }
      } catch (err) {
        console.log('[OTA] Update check:', err.message);
        if (!cancelled) setOtaState('idle');
      }
    }

    checkOTA();

    return () => {
      cancelled = true;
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
        if (isDelivery) {
          router.replace('/(tabs)/deliveries');
        } else {
          router.replace('/(tabs)');
        }
      }
    }
  }, [user, userRole, isDelivery, loading, segments]);

  // If downloading update on app start, show dedicated branded update screen
  if (otaState === 'downloading') {
    return (
      <View style={[styles.updateScreenContainer, { backgroundColor: '#0f4c81' }]}>
        <Image
          source={require('../assets/logo_white.png')}
          style={styles.updateScreenLogo}
        />
        <Text style={styles.updateScreenTitle}>Sharks Group</Text>

        <View style={styles.updateCard}>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={styles.updateCardText}>جاري تحميل التحديث الجديد تلقائياً...</Text>
        </View>

        <View style={styles.versionBadge}>
          <Text style={styles.versionBadgeText}>Version {appVersion}</Text>
        </View>
      </View>
    );
  }

  // Show premium branded splash loader for auth loading
  if (loading) {
    return <PremiumLoader />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: THEME.surface },
        headerTintColor: THEME.primary,
        headerTitleStyle: { color: THEME.text }
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="tickets/add"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="tickets/[id]/edit"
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
  );
}

// ─── Premium animated splash/loader ────────────────────────────────────────────
function PremiumLoader({ message = 'جاري تحميل التطبيق...' }) {
  return (
    <View style={loaderStyles.root}>
      {/* Gradient-like background layers */}
      <View style={loaderStyles.bgCircle1} />
      <View style={loaderStyles.bgCircle2} />

      {/* Logo Container */}
      <View style={loaderStyles.logoWrap}>
        <View style={loaderStyles.logoCard}>
          <Image source={require('../assets/logo_white.png')} style={loaderStyles.logo} />
        </View>
      </View>

      {/* Brand name */}
      <Text style={loaderStyles.brand}>Sharks Group</Text>
      <Text style={loaderStyles.sub}>{message}</Text>

      {/* Loading indicator */}
      <ActivityIndicator size="large" color="rgba(255,255,255,0.85)" style={{ marginTop: 12 }} />

      {/* Version badge */}
      <View style={loaderStyles.versionBadge}>
        <Text style={loaderStyles.versionText}>v3.0.0 · Sharks System</Text>
      </View>
    </View>
  );
}

const loaderStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0a3561',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  bgCircle1: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  bgCircle2: {
    position: 'absolute',
    bottom: -100,
    left: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  logoWrap: {
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  logoCard: {
    width: 100,
    height: 100,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12,
  },
  logo: {
    width: 64,
    height: 64,
    resizeMode: 'contain',
  },
  brand: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  sub: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '600',
    marginBottom: 36,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
  },
  waveBar: {
    width: 5,
    height: 28,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  versionBadge: {
    position: 'absolute',
    bottom: 44,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingVertical: 5,
    paddingHorizontal: 18,
    borderRadius: 20,
  },
  versionText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

const styles = StyleSheet.create({
  updateScreenContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#0a3561',
  },
  updateScreenLogo: {
    width: 96,
    height: 96,
    resizeMode: 'contain',
    marginBottom: 16,
  },
  updateScreenTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 32,
    letterSpacing: 0.5,
  },
  updateCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: 'center',
    gap: 14,
    width: '100%',
    maxWidth: 320,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  updateCardText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 22,
  },
  versionBadge: {
    position: 'absolute',
    bottom: 40,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  versionBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <StatusBar hidden={true} style="auto" />
          <RootLayoutInner />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
