import React, { memo, useState, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator, ScrollView
} from 'react-native';
import { router } from 'expo-router';
import {
  ticketService, tripService, photographerService
} from '../services/services';
import smartCache, { CACHE_TTL } from '../services/smartCache';
import { radius, typography, shadows, spacing } from '../theme/tokens';
import AppHeader from './AppHeader';
import {
  ShieldCheck, FileText, Ship, PlusCircle, ClipboardList,
  Users, ChevronRight, Camera, CheckSquare, Layers
} from 'lucide-react-native';

/**
 * Super Admin Dashboard view — displays live real-time statistics
 * cached via smartCache with SWR (Stale-While-Revalidate) for instant rendering.
 */
function SuperAdminDashboardView({ THEME, onRefresh, refreshing }) {
  const [stats, setStats] = useState({
    todayTicketsCount: 0,
    allTimeTicketsCount: 0,
    todayTripsCount: 0,
    totalTripsCount: 0,
    photographersCount: 0,
    totalsByCurrency: {}
  });
  const [loadingStats, setLoadingStats] = useState(true);

  const fetchDashboardStats = useCallback(async (bypassCache = false) => {
    setLoadingStats(true);
    try {
      const todayDate = new Date().toLocaleDateString('en-CA');
      const cacheKey = `super_admin_dashboard_stats_${todayDate}`;

      if (bypassCache) {
        smartCache.invalidate(cacheKey);
      }

      const result = await smartCache.fetch(
        cacheKey,
        async () => {
          const [todayTicketsRes, allTicketsRes, tripsRes, phRes] = await Promise.all([
            ticketService.getAll({ dateFilter: 'today', limit: 1000 }).catch(() => ({ data: [] })),
            ticketService.getAll({ limit: 1 }).catch(() => ({ data: [] })),
            tripService.getAll().catch(() => ({ data: [] })),
            photographerService.getAll().catch(() => ({ data: [] }))
          ]);

          // Parse tickets
          const todayTicketsData = todayTicketsRes.data?.tickets || (Array.isArray(todayTicketsRes.data) ? todayTicketsRes.data : todayTicketsRes.data?.data || []);
          const todayCount = todayTicketsRes.data?.totalTickets ?? todayTicketsData.length;
          const allTimeCount = allTicketsRes.data?.totalTickets ?? (Array.isArray(allTicketsRes.data) ? allTicketsRes.data.length : 0);

          // Parse trips
          const tripList = Array.isArray(tripsRes.data) ? tripsRes.data : (tripsRes.data?.data || []);
          const todayTrips = tripList.filter(t => {
            if (!t.tripDate) return false;
            return new Date(t.tripDate).toLocaleDateString('en-CA') === todayDate;
          });

          // Parse photographers
          const phList = Array.isArray(phRes.data) ? phRes.data : (phRes.data?.data || []);

          // Calculate revenue totals by currency
          const totals = {};
          todayTicketsData.forEach(t => {
            const curr = t.currency || 'USD';
            const amt = Number(t.price || t.totalAmount || 0);
            totals[curr] = (totals[curr] || 0) + amt;
          });

          return {
            todayTicketsCount: todayCount || 0,
            allTimeTicketsCount: allTimeCount || todayCount || 0,
            todayTripsCount: todayTrips.length || 0,
            totalTripsCount: tripList.length || 0,
            photographersCount: phList.length || 0,
            totalsByCurrency: totals || {}
          };
        },
        {
          memoryTtl: CACHE_TTL.DYNAMIC.MEMORY,
          storageTtl: CACHE_TTL.DYNAMIC.STORAGE
        }
      );

      const payload = result?.data || result;
      if (payload && typeof payload === 'object') {
        setStats({
          todayTicketsCount: payload.todayTicketsCount ?? 0,
          allTimeTicketsCount: payload.allTimeTicketsCount ?? 0,
          todayTripsCount: payload.todayTripsCount ?? 0,
          totalTripsCount: payload.totalTripsCount ?? 0,
          photographersCount: payload.photographersCount ?? 0,
          totalsByCurrency: payload.totalsByCurrency || {}
        });
      }
    } catch (err) {
      console.warn('Error fetching admin dashboard stats:', err);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  const handleManualRefresh = async () => {
    await fetchDashboardStats(true);
    if (onRefresh) onRefresh();
  };

  const styles = useMemo(() => createStyles(THEME), [THEME]);

  return (
    <View style={{ flex: 1, backgroundColor: THEME.background }}>
      <AppHeader title="Sharks System" subtitle="لوحة تحكم مدير النظام" />

      <ScrollView
        style={{ flex: 1, backgroundColor: THEME.background }}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleManualRefresh}
            colors={[THEME.primary]}
          />
        }
      >
        {/* Welcome Banner Card */}
        <View style={[styles.bannerCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.badgeIcon, { backgroundColor: THEME.primary + '20' }]}>
              <ShieldCheck size={28} color={THEME.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerTitle, { color: THEME.text }]}>لوحة تحكم مدير النظام</Text>
              <Text style={[styles.bannerSub, { color: THEME.textMuted }]}>إدارة التذاكر، الرحلات، المجموعات، والتقارير المالية</Text>
            </View>
          </View>
        </View>

        {/* Stats Summary Grid */}
        <Text style={[styles.sectionHeader, { color: THEME.text }]}>إحصائيات اليوم (Real-time Analytics)</Text>
        {loadingStats && !stats.todayTicketsCount && !stats.totalTripsCount ? (
          <ActivityIndicator color={THEME.primary} style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.primary + '15' }]}>
                <FileText size={20} color={THEME.primary} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.todayTicketsCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>تذاكر اليوم</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: '#8B5CF6' + '15' }]}>
                <Layers size={20} color="#8B5CF6" />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.allTimeTicketsCount || stats.todayTicketsCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>إجمالي التذاكر</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.success + '15' }]}>
                <Ship size={20} color={THEME.success} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.todayTripsCount} / {stats.totalTripsCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>رحلات اليوم</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.warning + '15' }]}>
                <Users size={20} color={THEME.warning} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.photographersCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>طاقم المصورين</Text>
            </View>
          </View>
        )}

        {/* Currency Totals Widget */}
        {Object.keys(stats.totalsByCurrency).length > 0 && (
          <View style={[styles.currencyCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
            <Text style={[styles.currencyTitle, { color: THEME.primary }]}>إيرادات تذاكر اليوم حسب العملة:</Text>
            <View style={styles.currencyRow}>
              {Object.entries(stats.totalsByCurrency).map(([curr, sum]) => (
                <View key={curr} style={[styles.currencyChip, { backgroundColor: THEME.success + '15' }]}>
                  <Text style={[styles.currLabel, { color: THEME.success }]}>{curr}: {Number(sum).toLocaleString()}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Quick Action Navigation Hub */}
        <Text style={[styles.sectionHeader, { color: THEME.text, marginTop: spacing.md }]}>مركز التحكم والأوامر (Command Hub)</Text>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/tickets/manage')}
        >
          <View style={[styles.hubIcon, { backgroundColor: THEME.primary + '15' }]}>
            <FileText size={24} color={THEME.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>إدارة وتدقيق التذاكر</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>عرض جميع التذاكر، الحسابات المالية، التعديل والطباعة</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/situation/add-trip')}
        >
          <View style={[styles.hubIcon, { backgroundColor: THEME.success + '15' }]}>
            <PlusCircle size={24} color={THEME.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>إضافة رحلة بحرية جديدة</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>تخطيط رحلات البحر، المراكب، الغواصات والسبيد بووت</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/situation/manage-trips')}
        >
          <View style={[styles.hubIcon, { backgroundColor: THEME.warning + '15' }]}>
            <Ship size={24} color={THEME.warning} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>إدارة وتصدير الرحلات</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>استعراض الرحلات اليومية وتصدير الجدول (نص، إكسيل، صورة)</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/gallery-access')}
        >
          <View style={[styles.hubIcon, { backgroundColor: '#06B6D4' + '15' }]}>
            <Camera size={24} color="#06B6D4" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>إدارة المعرض و QR</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>معاينة روابط المعارض والتحكم في إتاحة الصور للعملاء</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/(tabs)/deliveries')}
        >
          <View style={[styles.hubIcon, { backgroundColor: THEME.primary + '15' }]}>
            <ClipboardList size={24} color={THEME.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>جدول التسليمات</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>متابعة التسليمات والفلاشات والصور</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.hubCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
          onPress={() => router.push('/admin-tasks')}
        >
          <View style={[styles.hubIcon, { backgroundColor: '#EC4899' + '15' }]}>
            <CheckSquare size={24} color="#EC4899" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.hubTitle, { color: THEME.text }]}>مهام الإدارة</Text>
            <Text style={[styles.hubDesc, { color: THEME.textMuted }]}>متابعة المهام الإدارية والتعليقات والردود</Text>
          </View>
          <ChevronRight size={20} color={THEME.textMuted} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function createStyles(THEME) {
  return StyleSheet.create({
    bannerCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
    badgeIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    bannerTitle: { fontSize: typography.lg, fontWeight: '900' },
    bannerSub: { fontSize: typography.xs, marginTop: 2 },
    sectionHeader: { fontSize: typography.base, fontWeight: '800', marginBottom: 8 },
    statsGrid: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
    statCard: { flex: 1, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', ...shadows.sm },
    statIconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    statValue: { fontSize: typography.xl, fontWeight: '900' },
    statLabel: { fontSize: typography.xs, fontWeight: '700', textAlign: 'center' },
    currencyCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
    currencyTitle: { fontSize: typography.sm, fontWeight: '800' },
    currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    currencyChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
    currLabel: { fontSize: typography.xs, fontWeight: '800' },
    hubCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
    hubIcon: { width: 44, height: 44, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
    hubTitle: { fontSize: typography.base, fontWeight: '800' },
    hubDesc: { fontSize: typography.xs, marginTop: 2 },
  });
}

export default memo(SuperAdminDashboardView);
