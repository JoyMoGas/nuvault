// app/_layout.tsx
import '../global.css';
import { AuthProvider } from '@/contexts/authContext';
import { useDeepLinkHandler } from '@/hooks/useDeepLinkHandler';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// ✅ MANTIENE EL SPLASH SCREEN VISIBLE HASTA QUE SE LO ORDENEMOS
SplashScreen.preventAutoHideAsync();

function AuthStateGuard() {
  useDeepLinkHandler();
  useProtectedRoute();
  return null;
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signUp" />
      <Stack.Screen name="forgotPassword" />
      <Stack.Screen name="resetPassword" />
      <Stack.Screen name="(main)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <AuthProvider>
        <AuthStateGuard />
        <RootLayoutNav />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});