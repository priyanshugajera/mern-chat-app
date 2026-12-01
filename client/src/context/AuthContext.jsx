import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pulsechat_user') || 'null'); }
    catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem('pulsechat_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('pulsechat_token')));

  const saveSession = useCallback((payload) => {
    localStorage.setItem('pulsechat_token', payload.token);
    localStorage.setItem('pulsechat_user', JSON.stringify(payload.user));
    setToken(payload.token);
    setUser(payload.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('pulsechat_token');
    localStorage.removeItem('pulsechat_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener('pulsechat:unauthorized', onUnauthorized);
    return () => window.removeEventListener('pulsechat:unauthorized', onUnauthorized);
  }, [logout]);

  useEffect(() => {
    let active = true;
    if (!token) { setLoading(false); return () => { active = false; }; }
    api.get('/auth/me')
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user);
        localStorage.setItem('pulsechat_user', JSON.stringify(data.user));
      })
      .catch(() => { if (active) logout(); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, logout]);

  const value = useMemo(() => ({ user, token, loading, saveSession, logout, setUser }), [user, token, loading, saveSession, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
