import { supabase } from "@/app/supabase";
import { getUserData } from "@/services/userService";
import { Session, User } from "@supabase/supabase-js";
import React, { createContext, ReactNode, useContext, useEffect, useState } from "react";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  authInitialized: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);

  // Efecto para la sesión inicial y cambios de autenticación
  useEffect(() => {
    // Obtenemos la sesión inicial para saber si el usuario ya estaba logueado
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        // Si hay sesión, obtenemos los datos del perfil (username) y los unimos
        const res = await getUserData(session.user.id);
        const fullUser = { ...session.user, ...(res.success ? res.data : {}) };
        setUser(fullUser);
      }
      setAuthInitialized(true); // Marcamos como inicializado
    });

    // Luego, escuchamos los cambios futuros (SIGNED_IN, SIGNED_OUT)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        if (session?.user) {
          const res = await getUserData(session.user.id);
          const fullUser = { ...session.user, ...(res.success ? res.data : {}) };
          setUser(fullUser);
        } else {
          setUser(null);
        }
      }
    );

    // Limpiamos el listener cuando el componente se desmonta
    return () => {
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

  const logout = async () => {
    await supabase.auth.signOut();
  };
  
  const value = { 
    user, 
    session, 
    authInitialized,
    logout 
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