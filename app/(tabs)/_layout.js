import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: { display: 'none' },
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

