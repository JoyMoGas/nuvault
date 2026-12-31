import { supabase } from "@/app/supabase";
import Icon, { IconName } from "@/assets/icons/icons";
import CustomModal from "@/components/CustomModal";
import FadeSlideIn from "@/components/FadeSlideIn";
import FilterSwitch from "@/components/FilterSwitch";
import NotificationButton from "@/components/NotificationButton";
import PasswordCard from "@/components/PasswordCard";
import ScreenWrapper from "@/components/ScreenWrapper";
import SearchBar from "@/components/SearchBar";
import SecurityHealthCard from "@/components/SecurityHealthCard";
import SettingsButton from "@/components/SettingsButton";
import {
  PasswordCardSkeleton,
  SecurityHealthCardSkeleton,
  Skeleton,
} from "@/components/Skeleton";
import SuccessModal from "@/components/SuccessModal";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import { getUserSecurityStatus } from "@/helpers/calculatePasswordStrength";
import { hp } from "@/helpers/common";
import { getGreeting } from "@/helpers/greetings";
import { getUserData } from "@/services/userService";
import { deleteVault, fetchVaults } from "@/services/vaultsService";
import { useNotificationsStore } from "@/store/notificationsStore";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";

interface Vault {
  id: string;
  user_id?: string;
  service_name?: string;
  service_username?: string;
  created_at?: string;
  is_favorite?: boolean;
  [key: string]: any;
  user?: Record<string, any>;
}

interface FeedbackToastState {
  visible: boolean;
  message: string;
  subtitle?: string;
  iconName: IconName;
  iconColor: string;
}

const Home = () => {
  const { user, authInitialized } = useAuth();
  const userId = user?.id;

  const [greeting] = useState(() => getGreeting(new Date()));
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [isLoadingVaults, setIsLoadingVaults] = useState(true);
  const [isLoadingHealth, setIsLoadingHealth] = useState(true);
  const [realtimeUsername, setRealtimeUsername] = useState<string | null>(null);
  const [isProfileChecked, setIsProfileChecked] = useState(false);

  const [healthStats, setHealthStats] = useState({
    securityStatus: 0,
    totalVaults: 0,
    weakCount: 0,
    reusedCount: 0,
    attentionCount: 0,
  });
  const [searchText, setSearchText] = useState("");
  const [selectedTag, setSelectedTag] = useState<"All" | "Favorites">("All");
  const [modalConfig, setModalConfig] = useState<any>(null);
  const [feedbackToast, setFeedbackToast] = useState<FeedbackToastState>({
    visible: false,
    message: "",
    iconName: "correct",
    iconColor: "#16A34A",
  });

  const resolvedUsername =
    realtimeUsername ||
    user?.username ||
    (user?.user_metadata?.username as string | undefined) ||
    "";

  const isLoadingGreeting =
    !resolvedUsername && (!authInitialized || (Boolean(userId) && !isProfileChecked));

  const displayUsername =
    resolvedUsername || user?.email?.split("@")[0] || "there";

  const showSuccessModal = (
    message: string,
    options?: { subtitle?: string; iconName?: IconName; iconColor?: string },
  ) => {
    setFeedbackToast({
      visible: true,
      message,
      subtitle: options?.subtitle,
      iconName: options?.iconName || "correct",
      iconColor: options?.iconColor || "#16A34A",
    });
  };

  useEffect(() => {
    if (!userId || resolvedUsername) return;
    let active = true;

    (async () => {
      try {
        const res = await getUserData(userId);
        if (active && res.success && res.data?.username) {
          setRealtimeUsername(res.data.username);
        }
      } finally {
        if (active) {
          setIsProfileChecked(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [userId, resolvedUsername]);

  const filteredVaults = vaults.filter(
    (vault) =>
      vault.service_name?.toLowerCase().includes(searchText.toLowerCase()) ||
      vault.service_username?.toLowerCase().includes(searchText.toLowerCase()),
  );

  const tagFilteredVaults = filteredVaults.filter((vault) => {
    if (selectedTag === "Favorites") return vault.is_favorite === true;
    return true;
  });

  const handleVaultEvent = useCallback(
    async (payload: any) => {
      if (payload.eventType === "INSERT" && payload.new?.id) {
        const newVault: Vault = { ...payload.new };
        if (!newVault.user_id || newVault.user_id !== userId) return;
        const res = await getUserData(newVault.user_id);
        newVault.user = res.success ? res.data : {};
        setVaults((prevVaults) => [newVault, ...prevVaults]);
      }
      if (payload.eventType === "DELETE" && payload.old?.id) {
        setVaults((prevVaults) =>
          prevVaults.filter((vault) => vault.id !== payload.old?.id),
        );
      }
      if (payload.eventType === "UPDATE" && payload.new?.id) {
        setVaults((prevVaults) =>
          prevVaults.map((vault) =>
            vault.id === payload.new?.id ? { ...vault, ...payload.new } : vault,
          ),
        );
      }
    },
    [userId],
  );

  useEffect(() => {
    if (!userId) return;
    const userChannel = supabase
      .channel(`user:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "users",
          filter: `userId=eq.${userId}`,
        },
        (payload: any) => {
          if (payload.new?.username) {
            setRealtimeUsername(payload.new.username);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(userChannel);
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const vaultChannel = supabase
      .channel("vault_entries")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vault_entries" },
        handleVaultEvent,
      )
      .subscribe();

    (async () => {
      try {
        const res = await fetchVaults(userId, 1000);
        if (!active) return;
        if (res.success) {
          setVaults(res.data || []);
        } else {
          console.error("Failed to fetch vaults:", res.msg);
        }
      } finally {
        if (active) {
          setIsLoadingVaults(false);
        }
      }
    })();

    return () => {
      active = false;
      supabase.removeChannel(vaultChannel);
    };
  }, [userId, handleVaultEvent]);

  const hydrateNotifications = useNotificationsStore(
    (state) => state.hydrateForUser,
  );
  const syncSecurityNotifications = useNotificationsStore(
    (state) => state.syncSecurityNotifications,
  );

  useEffect(() => {
    if (!userId) return;
    hydrateNotifications(userId);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && userId) {
        syncSecurityNotifications(userId);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [userId, hydrateNotifications, syncSecurityNotifications]);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const fetchSecurity = async () => {
      try {
        const result = await getUserSecurityStatus(userId);
        if (!active) return;
        setHealthStats({
          securityStatus: result.securityStatus,
          totalVaults: result.totalVaults,
          weakCount: result.weakCount,
          reusedCount: result.reusedCount,
          attentionCount: result.attentionCount,
        });
        await syncSecurityNotifications(userId);
      } catch (error) {
        console.error("Failed to fetch security status:", error);
      } finally {
        if (active) {
          setIsLoadingHealth(false);
        }
      }
    };

    fetchSecurity();
    return () => {
      active = false;
    };
  }, [userId, vaults, syncSecurityNotifications]);

  const handleDeleteRequest = (vaultToDelete: Vault) => {
    setModalConfig({
      iconName: "delete",
      iconColor: theme.colors.red,
      title: "Delete Key",
      description: `Are you sure you want to permanently remove "${vaultToDelete.service_name}" from your vault?`,
      primaryButtonTitle: "Delete",
      onPrimaryButtonPress: () =>
        executeDelete(vaultToDelete.id, vaultToDelete.service_name || "this key"),
      primaryButtonColor: theme.colors.red,
      secondaryButtonTitle: "Cancel",
    });
  };

  const executeDelete = async (vaultId: string, serviceName: string) => {
    setModalConfig(null);
    const res = await deleteVault(vaultId);
    if (res.success) {
      setVaults((prevVaults) => prevVaults.filter((v) => v.id !== vaultId));
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      showSuccessModal("Key deleted", {
        subtitle: `"${serviceName}" has been removed from your vault.`,
        iconName: "delete",
        iconColor: "#DC2626",
      });
    } else {
      setModalConfig({
        iconName: "error",
        iconColor: theme.colors.red,
        title: "Couldn't Delete Key",
        description: res.msg || "Failed to delete the entry. Please try again.",
        primaryButtonTitle: "OK",
      });
    }
  };

  const greetingLines = greeting.split("\n");
  const greetingFirstLine = greetingLines[0] || "Good";
  const greetingPeriod = greetingLines[1] || "day";

  const attentionMessage =
    healthStats.totalVaults === 0
      ? "Add your first key to get started."
      : healthStats.attentionCount === 0
        ? "All your keys look strong today."
        : healthStats.attentionCount === 1
          ? "1 key needs your attention today."
          : `${healthStats.attentionCount} keys need your attention today.`;

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View className="px-5 pt-2">
          <FadeSlideIn offsetY={-10} duration={360} delay={30}>
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-4">
                <Text className="text-[12px] font-semibold uppercase tracking-[1.8px] text-neutral-500">
                  Your private safe
                </Text>

                {isLoadingGreeting ? (
                  <View className="mt-2">
                    <Text className="text-[34px] font-extrabold leading-[39px] tracking-tight text-[#1E1E1E]">
                      {greetingFirstLine}
                    </Text>
                    <View className="mt-1 flex-row items-center gap-2">
                      <Text className="text-[34px] font-extrabold leading-[39px] tracking-tight text-[#1E1E1E]">
                        {greetingPeriod},
                      </Text>
                      <Skeleton width={118} height={30} borderRadius={12} />
                    </View>
                  </View>
                ) : (
                  <Text className="mt-2 text-[34px] font-extrabold leading-[39px] tracking-tight text-[#1E1E1E]">
                    {greeting}, {displayUsername}
                  </Text>
                )}
              </View>

              <View className="flex-row items-center gap-2.5">
                <NotificationButton />
                <SettingsButton
                  username={displayUsername}
                  loading={isLoadingGreeting}
                />
              </View>
            </View>

            {isLoadingHealth ? (
              <Skeleton
                width={220}
                height={16}
                borderRadius={8}
                style={{ marginTop: 12 }}
              />
            ) : (
              <Text className="mt-2.5 text-[15px] text-neutral-500">
                {attentionMessage}
              </Text>
            )}
          </FadeSlideIn>

          <FadeSlideIn
            offsetY={-12}
            scaleFrom={0.985}
            duration={420}
            delay={110}
            style={{ marginTop: 24 }}
          >
            {isLoadingHealth ? (
              <SecurityHealthCardSkeleton />
            ) : (
              <SecurityHealthCard
                score={healthStats.securityStatus}
                totalKeys={healthStats.totalVaults}
                weakCount={healthStats.weakCount}
                reusedCount={healthStats.reusedCount}
              />
            )}
          </FadeSlideIn>

          <View className="mt-10 flex-row items-center justify-between">
            <Text className="text-[20px] font-bold">Your Keys</Text>
            {isLoadingVaults ? (
              <Skeleton width={56} height={16} borderRadius={8} />
            ) : (
              <Text className="text-[16px] text-neutral-500">
                {tagFilteredVaults.length} of {vaults.length}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.content}>
          <SearchBar value={searchText} onChangeText={setSearchText} />

          <FilterSwitch
            options={["All", "Favorites"] as const}
            selected={selectedTag}
            onSelect={setSelectedTag}
          />

          {isLoadingVaults ? (
            <View className="gap-2.5">
              <PasswordCardSkeleton />
              <PasswordCardSkeleton />
              <PasswordCardSkeleton />
            </View>
          ) : tagFilteredVaults.length === 0 ? (
            <View style={styles.noVaultsContainer}>
              <Text style={styles.noVaultsText}>
                {selectedTag === "Favorites"
                  ? "No favorite keys yet."
                  : searchText.trim()
                    ? "No matching keys found."
                    : "You don't have any saved passwords yet."}
              </Text>
              {selectedTag === "All" && !searchText.trim() && (
                <Text style={styles.noVaultsText}>
                  Please press <Icon name="add" size={16} /> to start
                </Text>
              )}
            </View>
          ) : (
            tagFilteredVaults.map((vault, index) => (
              <FadeSlideIn
                key={`${selectedTag}-${vault.id}`}
                offsetY={-16}
                duration={340}
                delay={Math.min(index, 7) * 55}
              >
                <PasswordCard
                  vault={vault}
                  onFavoriteChanged={(id, newValue) => {
                    setVaults((prev) =>
                      prev.map((v) =>
                        v.id === id ? { ...v, is_favorite: newValue } : v,
                      ),
                    );
                  }}
                  onDeletePress={handleDeleteRequest}
                  onShowSuccess={(message) => showSuccessModal(message)}
                />
              </FadeSlideIn>
            ))
          )}
        </View>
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

      <SuccessModal
        visible={feedbackToast.visible}
        message={feedbackToast.message}
        subtitle={feedbackToast.subtitle}
        onClose={() =>
          setFeedbackToast((prev) => ({ ...prev, visible: false }))
        }
        iconName={feedbackToast.iconName}
        iconColor={feedbackToast.iconColor}
        autoCloseDelay={2000}
      />
    </ScreenWrapper>
  );
};

export default Home;

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    marginTop: hp(3),
    paddingHorizontal: 20,
    paddingBottom: 110,
    backgroundColor: theme.colors.light,
    width: "100%",
    gap: 10,
  },
  noVaultsContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: hp(10),
  },
  noVaultsText: {
    color: theme.colors.darkGray,
    fontSize: theme.size.subtitle,
    textAlign: "center",
  },
});
