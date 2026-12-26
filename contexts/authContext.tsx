import { supabase } from "@/app/supabase";
import { getUserData } from "@/services/userService";
import { Session, User } from "@supabase/supabase-js";
import React, { createContext, ReactNode, useContext, useEffect, useState } from "react";

interface AuthContextType {
  user: (User & { username?: string; full_name?: string }) | null;
  session: Session | null;
  authInitialized: boolean;
  setUserData: (data: Record<string, any>) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_SESSION_TIMEOUT_MS = 5000;
const PROFILE_FETCH_TIMEOUT_MS = 2500;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Operation timed out after ${ms}ms`));
    }, ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);

  // Efecto para la sesión inicial y cambios de autenticación
  useEffect(() => {
    let isMounted = true;

    const enrichUserProfile = async (baseUser: User) => {
      try {
        const res = await getUserData(baseUser.id);
        if (isMounted && res.success && res.data) {
          setUser((current) =>
            current?.id === baseUser.id ? { ...current, ...res.data } : current
          );
        }
      } catch (error) {
        console.warn("Error fetching user profile:", error);
      }
    };

    const initializeAuth = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await withTimeout(supabase.auth.getSession(), AUTH_SESSION_TIMEOUT_MS);

        if (!isMounted) return;

        if (error) {
          console.warn("Error getting initial session:", error.message);
          setSession(null);
          setUser(null);
          return;
        }

        setSession(initialSession);

        if (initialSession?.user) {
          setUser(initialSession.user);
          // Esperamos un máximo breve por el perfil para evitar parpadeos sin bloquear el arranque
          await Promise.race([
            enrichUserProfile(initialSession.user),
            new Promise((resolve) => setTimeout(resolve, PROFILE_FETCH_TIMEOUT_MS)),
          ]);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.warn("Auth initialization failed or timed out:", error);
        if (isMounted) {
          setSession(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setAuthInitialized(true);
        }
      }
    };

    initializeAuth();

    // Escuchamos cambios posteriores de autenticación (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, etc.)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!isMounted || event === "INITIAL_SESSION") return;

        try {
          setSession(nextSession);
          if (nextSession?.user) {
            setUser((current) =>
              current?.id === nextSession.user.id
                ? { ...current, ...nextSession.user }
                : nextSession.user
            );
            await enrichUserProfile(nextSession.user);
          } else {
            setUser(null);
          }
        } catch (error) {
          console.warn("Error handling auth state change:", error);
        }
      }
    );

    // Limpiamos el listener cuando el componente se desmonta
    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Efecto para escuchar actualizaciones del perfil del usuario en tiempo real
  useEffect(() => {
    if (!user?.id) return;

    const userChannel = supabase
      .channel(`user-profile:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'users', filter: `userId=eq.${user.id}` },
        (payload: any) => {
          if (payload.new) {
            // Actualiza el objeto de usuario con los nuevos datos del perfil
            setUser(currentUser => currentUser ? { ...currentUser, ...payload.new } : null);
          }
        }
      )
      .subscribe();

    // Limpiamos el canal al desmontar o cuando el usuario cambie
    return () => {
      supabase.removeChannel(userChannel);
    };
  }, [user?.id]);

  const setUserData = (data: Record<string, any>) => {
    setUser((current) =>
      current
        ? {
            ...current,
            ...data,
            user_metadata: {
              ...current.user_metadata,
              ...(data.user_metadata || {}),
            },
          }
        : null,
    );
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const value = {
    user,
    session,
    authInitialized,
    setUserData,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe ser usado dentro de un AuthProvider");
  }
  return context;
};