import { theme } from '@/constants/theme';
import React, { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { Circle, G, Svg } from 'react-native-svg';

const DEFAULT_SIZE = 108;
const DEFAULT_STROKE_WIDTH = 10;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ScoreBarProps {
  score?: number;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}

const ScoreBar: React.FC<ScoreBarProps> = ({
  score = 0,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE_WIDTH,
  children,
}) => {
  const clampedScore = Math.max(0, Math.min(100, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const [progress] = useState(() => new Animated.Value(0));
  const [displayedScore, setDisplayedScore] = useState<number>(Math.round(clampedScore));

  useEffect(() => {
    const listenerId = progress.addListener(({ value }) => {
      setDisplayedScore(Math.round(value));
    });

    Animated.timing(progress, {
      toValue: clampedScore,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => {
      progress.removeListener(listenerId);
    };
  }, [clampedScore, progress]);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <G rotation="-90" originX={size / 2} originY={size / 2}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#4A4A4A"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={theme.colors.primary}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </G>
      </Svg>

      <View className="absolute items-center justify-center">
        {children ?? (
          <Text className="text-[30px] font-bold text-white">
            {displayedScore}
          </Text>
        )}
      </View>
    </View>
  );
};

export default ScoreBar;
