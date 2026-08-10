import { createContext, useContext, useState } from "react";
import { apiFetch, saveAccessToken, clearAccessToken, getAccessToken, refreshAccessToken } from "../api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => getAccessToken() || null);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("userInfo");
    return saved ? JSON.parse(saved) : null;
  });

  const saveAuth = (accessToken, userData) => {
    saveAccessToken(accessToken);
    setToken(accessToken);
    setUser(userData);
    localStorage.setItem("userInfo", JSON.stringify(userData));
  };

  const clearAuth = () => {
    clearAccessToken();
    setToken(null);
    setUser(null);
  };

  const refreshToken = async () => {
    try {
      const newToken = await refreshAccessToken();
      setToken(newToken);
      return newToken;
    } catch (e) {
      clearAuth();
      throw e;
    }
  };

  const login = async (email, password, type) => {
    if (user || token) {
      await logout();
    }

    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, type }),
    });

    const userData = { id: data.id, name: data.name, role: type };
    saveAuth(data.accessToken, userData);
    return userData;
  };

  const register = async (name, email, password, phone, type) => {
    if (user || token) {
      await logout();
    }

    const data = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, phone, type }),
    });

    const userData = { id: data.id, name: data.name, role: type };
    saveAuth(data.accessToken, userData);
    return userData;
  };

  const logout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch (e) {
      console.error(e);
    } finally {
      clearAuth();
    }
  };

  return (
    <AuthContext.Provider value={{ token, user, login, register, logout, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
