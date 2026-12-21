import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { CalendarDays, ClipboardList, CloudCheck, LayoutGrid, Monitor, Settings } from 'lucide-react-native';
import { colors } from '../../src/theme';

function BrandTitle() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <CloudCheck size={24} color={colors.blueLight} />
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 }}>Backup Manager</Text>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700', fontSize: 18 },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.app },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarActiveTintColor: colors.blueLight,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          headerTitle: () => <BrandTitle />,
          tabBarIcon: ({ color, size }) => <LayoutGrid size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="devices"
        options={{ title: 'Devices', tabBarIcon: ({ color, size }) => <Monitor size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="tasks"
        options={{ title: 'Tasks', tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="events"
        options={{ title: 'Events', tabBarIcon: ({ color, size }) => <CalendarDays size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Settings size={size} color={color} /> }}
      />
    </Tabs>
  );
}
