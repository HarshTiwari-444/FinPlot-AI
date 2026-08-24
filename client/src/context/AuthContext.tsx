import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, tokenStore, setUnauthorizedHandler } from "../lib/api";
import type { UserDTO } from "../types";

interface AuthContextValue {
  user: UserDTO | null;
  aiEnabled: boolean;
  loading: boolean; // initial bootstrap
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => void;
  setUser: (user: UserDTO) => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<UserDTO | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUserState(null);
  }, []);

  // Any 401 from the API tears down the local session.
  useEffect(() => {
    setUnauthorizedHandler(() => clearSession());
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Bootstrap: if a token exists, resolve the current user.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!tokenStore.get()) {
        setLoading(false);
        return;
      }
      try {
        const { user: me, aiEnabled: ai } = await api.auth.me();
        if (!cancelled) {
          setUserState(me);
          setAiEnabled(ai);
        }
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const applyAuth = useCallback((res: { token: string; user: UserDTO }) => {
    tokenStore.set(res.token);
    setUserState(res.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.auth.login({ email, password });
      applyAuth(res);
    },
    [applyAuth],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.auth.register({ name, email, password });
      applyAuth(res);
    },
    [applyAuth],
  );

  const loginDemo = useCallback(async () => {
    const res = await api.auth.demo();
    applyAuth(res);
  }, [applyAuth]);

  const logout = useCallback(() => {
    // Fire-and-forget server call; the client session is authoritative.
    void api.auth.logout().catch(() => undefined);
    clearSession();
  }, [clearSession]);

  const refresh = useCallback(async () => {
    const { user: me, aiEnabled: ai } = await api.auth.me();
    setUserState(me);
    setAiEnabled(ai);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      aiEnabled,
      loading,
      isAuthenticated: !!user,
      login,
      register,
      loginDemo,
      logout,
      setUser: setUserState,
      refresh,
    }),
    [user, aiEnabled, loading, login, register, loginDemo, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
