import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi, clearSessionId, getSessionId } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    if (!getSessionId()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await authApi.getMe();
      if (data.authenticated) {
        setUser(data.user);
      } else {
        setUser(null);
        clearSessionId();
      }
    } catch {
      setUser(null);
      clearSessionId();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // /callback page handles its own auth — don't interfere
    if (window.location.pathname === '/callback') {
      setLoading(false);
      return;
    }
    checkAuth();

    const handler = () => { setUser(null); clearSessionId(); };
    window.addEventListener('auth:required', handler);
    return () => window.removeEventListener('auth:required', handler);
  }, [checkAuth]);

  const login = async () => {
    const data = await authApi.getLoginUrl();
    window.location.href = data.authUrl;
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    clearSessionId();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
