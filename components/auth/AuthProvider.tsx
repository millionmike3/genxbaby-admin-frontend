"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type AdminUser = {
  id: number;
  email?: string;
  username?: string | null;
  phone?: string | null;
  role: "ADMIN" | "OWNER";
  status?: string;
  createdAt?: string;
  lastLoginAt?: string | null;
};

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  accessToken: string | null;
  user: AdminUser | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

type AuthResponse = {
  accessToken?: string;
  role?: string;
  user?: AdminUser;
  error?: string;
  message?: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Share one refresh request across React Strict Mode effect replays.
let refreshRequest: Promise<AuthResponse> | null = null;

function refreshSession(): Promise<AuthResponse> {
  if (!refreshRequest) {
    refreshRequest = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Session refresh failed");
        }
        return data as AuthResponse;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
}

async function fetchCurrentUser(token: string): Promise<AdminUser> {
  const response = await fetch("/api/auth/me", {
    method: "GET",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Unable to validate your account");
  }

  const user = data.user as AdminUser | undefined;

  if (
    !user ||
    typeof user.id !== "number" ||
    !["ADMIN", "OWNER"].includes(String(user.role).toUpperCase())
  ) {
    throw new Error("This account is not authorized for the admin control center");
  }

  return {
    ...user,
    role: user.role.toUpperCase() as AdminUser["role"],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const login = useCallback(async (email: string, password: string) => {
    setStatus("loading");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, password }),
        cache: "no-store",
      });

      const data = (await response.json().catch(() => ({}))) as AuthResponse;

      if (!response.ok || !data.accessToken) {
        throw new Error(data.error || data.message || "Login failed");
      }

      const currentUser = await fetchCurrentUser(data.accessToken);

      setAccessToken(data.accessToken);
      setUser(currentUser);
      setStatus("authenticated");
    } catch (error) {
      setAccessToken(null);
      setUser(null);
      setStatus("unauthenticated");
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    // Clear the browser session even if the upstream logout request fails.
    setAccessToken(null);
    setUser(null);
    setStatus("unauthenticated");

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
    } catch {
      // Local in-memory session is already cleared.
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const data = await refreshSession();

        if (!data.accessToken) {
          throw new Error("No access token returned");
        }

        const currentUser = await fetchCurrentUser(data.accessToken);

        if (active) {
          setAccessToken(data.accessToken);
          setUser(currentUser);
          setStatus("authenticated");
        }
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
          setStatus("unauthenticated");
        }
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({ accessToken, user, status, login, logout }),
    [accessToken, user, status, login, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
