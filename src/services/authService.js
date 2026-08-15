import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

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

  logout: async () => {
    await storage.delete('authToken');
    await storage.delete('authUser');
    await storage.delete('refreshToken');
    await storage.delete('deviceToken');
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

  verify: async () => {
    const response = await api.get('/admin/verify');
    return response.data;
  },

  registerDevice: async (deviceId, deviceLabel) => {
    const response = await api.post('/devices/register', { deviceId, deviceLabel });
    const { deviceToken } = response.data;
    if (deviceToken) {
      await storage.set('deviceToken', deviceToken);
    }
    return response.data;
  },

  exchangeDeviceToken: async (deviceId) => {
    const deviceToken = await storage.get('deviceToken');
    if (!deviceToken) throw new Error('No device token found locally');
    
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
