import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Platform, StatusBar, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import DrawerMenu from './DrawerMenu';
import NotificationCenterModal from './NotificationCenterModal';
import { Bell } from 'lucide-react-native';
import { radius, typography, shadows, spacing } from '../theme/tokens';

export default function AppHeader({ title = 'Sharks System', subtitle }) {
  const { THEME, themeName } = useTheme();
  const [notifVisible, setNotifVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const paddingTop = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 20);

  return (
    <View style={[styles.headerContainer, { backgroundColor: THEME.surface, borderBottomColor: THEME.border, paddingTop }]}>
      <View style={styles.leftContainer}>
        <Image
          source={themeName === 'dark' ? require('../../assets/logo_white.png') : require('../../assets/logo_dark.png')}
          style={styles.logoImage}
        />
        <View style={styles.textContainer}>
          <Text style={[styles.systemTitle, { color: THEME.text }]} numberOfLines={1}>
            {title}
          </Text>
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
  },
});
