import React, { createContext, useContext, useState, useEffect } from 'react';
import { storage } from '@/shared/utils/storage';
import { authService } from '@/features/auth/services/authService';

interface AuthContextType {
  user: any | null;
  isLoading: boolean;
  login: (userData: any, token: string, refreshToken?: string) => Promise<void>;
  logout: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchProfile = async () => {
    try {
      const token = await storage.getItem('access_token');
      if (token) {
        const profile = await authService.getProfile();
        setUser(profile?.user || profile?.data || profile);
      } else {
        setUser(null);
      }
    } catch (err) {
      await storage.deleteItem('access_token');
      await storage.deleteItem('refresh_token');
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const login = async (userData: any, token: string, refreshToken?: string) => {
    await storage.setItem('access_token', token);
    if (refreshToken) {
      await storage.setItem('refresh_token', refreshToken);
    }
    setUser(userData);
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (e) {
      // Bỏ qua lỗi logout nếu mạng ngắt
    } finally {
      await storage.deleteItem('access_token');
      await storage.deleteItem('refresh_token');
      setUser(null);
    }
  };

  const reloadUser = async () => {
    await fetchProfile();
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, reloadUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
