import { useAuth } from "@/contexts/authContext";
import {
  calculatePasswordStrength,
  StrengthLevel,
} from "@/helpers/calculatePasswordStrength";
import { fetchVaults, Vault } from "@/services/vaultsService";
import Feather from "@expo/vector-icons/Feather";
import React, { useEffect, useMemo, useState } from "react";
import {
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

interface PasswordCheckerModalProps {
  visible: boolean;
  onClose: () => void;
  onGenerateStronger?: () => void;
}

const getStrengthDisplay = (level?: StrengthLevel) => {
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
      return { label: "Enter a password", segments: 0, color: "#E5E5E5" };
  }
};

export default function PasswordCheckerModal({
  visible,
  onClose,
  onGenerateStronger,
}: PasswordCheckerModalProps) {
  const { user } = useAuth();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [userVaults, setUserVaults] = useState<Vault[]>([]);
  const [isLoadingVaults, setIsLoadingVaults] = useState(false);

  const handleClose = () => {
    setPassword("");
    setShowPassword(false);
    onClose();
  };

  useEffect(() => {
    if (!visible || !user?.id) return;
    let active = true;

    const loadVaults = async () => {
      setIsLoadingVaults(true);
      const res = await fetchVaults(user.id, 1000);
      if (active && res.success && res.data) {
        setUserVaults(res.data);
      }
      if (active) {
        setIsLoadingVaults(false);
      }
    };

    loadVaults();

    return () => {
      active = false;
    };
  }, [visible, user?.id]);

  const analysis = useMemo(() => {
    if (!password) {
      return null;
    }

    const strength = calculatePasswordStrength(password);
    const matchingServices = userVaults
      .filter((v) => v.password && v.password === password)
      .map((v) => v.service_name || "Saved entry");

    const checks = [
      {
        label: `At least 12 characters (${password.length})`,
        passed: password.length >= 12,
      },
      { label: "Uppercase letters (A – Z)", passed: /[A-Z]/.test(password) },
      { label: "Lowercase letters (a – z)", passed: /[a-z]/.test(password) },
      { label: "Numbers (0 – 9)", passed: /[0-9]/.test(password) },
      {
        label: "Special symbols (! @ # $ % & * ?)",
        passed: /[!@#$%^&*(),.?":{}|<>]/.test(password),
      },
    ];

    return {
      strength,
      matchingServices,
      checks,
    };
  }, [password, userVaults]);

  const display = getStrengthDisplay(analysis?.strength.level);
  const isWeakOrReused =
    Boolean(analysis) &&
    ((analysis?.strength.score ?? 0) < 70 ||
      (analysis?.matchingServices.length ?? 0) > 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View className="flex-1 justify-end bg-black/50">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <TouchableWithoutFeedback>
              <View
                className="max-h-[88%] bg-white px-5 pb-7 pt-5"
                style={{
                  borderTopLeftRadius: 30,
                  borderTopRightRadius: 30,
                }}
              >
                {/* Drag Handle */}
                <View className="mb-4 items-center">
                  <View
                    className="h-1 w-10 bg-neutral-300"
                    style={{ borderRadius: 999 }}
                  />
                </View>

                {/* Header */}
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-[22px] font-extrabold text-[#1E1E1E]">
                      Check a password
                    </Text>
                    <Text className="mt-1 text-[14px] text-neutral-500">
                      Evaluated locally on your device — never sent or stored.
                    </Text>
                  </View>
                  <Pressable
                    onPress={handleClose}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Close password checker"
                    className="h-9 w-9 items-center justify-center bg-neutral-100 active:opacity-70"
                    style={{ borderRadius: 18 }}
                  >
                    <Feather name="x" size={18} color="#1E1E1E" />
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  className="mt-5"
                >
                  {/* Password Input */}
                  <View
                    className="h-[52px] flex-row items-center border border-neutral-200 bg-[#F7F7F7] px-4"
                    style={{ borderRadius: 26 }}
                  >
                    <Feather name="lock" size={18} color="#737373" />
                    <TextInput
                      className="ml-3 h-full flex-1 text-[15px] text-[#1E1E1E]"
                      style={{
                        textAlignVertical: "center",
                        includeFontPadding: false,
                      }}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Type or paste a password"
                      placeholderTextColor="#737373"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    {password.length > 0 && (
                      <Pressable
                        onPress={() => setPassword("")}
                        hitSlop={8}
                        className="mr-2.5 active:opacity-60"
                      >
                        <Feather name="x-circle" size={18} color="#A3A3A3" />
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={8}
                      className="active:opacity-60"
                    >
                      <Feather
                        name={showPassword ? "eye-off" : "eye"}
                        size={19}
                        color="#525252"
                      />
                    </Pressable>
                  </View>

                  {/* 4-segment strength meter */}
                  <View className="mt-5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[14px] text-neutral-500">
                        Security
                      </Text>
                      <Text className="text-[15px] font-bold text-[#1E1E1E]">
                        {analysis
                          ? `${display.label} (${analysis.strength.score}/100)`
                          : display.label}
                      </Text>
                    </View>

                    <View className="mt-2.5 flex-row gap-2">
                      {[0, 1, 2, 3].map((idx) => (
                        <View
                          key={idx}
                          className="h-[6px] flex-1"
                          style={{
                            borderRadius: 999,
                            backgroundColor:
                              idx < display.segments
                                ? display.color
                                : "#E5E5E5",
                          }}
                        />
                      ))}
                    </View>
                  </View>

                  {/* Vault Reuse Check */}
                  {analysis && (
                    <View
                      className="mt-4 flex-row items-center gap-2.5 px-4 py-3"
                      style={{
                        borderRadius: 18,
                        backgroundColor:
                          analysis.matchingServices.length > 0
                            ? "#FEF08A"
                            : "#F3F4F6",
                      }}
                    >
                      <Feather
                        name={
                          analysis.matchingServices.length > 0
                            ? "alert-triangle"
                            : "shield"
                        }
                        size={17}
                        color="#1E1E1E"
                      />
                      <Text className="flex-1 text-[13px] font-semibold text-[#1E1E1E]">
                        {isLoadingVaults
                          ? "Checking your vault..."
                          : analysis.matchingServices.length > 0
                            ? `Already used in your vault: ${analysis.matchingServices.join(", ")}`
                            : "Unique — not reused in your vault"}
                      </Text>
                    </View>
                  )}

                  {/* Criteria Checklist */}
                  <View
                    className="mt-4 border border-neutral-200 bg-white px-4 py-3"
                    style={{ borderRadius: 22 }}
                  >
                    {(
                      analysis?.checks ?? [
                        { label: "At least 12 characters", passed: false },
                        { label: "Uppercase letters (A – Z)", passed: false },
                        { label: "Lowercase letters (a – z)", passed: false },
                        { label: "Numbers (0 – 9)", passed: false },
                        {
                          label: "Special symbols (! @ # $ % & * ?)",
                          passed: false,
                        },
                      ]
                    ).map((check, i) => (
                      <View
                        key={check.label}
                        className={`flex-row items-center gap-3 py-2 ${
                          i !== 0 ? "border-t border-neutral-100" : ""
                        }`}
                      >
                        <View
                          className="h-5 w-5 items-center justify-center"
                          style={{
                            borderRadius: 10,
                            backgroundColor: check.passed
                              ? "#262626"
                              : "#EFEFEF",
                          }}
                        >
                          <Feather
                            name={check.passed ? "check" : "minus"}
                            size={12}
                            color={check.passed ? "#FFD400" : "#A3A3A3"}
                          />
                        </View>
                        <Text
                          className={`text-[14px] ${
                            check.passed
                              ? "font-medium text-[#1E1E1E]"
                              : "text-neutral-500"
                          }`}
                        >
                          {check.label}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Bottom CTA */}
                  <View className="mt-5 flex-row gap-3">
                    {isWeakOrReused && onGenerateStronger ? (
                      <Pressable
                        onPress={() => {
                          onGenerateStronger();
                          handleClose();
                        }}
                        className="h-[48px] flex-1 items-center justify-center bg-primary active:opacity-85"
                        style={{ borderRadius: 24 }}
                      >
                        <Text className="text-[15px] font-bold text-[#1E1E1E]">
                          Generate a stronger one
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={handleClose}
                        className="h-[48px] flex-1 items-center justify-center bg-[#262626] active:opacity-85"
                        style={{ borderRadius: 24 }}
                      >
                        <Text className="text-[15px] font-semibold text-white">
                          Done
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}
