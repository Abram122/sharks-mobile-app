import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { authService } from '../services/authService';
import { clearOfflineStorage } from '../services/offlineStorage';
import smartCache from '../services/smartCache';
import * as services from '../services/services';

const AuthContext = createContext(null);

export const ALLOWED_MOBILE_ROLES = [
  'super-admin',
  'superadmin',
  'admin',
  'photographer',
  'photographer-responsible',
  'delivery-responsible'
];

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

        // Validate role on restore
        const role = storedUser?.role || storedUser?.admin?.role;
        if (!ALLOWED_MOBILE_ROLES.includes(role)) {
          await authService.logout();
          setUser(null);
          setLoading(false);
          return;
        }

        // Token and user exist locally. Pre-populate immediately so the app shows dashboard instead of flickering login
        setUser(storedUser);

        // Preload master data in the background (0ms form load time later)
        smartCache.preloadMasterData(services);

        // Verify with the server in the background (with a fast timeout)
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await authService.verify();
          const verifiedUser = res.admin || res.data;
          if (verifiedUser) {
            const verifiedRole = verifiedUser?.role;
            if (!ALLOWED_MOBILE_ROLES.includes(verifiedRole)) {
              await authService.logout();
              setUser(null);
            } else {
              setUser(verifiedUser);
            }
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

  const login = useCallback(async (email, password) => {
    const res = await authService.login(email, password);
    const userData = res.data || res.admin || res;
    const role = userData?.role || userData?.admin?.role;

    if (!ALLOWED_MOBILE_ROLES.includes(role)) {
      await authService.logout();
      await clearOfflineStorage();
      await smartCache.clearAll();
      setUser(null);
      throw new Error('عذراً، تطبيق الموبايل مخصص فقط للمصورين، مسؤولي التسليم، والإدارة (Super Admin). يرجى استخدام بوابة الويب.');
    }

    setUser(userData);
    // Preload master data in the background after successful login
    smartCache.preloadMasterData(services);
    return res;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    await clearOfflineStorage();
    await smartCache.clearAll();
    setUser(null);
  }, []);

  const userRole = user?.role || user?.admin?.role;
  const isSuperAdmin = userRole === 'super-admin' || userRole === 'superadmin' || userRole === 'admin' || user?.isAdmin === true;
  const isDelivery = userRole === 'delivery-responsible' || userRole === 'delivery-coordinator';
  const isPhotographer = userRole === 'photographer' || userRole === 'photographer-responsible';

  const contextValue = useMemo(() => ({
    user,
    userRole,
    isSuperAdmin,
    isDelivery,
    isPhotographer,
    loading,
    login,
    logout
  }), [user, userRole, isSuperAdmin, isDelivery, isPhotographer, loading, login, logout]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
