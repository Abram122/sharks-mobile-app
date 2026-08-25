import { Tabs } from 'expo-router';
import UniversalBottomNav from '../../src/components/UniversalBottomNav';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <UniversalBottomNav {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="deliveries" />
      <Tabs.Screen name="gallery-access" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="rules" />
      <Tabs.Screen name="history" options={{ href: null }} />
    </Tabs>
  );
}

