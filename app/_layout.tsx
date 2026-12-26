// app/_layout.tsx
import '../global.css';
import AnimatedSplashScreen from '@/components/AnimatedSplashScreen';
import BiometricLockOverlay from '@/components/BiometricLockOverlay';
import { theme } from '@/constants/theme';
import { AuthProvider } from '@/contexts/authContext';
import { useDeepLinkHandler } from '@/hooks/useDeepLinkHandler';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { useSettingsStore } from '@/store/settingsStore';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// Mantiene el splash nativo visible hasta que nuestra vista inicial monte y tome el relevo
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayoutContent() {
  useDeepLinkHandler();
  const isRouteResolved = useProtectedRoute();
  const hydrateSettings = useSettingsStore((state) => state.hydrateSettings);

  useEffect(() => {
    hydrateSettings();
  }, [hydrateSettings]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.dark },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signUp" />
        <Stack.Screen name="forgotPassword" />
        <Stack.Screen name="resetPassword" />
        <Stack.Screen name="(main)" />
      </Stack>
      <BiometricLockOverlay isReady={isRouteResolved} />
      <AnimatedSplashScreen isReady={isRouteResolved} />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <AuthProvider>
        <RootLayoutContent />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.dark,
  },
});
