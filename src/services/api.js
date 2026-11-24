import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.sharksgroup.cloud/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Storage helpers ──────────────────────────────────────────────────────────
const getItem = async (key) => {
  try {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
};

const setItem = async (key, value) => {
  try {
    if (Platform.OS === 'web') localStorage.setItem(key, value);
    else await AsyncStorage.setItem(key, value);
  } catch {}
};

const removeItems = async (...keys) => {
  try {
    if (Platform.OS === 'web') {
      keys.forEach((k) => localStorage.removeItem(k));
    } else {
      await AsyncStorage.multiRemove(keys);
    }
  } catch {}
};

// ─── Request interceptor: attach access token & handle FormData ───────────────
api.interceptors.request.use(async (config) => {
  const token = await getItem('authToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (config.headers && typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else if (config.headers) {
      delete config.headers['Content-Type'];
    }
    if (!config.timeout || config.timeout < 120000) {
      config.timeout = 120000;
    }
  }
  return config;
});

// ─── Token refresh state ──────────────────────────────────────────────────────
let isRefreshing = false;
let refreshQueue = []; // pending requests waiting for a new token

const processQueue = (error, token = null) => {
  refreshQueue.forEach((cb) => (error ? cb.reject(error) : cb.resolve(token)));
  refreshQueue = [];
};

// ─── Response interceptor: silent token refresh on 401 ───────────────────────
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;

    // Only attempt refresh on 401, and not on the refresh call itself
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/admin/refresh')
    ) {
      // If a refresh is already in progress, queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      let storedRefreshToken = null;
      let storedDeviceToken = null;

      try {
        storedRefreshToken = await getItem('refreshToken');
        storedDeviceToken = await getItem('deviceToken');

        let newAccessToken = null;

        if (storedRefreshToken) {
          try {
            // Call refresh endpoint with the stored refresh token in the body
            const response = await axios.post(`${BASE_URL}/admin/refresh`, {
              refreshToken: storedRefreshToken,
            });
            newAccessToken = response.data.token;
          } catch (rErr) {
            // If the refresh token request fails with auth rejection, but we have a deviceToken, fallback to device exchange
            const isAuthError = rErr.response && (rErr.response.status === 401 || rErr.response.status === 400);
            if (isAuthError && storedDeviceToken) {
              console.log('[API] Refresh token expired. Attempting device token exchange fallback.');
            } else {
              throw rErr;
            }
          }
        }

        // If refresh failed or was not available, try the persistent deviceToken exchange if available
        if (!newAccessToken && storedDeviceToken) {
          const { getDeviceId } = require('./deviceIdentity');
          const deviceId = (await getItem('deviceId')) || (await getDeviceId());

          const response = await axios.post(`${BASE_URL}/devices/exchange`, {
            deviceToken: storedDeviceToken,
            deviceId
          });
          newAccessToken = response.data.token;
          if (response.data.admin) {
            await setItem('authUser', JSON.stringify(response.data.admin));
          }
          console.log('[API] Silent device token exchange successful.');
        }

        if (!newAccessToken) {
          throw new Error('No refresh token or device token available');
        }

        await setItem('authToken', newAccessToken);

        // Notify all queued requests
        processQueue(null, newAccessToken);

        // Retry the original failed request
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Only clear credentials if the server explicitly rejected the refresh token / device token (e.g. 400/401/403)
        // If it's a network error (no response) or server 500 error, preserve the credentials so the user can continue offline.
        const isAuthError = refreshError.response && (
          refreshError.response.status === 401 ||
          refreshError.response.status === 400 ||
          refreshError.response.status === 403
        );

        processQueue(refreshError, null);

        // ONLY wipe deviceToken if the device exchange endpoint itself rejected/revoked it
        const isDeviceExchangeFailure = refreshError.config?.url?.includes('/devices/exchange') && isAuthError;

        if (isDeviceExchangeFailure) {
          console.warn('[API] Device token explicitly rejected/revoked by server. Cleaning up kiosk credentials.');
          await removeItems('authToken', 'authUser', 'refreshToken', 'deviceToken', 'deviceId');
        } else if (isAuthError && !storedDeviceToken) {
          console.warn('[API] Silent refresh rejected by auth validation. Cleaning up user credentials.');
          await removeItems('authToken', 'authUser', 'refreshToken');
        } else {
          console.warn('[API] Silent refresh failed due to server/network issue or inactive refresh token. Retaining credentials for offline/kiosk state.');
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ─── Native fetch helper for React Native FormData uploads ───────────────────
// Avoids Axios 1.x React Native FormData boundary/serialization bugs on Android & iOS
const refreshAccessTokenSilently = async () => {
  const storedRefreshToken = await getItem('refreshToken');
  const storedDeviceToken = await getItem('deviceToken');
  let newAccessToken = null;

  if (storedRefreshToken) {
    try {
      const response = await axios.post(`${BASE_URL}/admin/refresh`, {
        refreshToken: storedRefreshToken,
      });
      newAccessToken = response.data?.token || null;
    } catch (rErr) {
      const isAuthErr = rErr.response && (rErr.response.status === 401 || rErr.response.status === 400);
      if (!(isAuthErr && storedDeviceToken)) {
        throw rErr;
      }
    }
  }

  if (!newAccessToken && storedDeviceToken) {
    const { getDeviceId } = require('./deviceIdentity');
    const deviceId = (await getItem('deviceId')) || (await getDeviceId());
    const response = await axios.post(`${BASE_URL}/devices/exchange`, {
      deviceToken: storedDeviceToken,
      deviceId,
    });
    newAccessToken = response.data?.token || null;
    if (response.data?.admin) {
      await setItem('authUser', JSON.stringify(response.data.admin));
    }
  }

  if (newAccessToken) {
    await setItem('authToken', newAccessToken);
  }
  return newAccessToken;
};

export const uploadFormData = async (endpoint, formData, method = 'PATCH') => {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const executeFetch = async (token) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 120000) : null;
    try {
      const headers = { Accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      // Do NOT set Content-Type manually: native fetch attaches multipart/form-data; boundary=...
      return await fetch(url, {
        method,
        headers,
        body: formData,
        ...(controller ? { signal: controller.signal } : {}),
      });
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  let token = await getItem('authToken');
  let res = await executeFetch(token);

  if (res.status === 401) {
    try {
      const refreshed = await refreshAccessTokenSilently();
      if (refreshed) {
        res = await executeFetch(refreshed);
      }
    } catch {
      // Fall through to standard error handling below
    }
  }

  let parsed = null;
  const rawText = await res.text();
  try {
    parsed = rawText ? JSON.parse(rawText) : {};
  } catch {
    parsed = { message: rawText || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    const err = new Error(parsed?.message || `Request failed with status ${res.status}`);
    err.response = { status: res.status, data: parsed };
    throw err;
  }

  return { data: parsed, status: res.status };
};

export default api;
