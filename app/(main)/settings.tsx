import CustomModal from "@/components/CustomModal";
import FadeSlideIn from "@/components/FadeSlideIn";
import ScreenWrapper from "@/components/ScreenWrapper";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  authenticateForAction,
  BiometricCapability,
  getBiometricCapability,
} from "@/services/biometricService";
import { useNotificationsStore } from "@/store/notificationsStore";
import { useSettingsStore } from "@/store/settingsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { Animated, Pressable, ScrollView, Text, View } from "react-native";

interface SettingToggleProps {
  value: boolean;
  onToggle: () => void;
}

const SettingToggle: React.FC<SettingToggleProps> = ({ value, onToggle }) => {
  const [anim] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      damping: 20,
      stiffness: 260,
      mass: 0.75,
      useNativeDriver: true,
    }).start();
  }, [value, anim]);

  const thumbTranslateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [3, 25],
  });

  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={{
        width: 50,
        height: 28,
        borderRadius: 14,
        backgroundColor: value ? "#262626" : "#CFCFCF",
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: "#FFFFFF",
          transform: [{ translateX: thumbTranslateX }],
          elevation: 2,
          shadowColor: "#000",
          shadowOpacity: 0.14,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
        }}
      />
    </Pressable>
  );
};

interface SettingCardProps {
  title: string;
  description: string;
  value: boolean;
  onToggle: () => void;
}

const SettingCard: React.FC<SettingCardProps> = ({
  title,
  description,
  value,
  onToggle,
}) => (
  <Pressable
    onPress={onToggle}
    className="flex-row items-center justify-between border border-neutral-200 bg-white px-5 py-4 active:bg-neutral-50"
    style={{ borderRadius: 28 }}
  >
    <View className="flex-1 pr-4">
      <Text className="text-[16px] font-bold text-[#1E1E1E]">{title}</Text>
      <Text className="mt-1 text-[13.5px] leading-[19px] text-neutral-500">
        {description}
      </Text>
    </View>
    <SettingToggle value={value} onToggle={onToggle} />
  </Pressable>
);

export default function SettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const hidePasswordsByDefault = useSettingsStore(
    (state) => state.hidePasswordsByDefault,
  );
  const alertReusedPasswords = useSettingsStore(
    (state) => state.alertReusedPasswords,
  );
  const requireBiometrics = useSettingsStore(
    (state) => state.requireBiometrics,
  );
  const setHidePasswordsByDefault = useSettingsStore(
    (state) => state.setHidePasswordsByDefault,
  );
  const setAlertReusedPasswords = useSettingsStore(
    (state) => state.setAlertReusedPasswords,
  );
  const setRequireBiometrics = useSettingsStore(
    (state) => state.setRequireBiometrics,
  );
  const syncSecurityNotifications = useNotificationsStore(
    (state) => state.syncSecurityNotifications,
  );

  const [capability, setCapability] = useState<BiometricCapability>({
    hasHardware: false,
    isEnrolled: false,
    label: "Fingerprint or Face ID",
  });
  const [modalConfig, setModalConfig] = useState<any>(null);

  useEffect(() => {
    getBiometricCapability().then(setCapability);
  }, []);

  const handleToggleHidePasswords = async () => {
    Haptics.selectionAsync().catch(() => {});
    await setHidePasswordsByDefault(!hidePasswordsByDefault);
  };

  const handleToggleReusedAlerts = async () => {
    Haptics.selectionAsync().catch(() => {});
    const nextValue = !alertReusedPasswords;
    await setAlertReusedPasswords(nextValue);
    if (user?.id) {
      syncSecurityNotifications(user.id);
    }
  };

  const handleToggleBiometrics = async () => {
    const nextValue = !requireBiometrics;

    const currentCapability = await getBiometricCapability();
    setCapability(currentCapability);

    if (nextValue && (!currentCapability.hasHardware || !currentCapability.isEnrolled)) {
      setModalConfig({
        iconName: "lock",
        iconColor: theme.colors.primaryDark,
        title: "Biometrics Not Set Up",
        description:
          "Please set up Fingerprint, Face ID, or a screen lock in your device settings to enable biometric protection.",
        primaryButtonTitle: "OK",
      });
      return;
    }

    const authResult = await authenticateForAction(
      nextValue
        ? "Confirm your identity to enable biometric protection"
        : "Confirm your identity to turn off biometric protection",
      { forcePrompt: true },
    );

    if (!authResult.success) {
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    await setRequireBiometrics(nextValue);
  };

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Back Button */}
        <View className="flex-row items-center pt-1">
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-10 w-10 items-center justify-center border border-neutral-200 bg-white active:opacity-75"
            style={{ borderRadius: 20 }}
          >
            <Feather name="arrow-left" size={19} color="#1E1E1E" />
          </Pressable>
        </View>

        {/* Header */}
        <FadeSlideIn offsetY={-10} duration={340} delay={20}>
          <View className="mt-5">
            <Text className="text-[34px] font-extrabold tracking-tight text-[#1E1E1E]">
              Settings
            </Text>
            <Text className="mt-2 text-[15px] leading-[22px] text-neutral-500">
              Adjust how your vault behaves on this device.
            </Text>
          </View>
        </FadeSlideIn>

        {/* Settings Pill Cards */}
        <View className="mt-7 gap-3.5">
          <FadeSlideIn offsetY={-12} duration={340} delay={70}>
            <SettingCard
              title="Hide passwords by default"
              description="Keys appear masked with dots until you choose to reveal them."
              value={hidePasswordsByDefault}
              onToggle={handleToggleHidePasswords}
            />
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={340} delay={120}>
            <SettingCard
              title="Alert on reused passwords"
              description="We warn you when the same password is used on more than one service."
              value={alertReusedPasswords}
              onToggle={handleToggleReusedAlerts}
            />
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={340} delay={170}>
            <SettingCard
              title="Require fingerprint or Face ID"
              description="Confirm your identity before opening your vault and for sensitive actions."
              value={requireBiometrics}
              onToggle={handleToggleBiometrics}
            />
          </FadeSlideIn>
        </View>

        {/* Active Biometrics Info Card */}
        {requireBiometrics && (
          <FadeSlideIn offsetY={-8} duration={260} delay={40}>
            <View
              className="mt-5 flex-row items-start gap-3 bg-[#262626] px-5 py-4"
              style={{ borderRadius: 24 }}
            >
              <View
                className="mt-0.5 h-9 w-9 items-center justify-center bg-primary"
                style={{ borderRadius: 18 }}
              >
                <Feather name="shield" size={18} color="#1E1E1E" />
              </View>
              <View className="flex-1">
                <Text className="text-[14px] font-bold text-white">
                  Protected with {capability.label}
                </Text>
                <Text className="mt-1 text-[13px] leading-[19px] text-neutral-300">
                  Required when unlocking your vault, revealing or copying
                  passwords, editing or deleting keys, and changing account
                  security.
                </Text>
              </View>
            </View>
          </FadeSlideIn>
        )}
      </ScrollView>

      {modalConfig && (
        <CustomModal
          isVisible={!!modalConfig}
          onClose={() => setModalConfig(null)}
          {...modalConfig}
          onPrimaryButtonPress={
            modalConfig.onPrimaryButtonPress || (() => setModalConfig(null))
          }
          onSecondaryButtonPress={
            modalConfig.onSecondaryButtonPress || (() => setModalConfig(null))
          }
        />
      )}
    </ScreenWrapper>
  );
}
