import AppIcon from '@/assets/images/NuvaultLogoNoBackground.png';
import { theme } from '@/constants/theme';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

interface AnimatedSplashScreenProps {
  isReady: boolean;
}

const MIN_DISPLAY_MS = 450;
const FADE_OUT_DURATION_MS = 320;
const MAX_SPLASH_DURATION_MS = 6500;

export default function AnimatedSplashScreen({ isReady }: AnimatedSplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const mountedAtRef = useRef<number | null>(null);
  const nativeSplashHiddenRef = useRef(false);
  const hasStartedExitRef = useRef(false);

  const [containerOpacity] = useState(() => new Animated.Value(1));
  const [contentScale] = useState(() => new Animated.Value(1));
  const [brandOpacity] = useState(() => new Animated.Value(0));
  const [brandTranslateY] = useState(() => new Animated.Value(10));
  const [glowScale] = useState(() => new Animated.Value(0.92));
  const [glowOpacity] = useState(() => new Animated.Value(0.35));

  const hideNativeSplashOnce = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Garantiza que el splash nativo nunca quede bloqueando la vista en el primer arranque
  useEffect(() => {
    mountedAtRef.current = Date.now();
    const fallbackTimer = setTimeout(hideNativeSplashOnce, 150);

    Animated.parallel([
      Animated.timing(brandOpacity, {
        toValue: 1,
        duration: 380,
        delay: 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandTranslateY, {
        toValue: 0,
        duration: 380,
        delay: 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(glowScale, {
            toValue: 1.08,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(glowOpacity, {
            toValue: 0.75,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(glowScale, {
            toValue: 0.92,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(glowOpacity, {
            toValue: 0.35,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    pulseLoop.start();

    return () => {
      clearTimeout(fallbackTimer);
      pulseLoop.stop();
    };
  }, [brandOpacity, brandTranslateY, glowOpacity, glowScale, hideNativeSplashOnce]);

  const startFadeOut = useCallback(() => {
    if (hasStartedExitRef.current) return;
    hasStartedExitRef.current = true;

    hideNativeSplashOnce();
    setIsFadingOut(true);

    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: FADE_OUT_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentScale, {
        toValue: 1.05,
        duration: FADE_OUT_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsVisible(false);
    });
  }, [containerOpacity, contentScale, hideNativeSplashOnce]);

  // Cuando la app y la ruta inicial están listas, cerramos el splash con transición suave
  useEffect(() => {
    if (!isReady) return;

    const mountedAt = mountedAtRef.current ?? Date.now();
    const elapsed = Date.now() - mountedAt;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);

    const timer = setTimeout(startFadeOut, remaining);
    return () => clearTimeout(timer);
  }, [isReady, startFadeOut]);

  // Salvaguarda absoluta: el splash jamás puede quedarse congelado
  useEffect(() => {
    const hardTimeout = setTimeout(startFadeOut, MAX_SPLASH_DURATION_MS);
    return () => clearTimeout(hardTimeout);
  }, [startFadeOut]);

  if (!isVisible) {
    return null;
  }

  return (
    <Animated.View
      onLayout={hideNativeSplashOnce}
      pointerEvents={isFadingOut ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      <StatusBar style="light" />

      <Animated.View style={[styles.centerContent, { transform: [{ scale: contentScale }] }]}>
        <View style={styles.iconWrapper}>
          <Animated.View
            style={[
              styles.glowRing,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <Image source={AppIcon} style={styles.icon} resizeMode="contain" />
        </View>

        <Animated.View
          style={[
            styles.brandContainer,
            {
              opacity: brandOpacity,
              transform: [{ translateY: brandTranslateY }],
            },
          ]}
        >
          <Text style={styles.brandName}>NUVAULT</Text>
          <View style={styles.accentBar} />
          <Text style={styles.tagline}>SECURE PASSWORD VAULT</Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    width: 200,
    height: 174,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowRing: {
    position: 'absolute',
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: 'rgba(255, 212, 0, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 212, 0, 0.22)',
  },
  icon: {
    width: 200,
    height: 174,
  },
  brandContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  brandName: {
    color: theme.colors.textLight,
    fontSize: 28,
    fontWeight: theme.fonts.extraBold,
    letterSpacing: 6,
  },
  accentBar: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
    marginTop: 10,
    marginBottom: 10,
  },
  tagline: {
    color: theme.colors.textGray,
    fontSize: 11,
    fontWeight: theme.fonts.semibold,
    letterSpacing: 2.6,
  },
});
