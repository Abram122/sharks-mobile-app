import React, { memo, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, Animated
} from 'react-native';
import { router } from 'expo-router';
import { getQueue, getCachedTickets } from '../services/offlineStorage';
import { backupService } from '../services/backupService';
import { radius, typography, spacing } from '../theme/tokens';
import AppHeader from './AppHeader';
import OfflineSyncBar from './OfflineSyncBar';
import PrinterModal from './PrinterModal';
import TripGroup from './TripGroup';
import { SkeletonCard } from './SkeletonLoader';
import ErrorBoundary from './ErrorBoundary';
import { Plus, FileText, AlertCircle } from 'lucide-react-native';

/**
 * Photographer Home View — extracted from app/(tabs)/index.js for
 * single-responsibility and to eliminate unnecessary re-renders of
 * the Admin Dashboard when photographer state changes.
 *
 * Props:
 *   groups           — array of trip groups with tickets
 *   loading          — whether initial data is loading
 *   refreshing       — whether pull-to-refresh is active
 *   onRefresh        — refresh handler
 *   hasAssignedTrips — whether photographer has any assigned trips today
 *   pendingCount     — number of unsynced queue items
 *   totalTicketsCount— total synced ticket count across all groups
 *   user             — current auth user object
 *   printTicket      — ticket selected for printing (null if none)
 *   onPrint          — handler to set printTicket
 *   onClosePrint     — handler to clear printTicket
 *   THEME            — current theme colors object
 */
function PhotographerHomeView({
  groups,
  loading,
  syncing,          // true during a silent background re-fetch (tickets-updated event)
  refreshing,
  onRefresh,
  hasAssignedTrips,
  pendingCount,
  totalTicketsCount,
  user,
  printTicket,
  onPrint,
  onClosePrint,
  THEME,
}) {
  const styles = useMemo(() => createStyles(THEME), [THEME]);

  // Animated value for the syncing pulse bar
  const pulseAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (syncing) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
    }
  }, [syncing]);

  const handleEdit = useCallback((ticket) => {
    const id = ticket._id || ticket.id;
    if (!id || String(id).startsWith('offline_')) return;
    router.push(`/tickets/${id}/edit`);
  }, []);

  const handleExportJSON = useCallback(async () => {
    try {
      const queue = await getQueue();
      const pendingItems = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
      const cached = await getCachedTickets();

      const hasQueue = pendingItems.length > 0;
      const hasSynced = cached.length > 0;

      if (!hasQueue && !hasSynced) {
        Alert.alert('تنبيه', 'لا توجد تذاكر أو بيانات متاحة للتصدير حالياً.');
        return;
      }

      // If ONLY queue tickets exist (no synced tickets)
      if (hasQueue && !hasSynced) {
        await backupService.generateQueueBackupFile(user);
        return;
      }

      // If ONLY synced tickets exist (no queue tickets)
      if (!hasQueue && hasSynced) {
        await backupService.generateFullBackupFile(user);
        return;
      }

      // If BOTH exist: Prompt photographer with both options
      Alert.alert(
        'تصدير ملف JSON الاحتياطي',
        'اختر نوع البيانات المراد تصديرها:',
        [
          { text: 'إلغاء', style: 'cancel' },
          {
            text: 'التذاكر الغير متزامنة فقط (Queue)',
            onPress: async () => {
              try {
                await backupService.generateQueueBackupFile(user);
              } catch (err) {
                Alert.alert('خطأ في التصدير', err?.message || String(err));
              }
            }
          },
          {
            text: 'نسخة جميع التذاكر بالكامل (Full)',
            onPress: async () => {
              try {
                await backupService.generateFullBackupFile(user);
              } catch (err) {
                Alert.alert('خطأ في التصدير', err?.message || String(err));
              }
            }
          }
        ]
      );
    } catch (err) {
      Alert.alert('خطأ في التصدير', err?.message || String(err));
    }
  }, [user]);

  return (
    <>
      <AppHeader title="Sharks Group" subtitle="تذاكر رحلات اليوم" />
      <OfflineSyncBar />

      {/* Thin syncing pulse bar — shown during silent background re-fetches */}
      {syncing && (
        <Animated.View
          style={[
            styles.syncBar,
            { backgroundColor: THEME.primary, opacity: pulseAnim }
          ]}
        />
      )}

      <View style={styles.container}>
        {/* Sub Header Action Bar */}
        <View style={{ flexDirection: 'column', gap: 10, marginBottom: spacing.md, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.title}>تذاكر اليوم</Text>
            {/* Show Add button ONLY if photographer has assigned trips for today */}
            {hasAssignedTrips && (
              <TouchableOpacity onPress={() => router.push('/tickets/add')} style={styles.addBtn}>
                <Plus size={18} color={THEME.white} />
                <Text style={styles.addBtnText}>إضافة تذكرة</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Show Export JSON button if there are existing tickets or queue items */}
          {(totalTicketsCount > 0 || pendingCount > 0) && (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start' }}>
              <TouchableOpacity
                onPress={handleExportJSON}
                style={[styles.addBtn, { backgroundColor: THEME.surface, borderWidth: 1, borderColor: THEME.primary, alignSelf: 'flex-start' }]}
              >
                <FileText size={16} color={THEME.primary} />
                <Text style={[styles.addBtnText, { color: THEME.primary }]}>تصدير JSON</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {loading ? (
          <View style={{ marginTop: 8 }}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : !hasAssignedTrips ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl }}>
            <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: THEME.warning + '18', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <AlertCircle size={32} color={THEME.warning} />
            </View>
            <Text style={{ fontSize: typography.lg, fontWeight: '900', color: THEME.text, textAlign: 'center', marginBottom: 6 }}>
              أنت غير مسند لأي رحلة اليوم
            </Text>
            <Text style={{ fontSize: typography.sm, color: THEME.textMuted, textAlign: 'center', lineHeight: 20, maxWidth: 280 }}>
              لم يتم تجميعك في أي رحلة بحرية لتاريخ اليوم. يرجى المراجعة مع مدير النظام لإسنادك إلى رحلة.
            </Text>
          </View>
        ) : (
          <FlatList
            data={groups}
            keyExtractor={(item, index) => item.trip?._id || index.toString()}
            maxToRenderPerBatch={8}
            initialNumToRender={6}
            windowSize={5}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[THEME.primary]} />}
            renderItem={({ item }) => (
              <ErrorBoundary THEME={THEME} title="تعذر عرض بيانات هذه الرحلة">
                <TripGroup
                  group={item}
                  THEME={THEME}
                  onEdit={handleEdit}
                  onPrint={onPrint}
                />
              </ErrorBoundary>
            )}
          />
        )}
      </View>

      {printTicket && (
        <PrinterModal
          ticket={printTicket}
          onClose={onClosePrint}
        />
      )}
    </>
  );
}

function createStyles(THEME) {
  return StyleSheet.create({
    container: { flex: 1, padding: spacing.md },
    title: { fontSize: typography.xl, fontWeight: '900', color: THEME.text },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: THEME.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
    addBtnText: { color: THEME.white, fontWeight: '800', fontSize: typography.sm },
    // Thin animated bar shown during background re-fetches (tickets-updated event)
    syncBar: { height: 2, width: '100%' },
  });
}

export default memo(PhotographerHomeView);
