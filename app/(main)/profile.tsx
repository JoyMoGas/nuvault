import { supabase } from "@/app/supabase";
import CustomModal from "@/components/CustomModal";
import FadeSlideIn from "@/components/FadeSlideIn";
import ScreenWrapper from "@/components/ScreenWrapper";
import { Skeleton } from "@/components/Skeleton";
import SuccessModal from "@/components/SuccessModal";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import { getUserSecurityStatus } from "@/helpers/calculatePasswordStrength";
import { authenticateForAction } from "@/services/biometricService";
import { deleteUserAccount, updateUser } from "@/services/userService";
import { useNotificationsStore } from "@/store/notificationsStore";
import Feather from "@expo/vector-icons/Feather";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, setUserData } = useAuth();
  const unreadCount = useNotificationsStore(
    (state) => state.notifications.filter((n) => !n.read).length,
  );
  const resetNotifications = useNotificationsStore((state) => state.reset);

  const currentUsername = user?.username || user?.user_metadata?.username || "";
  const currentFullName =
    user?.user_metadata?.full_name || user?.full_name || currentUsername || "User";
  const currentEmail = user?.email || "";
  const initial = (currentFullName || currentUsername || "U")
    .trim()
    .charAt(0)
    .toUpperCase();

  const [isEditing, setIsEditing] = useState(false);
  const [fullNameInput, setFullNameInput] = useState(currentFullName);
  const [usernameInput, setUsernameInput] = useState(currentUsername);
  const [emailInput, setEmailInput] = useState(currentEmail);

  const [saving, setSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [successVisible, setSuccessVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState<any>(null);

  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [vaultStats, setVaultStats] = useState({
    totalKeys: 0,
    favoritesCount: 0,
    attentionCount: 0,
  });

  const userId = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;

      const loadSummary = async () => {
        try {
          const summary = await getUserSecurityStatus(userId);
          if (!active) return;
          const favoritesCount = (summary.vaults as any[]).filter(
            (v) => v.is_favorite === true,
          ).length;
          setVaultStats({
            totalKeys: summary.totalVaults,
            favoritesCount,
            attentionCount: summary.attentionCount,
          });
        } catch (error) {
          console.warn("Failed to load profile vault summary:", error);
        } finally {
          if (active) {
            setIsLoadingStats(false);
          }
        }
      };

      loadSummary();
      return () => {
        active = false;
      };
    }, [userId]),
  );

  const openEditMode = () => {
    Haptics.selectionAsync().catch(() => {});
    setFullNameInput(currentFullName);
    setUsernameInput(currentUsername);
    setEmailInput(currentEmail);
    setErrorMsg("");
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEditing(true);
  };

  const cancelEditMode = () => {
    setErrorMsg("");
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEditing(false);
  };

  const handleSaveProfile = async () => {
    if (!user?.id) return;

    const trimmedName = fullNameInput.trim();
    const trimmedUsername = usernameInput.trim().replace(/^@+/, "");
    const trimmedEmail = emailInput.trim().toLowerCase();

    if (!trimmedName) {
      setErrorMsg("Full name cannot be empty.");
      return;
    }
    if (!trimmedUsername) {
      setErrorMsg("Username cannot be empty.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setErrorMsg("");
    setSaving(true);

    try {
      // 1. Update username in the public users table if changed
      if (trimmedUsername !== currentUsername) {
        const res = await updateUser(user.id, { username: trimmedUsername });
        if (!res.success) {
          setErrorMsg(
            res.msg || "Could not update username. It may already be in use.",
          );
          return;
        }
      }

      // 2. Update auth user_metadata (full_name & username) and email if changed
      const emailChanged = trimmedEmail !== currentEmail.toLowerCase();
      const authPayload: {
        email?: string;
        data: { full_name: string; username: string };
      } = {
        data: {
          full_name: trimmedName,
          username: trimmedUsername,
        },
      };
      if (emailChanged) {
        authPayload.email = trimmedEmail;
      }

      const { error: authError } = await supabase.auth.updateUser(authPayload);
      if (authError) {
        setErrorMsg(authError.message || "Could not update profile.");
        return;
      }

      // 3. Reflect changes immediately across the app
      setUserData({
        username: trimmedUsername,
        full_name: trimmedName,
        email: emailChanged ? currentEmail : trimmedEmail,
        user_metadata: {
          full_name: trimmedName,
          username: trimmedUsername,
        },
      });

      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsEditing(false);

      setSuccessMessage(
        emailChanged
          ? "Profile updated! Check your inbox to confirm your new email."
          : "Profile updated successfully!",
      );
      setSuccessVisible(true);
    } catch (error: any) {
      setErrorMsg(error?.message || "An unexpected error occurred.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutPress = () => {
    setModalConfig({
      iconName: "logOut",
      iconColor: theme.colors.red,
      title: "Confirm Logout",
      description: "Are you sure you want to log out of Nuvault?",
      primaryButtonTitle: "Log out",
      onPrimaryButtonPress: executeLogout,
      primaryButtonColor: theme.colors.red,
      secondaryButtonTitle: "Cancel",
    });
  };

  const executeLogout = async () => {
    setModalConfig(null);
    resetNotifications();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setModalConfig({
        iconName: "error",
        iconColor: theme.colors.red,
        title: "Error",
        description: "An error occurred while signing out. Please try again.",
        primaryButtonTitle: "OK",
      });
    }
  };

  const handleChangePasswordPress = async () => {
    const auth = await authenticateForAction(
      "Confirm your identity to change your password",
      { forcePrompt: false },
    );
    if (!auth.success) return;
    router.push("/changePassword");
  };

  const handleDeleteAccountPress = async () => {
    const auth = await authenticateForAction(
      "Confirm your identity to delete your account",
      { forcePrompt: false },
    );
    if (!auth.success) return;
    setModalConfig({
      iconName: "delete",
      iconColor: theme.colors.red,
      title: "Delete Account",
      description:
        "This action is irreversible and will permanently delete all your saved keys and account data. Are you sure?",
      primaryButtonTitle: "Delete",
      onPrimaryButtonPress: executeDeleteAccount,
      primaryButtonColor: theme.colors.red,
      secondaryButtonTitle: "Cancel",
    });
  };

  const executeDeleteAccount = async () => {
    if (!user?.id) return;
    setModalConfig(null);
    setIsDeleting(true);
    try {
      const result = await deleteUserAccount(user.id);
      if (result.success) {
        resetNotifications();
      } else {
        setModalConfig({
          iconName: "error",
          iconColor: theme.colors.red,
          title: "Error",
          description:
            result.msg || "Could not delete your account. Please try again.",
          primaryButtonTitle: "OK",
        });
      }
    } catch {
      setModalConfig({
        iconName: "error",
        iconColor: theme.colors.red,
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        primaryButtonTitle: "OK",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const summaryStatusText =
    vaultStats.totalKeys === 0
      ? `${currentFullName}, your vault is ready for your first key.`
      : vaultStats.attentionCount > 0
        ? `${currentFullName}, ${vaultStats.attentionCount} of your ${
            vaultStats.attentionCount === 1 ? "key needs" : "keys need"
          } review.`
        : `${currentFullName}, all of your keys look strong.`;

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back Button */}
          <View className="flex-row items-center justify-between pt-1">
            <Pressable
              onPress={() => {
                if (isEditing) {
                  cancelEditMode();
                } else {
                  router.back();
                }
              }}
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
                Your profile
              </Text>
              <Text className="mt-1.5 text-[15px] text-neutral-500">
                Your details and a summary of your vault.
              </Text>
            </View>
          </FadeSlideIn>

          {isEditing ? (
            /* --- EDIT PROFILE MODE --- */
            <FadeSlideIn offsetY={-10} duration={260}>
              <View className="mt-7">
                <Text className="text-[22px] font-extrabold text-[#1E1E1E]">
                  Edit profile
                </Text>

                {errorMsg ? (
                  <View
                    className="mt-4 flex-row items-center gap-2 bg-red-50 px-4 py-3"
                    style={{ borderRadius: 16 }}
                  >
                    <Feather name="alert-circle" size={16} color="#DC2626" />
                    <Text className="flex-1 text-[13px] font-medium text-red-600">
                      {errorMsg}
                    </Text>
                  </View>
                ) : null}

                {/* Full name */}
                <View className="mt-5">
                  <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                    Full name
                  </Text>
                  <View
                    className="h-[52px] flex-row items-center border border-neutral-200 bg-white px-5"
                    style={{ borderRadius: 26 }}
                  >
                    <TextInput
                      className="h-full flex-1 text-[15px] text-[#1E1E1E]"
                      style={{
                        textAlignVertical: "center",
                        includeFontPadding: false,
                      }}
                      value={fullNameInput}
                      onChangeText={(text) => {
                        setFullNameInput(text);
                        setErrorMsg("");
                      }}
                      placeholder="Your full name"
                      placeholderTextColor="#8C8C8C"
                      autoCapitalize="words"
                    />
                  </View>
                </View>

                {/* Username */}
                <View className="mt-5">
                  <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                    Username
                  </Text>
                  <View
                    className="h-[52px] flex-row items-center border border-neutral-200 bg-white px-5"
                    style={{ borderRadius: 26 }}
                  >
                    <Text className="mr-2 text-[16px] font-medium text-neutral-400">
                      @
                    </Text>
                    <TextInput
                      className="h-full flex-1 text-[15px] text-[#1E1E1E]"
                      style={{
                        textAlignVertical: "center",
                        includeFontPadding: false,
                      }}
                      value={usernameInput}
                      onChangeText={(text) => {
                        setUsernameInput(text.replace(/^@+/, ""));
                        setErrorMsg("");
                      }}
                      placeholder="username"
                      placeholderTextColor="#8C8C8C"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                </View>

                {/* Email */}
                <View className="mt-5">
                  <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                    Email
                  </Text>
                  <View
                    className="h-[52px] flex-row items-center border border-neutral-200 bg-white px-5"
                    style={{ borderRadius: 26 }}
                  >
                    <TextInput
                      className="h-full flex-1 text-[15px] text-[#1E1E1E]"
                      style={{
                        textAlignVertical: "center",
                        includeFontPadding: false,
                      }}
                      value={emailInput}
                      onChangeText={(text) => {
                        setEmailInput(text);
                        setErrorMsg("");
                      }}
                      placeholder="you@email.com"
                      placeholderTextColor="#8C8C8C"
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                {/* Save / Cancel Buttons */}
                <View className="mt-7 gap-3">
                  <Pressable
                    onPress={handleSaveProfile}
                    disabled={saving}
                    className="h-[52px] w-full items-center justify-center bg-primary active:opacity-85"
                    style={{ borderRadius: 26, opacity: saving ? 0.75 : 1 }}
                  >
                    {saving ? (
                      <ActivityIndicator color="#1E1E1E" />
                    ) : (
                      <Text className="text-[15px] font-bold text-[#1E1E1E]">
                        Save changes
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={cancelEditMode}
                    disabled={saving}
                    className="h-[52px] w-full items-center justify-center border border-neutral-200 bg-white active:bg-neutral-50"
                    style={{ borderRadius: 26 }}
                  >
                    <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                      Cancel
                    </Text>
                  </Pressable>
                </View>
              </View>
            </FadeSlideIn>
          ) : (
            /* --- PROFILE SUMMARY MODE --- */
            <>
              {/* Identity Block */}
              <FadeSlideIn offsetY={-10} duration={340} delay={70}>
                <View className="mt-7 flex-row items-center gap-4">
                  <View
                    className="h-[74px] w-[74px] items-center justify-center bg-primary"
                    style={{ borderRadius: 37 }}
                  >
                    <Text className="text-[28px] font-extrabold text-[#1E1E1E]">
                      {initial}
                    </Text>
                  </View>

                  <View className="flex-1">
                    <Text
                      className="text-[22px] font-extrabold text-[#1E1E1E]"
                      numberOfLines={1}
                    >
                      {currentFullName}
                    </Text>
                    {currentUsername ? (
                      <Text
                        className="mt-0.5 text-[15px] text-neutral-500"
                        numberOfLines={1}
                      >
                        @{currentUsername}
                      </Text>
                    ) : null}
                    {currentEmail ? (
                      <Text
                        className="mt-0.5 text-[14px] text-neutral-500"
                        numberOfLines={1}
                      >
                        {currentEmail}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {isLoadingStats ? (
                  <Skeleton
                    width={240}
                    height={16}
                    borderRadius={8}
                    style={{ marginTop: 24 }}
                  />
                ) : (
                  <Text className="mt-6 text-[15px] text-neutral-500">
                    {summaryStatusText}
                  </Text>
                )}
              </FadeSlideIn>

              {/* 3 Vault Stat Cards */}
              <FadeSlideIn offsetY={-12} duration={360} delay={130}>
                <View className="mt-5 flex-row gap-3">
                  <View
                    className="flex-1 border border-neutral-200 bg-white px-4 py-4"
                    style={{ borderRadius: 24 }}
                  >
                    <Text className="text-[13px] text-neutral-500">Keys</Text>
                    {isLoadingStats ? (
                      <Skeleton
                        width={38}
                        height={26}
                        borderRadius={8}
                        style={{ marginTop: 8 }}
                      />
                    ) : (
                      <Text className="mt-1.5 text-[24px] font-extrabold text-[#1E1E1E]">
                        {vaultStats.totalKeys}
                      </Text>
                    )}
                  </View>

                  <View
                    className="flex-1 border border-neutral-200 bg-white px-4 py-4"
                    style={{ borderRadius: 24 }}
                  >
                    <Text className="text-[13px] text-neutral-500">
                      Favorites
                    </Text>
                    {isLoadingStats ? (
                      <Skeleton
                        width={38}
                        height={26}
                        borderRadius={8}
                        style={{ marginTop: 8 }}
                      />
                    ) : (
                      <Text className="mt-1.5 text-[24px] font-extrabold text-[#1E1E1E]">
                        {vaultStats.favoritesCount}
                      </Text>
                    )}
                  </View>

                  <Pressable
                    onPress={() => router.push("/notifications")}
                    className="flex-1 border border-neutral-200 bg-white px-4 py-4 active:bg-neutral-50"
                    style={{ borderRadius: 24 }}
                  >
                    <Text className="text-[13px] text-neutral-500">
                      To review
                    </Text>
                    {isLoadingStats ? (
                      <Skeleton
                        width={38}
                        height={26}
                        borderRadius={8}
                        style={{ marginTop: 8 }}
                      />
                    ) : (
                      <Text
                        className="mt-1.5 text-[24px] font-extrabold"
                        style={{
                          color:
                            vaultStats.attentionCount > 0
                              ? "#1E1E1E"
                              : "#1E1E1E",
                        }}
                      >
                        {vaultStats.attentionCount}
                      </Text>
                    )}
                  </Pressable>
                </View>

                {/* Edit Profile Pill Button */}
                <Pressable
                  onPress={openEditMode}
                  className="mt-5 h-[50px] w-full flex-row items-center justify-center gap-2 border border-neutral-200 bg-white active:bg-neutral-50"
                  style={{ borderRadius: 25 }}
                >
                  <Feather name="edit-2" size={16} color="#1E1E1E" />
                  <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                    Edit profile
                  </Text>
                </Pressable>
              </FadeSlideIn>

              {/* Account & Security Section */}
              <FadeSlideIn offsetY={-12} duration={360} delay={190}>
                <Text className="mb-3 mt-8 text-[12px] font-semibold uppercase tracking-[1.6px] text-neutral-500">
                  Account & Security
                </Text>

                <View
                  className="border border-neutral-200 bg-white px-4"
                  style={{ borderRadius: 24 }}
                >
                  <Pressable
                    onPress={() => router.push("/settings")}
                    className="flex-row items-center justify-between py-4 active:opacity-70"
                  >
                    <View className="flex-row items-center gap-3.5">
                      <View
                        className="h-9 w-9 items-center justify-center bg-[#F3F3F3]"
                        style={{ borderRadius: 18 }}
                      >
                        <Feather name="sliders" size={17} color="#1E1E1E" />
                      </View>
                      <View>
                        <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                          Vault Settings
                        </Text>
                        <Text className="text-[12.5px] text-neutral-500">
                          Privacy, reused alerts & biometrics
                        </Text>
                      </View>
                    </View>
                    <Feather name="chevron-right" size={18} color="#A3A3A3" />
                  </Pressable>

                  <View className="h-[1px] bg-neutral-100" />

                  <Pressable
                    onPress={() => router.push("/notifications")}
                    className="flex-row items-center justify-between py-4 active:opacity-70"
                  >
                    <View className="flex-row items-center gap-3.5">
                      <View
                        className="h-9 w-9 items-center justify-center bg-[#F3F3F3]"
                        style={{ borderRadius: 18 }}
                      >
                        <Feather name="bell" size={17} color="#1E1E1E" />
                      </View>
                      <View>
                        <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                          Security Reminders
                        </Text>
                        <Text className="text-[12.5px] text-neutral-500">
                          Alerts for weak or reused keys
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-2">
                      {unreadCount > 0 && (
                        <View
                          className="bg-primary px-2.5 py-0.5"
                          style={{ borderRadius: 999 }}
                        >
                          <Text className="text-[12px] font-bold text-[#1E1E1E]">
                            {unreadCount}
                          </Text>
                        </View>
                      )}
                      <Feather name="chevron-right" size={18} color="#A3A3A3" />
                    </View>
                  </Pressable>

                  <View className="h-[1px] bg-neutral-100" />

                  <Pressable
                    onPress={handleChangePasswordPress}
                    className="flex-row items-center justify-between py-4 active:opacity-70"
                  >
                    <View className="flex-row items-center gap-3.5">
                      <View
                        className="h-9 w-9 items-center justify-center bg-[#F3F3F3]"
                        style={{ borderRadius: 18 }}
                      >
                        <Feather name="lock" size={17} color="#1E1E1E" />
                      </View>
                      <View>
                        <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                          Change Password
                        </Text>
                        <Text className="text-[12.5px] text-neutral-500">
                          Update your account password
                        </Text>
                      </View>
                    </View>
                    <Feather name="chevron-right" size={18} color="#A3A3A3" />
                  </Pressable>

                  <View className="h-[1px] bg-neutral-100" />

                  <Pressable
                    onPress={() => router.push("/help")}
                    className="flex-row items-center justify-between py-4 active:opacity-70"
                  >
                    <View className="flex-row items-center gap-3.5">
                      <View
                        className="h-9 w-9 items-center justify-center bg-[#F3F3F3]"
                        style={{ borderRadius: 18 }}
                      >
                        <Feather name="help-circle" size={17} color="#1E1E1E" />
                      </View>
                      <View>
                        <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                          Help & Guide
                        </Text>
                        <Text className="text-[12.5px] text-neutral-500">
                          Tips for managing your vault
                        </Text>
                      </View>
                    </View>
                    <Feather name="chevron-right" size={18} color="#A3A3A3" />
                  </Pressable>
                </View>

                {/* Logout & Delete Account */}
                <View className="mt-6 gap-3">
                  <Pressable
                    onPress={handleLogoutPress}
                    className="h-[50px] w-full flex-row items-center justify-center gap-2 border border-neutral-200 bg-white active:bg-neutral-50"
                    style={{ borderRadius: 25 }}
                  >
                    <Feather name="log-out" size={16} color="#1E1E1E" />
                    <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                      Log out
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleDeleteAccountPress}
                    disabled={isDeleting}
                    className="h-[46px] w-full items-center justify-center active:opacity-60"
                    style={{ borderRadius: 23 }}
                  >
                    {isDeleting ? (
                      <ActivityIndicator color={theme.colors.red} />
                    ) : (
                      <Text className="text-[14px] font-semibold text-red-500">
                        Delete account
                      </Text>
                    )}
                  </Pressable>
                </View>
              </FadeSlideIn>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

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
        visible={successVisible}
        message={successMessage}
        onClose={() => setSuccessVisible(false)}
        iconName="correct"
        iconColor="#22C55E"
        autoCloseDelay={2400}
      />
    </ScreenWrapper>
  );
}
