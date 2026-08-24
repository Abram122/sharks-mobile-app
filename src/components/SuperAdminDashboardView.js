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
  Users, ChevronRight, Camera, CheckSquare, Layers,
  TrendingUp, Calendar, ArrowUpRight
} from 'lucide-react-native';

/**
 * Super Admin Dashboard view — displays live real-time statistics & revenue
 * cached via smartCache with SWR (Stale-While-Revalidate) for instant rendering.
 */
function SuperAdminDashboardView({ THEME, onRefresh, refreshing }) {
  const [stats, setStats] = useState({
    todayTicketsCount: 0,
    allTimeTicketsCount: 0,
    todayTripsCount: 0,
    totalTripsCount: 0,
    photographersCount: 0,
    totalsByCurrency: {},
    grandTotalEGP: 0,
    grandNetEGP: 0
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
            ticketService.getAll({ dateFilter: 'today', limit: 100 }).catch(() => ({ data: { data: [] } })),
            ticketService.getAll({ limit: 1 }).catch(() => ({ data: { pagination: { totalTickets: 0 } } })),
            tripService.getAll().catch(() => ({ data: [] })),
            photographerService.getAll().catch(() => ({ data: [] }))
          ]);

          // Parse today tickets trip-groups
          const todayGroups = Array.isArray(todayTicketsRes.data?.data)
            ? todayTicketsRes.data.data
            : (Array.isArray(todayTicketsRes.data) ? todayTicketsRes.data : []);

          const allTodayTickets = todayGroups.flatMap(g => g.tickets || []);
          const todayCount = todayTicketsRes.data?.pagination?.totalTickets ?? allTodayTickets.length;
          const allTimeCount = allTicketsRes.data?.pagination?.totalTickets ?? (todayCount > 0 ? todayCount : 0);

          // Parse revenue from server globalTotals or fallback to tickets summation
          let totals = todayTicketsRes.data?.globalTotals?.totalRevenue || {};
          let grandEGP = Number(todayTicketsRes.data?.globalTotals?.grandTotalEGP) || 0;
          let grandNet = Number(todayTicketsRes.data?.globalTotals?.grandNetEGP) || 0;

          if (Object.keys(totals).length === 0 && allTodayTickets.length > 0) {
            totals = {};
            grandEGP = 0;
            allTodayTickets.forEach(t => {
              const curr = t.currency || 'USD';
              const price = Number(t.price) || 0;
              totals[curr] = (totals[curr] || 0) + price;
              grandEGP += Number(t.priceInEGP) || 0;
            });
          }

          // Parse trips
          const tripList = Array.isArray(tripsRes.data?.data)
            ? tripsRes.data.data
            : (Array.isArray(tripsRes.data) ? tripsRes.data : []);

          const todayTrips = tripList.filter(t => {
            if (!t.tripDate) return false;
            return new Date(t.tripDate).toLocaleDateString('en-CA') === todayDate;
          });

          // Parse photographers
          const phList = Array.isArray(phRes.data?.data)
            ? phRes.data.data
            : (Array.isArray(phRes.data) ? phRes.data : []);

          const activePhCount = phList.filter(p => !p.partiallyRemoved && p.status === 'Active').length || phList.length;

          return {
            todayTicketsCount: todayCount || 0,
            allTimeTicketsCount: allTimeCount || todayCount || 0,
            todayTripsCount: todayTrips.length || 0,
            totalTripsCount: tripList.length || 0,
            photographersCount: activePhCount || 0,
            totalsByCurrency: totals || {},
            grandTotalEGP: grandEGP || 0,
            grandNetEGP: grandNet || 0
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
          totalsByCurrency: payload.totalsByCurrency || {},
          grandTotalEGP: payload.grandTotalEGP || 0,
          grandNetEGP: payload.grandNetEGP || 0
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

  const todayFormattedDate = useMemo(() => {
    return new Date().toLocaleDateString('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }, []);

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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                <Calendar size={13} color={THEME.textMuted} />
                <Text style={[styles.bannerSub, { color: THEME.textMuted }]}>{todayFormattedDate}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── إحصائيات اليوم (Real-time Analytics) ── */}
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

        {/* ── إيرادات اليوم الحقيقية (Today's Real Revenue Breakdown) ── */}
        <View style={[styles.revenueBox, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
          <View style={styles.revenueHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.revIconCircle, { backgroundColor: THEME.success + '20' }]}>
                <TrendingUp size={18} color={THEME.success} />
              </View>
              <View>
                <Text style={[styles.revenueSectionTitle, { color: THEME.text }]}>إيرادات اليوم الفعلية</Text>
                <Text style={[styles.revenueSectionSubtitle, { color: THEME.textMuted }]}>
                  {stats.todayTicketsCount > 0 ? `مجمعة من ${stats.todayTicketsCount} تذكرة مسجلة` : 'لا توجد تذاكر مسجلة اليوم حتى الآن'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.viewDetailsBtn, { backgroundColor: THEME.primary + '15' }]}
              onPress={() => router.push('/tickets/manage')}
            >
              <Text style={[styles.viewDetailsBtnText, { color: THEME.primary }]}>عرض الكل</Text>
              <ArrowUpRight size={14} color={THEME.primary} />
            </TouchableOpacity>
          </View>

          {/* Grand Total EGP Banner */}
          {stats.grandTotalEGP > 0 && (
            <View style={[styles.grandEgpCard, { backgroundColor: THEME.primary + '10', borderColor: THEME.primary + '30' }]}>
              <Text style={[styles.grandEgpLabel, { color: THEME.textMuted }]}>الإجمالي العام المجمع:</Text>
              <Text style={[styles.grandEgpValue, { color: THEME.primary }]}>
                {stats.grandTotalEGP.toLocaleString()} <Text style={{ fontSize: typography.sm, fontWeight: '700' }}>EGP</Text>
              </Text>
            </View>
          )}

          {/* Currency Breakdown Chips */}
          <View style={styles.currencyChipsGrid}>
            {Object.keys(stats.totalsByCurrency).length === 0 ? (
              <Text style={[styles.noRevenueText, { color: THEME.textMuted }]}>
                0.00 USD / EGP
              </Text>
            ) : (
              Object.entries(stats.totalsByCurrency).map(([curr, sum]) => (
                <View key={curr} style={[styles.currencyPill, { backgroundColor: THEME.background, borderColor: THEME.border }]}>
                  <Text style={[styles.currName, { color: THEME.textMuted }]}>{curr}</Text>
                  <Text style={[styles.currSum, { color: THEME.success }]}>{Number(sum).toLocaleString()}</Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* ── Quick Action Command Hub ── */}
        <Text style={[styles.sectionHeader, { color: THEME.text, marginTop: spacing.lg }]}>مركز التحكم والأوامر (Command Hub)</Text>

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
    bannerCard: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
    badgeIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    bannerTitle: { fontSize: typography.base, fontWeight: '900' },
    bannerSub: { fontSize: typography.xs },
    sectionHeader: { fontSize: typography.base, fontWeight: '800', marginBottom: 8 },
    statsGrid: { flexDirection: 'row', gap: 8, marginBottom: spacing.md },
    statCard: { flex: 1, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center', ...shadows.sm },
    statIconBox: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
    statValue: { fontSize: typography.lg, fontWeight: '900' },
    statLabel: { fontSize: 10, fontWeight: '700', textAlign: 'center' },

    revenueBox: {
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
      gap: 12,
      ...shadows.sm
    },
    revenueHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center'
    },
    revIconCircle: {
      width: 36,
      height: 36,
      borderRadius: radius.full,
      justifyContent: 'center',
      alignItems: 'center'
    },
    revenueSectionTitle: {
      fontSize: typography.base,
      fontWeight: '800'
    },
    revenueSectionSubtitle: {
      fontSize: typography.xs,
      fontWeight: '600'
    },
    viewDetailsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.full
    },
    viewDetailsBtnText: {
      fontSize: typography.xs,
      fontWeight: '800'
    },

    grandEgpCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: radius.md,
      paddingHorizontal: 14,
      paddingVertical: 10
    },
    grandEgpLabel: {
      fontSize: typography.xs,
      fontWeight: '700'
    },
    grandEgpValue: {
      fontSize: typography.lg,
      fontWeight: '900'
    },

    currencyChipsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8
    },
    currencyPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.md,
      borderWidth: 1
    },
    currName: {
      fontSize: typography.xs,
      fontWeight: '700'
    },
    currSum: {
      fontSize: typography.sm,
      fontWeight: '900'
    },
    noRevenueText: {
      fontSize: typography.xs,
      fontWeight: '600',
      paddingVertical: 4
    },

    hubCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, ...shadows.sm },
    hubIcon: { width: 44, height: 44, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
    hubTitle: { fontSize: typography.base, fontWeight: '800' },
    hubDesc: { fontSize: typography.xs, marginTop: 2 },
  });
}

export default memo(SuperAdminDashboardView);
