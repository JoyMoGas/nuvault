import { getUserSecurityStatus } from "@/helpers/calculatePasswordStrength";
import { EncryptionService } from "@/services/encryptionService";
import { useSettingsStore } from "@/store/settingsStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

export type NotificationType =
  | "weak_password"
  | "reused_password"
  | "old_password"
  | "low_health"
  | "empty_vault";

export type NotificationSeverity = "high" | "medium" | "info";

export interface NotificationAction {
  type: "edit_vault" | "open_generator" | "open_add_password";
  vaultId?: string;
  label: string;
}

export interface AppNotification {
  id: string;
  issueKey: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  reminderCount: number;
  action: NotificationAction;
}

interface StoredNotificationData {
  notifications: AppNotification[];
  /** Tracks last reminder timestamp per issueKey so unresolved issues remind again over time */
  lastRemindedAt: Record<string, number>;
  reminderCounts: Record<string, number>;
}

interface NotificationsState {
  notifications: AppNotification[];
  isLoading: boolean;
  currentUserId: string | null;
  hydrateForUser: (userId: string) => Promise<void>;
  syncSecurityNotifications: (userId: string) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  reset: () => void;
}

const STORAGE_KEY_PREFIX = "nuvault:notifications:v1:";

// Follow-up reminder intervals when the user hasn't resolved the security issue yet
const HIGH_PRIORITY_REMINDER_MS = 24 * 60 * 60 * 1000; // 24 hours for weak / reused keys
const MEDIUM_PRIORITY_REMINDER_MS = 3 * 24 * 60 * 60 * 1000; // 3 days for old keys / low health
const PASSWORD_AGE_THRESHOLD_DAYS = 90;

const getStorageKey = (userId: string) => `${STORAGE_KEY_PREFIX}${userId}`;

const readStoredData = async (
  userId: string,
): Promise<StoredNotificationData> => {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey(userId));
    if (!raw) {
      return { notifications: [], lastRemindedAt: {}, reminderCounts: {} };
    }
    const parsed = JSON.parse(raw) as Partial<StoredNotificationData>;
    return {
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : [],
      lastRemindedAt: parsed.lastRemindedAt || {},
      reminderCounts: parsed.reminderCounts || {},
    };
  } catch {
    return { notifications: [], lastRemindedAt: {}, reminderCounts: {} };
  }
};

const writeStoredData = async (
  userId: string,
  data: StoredNotificationData,
): Promise<void> => {
  try {
    await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(data));
  } catch (error) {
    console.warn("Failed to persist notifications:", error);
  }
};

const safeDecrypt = (encrypted: string): string => {
  if (!encrypted) return "";
  try {
    if (!EncryptionService.isMasterKeySet()) {
      EncryptionService.setTempMasterKey();
    }
    return EncryptionService.decryptPassword(encrypted);
  } catch {
    return encrypted;
  }
};

interface DetectedIssue {
  issueKey: string;
  type: NotificationType;
  severity: NotificationSeverity;
  reminderIntervalMs: number;
  buildCopy: (reminderCount: number) => { title: string; message: string };
  action: NotificationAction;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  notifications: [],
  isLoading: false,
  currentUserId: null,

  hydrateForUser: async (userId: string) => {
    const stored = await readStoredData(userId);
    set({
      notifications: stored.notifications,
      currentUserId: userId,
    });
  },

  syncSecurityNotifications: async (userId: string) => {
    if (!userId) return;
    set({ isLoading: true, currentUserId: userId });

    try {
      const [stored, summary] = await Promise.all([
        readStoredData(userId),
        getUserSecurityStatus(userId),
      ]);

      const now = Date.now();
      const detectedIssues: DetectedIssue[] = [];

      if (summary.totalVaults === 0) {
        detectedIssues.push({
          issueKey: "empty_vault",
          type: "empty_vault",
          severity: "info",
          reminderIntervalMs: MEDIUM_PRIORITY_REMINDER_MS,
          buildCopy: (count) =>
            count > 1
              ? {
                  title: "Your vault is still empty",
                  message:
                    "Start securing your accounts by saving your first key in Nuvault.",
                }
              : {
                  title: "Add your first key",
                  message:
                    "Keep all your logins encrypted and easy to reach by adding your first password.",
                },
          action: {
            type: "open_add_password",
            label: "Add first key",
          },
        });
      } else {
        // Build password frequency map to identify reused entries
        const plainByVaultId = new Map<string, string>();
        const servicesByPassword = new Map<string, string[]>();

        for (const v of summary.vaults as any[]) {
          const plain = safeDecrypt(v.encrypted_password || "");
          plainByVaultId.set(v.id, plain);
          if (plain) {
            const list = servicesByPassword.get(plain) || [];
            list.push(v.service_name || "Saved key");
            servicesByPassword.set(plain, list);
          }
        }

        for (const v of summary.vaults as any[]) {
          const serviceName: string = v.service_name || "this account";
          const isWeak =
            v.strength === "Very Weak" ||
            v.strength === "Weak" ||
            (typeof v.strength_score === "number" && v.strength_score < 50);

          if (isWeak) {
            detectedIssues.push({
              issueKey: `weak:${v.id}`,
              type: "weak_password",
              severity: "high",
              reminderIntervalMs: HIGH_PRIORITY_REMINDER_MS,
              buildCopy: (count) =>
                count > 1
                  ? {
                      title: `Reminder: ${serviceName} is still weak`,
                      message: `You haven't updated your ${serviceName} key yet. Replace it now to keep your account safe.`,
                    }
                  : {
                      title: `Weak key on ${serviceName}`,
                      message: `Your ${serviceName} password is easy to guess. Update it now with a stronger key.`,
                    },
              action: {
                type: "edit_vault",
                vaultId: v.id,
                label: "Update key",
              },
            });
          }

          const { alertReusedPasswords } = useSettingsStore.getState();
          const plain = plainByVaultId.get(v.id) || "";
          const sharedWith = (servicesByPassword.get(plain) || []).filter(
            (name) => name !== serviceName,
          );
          if (alertReusedPasswords && plain && sharedWith.length > 0) {
            const otherLabel =
              sharedWith.length === 1
                ? sharedWith[0]
                : `${sharedWith[0]} +${sharedWith.length - 1} more`;

            detectedIssues.push({
              issueKey: `reused:${v.id}`,
              type: "reused_password",
              severity: "high",
              reminderIntervalMs: HIGH_PRIORITY_REMINDER_MS,
              buildCopy: (count) =>
                count > 1
                  ? {
                      title: `Reminder: ${serviceName} still shares a key`,
                      message: `${serviceName} is still using the same password as ${otherLabel}. Give it a unique key.`,
                    }
                  : {
                      title: `Reused password on ${serviceName}`,
                      message: `${serviceName} shares its password with ${otherLabel}. Using unique keys prevents chain breaches.`,
                    },
              action: {
                type: "edit_vault",
                vaultId: v.id,
                label: "Change password",
              },
            });
          }

          // Check password age (> 90 days since last update/creation)
          const timestampStr: string | undefined = v.updated_at || v.created_at;
          if (timestampStr && !isWeak) {
            const ageDays = Math.floor(
              (now - new Date(timestampStr).getTime()) / (1000 * 60 * 60 * 24),
            );
            if (ageDays >= PASSWORD_AGE_THRESHOLD_DAYS) {
              detectedIssues.push({
                issueKey: `old:${v.id}`,
                type: "old_password",
                severity: "medium",
                reminderIntervalMs: MEDIUM_PRIORITY_REMINDER_MS,
                buildCopy: (count) =>
                  count > 1
                    ? {
                        title: `Reminder: rotate your ${serviceName} key`,
                        message: `This password is ${ageDays} days old. Refreshing it periodically keeps your vault resilient.`,
                      }
                    : {
                        title: `Time to refresh ${serviceName}`,
                        message: `You haven't updated your ${serviceName} key in ${ageDays} days. Consider rotating it.`,
                      },
                action: {
                  type: "edit_vault",
                  vaultId: v.id,
                  label: "Rotate key",
                },
              });
            }
          }
        }

        // Overall health summary reminder if average score < 60
        if (summary.securityStatus < 60 && summary.attentionCount > 0) {
          detectedIssues.push({
            issueKey: "low_health",
            type: "low_health",
            severity: "medium",
            reminderIntervalMs: MEDIUM_PRIORITY_REMINDER_MS,
            buildCopy: (count) =>
              count > 1
                ? {
                    title: `Vault health is still at ${summary.securityStatus}%`,
                    message: `${summary.attentionCount} ${
                      summary.attentionCount === 1 ? "key still needs" : "keys still need"
                    } attention. Use the generator to strengthen them quickly.`,
                  }
                : {
                    title: `Boost your vault health (${summary.securityStatus}%)`,
                    message: `${summary.attentionCount} ${
                      summary.attentionCount === 1 ? "key needs" : "keys need"
                    } an update. Try generating a strong replacement.`,
                  },
            action: {
              type: "open_generator",
              label: "Open generator",
            },
          });
        }
      }

      const activeIssueKeys = new Set(detectedIssues.map((i) => i.issueKey));
      const existingByKey = new Map<string, AppNotification>();
      for (const notif of stored.notifications) {
        // Keep only notifications for issues that are still unresolved
        if (activeIssueKeys.has(notif.issueKey)) {
          existingByKey.set(notif.issueKey, notif);
        }
      }

      // Clean up tracking maps for issues the user has resolved
      const nextLastRemindedAt: Record<string, number> = {};
      const nextReminderCounts: Record<string, number> = {};
      for (const key of activeIssueKeys) {
        if (stored.lastRemindedAt[key]) {
          nextLastRemindedAt[key] = stored.lastRemindedAt[key];
        }
        if (stored.reminderCounts[key]) {
          nextReminderCounts[key] = stored.reminderCounts[key];
        }
      }

      const nextNotifications: AppNotification[] = [];

      for (const issue of detectedIssues) {
        const existing = existingByKey.get(issue.issueKey);
        const lastReminded = nextLastRemindedAt[issue.issueKey] || 0;
        const prevCount = nextReminderCounts[issue.issueKey] || 0;
        const isDueForFollowUp =
          lastReminded > 0 && now - lastReminded >= issue.reminderIntervalMs;

        if (!existing) {
          // Brand new issue or previously dismissed/read issue now due for a follow-up reminder
          if (lastReminded === 0 || isDueForFollowUp) {
            const nextCount = prevCount + 1;
            const copy = issue.buildCopy(nextCount);
            nextLastRemindedAt[issue.issueKey] = now;
            nextReminderCounts[issue.issueKey] = nextCount;
            nextNotifications.push({
              id: `${issue.issueKey}:${now}`,
              issueKey: issue.issueKey,
              type: issue.type,
              severity: issue.severity,
              title: copy.title,
              message: copy.message,
              createdAt: new Date(now).toISOString(),
              read: false,
              reminderCount: nextCount,
              action: issue.action,
            });
          }
        } else if (existing.read && isDueForFollowUp) {
          // User marked it read earlier, never fixed the underlying issue, and reminder interval elapsed -> send a new unread reminder!
          const nextCount = Math.max(existing.reminderCount, prevCount) + 1;
          const copy = issue.buildCopy(nextCount);
          nextLastRemindedAt[issue.issueKey] = now;
          nextReminderCounts[issue.issueKey] = nextCount;
          nextNotifications.push({
            id: `${issue.issueKey}:${now}`,
            issueKey: issue.issueKey,
            type: issue.type,
            severity: issue.severity,
            title: copy.title,
            message: copy.message,
            createdAt: new Date(now).toISOString(),
            read: false,
            reminderCount: nextCount,
            action: issue.action,
          });
        } else {
          // Keep existing notification state (updating action label/copy if needed while preserving read/timestamp)
          const copy = issue.buildCopy(existing.reminderCount);
          nextNotifications.push({
            ...existing,
            title: copy.title,
            message: copy.message,
            action: issue.action,
          });
        }
      }

      // Sort: unread first, then highest severity, then newest
      const severityRank: Record<NotificationSeverity, number> = {
        high: 0,
        medium: 1,
        info: 2,
      };
      nextNotifications.sort((a, b) => {
        if (a.read !== b.read) return a.read ? 1 : -1;
        if (severityRank[a.severity] !== severityRank[b.severity]) {
          return severityRank[a.severity] - severityRank[b.severity];
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });

      await writeStoredData(userId, {
        notifications: nextNotifications,
        lastRemindedAt: nextLastRemindedAt,
        reminderCounts: nextReminderCounts,
      });

      set({
        notifications: nextNotifications,
        isLoading: false,
        currentUserId: userId,
      });
    } catch (error) {
      console.warn("Failed to sync security notifications:", error);
      set({ isLoading: false });
    }
  },

  markAsRead: async (id: string) => {
    const { notifications, currentUserId } = get();
    const updated = notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n,
    );
    set({ notifications: updated });

    if (currentUserId) {
      const stored = await readStoredData(currentUserId);
      await writeStoredData(currentUserId, {
        ...stored,
        notifications: updated,
      });
    }
  },

  markAllAsRead: async () => {
    const { notifications, currentUserId } = get();
    const updated = notifications.map((n) => ({ ...n, read: true }));
    set({ notifications: updated });

    if (currentUserId) {
      const stored = await readStoredData(currentUserId);
      await writeStoredData(currentUserId, {
        ...stored,
        notifications: updated,
      });
    }
  },

  dismissNotification: async (id: string) => {
    const { notifications, currentUserId } = get();
    const updated = notifications.filter((n) => n.id !== id);
    set({ notifications: updated });

    if (currentUserId) {
      const stored = await readStoredData(currentUserId);
      await writeStoredData(currentUserId, {
        ...stored,
        notifications: updated,
      });
    }
  },

  reset: () => set({ notifications: [], isLoading: false, currentUserId: null }),
}));
