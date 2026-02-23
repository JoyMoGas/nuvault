import { useEffect } from 'react';
import { useRouter, useSegments } from 'expo-router';
import { useAuth } from '@/contexts/authContext';
import * as SplashScreen from 'expo-splash-screen';

export const useProtectedRoute = () => {
  const { user, authInitialized } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Si la comprobación inicial de Supabase no ha terminado, no hacemos nada.
    if (!authInitialized) {
      return;
    }

    const inAppGroup = segments[0] === '(main)';

    // Usamos un bloque if/else para cubrir todos los casos.
    if (user) {
      // Si el usuario está logueado...
      if (!inAppGroup) {
        // ... y no está en el grupo principal de la app, lo redirigimos a home.
        router.replace('/(main)/home');
      }
    } else {
      // Si el usuario NO está logueado...
      if (inAppGroup) {
        // ... pero está intentando acceder a una ruta protegida, lo sacamos.
        router.replace('/welcome');
      }
    }
    
    // Ocultamos la pantalla de carga solo después de que toda la lógica ha sido evaluada.
    SplashScreen.hideAsync();

  }, [user, authInitialized, segments, router]);
};