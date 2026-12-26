import { supabase } from "@/app/supabase";
import Icon from "@/assets/icons/icons";
import CustomModal from "@/components/CustomModal";
import FadeSlideIn from "@/components/FadeSlideIn";
import FilterSwitch from "@/components/FilterSwitch";
import NotificationButton from "@/components/NotificationButton";
import PasswordCard from "@/components/PasswordCard";
import ScreenWrapper from "@/components/ScreenWrapper";
import SearchBar from "@/components/SearchBar";
import SecurityHealthCard from "@/components/SecurityHealthCard";
import SettingsButton from "@/components/SettingsButton";
import SuccessModal from "@/components/SuccessModal";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import { getUserSecurityStatus } from "@/helpers/calculatePasswordStrength";
import { hp } from "@/helpers/common";
import { getGreeting } from "@/helpers/greetings";
import { getUserData } from "@/services/userService";
import { deleteVault, fetchVaults } from "@/services/vaultsService";
import { useNotificationsStore } from "@/store/notificationsStore";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";

interface Vault {
  id: string;
  user_id?: string;
  service_name: string;
  service_username: string;
  created_at?: string;
  is_favorite?: boolean;
  [key: string]: any;
  user?: Record<string, any>;
}

interface Payload {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new?: Vault;
  old?: Vault;
}

const Home = () => {
  const { user } = useAuth();
  const [greeting, setGreeting] = useState(() => getGreeting(new Date()));
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [healthStats, setHealthStats] = useState({
    securityStatus: 0,
    totalVaults: 0,
    weakCount: 0,
    reusedCount: 0,
    attentionCount: 0,
  });
  const [searchText, setSearchText] = useState("");
  const [selectedTag, setSelectedTag] = useState<"All" | "Favorites">("All");
  const [username, setUsername] = useState((user as any)?.username || "User");
  const [modalConfig, setModalConfig] = useState<any>(null);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const showSuccessModal = (message: string) => {
    setSuccessMessage(message);
    setSuccessModalVisible(true);
  };

  useEffect(() => {
    setGreeting(getGreeting(new Date()));
    const userDisplayName = (user as any)?.username;
    if (userDisplayName) {
      setUsername(userDisplayName);
    }
  }, [user]);

  const filteredVaults = vaults.filter(
    (vault) =>
      vault.service_name?.toLowerCase().includes(searchText.toLowerCase()) ||
      vault.service_username?.toLowerCase().includes(searchText.toLowerCase()),
  );

  const tagFilteredVaults = filteredVaults.filter((vault) => {
    if (selectedTag === "Favorites") return vault.is_favorite === true;
    return true;
  });

  const handleVaultEvent = async (payload: Payload) => {
    if (payload.eventType === "INSERT" && payload.new?.id) {
      const newVault: Vault = { ...payload.new };
      if (newVault.user_id !== user?.id) return;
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
  };

  useEffect(() => {
    if (!user?.id) return;
    const userChannel = supabase
      .channel(`user:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "users",
          filter: `userId=eq.${user.id}`,
        },
        (payload: any) => {
          if (payload.new.username) {
            setUsername(payload.new.username);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(userChannel);
    };
  }, [user?.id]);

  useEffect(() => {
    const vaultChannel = supabase
      .channel("vault_entries")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vault_entries" },
        handleVaultEvent,
      )
      .subscribe();
    fetchVaultsData();
    return () => {
      supabase.removeChannel(vaultChannel);
    };
  }, [user]);

  const fetchVaultsData = async () => {
    if (!user?.id) return;
    const res = await fetchVaults(user.id, 1000);
    if (res.success) {
      setVaults(res.data || []);
    } else {
      console.error("Failed to fetch vaults:", res.msg);
    }
  };

  const hydrateNotifications = useNotificationsStore(
    (state) => state.hydrateForUser,
  );
  const syncSecurityNotifications = useNotificationsStore(
    (state) => state.syncSecurityNotifications,
  );

  useEffect(() => {
    if (!user?.id) return;
    hydrateNotifications(user.id);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && user?.id) {
        syncSecurityNotifications(user.id);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [user?.id, hydrateNotifications, syncSecurityNotifications]);

  useEffect(() => {
    if (!user?.id) return;
    const fetchSecurity = async () => {
      try {
        const result = await getUserSecurityStatus(user.id);
        setHealthStats({
          securityStatus: result.securityStatus,
          totalVaults: result.totalVaults,
          weakCount: result.weakCount,
          reusedCount: result.reusedCount,
          attentionCount: result.attentionCount,
        });
        await syncSecurityNotifications(user.id);
      } catch (error) {
        console.error("Failed to fetch security status:", error);
      }
    };
    fetchSecurity();
  }, [user, vaults, syncSecurityNotifications]);

  const handleDeleteRequest = (vaultToDelete: Vault) => {
    setModalConfig({
      iconName: "delete",
      iconColor: theme.colors.red,
      title: "Confirm Deletion",
      description: `Are you sure you want to delete the entry for "${vaultToDelete.service_name}"?`,
      primaryButtonTitle: "Delete",
      onPrimaryButtonPress: () => executeDelete(vaultToDelete.id),
      primaryButtonColor: theme.colors.red,
      secondaryButtonTitle: "Cancel",
    });
  };

  const executeDelete = async (vaultId: string) => {
    setModalConfig(null);
    const res = await deleteVault(vaultId);
    if (res.success) {
      setVaults((prevVaults) => prevVaults.filter((v) => v.id !== vaultId));
    } else {
      setModalConfig({
        iconName: "error",
        iconColor: theme.colors.red,
        title: "Error",
        description: res.msg || "Failed to delete the entry. Please try again.",
        primaryButtonTitle: "OK",
      });
    }
  };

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
                <Text className="mt-2 text-[34px] font-extrabold leading-[39px] tracking-tight text-[#1E1E1E]">
                  {greeting}, {username}
                </Text>
              </View>
              <View className="flex-row items-center gap-2.5">
                <NotificationButton />
                <SettingsButton username={username} />
              </View>
            </View>

            <Text className="mt-2.5 text-[15px] text-neutral-500">
              {attentionMessage}
            </Text>
          </FadeSlideIn>

          <FadeSlideIn
            offsetY={-12}
            scaleFrom={0.985}
            duration={420}
            delay={110}
            style={{ marginTop: 24 }}
          >
            <SecurityHealthCard
              score={healthStats.securityStatus}
              totalKeys={healthStats.totalVaults}
              weakCount={healthStats.weakCount}
              reusedCount={healthStats.reusedCount}
            />
          </FadeSlideIn>

          <View className="mt-10 flex-row items-center justify-between">
            <Text className="text-[20px] font-bold">Your Keys</Text>
            <Text className="text-[16px] text-neutral-500">
              {tagFilteredVaults.length} of {vaults.length}
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          <SearchBar value={searchText} onChangeText={setSearchText} />

          <FilterSwitch
            options={["All", "Favorites"] as const}
            selected={selectedTag}
            onSelect={setSelectedTag}
          />

          {tagFilteredVaults.length === 0 ? (
            <View style={styles.noVaultsContainer}>
              <Text style={styles.noVaultsText}>
                {"You don't have any saved passwords yet."}
              </Text>
              <Text style={styles.noVaultsText}>
                Please press <Icon name="add" size={16} /> to start
              </Text>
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
                  onShowSuccess={showSuccessModal}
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

      {successModalVisible && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <SuccessModal
            visible={successModalVisible}
            message={successMessage}
            onClose={() => setSuccessModalVisible(false)}
            iconName="correct"
            iconColor="#22C55E"
            autoCloseDelay={2000}
          />
        </View>
      )}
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
