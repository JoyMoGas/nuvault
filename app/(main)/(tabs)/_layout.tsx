import FloatingTabBar from '@/components/FloatingTabBar';
import { Tabs } from 'expo-router';
import React from 'react';

export default function MainTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Vault' }} />
      <Tabs.Screen name="addPassword" options={{ title: 'New' }} />
      <Tabs.Screen name="passwordGenerator" options={{ title: 'Generator' }} />
    </Tabs>
  );
}
