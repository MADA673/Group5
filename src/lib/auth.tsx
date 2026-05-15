import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "nurse" | "doctor" | "admin" | "patient";

interface AuthState {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string, role?: AppRole) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthCtx = createContext<AuthState | null>(null);

const SESSION_TIMEOUT_MS = 60 * 60 * 1000; // 60 minutes per spec

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        // defer to avoid deadlock
        setTimeout(() => loadRole(s.user.id), 0);
        localStorage.setItem("mcj_login_at", String(Date.now()));
      } else {
        setRole(null);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        // 60-min hard session expiry
        const loginAt = Number(localStorage.getItem("mcj_login_at") || "0");
        if (loginAt && Date.now() - loginAt > SESSION_TIMEOUT_MS) {
          supabase.auth.signOut();
        } else {
          loadRole(data.session.user.id);
        }
      }
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function loadRole(uid: string) {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .order("role")
      .limit(1)
      .maybeSingle();
    setRole((data?.role as AppRole) ?? "nurse");
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    localStorage.setItem("mcj_login_at", String(Date.now()));
  }

  async function signUp(email: string, password: string, fullName: string, role: AppRole = "nurse") {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/app`,
        data: { full_name: fullName, role },
      },
    });
    if (error) throw error;
  }

  async function signOut() {
    localStorage.removeItem("mcj_login_at");
    await supabase.auth.signOut();
  }

  return (
    <AuthCtx.Provider value={{ user, session, role, loading, signIn, signUp, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
