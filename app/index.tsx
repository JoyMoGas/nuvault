import { theme } from '@/constants/theme';
import { useAuth } from '@/contexts/authContext';
import { useAuthStore } from '@/store/authStore';
import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

const Index = () => {
  const { user, authInitialized } = useAuth();
  const isRecoveringPassword = useAuthStore((state) => state.isRecoveringPassword);

  if (!authInitialized) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.dark }} />;
  }

  if (isRecoveringPassword) {
    return <Redirect href="/resetPassword" />;
  }

  if (user) {
    return <Redirect href="/(main)/(tabs)/home" />;
  }

  return <Redirect href="/welcome" />;
};

export default Index;
