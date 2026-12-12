import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getFirebaseAuth } from "../lib/firebase";
import { getRoleClaims } from "../services/auth";
import type { UserRole } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  role: UserRole | null;
  isAdmin: boolean;
  canManageContent: boolean;
  canManageTickets: boolean;
  refreshClaims: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  role: null,
  isAdmin: false,
  canManageContent: false,
  canManageTickets: false,
  refreshClaims: async () => undefined
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const claims = await getRoleClaims();
          setRole(claims.admin ? (claims.role ?? "administrator") : null);
        } catch {
          setRole(null);
        }
      } else {
        setRole(null);
      }
      setLoading(false);
    });
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const ownerOrAdmin = role === "owner" || role === "administrator";
    return {
      user,
      loading,
      role,
      isAdmin: ownerOrAdmin,
      canManageContent: ownerOrAdmin || role === "content",
      canManageTickets: ownerOrAdmin || role === "support",
      refreshClaims: async () => {
        if (!user) return;
        const claims = await getRoleClaims();
        setRole(claims.admin ? (claims.role ?? "administrator") : null);
      }
    };
  }, [user, loading, role]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
