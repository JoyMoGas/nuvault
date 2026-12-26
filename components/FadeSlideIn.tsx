import React, { useEffect, useState } from "react";
import { Animated, Easing, ViewStyle } from "react-native";

interface FadeSlideInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offsetY?: number;
  scaleFrom?: number;
  style?: ViewStyle;
}

export default function FadeSlideIn({
  children,
  delay = 0,
  duration = 360,
  offsetY = -14,
  scaleFrom = 1,
  style,
}: FadeSlideInProps) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(offsetY));
  const [scale] = useState(() => new Animated.Value(scaleFrom));

  useEffect(() => {
    const animations: Animated.CompositeAnimation[] = [
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ];

    if (scaleFrom !== 1) {
      animations.push(
        Animated.timing(scale, {
          toValue: 1,
          duration,
          delay,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      );
    }

    const composite = Animated.parallel(animations);
    composite.start();

    return () => {
      composite.stop();
    };
  }, [delay, duration, opacity, scale, scaleFrom, translateY]);

  const transform =
    scaleFrom !== 1
      ? [{ translateY }, { scale }]
      : [{ translateY }];

  return (
    <Animated.View style={[style, { opacity, transform }]}>
      {children}
    </Animated.View>
  );
}
