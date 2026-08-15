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

// ── Custom bottom tab bar for Super Admin ───────────────────────────────────
// Navigates to any route (including outside the (tabs) folder) using router.push
function SuperAdminTabBar({ THEME }) {
  const router = useRouter();
  const pathname = usePathname();

  const tabs = [
    { label: 'الرئيسية',  icon: Home,          route: '/',                      matches: ['/'] },
    { label: 'التذاكر',   icon: FileText,       route: '/tickets/manage',        matches: ['/tickets/manage', '/tickets'] },
    { label: 'المعرض',    icon: Camera,         route: '/gallery-access',        matches: ['/gallery-access', '/(tabs)/gallery-access'] },
    { label: 'رحلة+',     icon: PlusCircle,     route: '/situation/add-trip',    matches: ['/situation/add-trip'] },
    { label: 'الرحلات',   icon: Ship,           route: '/situation/manage-trips',matches: ['/situation/manage-trips', '/situation'] },
  ];

  return (
    <View style={[styles.tabBar, { backgroundColor: THEME.surface, borderTopColor: THEME.border }]}>
      {tabs.map((tab) => {
        const isActive = tab.matches.some((m) => pathname === m || pathname.startsWith(m + '/'));
        return (
          <TouchableOpacity
            key={tab.route}
            style={styles.tabButton}
            onPress={() => {
              if (!isActive) router.navigate(tab.route);
            }}
            activeOpacity={0.7}
          >
            <TabIcon label={tab.label} IconComponent={tab.icon} focused={isActive} THEME={THEME} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { THEME } = useTheme();
  const { isSuperAdmin, isDelivery } = useAuth();

  // ── Super Admin: custom tab bar pointing to all super-admin routes ──
  if (isSuperAdmin) {
    return (
      <Tabs
        tabBar={() => <SuperAdminTabBar THEME={THEME} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index"         options={{ href: undefined }} />
        <Tabs.Screen name="deliveries"    options={{ href: null }} />
        <Tabs.Screen name="gallery-access" options={{ href: undefined }} />
        <Tabs.Screen name="tasks"         options={{ href: null }} />
        <Tabs.Screen name="rules"         options={{ href: null }} />
        <Tabs.Screen name="history"       options={{ href: null }} />
      </Tabs>
    );
  }

  // ── Standard tabs for photographers / delivery users ──────────────────
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: [styles.tabBar, { backgroundColor: THEME.surface, borderTopColor: THEME.border }],
        tabBarShowLabel: false,
        tabBarIconStyle: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'تذاكر اليوم',
          href: isDelivery ? null : undefined,
          tabBarIcon: ({ focused }) => (
            <TabIcon label="اليوم" IconComponent={CalendarCheck2} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="deliveries"
        options={{
          title: 'التسليمات',
          tabBarIcon: ({ focused }) => (
            <TabIcon label="التسليمات" IconComponent={ClipboardList} focused={focused} THEME={THEME} />
          ),
        }}
      />
      <Tabs.Screen
        name="gallery-access"
        options={{
          href: null,
          tabBarIcon: ({ focused }) => <TabIcon label="المعرض" IconComponent={Camera} focused={focused} THEME={THEME} />,
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'المهام',
          href: isDelivery ? null : undefined,
          tabBarIcon: ({ focused }) => <TabIcon label="المهام" IconComponent={CheckSquare} focused={focused} THEME={THEME} />,
        }}
      />
      <Tabs.Screen
        name="rules"
        options={{
          title: 'القواعد',
          href: isDelivery ? null : undefined,
          tabBarIcon: ({ focused }) => <TabIcon label="القواعد" IconComponent={BookOpen} focused={focused} THEME={THEME} />,
        }}
      />
      <Tabs.Screen name="history" options={{ href: null }} />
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
    flexDirection: 'row',
  },
  tabButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
