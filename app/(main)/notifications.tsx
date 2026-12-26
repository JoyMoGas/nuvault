import FadeSlideIn from "@/components/FadeSlideIn";
import FilterSwitch from "@/components/FilterSwitch";
import ScreenWrapper from "@/components/ScreenWrapper";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  AppNotification,
  NotificationType,
  useNotificationsStore,
} from "@/store/notificationsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useMemo, useState } from "react";
import {
  LayoutAnimation,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

type NotificationFilter = "All" | "Unread";

const formatRelativeTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const diffMin = Math.floor(diffMs / (1000 * 60));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString();
};

const getTypeVisual = (
  type: NotificationType,
): {
  icon: React.ComponentProps<typeof Feather>["name"];
  bg: string;
  color: string;
} => {
  switch (type) {
    case "weak_password":
      return { icon: "alert-triangle", bg: "#FEE2E2", color: "#DC2626" };
    case "reused_password":
      return { icon: "copy", bg: "#FEF08A", color: "#1E1E1E" };
    case "old_password":
      return { icon: "clock", bg: "#F3F4F6", color: "#1E1E1E" };
    case "low_health":
      return { icon: "shield", bg: "#262626", color: theme.colors.primary };
    case "empty_vault":
    default:
      return { icon: "plus", bg: theme.colors.primary, color: "#1E1E1E" };
  }
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const displayName =
    (user as { username?: string } | null)?.username || "there";

  const notifications = useNotificationsStore((state) => state.notifications);
  const isLoading = useNotificationsStore((state) => state.isLoading);
  const syncSecurityNotifications = useNotificationsStore(
    (state) => state.syncSecurityNotifications,
  );
  const markAsRead = useNotificationsStore((state) => state.markAsRead);
  const markAllAsRead = useNotificationsStore((state) => state.markAllAsRead);

  const [filter, setFilter] = useState<NotificationFilter>("All");
  const [refreshing, setRefreshing] = useState(false);
  const userId = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (userId) {
        syncSecurityNotifications(userId);
      }
    }, [userId, syncSecurityNotifications]),
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const visibleNotifications = useMemo(() => {
    if (filter === "Unread") {
      return notifications.filter((n) => !n.read);
    }
    return notifications;
  }, [notifications, filter]);

  const handleRefresh = async () => {
    if (!user?.id) return;
    setRefreshing(true);
    await syncSecurityNotifications(user.id);
    setRefreshing(false);
  };

  const handleMarkAllRead = async () => {
    Haptics.selectionAsync().catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await markAllAsRead();
  };

  const handleMarkSingleRead = async (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await markAsRead(id);
  };

  const handleOpenNotificationAction = async (item: AppNotification) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!item.read) {
      await markAsRead(item.id);
    }

    switch (item.action.type) {
      case "edit_vault":
        if (item.action.vaultId) {
          router.push({
            pathname: "/editPassword",
            params: { vaultId: item.action.vaultId },
          });
        }
        break;
      case "open_generator":
        router.navigate("/(main)/(tabs)/passwordGenerator");
        break;
      case "open_add_password":
        router.navigate("/(main)/(tabs)/addPassword");
        break;
    }
  };

  const subtitleText =
    unreadCount > 0
      ? `${unreadCount} unread security ${
          unreadCount === 1 ? "reminder" : "reminders"
        } waiting for you.`
      : notifications.length > 0
        ? `All caught up, ${displayName}. Unresolved issues will remind you again later.`
        : `Your vault looks great, ${displayName}. No security alerts right now.`;

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 48,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isLoading}
            onRefresh={handleRefresh}
            tintColor="#262626"
          />
        }
      >
        {/* Top Bar: Back + Mark all read */}
        <View className="flex-row items-center justify-between pt-1">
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

          {unreadCount > 0 && (
            <Pressable
              onPress={handleMarkAllRead}
              hitSlop={8}
              className="flex-row items-center gap-1.5 border border-neutral-200 bg-white px-3.5 py-2 active:bg-neutral-50"
              style={{ borderRadius: 20 }}
            >
              <Feather name="check-circle" size={14} color="#1E1E1E" />
              <Text className="text-[13px] font-semibold text-[#1E1E1E]">
                Mark all read
              </Text>
            </Pressable>
          )}
        </View>

        {/* Header */}
        <FadeSlideIn offsetY={-10} duration={340} delay={20}>
          <View className="mt-5">
            <Text className="text-[12px] font-semibold uppercase tracking-[1.8px] text-neutral-500">
              Security Alerts
            </Text>
            <Text className="mt-1.5 text-[34px] font-extrabold tracking-tight text-[#1E1E1E]">
              Notifications
            </Text>
            <Text className="mt-2 text-[15px] leading-[22px] text-neutral-500">
              {subtitleText}
            </Text>
          </View>
        </FadeSlideIn>

        {/* Filter Switch */}
        <View className="mt-4">
          <FilterSwitch
            options={["All", "Unread"] as const}
            selected={filter}
            onSelect={setFilter}
          />
        </View>

        {/* Notifications List */}
        {visibleNotifications.length === 0 ? (
          <FadeSlideIn
            offsetY={-10}
            duration={340}
            delay={80}
            style={{ flex: 1, justifyContent: "center", paddingVertical: 56 }}
          >
            <View className="items-center px-6">
              <View
                className="h-16 w-16 items-center justify-center bg-[#262626]"
                style={{ borderRadius: 32 }}
              >
                <Feather
                  name={filter === "Unread" ? "check" : "shield"}
                  size={28}
                  color={theme.colors.primary}
                />
              </View>
              <Text className="mt-4 text-[19px] font-bold text-[#1E1E1E]">
                {filter === "Unread"
                  ? "No unread notifications"
                  : "All keys look strong"}
              </Text>
              <Text className="mt-1.5 text-center text-[14px] leading-[21px] text-neutral-500">
                {filter === "Unread"
                  ? "You have reviewed all current reminders. We'll nudge you again if anything stays unresolved."
                  : "When a password is weak, reused, or needs rotating, you'll see smart reminders here."}
              </Text>
            </View>
          </FadeSlideIn>
        ) : (
          <View className="mt-3 gap-3">
            {visibleNotifications.map((item, index) => {
              const visual = getTypeVisual(item.type);
              const isUnread = !item.read;

              return (
                <FadeSlideIn
                  key={`${filter}-${item.id}`}
                  offsetY={-14}
                  duration={320}
                  delay={Math.min(index, 7) * 50}
                >
                  <Pressable
                    onPress={() => handleOpenNotificationAction(item)}
                    className={`w-full border px-4 py-4 active:opacity-85 ${
                      isUnread
                        ? "border-neutral-200 bg-white"
                        : "border-neutral-200/70 bg-[#FAFAFA]"
                    }`}
                    style={{ borderRadius: 24 }}
                  >
                    <View className="flex-row items-start">
                      {/* Icon Badge */}
                      <View
                        className="h-11 w-11 items-center justify-center"
                        style={{
                          borderRadius: 22,
                          backgroundColor: visual.bg,
                          opacity: isUnread ? 1 : 0.72,
                        }}
                      >
                        <Feather
                          name={visual.icon}
                          size={19}
                          color={visual.color}
                        />
                      </View>

                      {/* Content */}
                      <View className="ml-3.5 flex-1">
                        <View className="flex-row items-center justify-between gap-2">
                          <Text
                            className={`flex-1 text-[15px] ${
                              isUnread
                                ? "font-bold text-[#1E1E1E]"
                                : "font-semibold text-neutral-600"
                            }`}
                            numberOfLines={2}
                          >
                            {item.title}
                          </Text>

                          {isUnread && (
                            <View
                              className="h-2.5 w-2.5 bg-red-500"
                              style={{ borderRadius: 5 }}
                            />
                          )}
                        </View>

                        <Text
                          className={`mt-1 text-[13.5px] leading-[19px] ${
                            isUnread ? "text-neutral-600" : "text-neutral-500"
                          }`}
                        >
                          {item.message}
                        </Text>

                        {/* Meta badges & timestamp */}
                        <View className="mt-2.5 flex-row flex-wrap items-center gap-2">
                          <Text className="text-[12px] text-neutral-400">
                            {formatRelativeTime(item.createdAt)}
                          </Text>

                          {item.reminderCount > 1 && (
                            <View
                              className="bg-[#FEF08A] px-2.5 py-0.5"
                              style={{ borderRadius: 999 }}
                            >
                              <Text className="text-[11px] font-semibold text-[#1E1E1E]">
                                Reminder #{item.reminderCount}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Action Row */}
                        <View className="mt-3 flex-row items-center justify-between border-t border-neutral-100 pt-3">
                          <View
                            className="flex-row items-center gap-1.5 px-3 py-1.5"
                            style={{
                              borderRadius: 999,
                              backgroundColor: isUnread
                                ? theme.colors.primary
                                : "#EFEFEF",
                            }}
                          >
                            <Text className="text-[12.5px] font-bold text-[#1E1E1E]">
                              {item.action.label}
                            </Text>
                            <Feather
                              name="arrow-right"
                              size={13}
                              color="#1E1E1E"
                            />
                          </View>

                          {isUnread ? (
                            <Pressable
                              onPress={(e) => {
                                e.stopPropagation();
                                handleMarkSingleRead(item.id);
                              }}
                              hitSlop={10}
                              className="px-2 py-1 active:opacity-60"
                            >
                              <Text className="text-[12.5px] font-semibold text-neutral-500">
                                Mark read
                              </Text>
                            </Pressable>
                          ) : (
                            <View className="flex-row items-center gap-1">
                              <Feather name="check" size={13} color="#A3A3A3" />
                              <Text className="text-[12px] text-neutral-400">
                                Read
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  </Pressable>
                </FadeSlideIn>
              );
            })}
          </View>
        )}
      </ScrollView>
    </ScreenWrapper>
  );
}
