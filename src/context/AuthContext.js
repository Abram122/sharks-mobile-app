import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { clearOfflineStorage } from '../services/offlineStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on launch
  useEffect(() => {
    const restore = async () => {
      try {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        let deviceUuid = await AsyncStorage.getItem('device_uuid');
        if (!deviceUuid) {
          deviceUuid = `DEV_${Date.now()}_${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
          await AsyncStorage.setItem('device_uuid', deviceUuid);
        }

        const token = await authService.getStoredToken();
        const storedUser = await authService.getStoredUser();

        if (!token || !storedUser) {
          // No token or user data stored — go straight to login
          setUser(null);
          setLoading(false);
          return;
        }

        // Token and user exist locally. Pre-populate immediately so the app shows dashboard instead of flickering login
        setUser(storedUser);

        // Verify with the server in the background (with a fast timeout)
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await authService.verify();
          if (res.admin || res.data) {
            setUser(res.admin || res.data);
          }
        } catch (error) {
          console.log('[AuthContext] Background verification failed (offline or server error). Sticking to cached session.');
          // Check if token was wiped by 401 response interceptor
          const stillHasToken = await authService.getStoredToken();
          if (!stillHasToken) {
            setUser(null);
          }
        } finally {
          clearTimeout(timeout);
        }
      } catch (err) {
        console.warn('[AuthContext] Restore session error:', err);
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, []);

  const login = async (email, password) => {
    const res = await authService.login(email, password);
    setUser(res.data || res.admin || res);
    return res;
  };

  const logout = async () => {
    await authService.logout();
    await clearOfflineStorage();
    setUser(null);
  };

  const userRole = user?.role || user?.admin?.role;
  const isSuperAdmin = userRole === 'super-admin' || userRole === 'superadmin' || userRole === 'admin' || user?.isAdmin === true;
  const isDelivery = userRole === 'delivery-responsible';
  const isPhotographer = userRole === 'photographer' || userRole === 'photographer-responsible';

  return (
    <AuthContext.Provider value={{ user, userRole, isSuperAdmin, isDelivery, isPhotographer, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
