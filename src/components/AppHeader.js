import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Platform, StatusBar, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import DrawerMenu from './DrawerMenu';
import NotificationCenterModal, { notificationHistoryService } from './NotificationCenterModal';
import { Bell, ShieldCheck } from 'lucide-react-native';
import { radius, typography, shadows, spacing } from '../theme/tokens';

export default function AppHeader({ title = 'Sharks System', subtitle }) {
  const { THEME, themeName } = useTheme();
  const { isKioskMode } = useAuth();
  const [notifVisible, setNotifVisible] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const insets = useSafeAreaInsets();
  const paddingTop = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 20);

  const checkUnread = async () => {
    const count = await notificationHistoryService.getUnreadCount();
    setUnreadCount(count);
  };

  useEffect(() => {
    checkUnread();
    const sub = DeviceEventEmitter.addListener('sharks_notifications_changed', checkUnread);
    return () => sub.remove();
  }, []);

  return (
    <View style={[styles.headerContainer, { backgroundColor: THEME.surface, borderBottomColor: THEME.border, paddingTop }]}>
      <View style={styles.leftContainer}>
        <Image
          source={themeName === 'dark' ? require('../../assets/logo_white.png') : require('../../assets/logo_dark.png')}
          style={styles.logoImage}
        />
        <View style={styles.textContainer}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.systemTitle, { color: THEME.text }]} numberOfLines={1}>
              {title}
            </Text>
            {isKioskMode && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: (THEME.success || '#10b981') + '1c', borderColor: (THEME.success || '#10b981') + '44', borderWidth: 1, paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 6 }}>
                <ShieldCheck size={10} color={THEME.success || '#10b981'} />
                <Text style={{ fontSize: 9, fontWeight: '800', color: THEME.success || '#10b981' }}>كشك دائم</Text>
              </View>
            )}
          </View>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: THEME.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.rightContainer}>
        <TouchableOpacity
          onPress={() => setNotifVisible(true)}
          style={[styles.bellBtn, { backgroundColor: THEME.primary + '1a' }]}
        >
          <Bell color={THEME.primary} size={20} />
          {unreadCount > 0 && (
            <View style={[styles.badgeDot, { backgroundColor: THEME.danger }]}>
              <Text style={styles.badgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        <DrawerMenu />
      </View>

      <NotificationCenterModal visible={notifVisible} onClose={() => setNotifVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    paddingBottom: 14,
    marginBottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    ...shadows.sm,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  logoImage: {
    width: 32,
    height: 32,
    resizeMode: 'contain',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  systemTitle: {
    fontSize: typography.base,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bellBtn: {
    padding: 8,
    borderRadius: radius.md,
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
  },
});
