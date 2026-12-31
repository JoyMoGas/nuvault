import Icon, { IconName } from "@/assets/icons/icons";
import { theme } from "@/constants/theme";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  Text,
  TouchableWithoutFeedback,
  View,
} from "react-native";

interface CustomModalProps {
  isVisible: boolean;
  onClose: () => void;
  iconName?: IconName;
  iconSize?: number;
  iconColor?: string;
  title: string;
  description: string;
  primaryButtonTitle?: string;
  onPrimaryButtonPress: () => void;
  primaryButtonColor?: string;
  secondaryButtonTitle?: string;
  onSecondaryButtonPress?: () => void;
  secondaryButtonColor?: string;
}

const isRedColor = (color?: string) => {
  if (!color) return false;
  const c = color.toLowerCase();
  return (
    c === theme.colors.red.toLowerCase() ||
    c === "#ef4444" ||
    c === "#dc2626" ||
    c === "#ff3b30" ||
    c === "#f87171" ||
    c === "red"
  );
};

const isGreenColor = (color?: string) => {
  if (!color) return false;
  const c = color.toLowerCase();
  return (
    c === "#22c55e" ||
    c === "#16a34a" ||
    c === "#10b981" ||
    c === "green"
  );
};

const isDarkColor = (color?: string) => {
  if (!color) return false;
  const c = color.toLowerCase();
  return (
    c === theme.colors.dark.toLowerCase() ||
    c === "#1e1e1e" ||
    c === "#262626" ||
    c === "#2e2e2e" ||
    c === "#000000"
  );
};

const getIconBadgeStyle = (iconName: IconName, iconColor?: string) => {
  if (
    isRedColor(iconColor) ||
    iconName === "delete" ||
    iconName === "error" ||
    iconName === "logOut"
  ) {
    return { bg: "#FEE2E2", tint: "#DC2626" };
  }
  if (isGreenColor(iconColor) || iconName === "correct") {
    return { bg: "#DCFCE7", tint: "#16A34A" };
  }
  return { bg: "#FEF08A", tint: "#1E1E1E" };
};

const CustomModal: React.FC<CustomModalProps> = ({
  isVisible,
  onClose,
  iconName = "error",
  iconSize = 26,
  iconColor,
  title,
  description,
  primaryButtonTitle = "OK",
  onPrimaryButtonPress,
  primaryButtonColor = theme.colors.primary,
  secondaryButtonTitle,
  onSecondaryButtonPress,
}) => {
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(0.92));

  useEffect(() => {
    if (isVisible) {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.92);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          damping: 22,
          stiffness: 280,
          mass: 0.85,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isVisible, fadeAnim, scaleAnim]);

  const badge = getIconBadgeStyle(iconName, iconColor);
  const resolvedPrimaryBg = isRedColor(primaryButtonColor)
    ? "#EF4444"
    : primaryButtonColor || theme.colors.primary;
  const primaryTextColor =
    isRedColor(primaryButtonColor) || isDarkColor(primaryButtonColor)
      ? "#FFFFFF"
      : "#1E1E1E";

  const hasSecondary = Boolean(secondaryButtonTitle && onSecondaryButtonPress);

  return (
    <Modal
      animationType="none"
      transparent
      visible={isVisible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(18, 18, 18, 0.48)",
            paddingHorizontal: 24,
            opacity: fadeAnim,
          }}
        >
          <TouchableWithoutFeedback>
            <Animated.View
              style={{
                width: "100%",
                maxWidth: 360,
                backgroundColor: "#FFFFFF",
                borderRadius: 28,
                borderWidth: 1,
                borderColor: "#ECECEC",
                paddingHorizontal: 24,
                paddingTop: 28,
                paddingBottom: 22,
                alignItems: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.16,
                shadowRadius: 24,
                elevation: 12,
                transform: [{ scale: scaleAnim }],
                opacity: fadeAnim,
              }}
            >
              {/* Icon Badge */}
              <View
                className="mb-4 h-14 w-14 items-center justify-center"
                style={{
                  borderRadius: 28,
                  backgroundColor: badge.bg,
                }}
              >
                <Icon
                  name={iconName}
                  size={Math.min(iconSize, 28)}
                  color={badge.tint}
                />
              </View>

              {/* Title */}
              <Text className="text-center text-[20px] font-extrabold tracking-tight text-[#1E1E1E]">
                {title}
              </Text>

              {/* Description */}
              <Text className="mt-2 text-center text-[14.5px] leading-[21px] text-neutral-500">
                {description}
              </Text>

              {/* Actions */}
              <View
                className={`mt-6 w-full ${
                  hasSecondary ? "flex-row gap-3" : ""
                }`}
              >
                {hasSecondary && onSecondaryButtonPress && (
                  <Pressable
                    onPress={onSecondaryButtonPress}
                    className="h-[48px] flex-1 items-center justify-center border border-neutral-200 bg-white active:bg-neutral-50"
                    style={{ borderRadius: 24 }}
                  >
                    <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                      {secondaryButtonTitle}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={onPrimaryButtonPress}
                  className={`h-[48px] items-center justify-center active:opacity-85 ${
                    hasSecondary ? "flex-1" : "w-full"
                  }`}
                  style={{
                    borderRadius: 24,
                    backgroundColor: resolvedPrimaryBg,
                  }}
                >
                  <Text
                    className="text-[15px] font-bold"
                    style={{ color: primaryTextColor }}
                  >
                    {primaryButtonTitle}
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export default CustomModal;
