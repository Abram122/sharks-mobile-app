import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { authService } from '../services/authService';
import { clearOfflineStorage } from '../services/offlineStorage';
import smartCache from '../services/smartCache';
import * as services from '../services/services';
import { getDeviceId } from '../services/deviceIdentity';

const AuthContext = createContext(null);

export const ALLOWED_MOBILE_ROLES = [
  'super-admin',
  'superadmin',
  'admin',
  'photographer',
  'photographer-responsible',
  'delivery-responsible',
  'delivery-coordinator'
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isKioskMode, setIsKioskMode] = useState(false);
  const [loading, setLoading] = useState(true);

  // Restore session on launch
  useEffect(() => {
    const restore = async () => {
      try {
        const deviceId = await getDeviceId();
        const deviceToken = await authService.getStoredDeviceToken();
        const hasKiosk = !!deviceToken;
        setIsKioskMode(hasKiosk);

        const token = await authService.getStoredToken();
        const storedUser = await authService.getStoredUser();

        // ── SCENARIO 1: Device has Kiosk Mode Enabled ──
        if (hasKiosk) {
          // Immediately populate cached user if available for 0ms initial load
          if (storedUser) {
            setUser(storedUser);
          }

          try {
            // Silently exchange the permanent deviceToken for a fresh session
            const exchangeRes = await authService.exchangeDeviceToken(deviceId);
            const verifiedUser = exchangeRes.admin || exchangeRes.data;
            if (verifiedUser) {
              setUser(verifiedUser);
              smartCache.preloadMasterData(services);
              setLoading(false);
              return;
            }
          } catch (exchangeErr) {
            console.warn('[AuthContext] Kiosk token exchange error:', exchangeErr.message);
            const isAuthRejection = exchangeErr.response && (exchangeErr.response.status === 401 || exchangeErr.response.status === 403);

            if (isAuthRejection) {
              console.warn('[AuthContext] Kiosk token revoked by server. Disabling kiosk mode.');
              await authService.clearDeviceToken();
              setIsKioskMode(false);
            } else if (storedUser) {
              // Server is offline or network error: retain cached session per kiosk mode specification!
              console.log('[AuthContext] Operating in offline kiosk mode with cached session.');
              setUser(storedUser);
              smartCache.preloadMasterData(services);
              setLoading(false);
              return;
            }
          }
        }

        // ── SCENARIO 2: Normal session restore ──
        if (!token || !storedUser) {
          setUser(null);
          setLoading(false);
          return;
        }

        // Validate role on restore
        const role = storedUser?.role || storedUser?.admin?.role;
        if (!ALLOWED_MOBILE_ROLES.includes(role)) {
          await authService.logout(true);
          setUser(null);
          setLoading(false);
          return;
        }

        // Token and user exist locally. Pre-populate immediately
        setUser(storedUser);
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
              await authService.logout(true);
              setUser(null);
            } else {
              setUser(verifiedUser);
            }
          }
        } catch (error) {
          console.log('[AuthContext] Background verification failed (offline or server error). Sticking to cached session.');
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
    smartCache.preloadMasterData(services);
    return res;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout(false);
    await clearOfflineStorage();
    await smartCache.clearAll();
    const deviceToken = await authService.getStoredDeviceToken();
    setIsKioskMode(!!deviceToken);
    setUser(null);
  }, []);

  const enableKioskMode = useCallback(async (deviceLabel) => {
    const deviceId = await getDeviceId();
    const result = await authService.registerDevice(deviceId, deviceLabel);
    setIsKioskMode(true);
    return result;
  }, []);

  const disableKioskMode = useCallback(async () => {
    await authService.clearDeviceToken();
    setIsKioskMode(false);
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
    isKioskMode,
    loading,
    login,
    logout,
    enableKioskMode,
    disableKioskMode
  }), [user, userRole, isSuperAdmin, isDelivery, isPhotographer, isKioskMode, loading, login, logout, enableKioskMode, disableKioskMode]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

