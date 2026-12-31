import Icon, { IconName } from "@/assets/icons/icons";
import CustomModal from "@/components/CustomModal";
import FadeSlideIn from "@/components/FadeSlideIn";
import ScreenWrapper from "@/components/ScreenWrapper";
import { FormSkeleton } from "@/components/Skeleton";
import SuccessModal from "@/components/SuccessModal";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  calculatePasswordStrength,
  StrengthLevel,
} from "@/helpers/calculatePasswordStrength";
import { generatePassword } from "@/helpers/passwordGenerator";
import { authenticateForAction } from "@/services/biometricService";
import { getCategories } from "@/services/categoriesService";
import { EncryptionService } from "@/services/encryptionService";
import {
  checkIfServiceNameExists,
  fetchVaultById,
  updateVaultEntry,
  Vault,
} from "@/services/vaultsService";
import Feather from "@expo/vector-icons/Feather";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";

interface Category {
  id: string;
  name: string;
}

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

const getCategoryIconName = (categoryId?: string | number): IconName => {
  const numericId =
    typeof categoryId === "string" ? Number(categoryId) : categoryId;
  return (numericId && categoryIconsById[numericId]) || "other";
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
      return { label: "", segments: 0, color: "#E5E5E5" };
  }
};

interface FavoriteToggleProps {
  value: boolean;
  onToggle: () => void;
}

const FavoriteToggle: React.FC<FavoriteToggleProps> = ({ value, onToggle }) => {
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

interface FeedbackModalState {
  visible: boolean;
  message: string;
  subtitle?: string;
  navigateOnClose: boolean;
}

const EditPassword = () => {
  const router = useRouter();
  const { vaultId } = useLocalSearchParams<{ vaultId?: string }>();
  const { user } = useAuth();
  const displayName =
    (user as { username?: string } | null)?.username || "there";

  const [vaultEntry, setVaultEntry] = useState<Vault | null>(null);
  const [originalServiceName, setOriginalServiceName] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [categorySearch, setCategorySearch] = useState("");
  const [isCategoryPickerVisible, setCategoryPickerVisible] = useState(false);

  const [serviceName, setServiceName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [isPasswordModified, setIsPasswordModified] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({ serviceName: "", general: "" });
  const [modalConfig, setModalConfig] = useState<any>(null);
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState>({
    visible: false,
    message: "",
    navigateOnClose: false,
  });

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      if (!vaultId || typeof vaultId !== "string") {
        if (active) {
          setModalConfig({
            iconName: "error",
            iconColor: theme.colors.red,
            title: "Invalid Entry",
            description: "We couldn't identify the key you want to edit.",
            primaryButtonTitle: "Go Home",
            onPrimaryButtonPress: () => {
              setModalConfig(null);
              router.replace("/(main)/(tabs)/home");
            },
          });
          setLoading(false);
        }
        return;
      }

      if (!EncryptionService.isMasterKeySet()) {
        EncryptionService.setTempMasterKey();
      }

      try {
        const [vaultRes, categoriesRes] = await Promise.all([
          fetchVaultById(vaultId),
          getCategories(),
        ]);

        if (!active) return;

        if (vaultRes.success && vaultRes.data) {
          const entry = vaultRes.data;
          setVaultEntry(entry);
          setServiceName(entry.service_name || "");
          setOriginalServiceName(entry.service_name || "");
          setUsername(entry.service_username || "");

          let decryptedPassword = "";
          try {
            if (entry.encrypted_password) {
              decryptedPassword = EncryptionService.decryptPassword(
                entry.encrypted_password,
              );
            } else if (entry.password) {
              decryptedPassword = entry.password;
            }
          } catch (decryptError) {
            console.error("Error decrypting password:", decryptError);
            setModalConfig({
              iconName: "error",
              iconColor: theme.colors.red,
              title: "Decryption Error",
              description: "Could not decrypt the saved password.",
              primaryButtonTitle: "OK",
              onPrimaryButtonPress: () => setModalConfig(null),
            });
          }

          setPassword(decryptedPassword);
          setSelectedCategory(entry.category_id?.toString() || "");
          setFavorite(Boolean(entry.is_favorite));
        } else {
          setModalConfig({
            iconName: "error",
            iconColor: theme.colors.red,
            title: "Couldn't Load Key",
            description: vaultRes.msg || "Failed to load entry data.",
            primaryButtonTitle: "Go Home",
            onPrimaryButtonPress: () => {
              setModalConfig(null);
              router.replace("/(main)/(tabs)/home");
            },
          });
        }

        if (categoriesRes.success && categoriesRes.data) {
          setCategories(categoriesRes.data);
        } else if (!categoriesRes.success) {
          console.error("Failed to fetch categories:", categoriesRes.error);
          setCategories([]);
        }
      } catch (error) {
        console.error("Error loading edit data:", error);
        if (active) {
          setModalConfig({
            iconName: "error",
            iconColor: theme.colors.red,
            title: "Unexpected Error",
            description: "An unexpected error occurred while loading the key.",
            primaryButtonTitle: "Go Home",
            onPrimaryButtonPress: () => {
              setModalConfig(null);
              router.replace("/(main)/(tabs)/home");
            },
          });
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [vaultId, router]);

  const passwordStrength = useMemo(
    () => (password ? calculatePasswordStrength(password) : null),
    [password],
  );
  const strengthConfig = getStrengthConfig(passwordStrength?.level);

  const selectedCategoryObj = useMemo(
    () => categories.find((cat) => String(cat.id) === String(selectedCategory)),
    [categories, selectedCategory],
  );

  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return categories;
    const q = categorySearch.trim().toLowerCase();
    return categories.filter((c) => c.name.toLowerCase().includes(q));
  }, [categories, categorySearch]);

  const clearErrors = () => {
    if (errors.serviceName || errors.general) {
      setErrors({ serviceName: "", general: "" });
    }
  };

  const handleServiceNameBlur = async () => {
    const trimmed = serviceName.trim();
    if (!trimmed || !user?.id) return;
    if (trimmed.toLowerCase() === originalServiceName.trim().toLowerCase()) {
      setErrors((prev) => ({ ...prev, serviceName: "" }));
      return;
    }

    const exists = await checkIfServiceNameExists(trimmed);
    if (exists) {
      setErrors((prev) => ({
        ...prev,
        serviceName: "A service with this name already exists.",
      }));
    } else {
      setErrors((prev) => ({ ...prev, serviceName: "" }));
    }
  };

  const handleQuickGenerate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const generated = generatePassword({
      length: 16,
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSpecial: true,
    });
    setPassword(generated);
    setIsPasswordModified(true);
    setShowPassword(true);
    clearErrors();
  };

  const handleTogglePasswordVisibility = async () => {
    if (!showPassword) {
      const auth = await authenticateForAction(
        `Confirm your identity to view ${serviceName || "this key"}'s password`,
      );
      if (!auth.success) return;
    }
    setShowPassword((prev) => !prev);
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    const auth = await authenticateForAction(
      `Confirm your identity to copy ${serviceName || "this key"}'s password`,
    );
    if (!auth.success) return;

    await Clipboard.setStringAsync(password);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFeedbackModal({
      visible: true,
      message: "Password copied to clipboard!",
      navigateOnClose: false,
    });
  };

  const handleCategorySelect = (categoryId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedCategory(String(categoryId));
    setCategoryPickerVisible(false);
    setCategorySearch("");
    clearErrors();
  };

  const handleCancel = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleFeedbackModalClose = () => {
    const shouldNavigate = feedbackModal.navigateOnClose;
    setFeedbackModal((prev) => ({ ...prev, visible: false }));
    if (shouldNavigate) {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleUpdatePassword = async () => {
    if (errors.serviceName) return;

    setErrors((prev) => ({ ...prev, general: "" }));
    if (
      !serviceName.trim() ||
      !username.trim() ||
      !password ||
      !selectedCategory
    ) {
      setErrors((prev) => ({
        ...prev,
        general: "Please fill in all fields and select a category.",
      }));
      return;
    }

    if (!vaultEntry) {
      setErrors((prev) => ({
        ...prev,
        general: "No vault entry data available.",
      }));
      return;
    }

    setSaving(true);
    try {
      const trimmedService = serviceName.trim();
      if (
        trimmedService.toLowerCase() !==
        originalServiceName.trim().toLowerCase()
      ) {
        const exists = await checkIfServiceNameExists(trimmedService);
        if (exists) {
          setErrors((prev) => ({
            ...prev,
            serviceName: "A service with this name already exists.",
          }));
          return;
        }
      }

      if (!EncryptionService.isMasterKeySet()) {
        EncryptionService.setTempMasterKey();
      }

      const strengthResult = calculatePasswordStrength(password);
      const updates: Partial<Vault> = {
        category_id: selectedCategory,
        service_name: trimmedService,
        service_username: username.trim(),
        strength: strengthResult.level,
        strength_score: strengthResult.score,
        is_favorite: favorite,
      };

      if (isPasswordModified) {
        updates.password = password;
      }

      const result = await updateVaultEntry(vaultEntry.id, updates);

      if (result.success) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        setFeedbackModal({
          visible: true,
          message: "Key updated successfully!",
          subtitle: "Your changes have been saved to your vault.",
          navigateOnClose: true,
        });
      } else {
        setErrors((prev) => ({
          ...prev,
          general: result.msg || "Failed to update password.",
        }));
      }
    } catch (error) {
      console.error("Error updating password:", error);
      setErrors((prev) => ({
        ...prev,
        general: "An unexpected error occurred.",
      }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenWrapper bg={theme.colors.light}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={{ paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
        >
          <FormSkeleton />
        </ScrollView>
      </ScreenWrapper>
    );
  }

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
              onPress={handleCancel}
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
          <FadeSlideIn offsetY={-10} duration={360} delay={20}>
            <View className="mt-5">
              <Text className="text-[34px] font-extrabold tracking-tight text-[#1E1E1E]">
                Edit Key
              </Text>
              <Text className="mt-2 text-[15px] leading-[22px] text-neutral-500">
                Update this account&apos;s credentials in your vault,{" "}
                {displayName}.
              </Text>
            </View>
          </FadeSlideIn>

          {errors.general ? (
            <View
              className="mt-4 flex-row items-center gap-2 bg-red-50 px-4 py-3"
              style={{ borderRadius: 16 }}
            >
              <Feather name="alert-circle" size={16} color="#DC2626" />
              <Text className="flex-1 text-[13px] font-medium text-red-600">
                {errors.general}
              </Text>
            </View>
          ) : null}

          {/* Form Fields */}
          <FadeSlideIn offsetY={-12} duration={380} delay={80}>
            {/* Service */}
            <View className="mt-6">
              <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                Service
              </Text>
              <View
                className="h-[52px] flex-row items-center border bg-white px-5"
                style={{
                  borderRadius: 26,
                  borderColor: errors.serviceName ? "#EF4444" : "#E5E5E5",
                }}
              >
                <TextInput
                  className="h-full flex-1 text-[15px] text-[#1E1E1E]"
                  style={{
                    textAlignVertical: "center",
                    includeFontPadding: false,
                  }}
                  placeholder="e.g. Netflix"
                  placeholderTextColor="#8C8C8C"
                  value={serviceName}
                  onChangeText={(text) => {
                    setServiceName(text);
                    clearErrors();
                  }}
                  onBlur={handleServiceNameBlur}
                  autoCapitalize="words"
                />
              </View>
              {errors.serviceName ? (
                <Text className="mt-1.5 pl-3 text-[13px] text-red-500">
                  {errors.serviceName}
                </Text>
              ) : null}
            </View>

            {/* Username or email */}
            <View className="mt-5">
              <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                Username or email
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
                  placeholder="you@email.com"
                  placeholderTextColor="#8C8C8C"
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    clearErrors();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
              </View>
            </View>

            {/* Password */}
            <View className="mt-5">
              <View className="mb-2 flex-row items-center justify-between">
                <Text className="text-[14px] font-semibold text-[#1E1E1E]">
                  Password
                </Text>
                <Pressable
                  onPress={handleQuickGenerate}
                  hitSlop={8}
                  className="flex-row items-center gap-1 active:opacity-70"
                >
                  <Feather name="zap" size={13} color="#A16207" />
                  <Text className="text-[13px] font-semibold text-[#A16207]">
                    Auto-generate
                  </Text>
                </Pressable>
              </View>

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
                  placeholder="Enter password"
                  placeholderTextColor="#8C8C8C"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    setIsPasswordModified(true);
                    clearErrors();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <View className="ml-3 flex-row items-center gap-3.5">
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
                    onPress={handleTogglePasswordVisibility}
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

              {passwordStrength && (
                <View className="mt-3 px-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[12px] text-neutral-500">
                      Strength
                    </Text>
                    <Text className="text-[12px] font-bold text-[#1E1E1E]">
                      {strengthConfig.label}
                    </Text>
                  </View>
                  <View className="mt-1.5 flex-row gap-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <View
                        key={idx}
                        className="h-[5px] flex-1"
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
              )}
            </View>

            {/* Category Picker */}
            <View className="mt-5">
              <Text className="mb-2 text-[14px] font-semibold text-[#1E1E1E]">
                Category
              </Text>
              <Pressable
                onPress={() => setCategoryPickerVisible(true)}
                className="h-[54px] flex-row items-center justify-between border border-neutral-200 bg-white px-4 active:bg-neutral-50"
                style={{ borderRadius: 27 }}
              >
                <View className="flex-row items-center gap-3">
                  <View
                    className="h-9 w-9 items-center justify-center"
                    style={{
                      borderRadius: 18,
                      backgroundColor: selectedCategoryObj
                        ? theme.colors.primary
                        : "#F3F3F3",
                    }}
                  >
                    {selectedCategoryObj ? (
                      <Icon
                        name={getCategoryIconName(selectedCategoryObj.id)}
                        size={18}
                        color="#1E1E1E"
                      />
                    ) : (
                      <Feather name="grid" size={16} color="#737373" />
                    )}
                  </View>
                  <Text
                    className={`text-[15px] ${
                      selectedCategoryObj
                        ? "font-semibold text-[#1E1E1E]"
                        : "text-neutral-500"
                    }`}
                  >
                    {selectedCategoryObj?.name || "Select a category"}
                  </Text>
                </View>
                <Feather name="chevron-down" size={19} color="#737373" />
              </Pressable>
            </View>

            {/* Favorite Pill Card */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFavorite((prev) => !prev);
              }}
              className="mt-6 flex-row items-center justify-between border border-neutral-200 bg-white px-5 py-3.5 active:bg-neutral-50"
              style={{ borderRadius: 26 }}
            >
              <View className="flex-1 pr-3">
                <Text className="text-[16px] font-semibold text-[#1E1E1E]">
                  Mark as favorite
                </Text>
                <Text className="mt-0.5 text-[13px] text-neutral-500">
                  Appears in the Favorites filter
                </Text>
              </View>
              <FavoriteToggle
                value={favorite}
                onToggle={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFavorite((prev) => !prev);
                }}
              />
            </Pressable>

            {/* Primary & Secondary Actions */}
            <View className="mt-7 gap-3">
              <Pressable
                onPress={handleUpdatePassword}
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
                onPress={handleCancel}
                disabled={saving}
                className="h-[52px] w-full items-center justify-center border border-neutral-200 bg-white active:bg-neutral-50"
                style={{ borderRadius: 26 }}
              >
                <Text className="text-[15px] font-semibold text-[#1E1E1E]">
                  Cancel
                </Text>
              </Pressable>
            </View>
          </FadeSlideIn>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Visual Searchable Category Picker Bottom Sheet */}
      <Modal
        visible={isCategoryPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setCategoryPickerVisible(false);
          setCategorySearch("");
        }}
      >
        <TouchableWithoutFeedback
          onPress={() => {
            setCategoryPickerVisible(false);
            setCategorySearch("");
          }}
        >
          <View className="flex-1 justify-end bg-black/50">
            <TouchableWithoutFeedback>
              <View
                className="max-h-[75%] bg-white px-5 pb-6 pt-4"
                style={{
                  borderTopLeftRadius: 30,
                  borderTopRightRadius: 30,
                }}
              >
                <View className="mb-4 items-center">
                  <View
                    className="h-1 w-10 bg-neutral-300"
                    style={{ borderRadius: 999 }}
                  />
                </View>

                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-[20px] font-extrabold text-[#1E1E1E]">
                      Select Category
                    </Text>
                    <Text className="mt-0.5 text-[13px] text-neutral-500">
                      Organize your key with an icon
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setCategoryPickerVisible(false);
                      setCategorySearch("");
                    }}
                    hitSlop={10}
                    className="h-9 w-9 items-center justify-center bg-neutral-100 active:opacity-70"
                    style={{ borderRadius: 18 }}
                  >
                    <Feather name="x" size={18} color="#1E1E1E" />
                  </Pressable>
                </View>

                {/* Category Search Bar */}
                <View
                  className="mt-4 h-[46px] flex-row items-center border border-neutral-200 bg-[#F7F7F7] px-4"
                  style={{ borderRadius: 23 }}
                >
                  <Feather name="search" size={16} color="#737373" />
                  <TextInput
                    className="ml-2.5 h-full flex-1 text-[14px] text-[#1E1E1E]"
                    style={{
                      textAlignVertical: "center",
                      includeFontPadding: false,
                    }}
                    placeholder="Search categories..."
                    placeholderTextColor="#737373"
                    value={categorySearch}
                    onChangeText={setCategorySearch}
                    autoCorrect={false}
                  />
                  {categorySearch.length > 0 && (
                    <Pressable
                      onPress={() => setCategorySearch("")}
                      hitSlop={8}
                    >
                      <Feather name="x-circle" size={16} color="#A3A3A3" />
                    </Pressable>
                  )}
                </View>

                <FlatList
                  data={filteredCategories}
                  keyExtractor={(item) => String(item.id)}
                  numColumns={2}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  columnWrapperStyle={{ gap: 10 }}
                  contentContainerStyle={{
                    paddingTop: 14,
                    paddingBottom: 16,
                    gap: 10,
                  }}
                  ListEmptyComponent={
                    <Text className="py-8 text-center text-[14px] text-neutral-500">
                      No matching categories found.
                    </Text>
                  }
                  renderItem={({ item }) => {
                    const isSelected =
                      String(item.id) === String(selectedCategory);
                    return (
                      <Pressable
                        onPress={() => handleCategorySelect(item.id)}
                        className="flex-1 flex-row items-center gap-2.5 border px-3 py-2.5 active:opacity-80"
                        style={{
                          borderRadius: 22,
                          backgroundColor: isSelected
                            ? theme.colors.primary
                            : "#FFFFFF",
                          borderColor: isSelected ? "#1E1E1E" : "#E5E5E5",
                        }}
                      >
                        <View
                          className="h-8 w-8 items-center justify-center"
                          style={{
                            borderRadius: 16,
                            backgroundColor: isSelected
                              ? "rgba(30, 30, 30, 0.1)"
                              : "#F3F3F3",
                          }}
                        >
                          <Icon
                            name={getCategoryIconName(item.id)}
                            size={16}
                            color="#1E1E1E"
                          />
                        </View>
                        <Text
                          className={`flex-1 text-[13px] ${
                            isSelected
                              ? "font-bold text-[#1E1E1E]"
                              : "font-medium text-[#1E1E1E]"
                          }`}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                      </Pressable>
                    );
                  }}
                />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <SuccessModal
        visible={feedbackModal.visible}
        message={feedbackModal.message}
        subtitle={feedbackModal.subtitle}
        onClose={handleFeedbackModalClose}
        iconName="correct"
        iconColor="#16A34A"
        autoCloseDelay={2000}
      />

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
};

export default EditPassword;
