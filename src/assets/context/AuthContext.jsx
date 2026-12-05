import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api.js';
import { AuthContext } from './authContextValue.js';

const TOKEN_KEY = 'totime-auth-token';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(sessionStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    // Remove credentials created by the former browser-only demo login.
    localStorage.removeItem('totime-auth-accounts');
    localStorage.removeItem('totime-auth-account');
    sessionStorage.removeItem('totime-auth-session');
  }, []);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem('totime-auth-session');
    setToken(null);
    setUser(null);
  }, []);

  const fetchCurrentUser = useCallback(async (accessToken) => {
    const result = await apiRequest('/auth/me', { token: accessToken });
    if (!result.user) throw new Error('The server returned an invalid user profile.');
    setUser(result.user);
    localStorage.setItem('totime-profile', JSON.stringify({ name: result.user.name, email: result.user.email, phone: result.user.phone || '' }));
    return result.user;
  }, []);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const result = await apiRequest('/auth/me', { token });
        if (active && result.user) {
          setUser(result.user);
          localStorage.setItem('totime-profile', JSON.stringify({ name: result.user.name, email: result.user.email, phone: result.user.phone || '' }));
        }
        else if (active) clearSession();
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    };
    restore();
    return () => { active = false; };
  }, [token, clearSession]);

  const login = useCallback(async (email, password) => {
    const result = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!result.accessToken) throw new Error('The server did not return an authentication token.');
    sessionStorage.setItem(TOKEN_KEY, result.accessToken);
    setToken(result.accessToken);
    try {
      return await fetchCurrentUser(result.accessToken);
    } catch (error) {
      clearSession();
      throw error;
    }
  }, [clearSession, fetchCurrentUser]);

  const register = useCallback((customer) => apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      password: customer.password,
    }),
  }), []);

  const logout = useCallback(() => clearSession(), [clearSession]);
  const value = useMemo(() => ({ user, token, loading, login, register, logout, refreshUser: () => fetchCurrentUser(token) }), [user, token, loading, login, register, logout, fetchCurrentUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
