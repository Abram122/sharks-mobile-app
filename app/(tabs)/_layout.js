import { Tabs, useRouter, usePathname } from 'expo-router';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { typography, shadows, radius } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import {
  CalendarCheck2, ClipboardList, CheckSquare, BookOpen, Camera, Home,
  FileText, PlusCircle, Ship
} from 'lucide-react-native';

function TabIcon({ label, IconComponent, focused, THEME }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.tabIcon, focused && { backgroundColor: THEME.primary, ...shadows.sm }]}
    >
      <IconComponent
        color={focused ? '#fff' : THEME.textMuted}
        size={20}
        strokeWidth={focused ? 2.5 : 2}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[styles.tabLabel, focused && styles.tabLabelActive, { color: focused ? '#fff' : THEME.textMuted }]}
      >
        {label}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { THEME } = useTheme();
  const { isSuperAdmin, isDelivery } = useAuth();

  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: THEME.surface,
          borderTopColor: THEME.border,
          height: Platform.OS === 'ios' ? 84 : 64,
          borderTopWidth: 1,
          elevation: 8,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarShowLabel: false,
        tabBarIconStyle: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isSuperAdmin ? 'الرئيسية' : (isDelivery ? 'التسليمات' : 'اليوم'),
          tabBarIcon: ({ focused }) => (
            <TabIcon
              label={isSuperAdmin ? 'الرئيسية' : (isDelivery ? 'التسليمات' : 'اليوم')}
              IconComponent={isSuperAdmin ? Home : (isDelivery ? ClipboardList : CalendarCheck2)}
              focused={focused}
              THEME={THEME}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="deliveries"
        options={{
          title: 'التسليمات',
          href: isDelivery || isSuperAdmin ? null : undefined,
          tabBarIcon: ({ focused }) => (
            <TabIcon label="التسليمات" IconComponent={ClipboardList} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="gallery-access"
        options={{
          title: 'المعرض',
          href: isDelivery || isSuperAdmin ? undefined : null,
          tabBarIcon: ({ focused }) => (
            <TabIcon label="المعرض" IconComponent={Camera} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'المهام',
          tabBarIcon: ({ focused }) => (
            <TabIcon label="المهام" IconComponent={CheckSquare} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="rules"
        options={{
          title: 'اللوائح',
          tabBarIcon: ({ focused }) => (
            <TabIcon label="اللوائح" IconComponent={BookOpen} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: Platform.OS === 'ios' ? 84 : 64,
    borderTopWidth: 1,
    elevation: 8,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
  },
  tabIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.md,
  },
  tabLabel: {
    fontSize: typography.xs,
    fontWeight: '600',
    marginTop: 2,
  },
  tabLabelActive: {
    fontWeight: '800',
  },
});

