import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

export interface VaultSettings {
  hidePasswordsByDefault: boolean;
  alertReusedPasswords: boolean;
  requireBiometrics: boolean;
}

interface SettingsState extends VaultSettings {
  hydrated: boolean;
  hydrateSettings: () => Promise<void>;
  setHidePasswordsByDefault: (value: boolean) => Promise<void>;
  setAlertReusedPasswords: (value: boolean) => Promise<void>;
  setRequireBiometrics: (value: boolean) => Promise<void>;
}

const SETTINGS_STORAGE_KEY = "nuvault:vault-settings:v1";

const DEFAULT_SETTINGS: VaultSettings = {
  hidePasswordsByDefault: true,
  alertReusedPasswords: true,
  requireBiometrics: false,
};

const persistSettings = async (settings: VaultSettings) => {
  try {
    await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("Failed to persist vault settings:", error);
  }
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,

  hydrateSettings: async () => {
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<VaultSettings>;
        set({
          hidePasswordsByDefault:
            typeof parsed.hidePasswordsByDefault === "boolean"
              ? parsed.hidePasswordsByDefault
              : DEFAULT_SETTINGS.hidePasswordsByDefault,
          alertReusedPasswords:
            typeof parsed.alertReusedPasswords === "boolean"
              ? parsed.alertReusedPasswords
              : DEFAULT_SETTINGS.alertReusedPasswords,
          requireBiometrics:
            typeof parsed.requireBiometrics === "boolean"
              ? parsed.requireBiometrics
              : DEFAULT_SETTINGS.requireBiometrics,
          hydrated: true,
        });
        return;
      }
    } catch (error) {
      console.warn("Failed to read vault settings:", error);
    }
    set({ hydrated: true });
  },

  setHidePasswordsByDefault: async (value: boolean) => {
    set({ hidePasswordsByDefault: value });
    const { alertReusedPasswords, requireBiometrics } = get();
    await persistSettings({
      hidePasswordsByDefault: value,
      alertReusedPasswords,
      requireBiometrics,
    });
  },

  setAlertReusedPasswords: async (value: boolean) => {
    set({ alertReusedPasswords: value });
    const { hidePasswordsByDefault, requireBiometrics } = get();
    await persistSettings({
      hidePasswordsByDefault,
      alertReusedPasswords: value,
      requireBiometrics,
    });
  },

  setRequireBiometrics: async (value: boolean) => {
    set({ requireBiometrics: value });
    const { hidePasswordsByDefault, alertReusedPasswords } = get();
    await persistSettings({
      hidePasswordsByDefault,
      alertReusedPasswords,
      requireBiometrics: value,
    });
  },
}));
