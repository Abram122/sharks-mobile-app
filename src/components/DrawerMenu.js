import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform, Alert, TouchableWithoutFeedback, Image, useWindowDimensions, ActivityIndicator, ScrollView } from 'react-native';
import { Menu, X, LogOut, Sun, Moon, Home, ClipboardList, CheckSquare, BookOpen, Plus, ShieldCheck, ShieldAlert, Ship, FileText, PlusCircle, Camera } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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
              <View style={[styles.drawer, { width: Math.min(width * 0.82, 320), backgroundColor: THEME.surface, borderLeftColor: THEME.border }]}>
                <View style={styles.drawerHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Image
                      source={themeName === 'dark' ? require('../../assets/logo_white.png') : require('../../assets/logo_dark.png')}
                      style={{ width: 28, height: 28, resizeMode: 'contain' }}
                    />
                    <Text style={[styles.drawerTitle, { color: THEME.primary }]}>Sharks System</Text>
                  </View>
                  <TouchableOpacity onPress={() => setIsOpen(false)} style={styles.closeBtn}>
                    <X color={THEME.textMuted} size={22} />
                  </TouchableOpacity>
                </View>

                {/* User Profile Card */}
                <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.md, marginBottom: spacing.xs, backgroundColor: THEME.primary + '0d', borderWidth: 1, borderColor: THEME.primary + '1a' }}>
                  <Text style={{ fontSize: typography.base, fontWeight: '800', color: THEME.text, textAlign: 'right' }}>{userName}</Text>
                  <Text style={{ fontSize: typography.xs, fontWeight: '700', color: THEME.primary, textAlign: 'right', marginTop: 1 }}>{displayRole}</Text>
                </View>

                {/* Scrollable Items Container */}
                <ScrollView
                  style={styles.drawerScroll}
                  contentContainerStyle={styles.drawerScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Theme Switcher */}
                  <TouchableOpacity onPress={toggleTheme} style={[styles.menuItem, { borderBottomColor: THEME.border, borderBottomWidth: 1, marginBottom: spacing.xs }]}>
                    <View style={styles.menuItemLeft}>
                      {themeName === 'dark' ? <Sun color={THEME.warning} size={20} /> : <Moon color={THEME.primary} size={20} />}
                      <Text style={[styles.menuText, { color: THEME.text }]}>
                        {themeName === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
                      </Text>
                    </View>
                  </TouchableOpacity>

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
                             <item.icon color={active ? THEME.primary : THEME.textMuted} size={20} />
                             <Text style={[styles.menuText, { color: active ? THEME.primary : THEME.text, fontWeight: active ? '800' : '600' }]}>
                               {item.label}
                             </Text>
                           </View>
                         </TouchableOpacity>
                       );
                    })}
                  </View>

                  {/* Kiosk Mode Activation */}
                  {user && ['super-admin', 'delivery-coordinator', 'delivery-responsible', 'photographer'].includes(user.role || user.admin?.role) && (
                    <KioskModeButton THEME={THEME} />
                  )}
                </ScrollView>

                {/* Version and Update Info */}
                <View style={{ paddingVertical: spacing.xs, borderTopWidth: 1, borderTopColor: THEME.border, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, color: THEME.textMuted, fontWeight: '700' }}>
                    Version 3.0.0
                  </Text>
                  {Updates.updateId ? (
                    <Text style={{ fontSize: 9, color: THEME.textMuted, opacity: 0.8, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>
                      Update: {Updates.updateId.substring(0, 8)}
                    </Text>
                  ) : null}
                </View>

                {/* Logout Button */}
                <TouchableOpacity onPress={handleLogout} style={[styles.logoutBtn, { backgroundColor: THEME.danger }]}>
                  <LogOut color="#fff" size={18} />
                  <Text style={styles.logoutText}>تسجيل الخروج</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}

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
    padding: spacing.md,
    paddingTop: Platform.OS === 'android' ? 16 : 36,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    ...shadows.lg,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingBottom: spacing.xs,
  },
  drawerTitle: {
    fontSize: typography.lg,
    fontWeight: '900',
  },
  closeBtn: {
    padding: 4,
  },
  drawerScroll: {
    flex: 1,
    marginVertical: spacing.xs,
  },
  drawerScrollContent: {
    paddingBottom: spacing.md,
  },
  navSection: {
    marginTop: spacing.xs,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    paddingHorizontal: spacing.sm,
    marginVertical: 1,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  logoutText: {
    color: '#fff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  kioskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  kioskText: {
    fontSize: typography.xs,
    fontWeight: '700',
    textAlign: 'center',
  },
});
