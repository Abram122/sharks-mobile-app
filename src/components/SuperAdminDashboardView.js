import React, { memo, useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator, ScrollView
} from 'react-native';
import { router } from 'expo-router';
import {
  ticketService, tripService, photographerService
} from '../services/services';
import { radius, typography, shadows, spacing } from '../theme/tokens';
import AppHeader from './AppHeader';
import {
  ShieldCheck, FileText, Ship, PlusCircle, ClipboardList,
  Users, ChevronRight
} from 'lucide-react-native';

/**
 * Super Admin Dashboard view — extracted from app/(tabs)/index.js for
 * single-responsibility and to prevent re-renders from the photographer view state.
 */
function SuperAdminDashboardView({ THEME, onRefresh, refreshing }) {
  const [stats, setStats] = useState({
    ticketsCount: 0,
    tripsCount: 0,
    photographersCount: 0,
    totalsByCurrency: {}
  });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    setLoadingStats(true);
    try {
      const today = new Date().toLocaleDateString('en-CA');
      const [tRes, trRes, phRes] = await Promise.all([
        ticketService.getAll({ date: today }).catch(() => ({ data: [] })),
        tripService.getAll().catch(() => ({ data: [] })),
        photographerService.getAll().catch(() => ({ data: [] }))
      ]);

      const ticketList = Array.isArray(tRes.data) ? tRes.data : tRes.data?.data || [];
      const tripList = Array.isArray(trRes.data) ? trRes.data : trRes.data?.data || [];
      const phList = Array.isArray(phRes.data) ? phRes.data : phRes.data?.data || [];

      const totals = ticketList.reduce((acc, t) => {
        const curr = t.currency || 'USD';
        const amt = Number(t.price || t.totalAmount || 0);
        acc[curr] = (acc[curr] || 0) + amt;
        return acc;
      }, {});

      setStats({
        ticketsCount: ticketList.length,
        tripsCount: tripList.length,
        photographersCount: phList.length,
        totalsByCurrency: totals
      });
    } catch (err) {
      console.warn('Error fetching admin dashboard stats:', err);
    } finally {
      setLoadingStats(false);
    }
  };

  const styles = useMemo(() => createStyles(THEME), [THEME]);

  return (
    <View style={{ flex: 1, backgroundColor: THEME.background }}>
      <AppHeader title="Sharks System" subtitle="لوحة تحكم مدير النظام" />

      <ScrollView
        style={{ flex: 1, backgroundColor: THEME.background }}
        contentContainerStyle={{ padding: spacing.md }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { fetchDashboardStats(); onRefresh(); }}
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
        {loadingStats ? (
          <ActivityIndicator color={THEME.primary} style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.primary + '15' }]}>
                <FileText size={20} color={THEME.primary} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.ticketsCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>تذاكر اليوم</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.success + '15' }]}>
                <Ship size={20} color={THEME.success} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.tripsCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>إجمالي الرحلات</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: THEME.warning + '15' }]}>
                <Users size={20} color={THEME.warning} />
              </View>
              <Text style={[styles.statValue, { color: THEME.text }]}>{stats.photographersCount}</Text>
              <Text style={[styles.statLabel, { color: THEME.textMuted }]}>المصورين النشطين</Text>
            </View>
          </View>
        )}

        {/* Currency Totals Widget */}
        {Object.keys(stats.totalsByCurrency).length > 0 && (
          <View style={[styles.currencyCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
            <Text style={[styles.currencyTitle, { color: THEME.primary }]}>إيرادات التذاكر حسب العملة:</Text>
            <View style={styles.currencyRow}>
              {Object.entries(stats.totalsByCurrency).map(([curr, sum]) => (
                <View key={curr} style={[styles.currencyChip, { backgroundColor: THEME.success + '15' }]}>
                  <Text style={[styles.currLabel, { color: THEME.success }]}>{curr}: {sum.toLocaleString()}</Text>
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
            <Text style={[styles.hubTitle, { color: THEME.text }]}>إدارة التذاكر والفلاتر</Text>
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
