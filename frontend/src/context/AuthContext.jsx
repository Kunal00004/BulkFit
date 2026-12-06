import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authApi, userApi } from "../api/services";
import { clearCache } from "../utils/cache";

const AuthContext = createContext(null);

function getStoredUser() {
  try {
    const stored = localStorage.getItem("bulkfit_user");
    return stored ? JSON.parse(stored) : null;
  } catch {
    localStorage.removeItem("bulkfit_user");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem("bulkfit_token"));
  const [isLoading] = useState(false);

  const persistSession = (authResponse) => {
    const { token: newToken, user: newUser } = authResponse;
    localStorage.setItem("bulkfit_token", newToken);
    localStorage.setItem("bulkfit_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = useCallback(() => {
    localStorage.removeItem("bulkfit_token");
    localStorage.removeItem("bulkfit_user");
    clearCache();
    setToken(null);
    setUser(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    persistSession(data);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await authApi.register(payload);
    persistSession(data);
    return data;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await userApi.getMe();
      setUser(data);
      localStorage.setItem("bulkfit_user", JSON.stringify(data));
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
      } else {
        console.warn("Could not refresh profile (network/server busy):", err.message);
      }
    }
  }, [logout]);

  useEffect(() => {
    if (token) {
      refreshUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: !!token,
    isLoading,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}