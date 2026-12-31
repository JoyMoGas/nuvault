import { Skeleton } from "@/components/Skeleton";
import { useAuth } from "@/contexts/authContext";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, Text } from "react-native";

interface SettingsButtonProps {
  username?: string;
  loading?: boolean;
}

const SettingsButton: React.FC<SettingsButtonProps> = ({
  username,
  loading = false,
}) => {
  const router = useRouter();
  const { user } = useAuth();

  if (loading) {
    return <Skeleton width={44} height={44} borderRadius={22} />;
  }

  const displayName =
    user?.user_metadata?.full_name ||
    user?.full_name ||
    username ||
    user?.username ||
    user?.email ||
    "U";
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";

  const handlePress = () => {
    Haptics.selectionAsync().catch(() => {});
    router.push("/profile");
  };

  return (
    <Pressable
      onPress={handlePress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Open profile"
      className="h-11 w-11 items-center justify-center rounded-full bg-primary active:opacity-80"
    >
      <Text className="text-[17px] font-bold text-[#1E1E1E]">{initial}</Text>
    </Pressable>
  );
};

export default SettingsButton;
