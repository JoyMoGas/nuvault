import ScoreBar from '@/components/SecurityScoreBar';
import React from 'react';
import { Text, View } from 'react-native';

interface SecurityHealthCardProps {
  score: number;
  totalKeys: number;
  weakCount: number;
  reusedCount: number;
}

const getHealthLabel = (score: number, totalKeys: number): string => {
  if (totalKeys === 0) return 'No keys';
  if (score < 30) return 'Very Weak';
  if (score < 50) return 'Weak';
  if (score < 70) return 'Medium';
  if (score < 90) return 'Strong';
  return 'Very Strong';
};

export default function SecurityHealthCard({
  score,
  totalKeys,
  weakCount,
  reusedCount,
}: SecurityHealthCardProps) {
  const healthLabel = getHealthLabel(score, totalKeys);

  return (
    <View
      className="w-full flex-row items-center rounded-[28px] bg-[#262626] px-6 py-6 shadow-md"
      style={{ elevation: 6 }}
    >
      <ScoreBar score={score} size={108} strokeWidth={10} />

      <View className="ml-6 flex-1">
        <Text className="text-[11px] font-semibold uppercase tracking-[1.6px] text-neutral-400">
          Overall Health
        </Text>
        <Text className="mt-0.5 text-[24px] font-bold text-white">
          {healthLabel}
        </Text>

        <View className="mt-4 flex-row justify-between pr-2">
          <View>
            <Text className="text-[12px] text-neutral-400">Keys</Text>
            <Text className="mt-0.5 text-[15px] font-bold text-white">
              {totalKeys}
            </Text>
          </View>

          <View>
            <Text className="text-[12px] text-neutral-400">Weak</Text>
            <Text className="mt-0.5 text-[15px] font-bold text-primary">
              {weakCount}
            </Text>
          </View>

          <View>
            <Text className="text-[12px] text-neutral-400">Reused</Text>
            <Text className="mt-0.5 text-[15px] font-bold text-primary">
              {reusedCount}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
