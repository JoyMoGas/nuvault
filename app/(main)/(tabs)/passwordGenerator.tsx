import FadeSlideIn from "@/components/FadeSlideIn";
import PasswordCheckerModal from "@/components/PasswordCheckerModal";
import ScreenWrapper from "@/components/ScreenWrapper";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  calculatePasswordStrength,
  StrengthLevel,
} from "@/helpers/calculatePasswordStrength";
import { generatePassword, PasswordOptions } from "@/helpers/passwordGenerator";
import Feather from "@expo/vector-icons/Feather";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  includeUppercase: true,
  includeLowercase: true,
  includeNumbers: true,
  includeSpecial: true,
};

const getStrengthConfig = (level?: StrengthLevel) => {
  switch (level) {
    case "Very Strong":
      return { label: "Excellent", segments: 4, color: "#262626" };
    case "Strong":
      return { label: "Strong", segments: 3, color: "#262626" };
    case "Medium":
      return { label: "Medium", segments: 2, color: "#EAB308" };
    case "Weak":
      return { label: "Weak", segments: 1, color: "#F59E0B" };
    case "Very Weak":
      return { label: "Very Weak", segments: 1, color: "#EF4444" };
    default:
      return { label: "Weak", segments: 0, color: "#E5E5E5" };
  }
};

interface PillToggleProps {
  value: boolean;
  onToggle: () => void;
}

const PillToggle: React.FC<PillToggleProps> = ({ value, onToggle }) => {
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
        backgroundColor: value ? "#262626" : "#E5E5E5",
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

interface OptionCardProps {
  title: string;
  subtitle: string;
  value: boolean;
  onToggle: () => void;
}

const OptionCard: React.FC<OptionCardProps> = ({
  title,
  subtitle,
  value,
  onToggle,
}) => (
  <Pressable
    onPress={onToggle}
    className="flex-row items-center justify-between border border-neutral-200 bg-white px-5 py-3.5 active:bg-neutral-50"
    style={{ borderRadius: 26 }}
  >
    <View>
      <Text className="text-[16px] font-semibold text-[#1E1E1E]">{title}</Text>
      <Text className="mt-0.5 text-[13px] text-neutral-500">{subtitle}</Text>
    </View>
    <PillToggle value={value} onToggle={onToggle} />
  </Pressable>
);

const PasswordGenerator = () => {
  const router = useRouter();
  const { user } = useAuth();
  const displayName = (user as { username?: string } | null)?.username || "there";

  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_OPTIONS);
  const [generatedPassword, setGeneratedPassword] = useState(() =>
    generatePassword(DEFAULT_OPTIONS),
  );
  const [copied, setCopied] = useState(false);
  const [checkerVisible, setCheckerVisible] = useState(false);

  const [spinAnim] = useState(() => new Animated.Value(0));
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const passwordStrength = useMemo(() => {
    if (!generatedPassword || generatedPassword === "Select an option") {
      return null;
    }
    return calculatePasswordStrength(generatedPassword);
  }, [generatedPassword]);

  const strengthConfig = getStrengthConfig(passwordStrength?.level);

  const triggerSpin = () => {
    spinAnim.setValue(0);
    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const regenerateWith = (nextOptions: PasswordOptions) => {
    setGeneratedPassword(generatePassword(nextOptions));
    setCopied(false);
  };

  const handleGenerate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    triggerSpin();
    regenerateWith(options);
  };

  const handleGenerateStrongerFromChecker = () => {
    const strongOptions: PasswordOptions = {
      length: Math.max(options.length, 16),
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSpecial: true,
    };
    setOptions(strongOptions);
    triggerSpin();
    regenerateWith(strongOptions);
  };

  const handleToggleOption = (
    key: Exclude<keyof PasswordOptions, "length">,
  ) => {
    const activeCount = [
      options.includeUppercase,
      options.includeLowercase,
      options.includeNumbers,
      options.includeSpecial,
    ].filter(Boolean).length;

    // Keep at least one character set enabled
    if (options[key] && activeCount <= 1) {
      return;
    }

    Haptics.selectionAsync().catch(() => {});
    const nextOptions = { ...options, [key]: !options[key] };
    setOptions(nextOptions);
    regenerateWith(nextOptions);
  };

  const changeLength = (amount: number) => {
    const nextLength = Math.max(8, Math.min(50, options.length + amount));
    if (nextLength === options.length) return;
    Haptics.selectionAsync().catch(() => {});
    const nextOptions = { ...options, length: nextLength };
    setOptions(nextOptions);
    regenerateWith(nextOptions);
  };

  const handleCopy = async () => {
    if (!generatedPassword || generatedPassword === "Select an option") return;
    await Clipboard.setStringAsync(generatedPassword);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleAddToVault = () => {
    if (!generatedPassword || generatedPassword === "Select an option") return;
    router.navigate({
      pathname: "/(main)/(tabs)/addPassword",
      params: { prefillPassword: generatedPassword },
    });
  };

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 118 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <FadeSlideIn offsetY={-10} duration={360} delay={20}>
          <View className="pt-2">
            <Text className="text-[34px] font-extrabold tracking-tight text-[#1E1E1E]">
              Generator
            </Text>
            <Text className="mt-2 text-[15px] leading-[22px] text-neutral-500">
              This password exists only on your screen, {displayName}, until you
              decide to save it.
            </Text>
          </View>
        </FadeSlideIn>

        {/* Dark Hero Card */}
        <FadeSlideIn
          offsetY={-12}
          scaleFrom={0.985}
          duration={400}
          delay={90}
          style={{ marginTop: 22 }}
        >
          <View
            className="w-full bg-[#262626] px-6 py-6 shadow-md"
            style={{ borderRadius: 28, elevation: 5 }}
          >
            <Text className="text-[11px] font-semibold uppercase tracking-[1.6px] text-neutral-400">
              Generated Password
            </Text>

            <Text
              selectable
              className="mt-4 text-[21px] font-semibold leading-[30px] text-white"
              style={{
                fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
              }}
            >
              {generatedPassword}
            </Text>

            <Pressable
              onPress={handleGenerate}
              hitSlop={10}
              className="mt-6 flex-row items-center self-start gap-2 active:opacity-70"
            >
              <Animated.View style={{ transform: [{ rotate: spinRotate }] }}>
                <Feather name="refresh-cw" size={16} color={theme.colors.primary} />
              </Animated.View>
              <Text className="text-[14px] font-semibold text-primary">
                Generate another
              </Text>
            </Pressable>
          </View>
        </FadeSlideIn>

        {/* Security 4-Segment Bar */}
        <FadeSlideIn offsetY={-10} duration={360} delay={150}>
          <View className="mt-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[14px] text-neutral-500">Security</Text>
              <Text className="text-[15px] font-bold text-[#1E1E1E]">
                {strengthConfig.label}
              </Text>
            </View>

            <View className="mt-2.5 flex-row gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <View
                  key={idx}
                  className="h-[6px] flex-1"
                  style={{
                    borderRadius: 999,
                    backgroundColor:
                      idx < strengthConfig.segments
                        ? strengthConfig.color
                        : "#E5E5E5",
                  }}
                />
              ))}
            </View>
          </View>
        </FadeSlideIn>

        {/* Length & Character Set Pills */}
        <View className="mt-6 gap-3">
          {/* Length Pill */}
          <FadeSlideIn offsetY={-12} duration={320} delay={190}>
            <View
              className="flex-row items-center justify-between border border-neutral-200 bg-white px-5 py-3.5"
              style={{ borderRadius: 26 }}
            >
              <View>
                <Text className="text-[16px] font-semibold text-[#1E1E1E]">
                  Length
                </Text>
                <Text className="mt-0.5 text-[13px] text-neutral-500">
                  {options.length} characters
                </Text>
              </View>

              <View className="flex-row items-center gap-3">
                <Pressable
                  onPress={() => changeLength(-1)}
                  hitSlop={8}
                  className="h-8 w-8 items-center justify-center bg-[#F1F1F1] active:bg-neutral-200"
                  style={{ borderRadius: 16 }}
                >
                  <Feather name="minus" size={16} color="#1E1E1E" />
                </Pressable>
                <Text className="min-w-[26px] text-center text-[16px] font-bold text-[#1E1E1E]">
                  {options.length}
                </Text>
                <Pressable
                  onPress={() => changeLength(1)}
                  hitSlop={8}
                  className="h-8 w-8 items-center justify-center bg-[#F1F1F1] active:bg-neutral-200"
                  style={{ borderRadius: 16 }}
                >
                  <Feather name="plus" size={16} color="#1E1E1E" />
                </Pressable>
              </View>
            </View>
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={320} delay={230}>
            <OptionCard
              title="Uppercase"
              subtitle="A – Z"
              value={options.includeUppercase}
              onToggle={() => handleToggleOption("includeUppercase")}
            />
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={320} delay={270}>
            <OptionCard
              title="Lowercase"
              subtitle="a – z"
              value={options.includeLowercase}
              onToggle={() => handleToggleOption("includeLowercase")}
            />
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={320} delay={310}>
            <OptionCard
              title="Numbers"
              subtitle="0 – 9"
              value={options.includeNumbers}
              onToggle={() => handleToggleOption("includeNumbers")}
            />
          </FadeSlideIn>

          <FadeSlideIn offsetY={-12} duration={320} delay={350}>
            <OptionCard
              title="Symbols"
              subtitle="! @ # $ % & * ?"
              value={options.includeSpecial}
              onToggle={() => handleToggleOption("includeSpecial")}
            />
          </FadeSlideIn>
        </View>

        {/* Primary Action Buttons: Copy & Add to vault */}
        <FadeSlideIn offsetY={-10} duration={320} delay={390}>
          <View className="mt-6 flex-row items-center gap-3">
            <Pressable
              onPress={handleCopy}
              className="h-[50px] flex-1 flex-row items-center justify-center gap-2 border border-neutral-200 bg-white active:bg-neutral-50"
              style={{ borderRadius: 25 }}
            >
              <Feather
                name={copied ? "check" : "copy"}
                size={17}
                color={copied ? "#16A34A" : "#1E1E1E"}
              />
              <Text
                className="text-[15px] font-semibold"
                style={{ color: copied ? "#16A34A" : "#1E1E1E" }}
              >
                {copied ? "Copied" : "Copy"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleAddToVault}
              className="h-[50px] flex-1 items-center justify-center bg-primary active:opacity-85"
              style={{ borderRadius: 25 }}
            >
              <Text className="text-[15px] font-bold text-[#1E1E1E]">
                Add to vault
              </Text>
            </Pressable>
          </View>

          {/* Secondary Action: Check an existing password */}
          <Pressable
            onPress={() => setCheckerVisible(true)}
            className="mt-3 h-[50px] w-full items-center justify-center border border-neutral-200 bg-white active:bg-neutral-50"
            style={{ borderRadius: 25 }}
          >
            <Text className="text-[15px] font-semibold text-[#1E1E1E]">
              Check an existing password
            </Text>
          </Pressable>
        </FadeSlideIn>
      </ScrollView>

      <PasswordCheckerModal
        visible={checkerVisible}
        onClose={() => setCheckerVisible(false)}
        onGenerateStronger={handleGenerateStrongerFromChecker}
      />
    </ScreenWrapper>
  );
};

export default PasswordGenerator;
