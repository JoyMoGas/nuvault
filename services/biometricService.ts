import { useSettingsStore } from "@/store/settingsStore";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

export interface BiometricCapability {
  hasHardware: boolean;
  isEnrolled: boolean;
  label: string;
}

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
}

const GRACE_WINDOW_MS = 30 * 1000; // 30s grace window for back-to-back reveal/copy actions
let lastAuthenticatedAt = 0;

export const clearBiometricGraceWindow = () => {
  lastAuthenticatedAt = 0;
};

export const wasRecentlyAuthenticated = (windowMs: number = GRACE_WINDOW_MS): boolean => {
  return Date.now() - lastAuthenticatedAt < windowMs;
};

export const getBiometricCapability = async (): Promise<BiometricCapability> => {
  if (Platform.OS === "web") {
    return { hasHardware: false, isEnrolled: false, label: "Biometrics" };
  }

  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    const hasFace = types.includes(
      LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
    );
    const hasFingerprint = types.includes(
      LocalAuthentication.AuthenticationType.FINGERPRINT,
    );

    let label = "Biometrics";
    if (Platform.OS === "ios" && hasFace && !hasFingerprint) {
      label = "Face ID";
    } else if (hasFingerprint && !hasFace) {
      label = "Fingerprint";
    } else if (hasFace && hasFingerprint) {
      label = "Fingerprint or Face ID";
    }

    return { hasHardware, isEnrolled, label };
  } catch (error) {
    console.warn("Failed to inspect biometric capability:", error);
    return { hasHardware: false, isEnrolled: false, label: "Biometrics" };
  }
};

export const authenticateForAction = async (
  promptMessage: string,
  options?: {
    /** Always prompt even if requireBiometrics is false or within grace window */
    forcePrompt?: boolean;
    /** Allow reusing a very recent unlock (30s) for non-destructive read actions */
    allowGraceWindow?: boolean;
  },
): Promise<BiometricAuthResult> => {
  const { requireBiometrics } = useSettingsStore.getState();

  if (!options?.forcePrompt && !requireBiometrics) {
    return { success: true };
  }

  if (Platform.OS === "web") {
    return { success: true };
  }

  if (
    options?.allowGraceWindow &&
    !options?.forcePrompt &&
    Date.now() - lastAuthenticatedAt < GRACE_WINDOW_MS
  ) {
    return { success: true };
  }

  try {
    const capability = await getBiometricCapability();
    if (!capability.hasHardware || !capability.isEnrolled) {
      // Allow action if device has no biometrics enrolled and this wasn't a forced enrollment check
      if (!options?.forcePrompt) {
        return { success: true };
      }
      return {
        success: false,
        error:
          "No fingerprint, Face ID, or device lock is configured on this device. Enable one in your device settings first.",
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: "Cancel",
      fallbackLabel: "Use passcode",
      disableDeviceFallback: false,
    });

    if (result.success) {
      lastAuthenticatedAt = Date.now();
      return { success: true };
    }

    return {
      success: false,
      error: result.error || "Authentication cancelled",
    };
  } catch (error: any) {
    console.warn("Biometric authentication failed:", error);
    return {
      success: false,
      error: error?.message || "Biometric authentication failed",
    };
  }
};
