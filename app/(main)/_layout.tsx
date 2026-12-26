// app/(main)/_layout.tsx
import { Stack } from 'expo-router';
import React from 'react';

export default function MainStackLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="changePassword" />
      <Stack.Screen name="editPassword" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
