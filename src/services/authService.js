import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getDeviceId } from './deviceIdentity';

// Web fallback: use localStorage since AsyncStorage is native/web compatible but localStorage is direct
const storage = {
  async get(key) {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    return AsyncStorage.getItem(key);
  },
  async set(key, value) {
    if (Platform.OS === 'web') { localStorage.setItem(key, value); return; }
    return AsyncStorage.setItem(key, value);
  },
  async delete(key) {
    if (Platform.OS === 'web') { localStorage.removeItem(key); return; }
    return AsyncStorage.removeItem(key);
  },
};

export const authService = {
  login: async (email, password) => {
    const response = await api.post('/admin/login', { email, password });
    const payload = response.data;
    const token = payload.token;
    const refreshToken = payload.refreshToken;
    const userObj = payload.data || payload.admin || payload;

    if (token) {
      await storage.set('authToken', token);
      await storage.set('authUser', JSON.stringify(userObj));
    }
    // Store refresh token so we can silently renew access tokens (avoids re-login after 24h)
    if (refreshToken) {
      await storage.set('refreshToken', refreshToken);
    }
    return payload;
  },

  logout: async (clearKiosk = false) => {
    await storage.delete('authToken');
    await storage.delete('authUser');
    await storage.delete('refreshToken');
    if (clearKiosk) {
      await storage.delete('deviceToken');
      await storage.delete('deviceId');
    }
  },

  clearDeviceToken: async () => {
    await storage.delete('deviceToken');
    await storage.delete('deviceId');
  },

  getStoredUser: async () => {
    try {
      const raw = await storage.get('authUser');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  getStoredToken: async () => {
    try {
      return await storage.get('authToken');
    } catch {
      return null;
    }
  },

  getStoredDeviceToken: async () => {
    try {
      return await storage.get('deviceToken');
    } catch {
      return null;
    }
  },

  getStoredDeviceId: async () => {
    try {
      return await storage.get('deviceId');
    } catch {
      return null;
    }
  },

  verify: async () => {
    const response = await api.get('/admin/verify');
    return response.data;
  },

  registerDevice: async (explicitDeviceId = null, deviceLabel = '') => {
    const deviceId = explicitDeviceId || (await getDeviceId());
    const response = await api.post('/devices/register', { deviceId, deviceLabel });
    const { deviceToken } = response.data;
    if (deviceToken) {
      await storage.set('deviceToken', deviceToken);
      await storage.set('deviceId', deviceId);
    }
    return response.data;
  },

  exchangeDeviceToken: async (explicitDeviceId = null) => {
    const deviceToken = await storage.get('deviceToken');
    if (!deviceToken) throw new Error('No device token found locally');
    
    const deviceId = explicitDeviceId || (await storage.get('deviceId')) || (await getDeviceId());
    const response = await api.post('/devices/exchange', { deviceToken, deviceId });
    const payload = response.data;
    const token = payload.token;
    const userObj = payload.admin;

    if (token) {
      await storage.set('authToken', token);
    }
    if (userObj) {
      await storage.set('authUser', JSON.stringify(userObj));
    }
    return payload;
  }
};

