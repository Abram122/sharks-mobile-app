import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform, Alert, TouchableWithoutFeedback, Image, useWindowDimensions, StatusBar, ActivityIndicator, ScrollView, DeviceEventEmitter } from 'react-native';
import { Menu, X, LogOut, Sun, Moon, Home, ClipboardList, CheckSquare, BookOpen, Plus, ShieldCheck, ShieldAlert, Ship, FileText, PlusCircle, Camera, Type, RefreshCw } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useFontSize } from '../context/FontSizeContext';
import { radius, typography, shadows, spacing } from '../theme/tokens';
import { useRouter, usePathname } from 'expo-router';
import { authService } from '../services/authService';
import * as Application from 'expo-application';
import * as Updates from 'expo-updates';
import * as SecureStore from 'expo-secure-store';

function KioskModeButton({ THEME }) {
  const [hasDeviceToken, setHasDeviceToken] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const checkToken = async () => {
      const token = await authService.getStoredDeviceToken();
      setHasDeviceToken(!!token);
    };
    checkToken();
  }, []);

  const handleToggle = async () => {
    if (hasDeviceToken) {
      // Already registered, offer to disable/revoke locally
      Alert.alert(
        'إلغاء تفعيل الوضع الدائم',
        'هل تريد إلغاء وضع الكشك (الوصول الدائم) على هذا الجهاز؟ سيتعين عليك تسجيل الدخول مرة أخرى في المرة القادمة.',
        [
          { text: 'إلغاء', style: 'cancel' },
          { 
            text: 'إلغاء التفعيل', 
            style: 'destructive', 
            onPress: async () => {
              setLoading(true);
              try {
                await authService.logout(); // Wipes deviceToken too
                setHasDeviceToken(false);
                Alert.alert('نجاح', 'تم إلغاء تفعيل وضع الكشك بنجاح.');
              } catch (err) {
                Alert.alert('خطأ', 'فشل إلغاء تفعيل الوضع الدائم.');
              } finally {
                setLoading(false);
              }
            } 
          }
        ]
      );
    } else {
      // Offer to register
      Alert.alert(
        'تفعيل وضع الكشك (الوصول الدائم)',
        'يسمح هذا لوضع الكشك بالعمل بدون انتهاء صلاحية الجلسة، ولن يطالبك التطبيق بتسجيل الدخول مرة أخرى حتى لو كان السيرفر غير متصل. هل تود تفعيل هذا الخيار؟',
        [
          { text: 'إلغاء', style: 'cancel' },
          {
            text: 'تفعيل الآن',
            onPress: async () => {
              setLoading(true);
              try {
                // Get hardware ID or fall back to secure random persistent ID
                let deviceId = Platform.OS === 'android' 
                  ? Application.androidId 
                  : await Application.getIosIdForVendorAsync();

                if (!deviceId) {
                  deviceId = await SecureStore.getItemAsync('fallback_device_id');
                  if (!deviceId) {
                    deviceId = `dev_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
                    await SecureStore.setItemAsync('fallback_device_id', deviceId);
                  }
                }

                const label = `${Platform.OS === 'android' ? 'Android' : 'iOS'} Device (${new Date().toLocaleDateString()})`;
                await authService.registerDevice(deviceId, label);
                setHasDeviceToken(true);
                Alert.alert('تم التفعيل', 'تم تفعيل وضع الكشك بنجاح. هذا الجهاز الآن موثق بشكل دائم.');
              } catch (err) {
                Alert.alert('خطأ', err.response?.data?.message || err.message || 'فشلت عملية التفعيل. تأكد من اتصالك بالإنترنت.');
              } finally {
                setLoading(false);
              }
            }
          }
        ]
      );
    }
  };

  if (loading) {
    return (
      <View style={{ paddingVertical: 12, alignItems: 'center' }}>
        <ActivityIndicator size="small" color={THEME.primary} />
      </View>
    );
  }

  return (
    <TouchableOpacity 
      onPress={handleToggle} 
      style={[
        styles.kioskBtn, 
        { 
          backgroundColor: hasDeviceToken ? THEME.success + '15' : THEME.primary + '15',
          borderColor: hasDeviceToken ? THEME.success : THEME.primary 
        }
      ]}
    >
      {hasDeviceToken ? (
        <ShieldCheck color={THEME.success || '#10b981'} size={20} />
      ) : (
        <ShieldAlert color={THEME.primary} size={20} />
      )}
      <Text style={[styles.kioskText, { color: hasDeviceToken ? (THEME.success || '#10b981') : THEME.text }]}>
        {hasDeviceToken ? 'وضع الكشك: نشط (دائم)' : 'تفعيل وضع الكشك (الدائم)'}
      </Text>
    </TouchableOpacity>
  );
}

export default function DrawerMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { logout, user, userRole, isSuperAdmin, isDelivery } = useAuth();
  const { THEME, themeName, toggleTheme } = useTheme();
  const { fontScale, increase, decrease, reset, canIncrease, canDecrease, scaleLabel, isDefault } = useFontSize();
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const handleLogout = async () => {
    setIsOpen(false);
    try {
      const { getQueue } = require('../services/offlineStorage');
      const queue = await getQueue();
      const pendingItems = queue.filter(q => q.status === 'pending' || q.status === 'failed');

      if (pendingItems.length > 0) {
        Alert.alert(
          '⚠️ تذاكر غير متزامنة',
          `لديك ${pendingItems.length} تذكرة غير متزامنة على الجهاز. تسجيل الخروج الآن قد يمنع رفعها. هل تريد الخروج على أي حال؟`,
          [
            { text: 'إلغاء', style: 'cancel' },
            { text: 'خروج على أي حال', style: 'destructive', onPress: logout }
          ]
        );
        return;
      }
    } catch (err) {
      console.warn('[DrawerMenu] Queue check error:', err);
    }

    if (Platform.OS === 'web') {
      if (window.confirm('هل أنت متأكد من تسجيل الخروج؟')) logout();
    } else {
      Alert.alert('تسجيل الخروج', 'هل أنت متأكد؟', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'خروج', style: 'destructive', onPress: logout },
      ]);
    }
  };

  let navItems = [];
  if (isSuperAdmin) {
    navItems = [
      { label: 'لوحة التحكم الرئيسية', icon: Home, route: '/' },
      { label: 'إدارة وتدقيق التذاكر', icon: FileText, route: '/tickets/manage' },
      { label: 'إدارة المعرض و QR', icon: Camera, route: '/gallery-access' },
      { label: 'إضافة رحلة بحرية', icon: PlusCircle, route: '/situation/add-trip' },
      { label: 'إدارة وتصدير الرحلات', icon: Ship, route: '/situation/manage-trips' },
      { label: 'جدول التسليمات', icon: ClipboardList, route: '/(tabs)/deliveries' },
      { label: 'مهام الإدارة', icon: CheckSquare, route: '/admin-tasks' },
      { label: 'اختبار الطابعة BLE', icon: BookOpen, route: '/printer-test' },
    ];
  } else if (isDelivery) {
    navItems = [
      { label: 'تسليمات اليوم', icon: ClipboardList, route: '/(tabs)/deliveries' },
      { label: 'إدارة المعرض و QR', icon: Camera, route: '/gallery-access' },
      { label: 'المهام والتكليفات', icon: CheckSquare, route: '/(tabs)/tasks' },
      { label: 'القواعد والتعليمات', icon: BookOpen, route: '/(tabs)/rules' },
    ];
  } else {
    navItems = [
      { label: 'تذاكر اليوم', icon: Home, route: '/' },
      { label: 'إضافة تذكرة جديدة', icon: Plus, route: '/tickets/add' },
      { label: 'التسليمات', icon: ClipboardList, route: '/(tabs)/deliveries' },
      { label: 'المهام والتكليفات', icon: CheckSquare, route: '/(tabs)/tasks' },
      { label: 'القواعد والتعليمات', icon: BookOpen, route: '/(tabs)/rules' },
      { label: 'اختبار الطابعة BLE', icon: BookOpen, route: '/printer-test' },
    ];
  }

  const isRouteActive = (targetRoute) => {
    if (!pathname) return false;
    const normPath = pathname.replace(/^\/\(tabs\)/, '').replace(/\/$/, '') || '/';
    const normTarget = targetRoute.replace(/^\/\(tabs\)/, '').replace(/\/$/, '') || '/';

    if (normTarget === '/' || normTarget === '/index') {
      return normPath === '/' || normPath === '/index';
    }
    return normPath === normTarget || normPath.startsWith(normTarget + '/');
  };

  const handleNav = (route) => {
    setIsOpen(false);
    router.push(route);
  };

  const userName = user?.nickName || user?.firstName || user?.username || user?.admin?.username || 'مستخدم';
  const displayRole = userRole || 'مستخدم';

  return (
    <>
      <TouchableOpacity onPress={() => setIsOpen(true)} style={[styles.burgerBtn, { backgroundColor: THEME.primary + '1a' }]}>
        <Menu color={THEME.primary} size={24} />
      </TouchableOpacity>

      <Modal visible={isOpen} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setIsOpen(false)}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.drawer, { width: Math.min(width * 0.75, 300), backgroundColor: THEME.surface, borderLeftColor: THEME.border }]}>
                <View style={styles.drawerHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Image
                      source={themeName === 'dark' ? require('../../assets/logo_white.png') : require('../../assets/logo_dark.png')}
                      style={{ width: 32, height: 32, resizeMode: 'contain' }}
                    />
                    <Text style={[styles.drawerTitle, { color: THEME.primary }]}>Sharks System</Text>
                  </View>
                  <TouchableOpacity onPress={() => setIsOpen(false)} style={styles.closeBtn}>
                    <X color={THEME.textMuted} size={24} />
                  </TouchableOpacity>
                </View>

                {/* User Profile Card */}
                <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: THEME.border, backgroundColor: THEME.primary + '0d' }}>
                  <Text style={{ fontSize: typography.base, fontWeight: '800', color: THEME.text, textAlign: 'right' }}>{userName}</Text>
                  <Text style={{ fontSize: typography.xs, fontWeight: '600', color: THEME.primary, textAlign: 'right', marginTop: 2 }}>{displayRole}</Text>
                </View>

                <ScrollView 
                  style={{ flex: 1 }} 
                  contentContainerStyle={styles.drawerContent} 
                  showsVerticalScrollIndicator={false}
                  bounces={true}
                >
                  {/* Theme Switcher */}
                  <TouchableOpacity onPress={toggleTheme} style={[styles.menuItem, { borderBottomColor: THEME.border, borderBottomWidth: 1 }]}>
                    <View style={styles.menuItemLeft}>
                      {themeName === 'dark' ? <Sun color={THEME.warning} size={22} /> : <Moon color={THEME.primary} size={22} />}
                      <Text style={[styles.menuText, { color: THEME.text }]}>
                        {themeName === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Font Size Control */}
                  <View style={[styles.menuItem, { borderBottomColor: THEME.border, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                    <View style={styles.menuItemLeft}>
                      <Type color={THEME.primary} size={20} />
                      <Text style={[styles.menuText, { color: THEME.text }]}>حجم الخط</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        onPress={decrease}
                        disabled={!canDecrease}
                        style={[fontSizeBtnStyle(THEME), !canDecrease && { opacity: 0.3 }]}
                      >
                        <Text style={{ color: THEME.primary, fontWeight: '900', fontSize: 18, lineHeight: 20 }}>A-</Text>
                      </TouchableOpacity>

                      <TouchableOpacity onPress={reset} disabled={isDefault} style={[fontSizeBtnStyle(THEME), isDefault && { opacity: 0.35 }]}>
                        <Text style={{ color: THEME.textMuted, fontWeight: '700', fontSize: 10 }}>{scaleLabel}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={increase}
                        disabled={!canIncrease}
                        style={[fontSizeBtnStyle(THEME), !canIncrease && { opacity: 0.3 }]}
                      >
                        <Text style={{ color: THEME.primary, fontWeight: '900', fontSize: 18, lineHeight: 20 }}>A+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Nav Links */}
                  <View style={styles.navSection}>
                    {navItems.map((item, idx) => {
                       const active = isRouteActive(item.route);
                       return (
                         <TouchableOpacity
                           key={idx}
                           onPress={() => handleNav(item.route)}
                           style={[
                             styles.menuItem,
                             active && { backgroundColor: THEME.primary + '1a', borderRadius: radius.md }
                           ]}
                         >
                           <View style={styles.menuItemLeft}>
                             <item.icon color={active ? THEME.primary : THEME.textMuted} size={22} />
                             <Text style={[styles.menuText, { color: active ? THEME.primary : THEME.text, fontWeight: active ? '800' : '600' }]}>
                               {item.label}
                             </Text>
                           </View>
                         </TouchableOpacity>
                       );
                    })}
                  </View>

                  {/* Kiosk Mode Activation */}
                  {user && (
                    <View style={{ marginTop: spacing.sm }}>
                      <KioskModeButton THEME={THEME} />
                    </View>
                  )}

                  {/* Version and Update Info */}
                  <View style={{ paddingVertical: spacing.md, marginTop: spacing.md, borderTopWidth: 1, borderTopColor: THEME.border, alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: THEME.textMuted, fontWeight: '700' }}>
                      Version 3.0.8
                    </Text>
                    {Updates.updateId ? (
                      <Text style={{ fontSize: 9, color: THEME.textMuted, opacity: 0.8, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>
                        Update ID: {Updates.updateId.substring(0, 8)}
                      </Text>
                    ) : (
                      <Text style={{ fontSize: 9, color: THEME.textMuted, opacity: 0.8, marginTop: 2 }}>
                        Production OTA Active
                      </Text>
                    )}

                    {/* Manual Check for Updates Button */}
                    <TouchableOpacity
                      onPress={() => {
                        setIsOpen(false);
                        DeviceEventEmitter.emit('check-ota-update');
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: THEME.primary + '18',
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 12,
                        marginTop: 8,
                        borderWidth: 1,
                        borderColor: THEME.primary + '33'
                      }}
                    >
                      <RefreshCw size={12} color={THEME.primary} />
                      <Text style={{ fontSize: 11, color: THEME.primary, fontWeight: '800' }}>
                        التحقق من التحديثات
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Logout Button */}
                  <TouchableOpacity onPress={handleLogout} style={[styles.logoutBtn, { backgroundColor: THEME.danger, marginTop: spacing.sm, marginBottom: spacing.xl }]}>
                    <LogOut color="#fff" size={20} />
                    <Text style={styles.logoutText}>تسجيل الخروج</Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}


// Helper — button style for the font-size controls
const fontSizeBtnStyle = (THEME) => ({
  width: 36,
  height: 30,
  borderRadius: 8,
  borderWidth: 1.5,
  borderColor: THEME.primary + '55',
  backgroundColor: THEME.primary + '12',
  alignItems: 'center',
  justifyContent: 'center',
});

const styles = StyleSheet.create({

  burgerBtn: {
    padding: 8,
    borderRadius: radius.md,
    marginRight: spacing.lg,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  drawer: {
    height: '100%',
    borderLeftWidth: 1,
    padding: spacing.lg,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 36) + 12 : 50,
    borderTopLeftRadius: 20,
    ...shadows.lg,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  drawerTitle: {
    fontSize: typography.xl,
    fontWeight: '900',
  },
  closeBtn: {
    padding: 4,
  },
  drawerContent: {
    paddingBottom: spacing.xxl,
  },
  navSection: {
    marginTop: spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: 4,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuText: {
    fontSize: typography.base,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  logoutText: {
    color: '#fff',
    fontSize: typography.base,
    fontWeight: '700',
  },
  kioskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    marginTop: spacing.xl,
  },
  kioskText: {
    fontSize: typography.sm,
    fontWeight: '700',
    textAlign: 'center',
  },
});
