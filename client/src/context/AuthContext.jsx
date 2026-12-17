import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('autocare_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('autocare_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('autocare_token')));

  const logout = useCallback((silent = false) => {
    localStorage.removeItem('autocare_token');
    localStorage.removeItem('autocare_user');
    setToken(null);
    setUser(null);
    if (!silent) {
      toast.success('Signed out successfully');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem('autocare_token');
    if (!savedToken) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('autocare_user', JSON.stringify(data.user));
    } catch {
      localStorage.removeItem('autocare_token');
      localStorage.removeItem('autocare_user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleExpired = () => {
      setToken(null);
      setUser(null);
      toast.error('Your session expired. Please sign in again.');
    };
    window.addEventListener('autocare:session-expired', handleExpired);
    return () => window.removeEventListener('autocare:session-expired', handleExpired);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('autocare_token', data.token);
    localStorage.setItem('autocare_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('autocare_token', data.token);
    localStorage.setItem('autocare_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('autocare_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshUser,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
