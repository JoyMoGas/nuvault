import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  Text,
  View,
} from "react-native";

interface FilterSwitchProps<T extends string> {
  options: readonly T[];
  selected: T;
  onSelect: (value: T) => void;
}

const CONTAINER_PADDING = 4;

export default function FilterSwitch<T extends string>({
  options,
  selected,
  onSelect,
}: FilterSwitchProps<T>) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [translateX] = useState(() => new Animated.Value(0));
  const hasInitializedRef = useRef(false);

  const activeIndex = Math.max(0, options.indexOf(selected));
  const segmentWidth =
    containerWidth > CONTAINER_PADDING * 2
      ? (containerWidth - CONTAINER_PADDING * 2) / options.length
      : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;

    const targetX = activeIndex * segmentWidth;

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      translateX.setValue(targetX);
      return;
    }

    Animated.spring(translateX, {
      toValue: targetX,
      damping: 22,
      stiffness: 240,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, segmentWidth, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth !== containerWidth) {
      setContainerWidth(nextWidth);
    }
  };

  const handlePress = (option: T) => {
    if (option === selected) return;
    Haptics.selectionAsync().catch(() => {});
    onSelect(option);
  };

  return (
    <View
      onLayout={handleLayout}
      className="relative my-2 h-[48px] w-full flex-row items-center overflow-hidden rounded-full bg-[#F1F1F1] p-1"
      style={{ borderRadius: 24, backgroundColor: "#F1F1F1" }}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: CONTAINER_PADDING,
            bottom: CONTAINER_PADDING,
            left: CONTAINER_PADDING,
            width: segmentWidth,
            borderRadius: 20,
            backgroundColor: "#262626",
            transform: [{ translateX }],
            elevation: 2,
            shadowColor: "#000",
            shadowOpacity: 0.12,
            shadowRadius: 4,
            shadowOffset: { width: 0, height: 1 },
          }}
        />
      )}

      {options.map((option) => {
        const isSelected = option === selected;
        return (
          <Pressable
            key={option}
            onPress={() => handlePress(option)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            className="z-10 h-full flex-1 items-center justify-center rounded-full"
          >
            <Text
              className={`text-[15px] ${
                isSelected
                  ? "font-semibold text-white"
                  : "font-medium text-neutral-500"
              }`}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
