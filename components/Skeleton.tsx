import React, { useEffect, useState } from "react";
import {
  Animated,
  DimensionValue,
  Easing,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";

interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  variant?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = "100%",
  height = 16,
  borderRadius = 10,
  variant = "light",
  style,
}) => {
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();

    return () => {
      animation.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: variant === "dark" ? "#3A3A3A" : "#E8E8E8",
          opacity,
        },
        style,
      ]}
    />
  );
};

export const SecurityHealthCardSkeleton: React.FC = () => {
  return (
    <View
      className="w-full flex-row items-center rounded-[28px] bg-[#262626] px-6 py-6 shadow-md"
      style={{ elevation: 6 }}
    >
      <Skeleton width={108} height={108} borderRadius={54} variant="dark" />

      <View className="ml-6 flex-1">
        <Skeleton width={92} height={11} borderRadius={6} variant="dark" />
        <Skeleton
          width={126}
          height={26}
          borderRadius={10}
          variant="dark"
          style={{ marginTop: 8 }}
        />

        <View className="mt-4 flex-row justify-between pr-2">
          <View className="gap-1.5">
            <Skeleton width={32} height={11} borderRadius={6} variant="dark" />
            <Skeleton width={24} height={16} borderRadius={6} variant="dark" />
          </View>
          <View className="gap-1.5">
            <Skeleton width={36} height={11} borderRadius={6} variant="dark" />
            <Skeleton width={24} height={16} borderRadius={6} variant="dark" />
          </View>
          <View className="gap-1.5">
            <Skeleton width={44} height={11} borderRadius={6} variant="dark" />
            <Skeleton width={24} height={16} borderRadius={6} variant="dark" />
          </View>
        </View>
      </View>
    </View>
  );
};

export const PasswordCardSkeleton: React.FC = () => {
  return (
    <View
      className="w-full border border-neutral-200 bg-white px-4 py-4"
      style={{ borderRadius: 28 }}
    >
      {/* Top Row */}
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center pr-3">
          <Skeleton width={48} height={48} borderRadius={24} />
          <View className="ml-3.5 flex-1 gap-2">
            <Skeleton width="55%" height={17} borderRadius={8} />
            <Skeleton width="72%" height={13} borderRadius={7} />
          </View>
        </View>
        <View className="flex-row items-center gap-3.5">
          <Skeleton width={22} height={22} borderRadius={11} />
          <Skeleton width={18} height={18} borderRadius={9} />
        </View>
      </View>

      {/* Password Pill */}
      <Skeleton
        width="100%"
        height={46}
        borderRadius={23}
        style={{ marginTop: 14 }}
      />

      {/* Bottom Meta Row */}
      <View className="mt-3.5 flex-row items-center justify-between">
        <Skeleton width={76} height={26} borderRadius={13} />
        <Skeleton width={110} height={13} borderRadius={7} />
      </View>
    </View>
  );
};

export const FormSkeleton: React.FC = () => {
  return (
    <View className="px-5 pt-1">
      {/* Back button */}
      <Skeleton width={40} height={40} borderRadius={20} />

      {/* Header */}
      <Skeleton
        width={160}
        height={34}
        borderRadius={12}
        style={{ marginTop: 20 }}
      />
      <Skeleton
        width="82%"
        height={16}
        borderRadius={8}
        style={{ marginTop: 10 }}
      />

      {/* Input Fields */}
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} className={idx === 0 ? "mt-7" : "mt-5"}>
          <Skeleton width={110} height={14} borderRadius={7} />
          <Skeleton
            width="100%"
            height={52}
            borderRadius={26}
            style={{ marginTop: 8 }}
          />
        </View>
      ))}

      {/* Favorite card */}
      <Skeleton
        width="100%"
        height={68}
        borderRadius={26}
        style={{ marginTop: 24 }}
      />

      {/* Buttons */}
      <Skeleton
        width="100%"
        height={52}
        borderRadius={26}
        style={{ marginTop: 28 }}
      />
      <Skeleton
        width="100%"
        height={52}
        borderRadius={26}
        style={{ marginTop: 12 }}
      />
    </View>
  );
};

export default Skeleton;
