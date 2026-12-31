import Icon, { IconName } from "@/assets/icons/icons";
import { theme } from "@/constants/theme";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Text,
  TouchableWithoutFeedback,
  View,
} from "react-native";

interface SuccessModalProps {
  visible: boolean;
  message: string;
  subtitle?: string;
  onClose: () => void;
  autoCloseDelay?: number;
  iconName?: IconName;
  iconColor?: string;
}

const getBadgePalette = (iconName: IconName, iconColor?: string) => {
  const c = iconColor?.toLowerCase();
  if (
    iconName === "delete" ||
    iconName === "error" ||
    c === theme.colors.red.toLowerCase() ||
    c === "#ef4444" ||
    c === "#dc2626"
  ) {
    return { bg: "#FEE2E2", tint: "#DC2626" };
  }
  if (
    c === theme.colors.primary.toLowerCase() ||
    c === "#ffd400" ||
    c === "#eab308"
  ) {
    return { bg: "#FEF08A", tint: "#1E1E1E" };
  }
  return { bg: "#DCFCE7", tint: "#16A34A" };
};

const SuccessModal: React.FC<SuccessModalProps> = ({
  visible,
  message,
  subtitle,
  onClose,
  autoCloseDelay = 2000,
  iconName = "correct",
  iconColor = "#16A34A",
}) => {
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(0.88));
  const [translateY] = useState(() => new Animated.Value(12));
  const isClosingRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.92,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 8,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      isClosingRef.current = false;
      onCloseRef.current();
    });
  }, [fadeAnim, scaleAnim, translateY]);

  useEffect(() => {
    if (!visible) return;

    isClosingRef.current = false;
    fadeAnim.setValue(0);
    scaleAnim.setValue(0.88);
    translateY.setValue(12);

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        damping: 20,
        stiffness: 280,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 20,
        stiffness: 280,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      handleClose();
    }, autoCloseDelay);

    return () => clearTimeout(timer);
  }, [visible, autoCloseDelay, fadeAnim, scaleAnim, translateY, handleClose]);

  if (!visible) return null;

  const badge = getBadgePalette(iconName, iconColor);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <Animated.View
          style={{
            flex: 1,
            backgroundColor: "rgba(18, 18, 18, 0.36)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 28,
            opacity: fadeAnim,
          }}
        >
          <Animated.View
            style={{
              width: "100%",
              maxWidth: 320,
              backgroundColor: "#FFFFFF",
              borderRadius: 28,
              borderWidth: 1,
              borderColor: "#ECECEC",
              paddingVertical: 26,
              paddingHorizontal: 24,
              alignItems: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.14,
              shadowRadius: 22,
              elevation: 10,
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }, { translateY }],
            }}
          >
            <View
              className="mb-3.5 h-14 w-14 items-center justify-center"
              style={{
                borderRadius: 28,
                backgroundColor: badge.bg,
              }}
            >
              <Icon name={iconName} size={28} color={badge.tint} />
            </View>

            <Text className="text-center text-[17px] font-bold leading-[23px] text-[#1E1E1E]">
              {message}
            </Text>

            {subtitle ? (
              <Text className="mt-1.5 text-center text-[13.5px] leading-[19px] text-neutral-500">
                {subtitle}
              </Text>
            ) : null}
          </Animated.View>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export default SuccessModal;
