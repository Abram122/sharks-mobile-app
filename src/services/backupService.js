import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { getCachedTickets, getQueue } from './offlineStorage';
import { Alert, Platform, Share } from 'react-native';

/**
 * Safely exports a JSON file and opens the system share sheet.
 * Handles Android quirks with file URIs and gracefully degrades if
 * Sharing is not available (shows the local file path instead).
 */
const _saveAndShare = async (backupData, fileName) => {
  // 1. Serialize
  let jsonString;
  try {
    jsonString = JSON.stringify(backupData, null, 2);
  } catch (serErr) {
    Alert.alert('خطأ في التصدير', 'فشل تحويل البيانات إلى JSON: ' + serErr.message);
    return { success: false };
  }

  // 2. Web Download Handling (BEFORE checking native FileSystem directories)
  if (Platform.OS === 'web') {
    try {
      if (typeof document !== 'undefined') {
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return { success: true };
      }
      Alert.alert('تصدير', 'تم إنشاء ملف التصدير بنجاح.');
      return { success: true };
    } catch (webErr) {
      Alert.alert('خطأ في التصدير', 'فشل التصدير في المتصفح: ' + webErr.message);
      return { success: false };
    }
  }

  // 3. Native Storage Directory Fallback (documentDirectory -> cacheDirectory)
  let dir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!dir) {
    Alert.alert('خطأ', 'لا يمكن الوصول إلى مجلد التخزين على هذا الجهاز.');
    return { success: false };
  }

  let fileUri = `${dir}${fileName}`;
  try {
    await FileSystem.writeAsStringAsync(fileUri, jsonString, {
      encoding: FileSystem.EncodingType.UTF8,
    });
  } catch (writeErr) {
    // Try fallback to cacheDirectory if documentDirectory failed
    if (FileSystem.cacheDirectory && dir !== FileSystem.cacheDirectory) {
      dir = FileSystem.cacheDirectory;
      fileUri = `${dir}${fileName}`;
      try {
        await FileSystem.writeAsStringAsync(fileUri, jsonString, {
          encoding: FileSystem.EncodingType.UTF8,
        });
      } catch (cacheErr) {
        Alert.alert('خطأ في الحفظ', 'فشل حفظ الملف: ' + cacheErr.message);
        return { success: false };
      }
    } else {
      Alert.alert('خطأ في الحفظ', 'فشل حفظ الملف: ' + writeErr.message);
      return { success: false };
    }
  }

  // 4. Share via system share sheet (WhatsApp, Email, etc.)
  try {
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'تصدير نسخة التذاكر الاحتياطية',
        UTI: 'public.json',
      });
      return { success: true, path: fileUri };
    }
  } catch (shareErr) {
    console.warn('[Backup] Sharing.shareAsync failed, trying Share.share text fallback:', shareErr.message);
  }

  // Fallback to React Native core Share sheet
  try {
    await Share.share({
      title: 'Sharks Tickets Backup',
      message: jsonString,
    });
    return { success: true, path: fileUri };
  } catch (textShareErr) {
    console.warn('[Backup] Share.share text failed:', textShareErr.message);
    Alert.alert(
      '✅ تم الحفظ محلياً',
      `تم حفظ الملف بنجاح في:\n${fileUri}`
    );
  }

  return { success: true, path: fileUri };
};

export const backupService = {
  generateFullBackupFile: async (user) => {
    try {
      const cached = await getCachedTickets();
      const queue = await getQueue();

      const backupData = {
        exportedAt: new Date().toISOString(),
        type: 'full_tickets',
        exportedBy: {
          id: user?._id || user?.id || 'unknown',
          username: user?.username || user?.nickName || 'Unknown',
          role: user?.role || user?.admin?.role || 'photographer',
        },
        date: new Date().toLocaleDateString('en-CA'),
        tickets: cached,
        offlineQueue: queue,
      };

      const fileName = `sharks_full_${new Date().toLocaleDateString('en-CA').replace(/\//g, '-')}.json`;
      return await _saveAndShare(backupData, fileName);
    } catch (error) {
      console.error('[Backup] generateFullBackupFile error:', error);
      Alert.alert('فشل التصدير', error?.message || String(error));
      return { success: false };
    }
  },

  generateQueueBackupFile: async (user) => {
    try {
      const queue = await getQueue();

      const backupData = {
        exportedAt: new Date().toISOString(),
        type: 'unsynced_queue_only',
        exportedBy: {
          id: user?._id || user?.id || 'unknown',
          username: user?.username || user?.nickName || 'Unknown',
          role: user?.role || user?.admin?.role || 'photographer',
        },
        date: new Date().toLocaleDateString('en-CA'),
        unsyncedQueueCount: queue.length,
        offlineQueue: queue,
      };

      const fileName = `sharks_queue_${new Date().toLocaleDateString('en-CA').replace(/\//g, '-')}.json`;
      return await _saveAndShare(backupData, fileName);
    } catch (error) {
      console.error('[Backup] generateQueueBackupFile error:', error);
      Alert.alert('فشل التصدير', error?.message || String(error));
      return { success: false };
    }
  },

  // Legacy alias
  generateBackupFile: async (user) => {
    return backupService.generateFullBackupFile(user);
  },
};
