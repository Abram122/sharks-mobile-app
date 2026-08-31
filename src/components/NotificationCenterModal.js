import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, FlatList, DeviceEventEmitter } from 'react-native';
import { Bell, X, CheckCheck, Clock, Trash2 } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { radius, typography, shadows, spacing } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';

const NOTIFS_STORAGE_KEY = 'sharks_notification_history';

export const notificationHistoryService = {
  getHistory: async () => {
    try {
      const raw = await AsyncStorage.getItem(NOTIFS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },
  addNotification: async (title, body, data = {}) => {
    try {
      if (!title && !body) return;
      const history = await notificationHistoryService.getHistory();
      const newItem = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        title: title || 'تنبيه جديد',
        body: body || '',
        data,
        timestamp: new Date().toISOString(),
        read: false,
      };
      const updated = [newItem, ...history].slice(0, 50); // Keep latest 50
      await AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(updated));
      DeviceEventEmitter.emit('sharks_notifications_changed');
      return updated;
    } catch (err) {
      console.warn('Failed to store notification history:', err);
    }
  },
  markAllRead: async () => {
    try {
      const history = await notificationHistoryService.getHistory();
      const updated = history.map(item => ({ ...item, read: true }));
      await AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(updated));
      DeviceEventEmitter.emit('sharks_notifications_changed');
      return updated;
    } catch {
      return [];
    }
  },
  clearAll: async () => {
    try {
      await AsyncStorage.removeItem(NOTIFS_STORAGE_KEY);
      DeviceEventEmitter.emit('sharks_notifications_changed');
      return [];
    } catch {
      return [];
    }
  },
  getUnreadCount: async () => {
    try {
      const history = await notificationHistoryService.getHistory();
      return history.filter(item => !item.read).length;
    } catch {
      return 0;
    }
  },
};

export default function NotificationCenterModal({ visible, onClose }) {
  const { THEME } = useTheme();
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = async () => {
    const list = await notificationHistoryService.getHistory();
    setNotifications(list);
  };

  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('sharks_notifications_changed', loadNotifications);
    return () => sub.remove();
  }, []);

  const handleMarkRead = async () => {
    const updated = await notificationHistoryService.markAllRead();
    setNotifications(updated);
  };

  const handleClearAll = async () => {
    const updated = await notificationHistoryService.clearAll();
    setNotifications(updated);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={[styles.modalContent, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: THEME.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.iconBadge, { backgroundColor: THEME.primary + '18' }]}>
                <Bell color={THEME.primary} size={22} />
              </View>
              <View>
                <Text style={[styles.title, { color: THEME.text }]}>مركز الإشعارات</Text>
                <Text style={{ fontSize: 11, color: THEME.textMuted }}>سجل التنبيهات والرسائل السابقة</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {notifications.some(n => !n.read) && (
                <TouchableOpacity onPress={handleMarkRead} style={{ padding: 6 }} accessibilityLabel="Mark all as read">
                  <CheckCheck size={20} color={THEME.primary} />
                </TouchableOpacity>
              )}
              {notifications.length > 0 && (
                <TouchableOpacity onPress={handleClearAll} style={{ padding: 6 }} accessibilityLabel="Clear all notifications">
                  <Trash2 size={18} color={THEME.danger} />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X color={THEME.textMuted} size={22} />
              </TouchableOpacity>
            </View>
          </View>

          {/* List */}
          <FlatList
            data={notifications}
            keyExtractor={item => item.id}
            contentContainerStyle={{ padding: spacing.md }}
            ListEmptyComponent={
              <View style={{ padding: 40, alignItems: 'center' }}>
                <Bell size={40} color={THEME.textMuted} style={{ opacity: 0.5, marginBottom: 12 }} />
                <Text style={{ color: THEME.textMuted, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
                  لا توجد إشعارات سابقة
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const timeFormatted = new Date(item.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
              return (
                <View
                  style={[
                    styles.notifCard,
                    {
                      backgroundColor: item.read ? THEME.bg : THEME.primary + '0d',
                      borderColor: item.read ? THEME.border : THEME.primary + '40',
                    },
                  ]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: THEME.text }}>{item.title}</Text>
                    <Text style={{ fontSize: 12, color: THEME.textMuted, lineHeight: 18 }}>{item.body}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Clock size={11} color={THEME.textMuted} />
                      <Text style={{ fontSize: 10, color: THEME.textMuted }}>{timeFormatted}</Text>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    height: '75%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    ...shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  iconBadge: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: typography.lg, fontWeight: '900' },
  closeBtn: { padding: 4 },
  notifCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
});
