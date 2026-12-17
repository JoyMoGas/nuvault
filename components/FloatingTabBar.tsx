import Icon from '@/assets/icons/icons';
import { theme } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';

type FloatingTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

export default function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: FloatingTabBarProps) {
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (isKeyboardVisible) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-5 right-5"
      style={{ bottom: Math.max(insets.bottom, 14) }}
    >
      <View
        className="flex-row items-center justify-around overflow-visible rounded-full border border-white/10 bg-[#2E2E2E] px-3 py-2 shadow-xl"
        style={{ elevation: 12 }}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const isAddTab = route.name === 'addPassword';
          const iconColor = isFocused ? theme.colors.primary : '#9CA3AF';

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              onLongPress={onLongPress}
              className={`flex-1 items-center justify-center rounded-full py-1.5 active:opacity-75 ${
                isFocused && !isAddTab ? 'bg-white/10' : ''
              }`}
            >
              {isAddTab ? (
                <View
                  className={`-my-4 h-16 w-16 items-center justify-center rounded-full border-4 border-[#2E2E2E] bg-primary shadow-lg ${
                    isFocused ? 'scale-105' : ''
                  }`}
                  style={{ elevation: 8 }}
                >
                  <Icon name="add" size={22} color={theme.colors.dark} />
                </View>
              ) : (
                <>
                  {route.name === 'home' ? (
                    <Icon name="security" size={16} color={iconColor} />
                  ) : (
                    <Ionicons
                      name={isFocused ? 'key' : 'key-outline'}
                      size={16}
                      color={iconColor}
                    />
                  )}
                  <Text
                    className={`mt-1 text-[11px] font-semibold ${
                      isFocused ? 'text-primary' : 'text-neutral-400'
                    }`}
                  >
                    {label}
                  </Text>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
