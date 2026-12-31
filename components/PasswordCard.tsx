import { supabase } from "@/app/supabase";
import Icon, { IconName } from "@/assets/icons/icons";
import FadeSlideIn from "@/components/FadeSlideIn";
import { theme } from "@/constants/theme";
import { authenticateForAction } from "@/services/biometricService";
import { EncryptionService } from "@/services/encryptionService";
import { useSettingsStore } from "@/store/settingsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  LayoutAnimation,
  Pressable,
  Text,
  View,
} from "react-native";

const categoryIconsById: Record<number, IconName> = {
  1: "email",
  2: "socialMedia",
  3: "shopping",
  4: "bank",
  5: "media",
  6: "gaming",
  7: "work",
  8: "cloud",
  9: "education",
  10: "health",
  11: "airplane",
  12: "tools",
  13: "news",
  14: "bill",
  15: "home",
  16: "build",
  17: "wifi",
  18: "browser",
  19: "mobile",
  20: "other",
};

const getIconByCategory = (category?: number | string) => {
  const numericId = typeof category === "string" ? Number(category) : category;
  const iconName = (numericId && categoryIconsById[numericId]) || "other";
  return <Icon name={iconName} size={22} color="#1E1E1E" />;
};

const getStrengthBadge = (strength?: string, score?: number) => {
  const normalized = strength?.toLowerCase();

  if (normalized === "very strong" || (!normalized && (score ?? 0) >= 90)) {
    return { label: "Excellent", bg: "#262626", text: "#FFFFFF" };
  }
  if (normalized === "strong" || (!normalized && (score ?? 0) >= 70)) {
    return { label: "Strong", bg: "#262626", text: "#FFFFFF" };
  }
  if (normalized === "medium" || (!normalized && (score ?? 0) >= 50)) {
    return { label: "Medium", bg: "#FEF08A", text: "#1E1E1E" };
  }
  if (
    normalized === "weak" ||
    (!normalized && score !== undefined && score >= 30)
  ) {
    return { label: "Weak", bg: "#FEE2E2", text: "#DC2626" };
  }
  if (normalized === "very weak" || (!normalized && score !== undefined)) {
    return { label: "Very Weak", bg: "#FEE2E2", text: "#DC2626" };
  }
  return { label: "Medium", bg: "#FEF08A", text: "#1E1E1E" };
};

const formatRelativeDate = (dateString?: string): string => {
  if (!dateString) return "";
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return "";

  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - parsed.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Updated today";
  if (diffDays === 1) return "Updated yesterday";
  if (diffDays < 30) return `Updated ${diffDays} days ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return "Updated 1 month ago";
  if (diffMonths < 12) return `Updated ${diffMonths} months ago`;

  const diffYears = Math.floor(diffMonths / 12);
  return diffYears === 1
    ? "Updated 1 year ago"
    : `Updated ${diffYears} years ago`;
};

interface Vault {
  id: string;
  category_id?: number | string;
  service_name?: string;
  service_username?: string;
  encrypted_password?: string;
  password?: string;
  strength?: string;
  strength_score?: number;
  created_at?: string;
  updated_at?: string;
  is_favorite?: boolean;
}

interface PasswordCardProps {
  vault: Vault;
  onFavoriteChanged: (id: string, newValue: boolean) => void;
  onDeletePress: (vault: Vault) => void;
  onShowSuccess: (message: string) => void;
}

const PasswordCard: React.FC<PasswordCardProps> = ({
  vault,
  onFavoriteChanged,
  onDeletePress,
  onShowSuccess,
}) => {
  const hidePasswordsByDefault = useSettingsStore(
    (state) => state.hidePasswordsByDefault,
  );
  const requireBiometrics = useSettingsStore(
    (state) => state.requireBiometrics,
  );
  const shouldRevealInitially = !hidePasswordsByDefault && !requireBiometrics;

  const [isExpanded, setIsExpanded] = useState(false);
  const [showPassword, setShowPassword] = useState(shouldRevealInitially);
  const [decryptedPassword, setDecryptedPassword] = useState(() => {
    if (!shouldRevealInitially) return "";
    try {
      return vault.encrypted_password
        ? EncryptionService.decryptPassword(vault.encrypted_password)
        : vault.password || "";
    } catch {
      return "";
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [chevronAnim] = useState(() => new Animated.Value(0));
  const [favScale] = useState(() => new Animated.Value(1));
  const [favPulse] = useState(() => new Animated.Value(0));

  const router = useRouter();

  const [prevSettingKey, setPrevSettingKey] = useState(
    `${hidePasswordsByDefault}-${requireBiometrics}`,
  );
  const currentSettingKey = `${hidePasswordsByDefault}-${requireBiometrics}`;
  if (currentSettingKey !== prevSettingKey) {
    setPrevSettingKey(currentSettingKey);
    const shouldReveal = !hidePasswordsByDefault && !requireBiometrics;
    setShowPassword(shouldReveal);
    if (shouldReveal && !decryptedPassword) {
      try {
        const plain = vault.encrypted_password
          ? EncryptionService.decryptPassword(vault.encrypted_password)
          : vault.password || "";
        setDecryptedPassword(plain);
      } catch {
        // Ignore decryption failure here; will retry on explicit reveal
      }
    }
  }

  useEffect(() => {
    Animated.timing(chevronAnim, {
      toValue: isExpanded ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isExpanded, chevronAnim]);

  const chevronRotate = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  const getAndSetDecryptedPassword = async () => {
    if (decryptedPassword) return decryptedPassword;

    setIsLoading(true);
    try {
      const plainText = vault.encrypted_password
        ? EncryptionService.decryptPassword(vault.encrypted_password)
        : vault.password || "";
      setDecryptedPassword(plainText);
      return plainText;
    } catch (error) {
      console.error("Failed to decrypt password:", error);
      return "Error";
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsExpanded((prev) => !prev);
  };

  const triggerFavoriteAnimation = (adding: boolean) => {
    if (adding) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      favPulse.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.spring(favScale, {
            toValue: 1.32,
            speed: 40,
            bounciness: 14,
            useNativeDriver: true,
          }),
          Animated.spring(favScale, {
            toValue: 1,
            speed: 28,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(favPulse, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        favPulse.setValue(0);
      });
    } else {
      Haptics.selectionAsync().catch(() => {});
      Animated.sequence([
        Animated.timing(favScale, {
          toValue: 0.78,
          duration: 100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(favScale, {
          toValue: 1,
          speed: 30,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]).start();
    }
  };

  const handleToggleFavorite = async () => {
    const newValue = !vault.is_favorite;
    triggerFavoriteAnimation(newValue);
    onFavoriteChanged(vault.id, newValue);
    const { error } = await supabase
      .from("vault_entries")
      .update({ is_favorite: newValue })
      .eq("id", vault.id);
    if (error) {
      console.error("Error updating favorite:", error.message);
      onFavoriteChanged(vault.id, !newValue);
    }
  };

  const handleCopyPassword = async () => {
    const auth = await authenticateForAction(
      `Confirm your identity to copy ${vault.service_name}'s password`,
    );
    if (!auth.success) return;

    const plainText = await getAndSetDecryptedPassword();
    if (plainText && plainText !== "Error") {
      await Clipboard.setStringAsync(plainText);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onShowSuccess("Password copied to clipboard!");
    }
  };

  const handleToggleVisibility = async () => {
    if (!showPassword) {
      const auth = await authenticateForAction(
        `Confirm your identity to view ${vault.service_name}'s password`,
      );
      if (!auth.success) return;

      if (!decryptedPassword) {
        await getAndSetDecryptedPassword();
      }
    }
    setShowPassword((prev) => !prev);
  };

  const handleEdit = async () => {
    const auth = await authenticateForAction(
      `Confirm your identity to edit ${vault.service_name}`,
    );
    if (!auth.success) return;

    router.push({
      pathname: "/editPassword",
      params: { vaultId: vault.id },
    });
  };

  const handleDelete = async () => {
    const auth = await authenticateForAction(
      `Confirm your identity to delete ${vault.service_name}`,
    );
    if (!auth.success) return;

    onDeletePress(vault);
  };

  const strengthBadge = getStrengthBadge(vault.strength, vault.strength_score);
  const updatedLabel = formatRelativeDate(vault.updated_at || vault.created_at);
  const favPulseScale = favPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1.75],
  });
  const favPulseOpacity = favPulse.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0, 0.45, 0],
  });

  return (
    <View
      className="w-full border border-neutral-200 bg-white px-4 py-4"
      style={{ borderRadius: 28 }}
    >
      {/* Top Row: Category Icon, Service Info, Star, Expand Chevron */}
      <Pressable
        onPress={handleToggleExpand}
        className="flex-row items-center justify-between"
      >
        <View className="flex-1 flex-row items-center pr-3">
          <View
            className="h-12 w-12 items-center justify-center bg-primary"
            style={{ borderRadius: 24 }}
          >
            {getIconByCategory(vault.category_id)}
          </View>

          <View className="ml-3.5 flex-1">
            <Text
              className="text-[17px] font-bold text-[#1E1E1E]"
              numberOfLines={1}
            >
              {vault.service_name}
            </Text>
            <Text
              className="mt-0.5 text-[14px] text-neutral-500"
              numberOfLines={1}
            >
              {vault.service_username}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-3.5">
          <Pressable
            onPress={handleToggleFavorite}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              vault.is_favorite ? "Remove from favorites" : "Add to favorites"
            }
            className="items-center justify-center"
            style={{ width: 28, height: 28 }}
          >
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: "#FCA5A5",
                opacity: favPulseOpacity,
                transform: [{ scale: favPulseScale }],
              }}
            />
            <Animated.View style={{ transform: [{ scale: favScale }] }}>
              <Icon
                name="favorite"
                size={23}
                color={vault.is_favorite ? theme.colors.red : "#808080"}
              />
            </Animated.View>
          </Pressable>

          <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
            <Feather name="chevron-down" size={20} color="#525252" />
          </Animated.View>
        </View>
      </Pressable>

      {/* Middle Row: Password Pill with Copy & Reveal */}
      <View
        className="mt-3.5 h-[46px] flex-row items-center justify-between px-4"
        style={{ borderRadius: 23, backgroundColor: "#F3F3F3" }}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="#525252" />
        ) : (
          <Text
            className={`flex-1 text-[#1E1E1E] ${
              showPassword
                ? "text-[15px] font-medium"
                : "text-[16px] tracking-[2px]"
            }`}
            numberOfLines={1}
          >
            {showPassword ? decryptedPassword : "••••••••••••"}
          </Text>
        )}

        <View className="ml-3 flex-row items-center gap-4">
          <Pressable
            onPress={handleCopyPassword}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Copy password"
            className="active:opacity-60"
          >
            <Feather name="copy" size={18} color="#525252" />
          </Pressable>

          <Pressable
            onPress={handleToggleVisibility}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              showPassword ? "Hide password" : "Show password"
            }
            className="active:opacity-60"
          >
            <Feather
              name={showPassword ? "eye-off" : "eye"}
              size={19}
              color="#525252"
            />
          </Pressable>
        </View>
      </View>

      {/* Bottom Meta Row: Strength Pill + Updated Timestamp */}
      <View className="mt-3.5 flex-row items-center justify-between">
        <View
          className="px-3.5 py-1.5"
          style={{ borderRadius: 999, backgroundColor: strengthBadge.bg }}
        >
          <Text
            className="text-[13px] font-semibold"
            style={{ color: strengthBadge.text }}
          >
            {strengthBadge.label}
          </Text>
        </View>

        {updatedLabel ? (
          <Text className="text-[13px] text-neutral-500">{updatedLabel}</Text>
        ) : null}
      </View>

      {/* Expandable Action Row: Edit & Delete */}
      {isExpanded && (
        <FadeSlideIn offsetY={-6} duration={180}>
          <View className="mt-4 flex-row items-center gap-3">
            <Pressable
              onPress={handleEdit}
              className="h-[44px] flex-1 flex-row items-center justify-center gap-2 border border-neutral-200 bg-white active:bg-neutral-50"
              style={{ borderRadius: 22 }}
            >
              <Feather name="edit-2" size={16} color="#1E1E1E" />
              <Text className="text-[14px] font-semibold text-[#1E1E1E]">
                Edit
              </Text>
            </Pressable>

            <Pressable
              onPress={handleDelete}
              className="h-[44px] flex-1 flex-row items-center justify-center gap-2 active:bg-red-50"
              style={{ borderRadius: 22 }}
            >
              <Feather name="trash-2" size={16} color="#1E1E1E" />
              <Text className="text-[14px] font-semibold text-[#1E1E1E]">
                Delete
              </Text>
            </Pressable>
          </View>
        </FadeSlideIn>
      )}
    </View>
  );
};

export default PasswordCard;
