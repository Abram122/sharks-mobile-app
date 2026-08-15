import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { CloudOff, RefreshCw } from 'lucide-react-native';
import { getQueue } from '../services/offlineStorage';
import { triggerManualSync } from '../services/backgroundSync';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme/tokens';

export default function OfflineSyncBar() {
  const { THEME } = useTheme();
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const checkQueue = async () => {
    try {
      const q = await getQueue();
      const pending = q.filter((item) => item.status === 'pending' || item.status === 'failed');
      setPendingCount(pending.length);
    } catch {
      setPendingCount(0);
    }
  };

  useEffect(() => {
    checkQueue();
    const sub = DeviceEventEmitter.addListener('tickets-updated', checkQueue);
    return () => sub.remove();
  }, []);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await triggerManualSync();
      await checkQueue();
    } finally {
      setSyncing(false);
    }
  };

  if (pendingCount === 0) return null;

  return (
    <View style={[styles.bar, { backgroundColor: THEME.warning + '1c', borderColor: THEME.warning }]}>
      <View style={styles.leftRow}>
        <CloudOff size={16} color={THEME.warning} />
        <Text style={[styles.text, { color: THEME.text }]}>
          لديك <Text style={{ fontWeight: '900', color: THEME.warning }}>{pendingCount}</Text> تذاكر غير متزامنة أوفلاين
        </Text>
      </View>

      <TouchableOpacity
        onPress={handleSyncNow}
        disabled={syncing}
        style={[styles.syncBtn, { backgroundColor: THEME.warning }]}
        activeOpacity={0.8}
      >
        {syncing ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <>
            <RefreshCw size={13} color="#fff" />
            <Text style={styles.btnText}>مزامنة الآن</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  btnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
});
