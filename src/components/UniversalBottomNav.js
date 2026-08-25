import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { shadows, radius } from '../theme/tokens';
import {
  CalendarCheck2, ClipboardList, CheckSquare, BookOpen, Camera, Home,
  FileText, PlusCircle, Ship, Plus
} from 'lucide-react-native';

export default function UniversalBottomNav() {
  const { THEME } = useTheme();
  const { user, isSuperAdmin, isDelivery } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  if (!user) return null;

  let tabs = [];
  if (isSuperAdmin) {
    tabs = [
      { label: 'الرئيسية', icon: Home, route: '/', matches: ['/', '/(tabs)', '/(tabs)/index', '/index'] },
      { label: 'التذاكر', icon: FileText, route: '/tickets/manage', matches: ['/tickets/manage', '/tickets'] },
      { label: 'المعرض', icon: Camera, route: '/gallery-access', matches: ['/gallery-access', '/(tabs)/gallery-access'] },
      { label: 'رحلة+', icon: PlusCircle, route: '/situation/add-trip', matches: ['/situation/add-trip'] },
      { label: 'الرحلات', icon: Ship, route: '/situation/manage-trips', matches: ['/situation/manage-trips'] },
    ];
  } else if (isDelivery) {
    tabs = [
      { label: 'التسليمات', icon: ClipboardList, route: '/', matches: ['/', '/(tabs)', '/(tabs)/index', '/index', '/deliveries', '/(tabs)/deliveries'] },
      { label: 'المعرض', icon: Camera, route: '/(tabs)/gallery-access', matches: ['/gallery-access', '/(tabs)/gallery-access'] },
      { label: 'المهام', icon: CheckSquare, route: '/(tabs)/tasks', matches: ['/tasks', '/(tabs)/tasks'] },
      { label: 'اللوائح', icon: BookOpen, route: '/(tabs)/rules', matches: ['/rules', '/(tabs)/rules'] },
    ];
  } else {
    // Photographer / General
    tabs = [
      { label: 'اليوم', icon: CalendarCheck2, route: '/', matches: ['/', '/(tabs)', '/(tabs)/index', '/index'] },
      { label: 'إضافة+', icon: Plus, route: '/tickets/add', matches: ['/tickets/add'] },
      { label: 'التسليمات', icon: ClipboardList, route: '/(tabs)/deliveries', matches: ['/deliveries', '/(tabs)/deliveries'] },
      { label: 'المهام', icon: CheckSquare, route: '/(tabs)/tasks', matches: ['/tasks', '/(tabs)/tasks'] },
      { label: 'اللوائح', icon: BookOpen, route: '/(tabs)/rules', matches: ['/rules', '/(tabs)/rules'] },
    ];
  }

  const isTabActive = (tab) => {
    if (!pathname) return false;
    const current = pathname.replace(/\/$/, '') || '/';
    return tab.matches.some(m => {
      const matchNorm = m.replace(/\/$/, '') || '/';
      if (matchNorm === '/') return current === '/' || current === '/(tabs)' || current === '/(tabs)/index' || current === '/index';
      return current === matchNorm || current.startsWith(matchNorm + '/');
    });
  };

  const handlePress = (tab) => {
    if (isTabActive(tab)) return;
    router.navigate(tab.route);
  };

  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 8);

  return (
    <View style={[
      styles.container,
      {
        backgroundColor: THEME.surface,
        borderTopColor: THEME.border,
        paddingBottom: bottomPadding,
        height: 60 + bottomPadding
      }
    ]}>
      {tabs.map((tab) => {
        const active = isTabActive(tab);
        const IconComponent = tab.icon;

        return (
          <TouchableOpacity
            key={tab.label}
            style={styles.tabItem}
            onPress={() => handlePress(tab)}
            activeOpacity={0.7}
          >
            <View style={[
              styles.iconWrapper,
              active && { backgroundColor: THEME.primary, ...shadows.sm }
            ]}>
              <IconComponent
                color={active ? '#FFFFFF' : THEME.textMuted}
                size={20}
                strokeWidth={active ? 2.5 : 2}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  styles.label,
                  { color: active ? '#FFFFFF' : THEME.textMuted, fontWeight: active ? '800' : '600' }
                ]}
              >
                {tab.label}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'space-around',
    ...shadows.md,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.md,
    minWidth: 48,
  },
  label: {
    fontSize: 11,
    marginTop: 2,
  },
});
