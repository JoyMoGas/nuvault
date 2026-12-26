import Icon, { IconName } from "@/assets/icons/icons";
import FadeSlideIn from "@/components/FadeSlideIn";
import ScreenWrapper from "@/components/ScreenWrapper";
import SuccessModal from "@/components/SuccessModal";
import { theme } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  calculatePasswordStrength,
  StrengthLevel,
} from "@/helpers/calculatePasswordStrength";
import { generatePassword } from "@/helpers/passwordGenerator";
import { getCategories } from "@/services/categoriesService";
import { EncryptionService } from "@/services/encryptionService";
import {
  addVaultEntry,
  checkIfServiceNameExists,
} from "@/services/vaultsService";
import Feather from "@expo/vector-icons/Feather";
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

const AddPassword = () => {
  const router = useRouter();
  const { prefillPassword } = useLocalSearchParams<{
    prefillPassword?: string;
  }>();
  const { user } = useAuth();
  const displayName =
    (user as { username?: string } | null)?.username || "there";

  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [categorySearch, setCategorySearch] = useState("");
  const [isCategoryPickerVisible, setCategoryPickerVisible] = useState(false);

  const [serviceName, setServiceName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [favorite, setFavorite] = useState(false);

  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [errors, setErrors] = useState({ serviceName: "", general: "" });

  const [lastPrefill, setLastPrefill] = useState<string | undefined>(undefined);
  if (
    typeof prefillPassword === "string" &&
    prefillPassword.length > 0 &&
    prefillPassword !== lastPrefill
  ) {
    setLastPrefill(prefillPassword);
    setPassword(prefillPassword);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      if (!EncryptionService.isMasterKeySet()) {
        EncryptionService.setTempMasterKey();
      }
      const res = await getCategories();
      if (active && res.success && res.data) {
        setCategories(res.data);
      } else if (!res.success) {
        console.error("No categories found or failed to fetch:", res.error);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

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
    if (!serviceName.trim() || !user?.id) return;
    const exists = await checkIfServiceNameExists(serviceName.trim());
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
    setShowPassword(true);
    clearErrors();
  };

  const handleCategorySelect = (categoryId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedCategory(String(categoryId));
    setCategoryPickerVisible(false);
    setCategorySearch("");
    clearErrors();
  };

  const resetForm = () => {
    setSelectedCategory("");
    setServiceName("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
    setFavorite(false);
    setErrors({ serviceName: "", general: "" });
  };

  const handleCancel = () => {
    resetForm();
    router.navigate("/(main)/(tabs)/home");
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    resetForm();
    router.navigate("/(main)/(tabs)/home");
  };

  const handleAddPassword = async () => {
    if (errors.serviceName) return;

    setErrors((prev) => ({ ...prev, general: "" }));
    if (!serviceName.trim() || !username.trim() || !password || !selectedCategory) {
      setErrors((prev) => ({
        ...prev,
        general: "Please fill in all fields and select a category.",
      }));
      return;
    }

    if (!user?.id) {
      setErrors((prev) => ({
        ...prev,
        general: "User not found. Please log in again.",
      }));
      return;
    }

    setLoading(true);

    try {
      const serviceExists = await checkIfServiceNameExists(serviceName.trim());
      if (serviceExists) {
        setErrors((prev) => ({
          ...prev,
          serviceName: "A service with this name already exists.",
        }));
        return;
      }

      if (!EncryptionService.isMasterKeySet()) {
        setErrors({ general: "Master key is not set.", serviceName: "" });
        return;
      }

      const strengthResult = calculatePasswordStrength(password);
      const encryptedPassword = EncryptionService.encryptPassword(password);
      const result = await addVaultEntry({
        category_id: selectedCategory,
        service_name: serviceName.trim(),
        service_username: username.trim(),
        password: encryptedPassword,
        strength: strengthResult.level,
        strength_score: strengthResult.score,
        is_favorite: favorite,
      });

      if (result.success) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        setShowSuccessModal(true);
      } else if (result.error?.includes("duplicate key value")) {
        setErrors((prev) => ({
          ...prev,
          serviceName: "A service with this name already exists.",
        }));
      } else {
        setErrors((prev) => ({
          ...prev,
          general: result.msg || "Failed to save password.",
        }));
      }
    } catch (error) {
      console.error("Error adding password:", error);
      setErrors((prev) => ({
        ...prev,
        general: "An unexpected error occurred.",
      }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper bg={theme.colors.light}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 118 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <FadeSlideIn offsetY={-10} duration={360} delay={20}>
            <View className="pt-2">
              <Text className="text-[34px] font-extrabold tracking-tight text-[#1E1E1E]">
                New Key
              </Text>
              <Text className="mt-2 text-[15px] leading-[22px] text-neutral-500">
                Save this account&apos;s credentials in your vault, {displayName}
                .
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
                    clearErrors();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  className="ml-3 active:opacity-60"
                >
                  <Feather
                    name={showPassword ? "eye-off" : "eye"}
                    size={19}
                    color="#525252"
                  />
                </Pressable>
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

            {/* Category Picker (Enhanced UX with Category Icons + Searchable Bottom Sheet) */}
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
                onPress={handleAddPassword}
                disabled={loading}
                className="h-[52px] w-full items-center justify-center bg-primary active:opacity-85"
                style={{ borderRadius: 26, opacity: loading ? 0.75 : 1 }}
              >
                {loading ? (
                  <ActivityIndicator color="#1E1E1E" />
                ) : (
                  <Text className="text-[15px] font-bold text-[#1E1E1E]">
                    Save to vault
                  </Text>
                )}
              </Pressable>

              <Pressable
                onPress={handleCancel}
                disabled={loading}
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
        visible={showSuccessModal}
        message="Password saved to your vault!"
        onClose={handleSuccessModalClose}
        iconName="correct"
        iconColor="#22C55E"
        autoCloseDelay={2200}
      />
    </ScreenWrapper>
  );
};

export default AddPassword;
