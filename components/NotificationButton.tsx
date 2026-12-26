import { useNotificationsStore } from "@/store/notificationsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text } from "react-native";

export default function NotificationButton() {
  const router = useRouter();
  const unreadCount = useNotificationsStore(
    (state) => state.notifications.filter((n) => !n.read).length,
  );

  const [ringAnim] = useState(() => new Animated.Value(0));
  const [badgeScale] = useState(() => new Animated.Value(unreadCount > 0 ? 1 : 0));
  const prevUnreadRef = useRef(unreadCount);

  useEffect(() => {
    Animated.spring(badgeScale, {
      toValue: unreadCount > 0 ? 1 : 0,
      damping: 16,
      stiffness: 260,
      useNativeDriver: true,
    }).start();

    if (unreadCount > prevUnreadRef.current) {
      ringAnim.setValue(0);
      Animated.sequence([
        Animated.timing(ringAnim, {
          toValue: 1,
          duration: 75,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(ringAnim, {
          toValue: -1,
          duration: 95,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(ringAnim, {
          toValue: 0.6,
          duration: 80,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(ringAnim, {
          toValue: 0,
          duration: 75,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    }

    prevUnreadRef.current = unreadCount;
  }, [unreadCount, badgeScale, ringAnim]);

  const bellRotation = ringAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ["-14deg", "14deg"],
  });

  const handlePress = () => {
    Haptics.selectionAsync().catch(() => {});
    router.push("/notifications");
  };

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      className="h-11 w-11 items-center justify-center border border-neutral-200 bg-white active:opacity-75"
      style={{ borderRadius: 22 }}
    >
      <Animated.View style={{ transform: [{ rotate: bellRotation }] }}>
        <Feather name="bell" size={19} color="#1E1E1E" />
      </Animated.View>

      {unreadCount > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -3,
            right: -3,
            minWidth: 19,
            height: 19,
            paddingHorizontal: 4,
            borderRadius: 10,
            backgroundColor: "#EF4444",
            borderWidth: 2,
            borderColor: "#FDFDFD",
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: badgeScale }],
          }}
        >
          <Text className="text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </Text>
        </Animated.View>
      )}
    </Pressable>
  );
}
