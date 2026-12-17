import { useAuth } from '@/contexts/authContext';
import { useAuthStore } from '@/store/authStore';
import { useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

export const useProtectedRoute = (): boolean => {
  const { user, authInitialized } = useAuth();
  const isRecoveringPassword = useAuthStore((state) => state.isRecoveringPassword);
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  const isNavigationReady = Boolean(rootNavigationState?.key);
  const firstSegment = segments[0] as string | undefined;
  const isOnIndex = !firstSegment || firstSegment === 'index';
  const inAppGroup = firstSegment === '(main)';
  const isResetPassword = firstSegment === 'resetPassword';

  useEffect(() => {
    if (!authInitialized || !isNavigationReady) {
      return;
    }

    if (isRecoveringPassword) {
      if (!isResetPassword) {
        router.replace('/resetPassword');
      }
      return;
    }

    if (user) {
      if (!inAppGroup) {
        router.replace('/(main)/(tabs)/home');
      }
    } else if (inAppGroup || isOnIndex) {
      router.replace('/welcome');
    }
  }, [
    user,
    authInitialized,
    isNavigationReady,
    isRecoveringPassword,
    inAppGroup,
    isOnIndex,
    isResetPassword,
    router,
  ]);

  const isRouteResolved =
    authInitialized &&
    isNavigationReady &&
    !isOnIndex &&
    (isRecoveringPassword ? isResetPassword : user ? inAppGroup : !inAppGroup);

  return isRouteResolved;
};
