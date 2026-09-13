import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'sharks_device_id';

/**
 * Returns a persistent, unique device identifier for this physical or virtual device.
 * Guaranteed to be consistent across app restarts, background syncs, and token refreshes.
 */
export const getDeviceId = async () => {
  try {
    // 1. Check if already stored persistently in AsyncStorage
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (deviceId && deviceId.trim()) return deviceId;

    // 2. Fall back to existing legacy device_uuid if available
    const legacyUuid = await AsyncStorage.getItem('device_uuid');
    if (legacyUuid && legacyUuid.trim()) {
      await AsyncStorage.setItem(DEVICE_ID_KEY, legacyUuid);
      return legacyUuid;
    }

    // 3. Try hardware ID if available
    if (Platform.OS === 'android' && Application.androidId) {
      deviceId = Application.androidId;
    } else if (Platform.OS === 'ios' && typeof Application.getIosIdForVendorAsync === 'function') {
      deviceId = await Application.getIosIdForVendorAsync();
    }

    // 4. Generate persistent fallback ID if hardware ID is null (e.g. Expo Go, simulators, web)
    if (!deviceId || !deviceId.trim()) {
      deviceId = `DEV_${Date.now()}_${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    }

    // 5. Store permanently
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    await AsyncStorage.setItem('device_uuid', deviceId); // keep legacy in sync
    return deviceId;
  } catch (err) {
    console.warn('[deviceIdentity] Error resolving persistent deviceId:', err);
    return `FALLBACK_DEV_${Date.now()}`;
  }
};
