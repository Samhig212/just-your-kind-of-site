import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  clearCustomerSession,
  getCustomerSession,
  saveCustomer,
  saveCustomerSession,
} from "@/lib/cart";

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  userEmail: string | null;
  userName: string | null;
  userPhone: string | null;
  userAddress: string | null;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [fallbackEmail, setFallbackEmail] = useState<string | null>(null);
  const [fallbackName, setFallbackName] = useState<string | null>(null);

  const syncLocalFromUser = useCallback((u: User | null) => {
    if (!u) return;
    const meta = (u.user_metadata ?? {}) as Record<string, string | undefined>;
    const email = u.email ?? "";
    const name = meta.full_name || meta.name || email.split("@")[0] || "Cliente";
    const phone = meta.phone || meta.whatsapp || "";
    const address = meta.address || meta.endereco || "";

    saveCustomerSession({
      email,
      name,
      phone,
    });
    if (name || phone || address) {
      saveCustomer({
        name,
        phone,
        address,
      });
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const activeSession = data.session ?? null;
      setSession(activeSession);
      setUser(activeSession?.user ?? null);

      if (activeSession?.user) {
        syncLocalFromUser(activeSession.user);
        setFallbackEmail(null);
        setFallbackName(null);
      } else {
        const local = getCustomerSession();
        setFallbackEmail(local?.email ?? null);
        setFallbackName(local?.name ?? null);
      }
    } catch {
      const local = getCustomerSession();
      setFallbackEmail(local?.email ?? null);
      setFallbackName(local?.name ?? null);
    } finally {
      setLoading(false);
    }
  }, [syncLocalFromUser]);

  useEffect(() => {
    void refreshSession();

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        syncLocalFromUser(nextSession.user);
        setFallbackEmail(null);
        setFallbackName(null);
      } else {
        const local = getCustomerSession();
        setFallbackEmail(local?.email ?? null);
        setFallbackName(local?.name ?? null);
      }
      setLoading(false);
    });

    const handleStorage = () => {
      const local = getCustomerSession();
      setFallbackEmail(local?.email ?? null);
      setFallbackName(local?.name ?? null);
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("storage", handleStorage);
    };
  }, [refreshSession, syncLocalFromUser]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignora erro se não houver sessão remota
    }
    clearCustomerSession();
    setSession(null);
    setUser(null);
    setFallbackEmail(null);
    setFallbackName(null);
  }, []);

  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>;
  const userEmail = user?.email ?? fallbackEmail;
  const userName = meta.full_name || meta.name || fallbackName || (userEmail ? userEmail.split("@")[0] : null);
  const userPhone = meta.phone || meta.whatsapp || null;
  const userAddress = meta.address || meta.endereco || null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        userEmail,
        userName,
        userPhone,
        userAddress,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de <AuthProvider>");
  }
  return ctx;
}
