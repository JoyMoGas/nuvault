import AppIcon from "@/assets/images/NuvaultLogoNoBackground.png";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  authenticateForAction,
  clearBiometricGraceWindow,
  getBiometricCapability,
  wasRecentlyAuthenticated,
} from "@/services/biometricService";
import { useSettingsStore } from "@/store/settingsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Image, Pressable, Text, View } from "react-native";

interface BiometricLockOverlayProps {
  isReady: boolean;
}

export default function BiometricLockOverlay({
  isReady,
}: BiometricLockOverlayProps) {
  const { user } = useAuth();
  const hydrated = useSettingsStore((state) => state.hydrated);
  const requireBiometrics = useSettingsStore(
    (state) => state.requireBiometrics,
  );

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState("Fingerprint or Face ID");
  const [isPrompting, setIsPrompting] = useState(false);

  const hasPromptedInitialRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const isPromptingRef = useRef(false);

  // If biometrics were just enabled in Settings (within last 5s), treat session as unlocked
  const [prevRequireBiometrics, setPrevRequireBiometrics] =
    useState(requireBiometrics);
  if (requireBiometrics !== prevRequireBiometrics) {
    setPrevRequireBiometrics(requireBiometrics);
    if (requireBiometrics && wasRecentlyAuthenticated(5000)) {
      setIsUnlocked(true);
    } else if (!requireBiometrics) {
      setIsUnlocked(false);
    }
  }

  const shouldLock =
    hydrated && isReady && Boolean(user) && requireBiometrics && !isUnlocked;

  useEffect(() => {
    getBiometricCapability().then((cap) => {
      if (cap.label) setBiometricLabel(cap.label);
    });
  }, []);

  const triggerUnlock = useCallback(async () => {
    if (isPromptingRef.current) return;
    isPromptingRef.current = true;
    setIsPrompting(true);

    try {
      const result = await authenticateForAction("Unlock your Nuvault vault", {
        forcePrompt: true,
      });

      if (result.success) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        setIsUnlocked(true);
      }
    } finally {
      isPromptingRef.current = false;
      setIsPrompting(false);
    }
  }, []);

  // Trigger biometric prompt automatically on cold boot when vault starts locked
  useEffect(() => {
    if (!shouldLock) {
      if (!user || !requireBiometrics) {
        hasPromptedInitialRef.current = false;
      }
      return;
    }

    if (!hasPromptedInitialRef.current) {
      hasPromptedInitialRef.current = true;
      const timer = setTimeout(() => {
        triggerUnlock();
      }, 360);
      return () => clearTimeout(timer);
    }
  }, [shouldLock, user, requireBiometrics, triggerUnlock]);

  // Re-lock whenever the app goes to background and prompt on return
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState === "background") {
        clearBiometricGraceWindow();
        if (user && requireBiometrics && !isPromptingRef.current) {
          setIsUnlocked(false);
        }
      } else if (
        nextState === "active" &&
        prevState === "background" &&
        user &&
        requireBiometrics
      ) {
        triggerUnlock();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [user, requireBiometrics, triggerUnlock]);

  if (!shouldLock) {
    return null;
  }

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: theme.colors.dark,
        zIndex: 9000,
        elevation: 9000,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 28,
      }}
    >
      <StatusBar style="light" />

      <Image
        source={AppIcon}
        style={{ width: 140, height: 122 }}
        resizeMode="contain"
      />

      <Text className="mt-5 text-[26px] font-extrabold text-white">
        Vault Locked
      </Text>
      <Text className="mt-2 text-center text-[14.5px] leading-[21px] text-neutral-400">
        Confirm your identity with {biometricLabel} to access your saved keys.
      </Text>

      <Pressable
        onPress={triggerUnlock}
        disabled={isPrompting}
        className="mt-8 h-[52px] w-full flex-row items-center justify-center gap-2.5 bg-primary active:opacity-85"
        style={{ borderRadius: 26, opacity: isPrompting ? 0.75 : 1 }}
      >
        <Feather name="lock" size={18} color="#1E1E1E" />
        <Text className="text-[15px] font-bold text-[#1E1E1E]">
          {isPrompting ? "Waiting for confirmation..." : "Unlock vault"}
        </Text>
      </Pressable>
    </View>
  );
}
