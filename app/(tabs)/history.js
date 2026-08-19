import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, TextInput,
  RefreshControl, ActivityIndicator, TouchableOpacity, DeviceEventEmitter
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ticketService } from '../../src/services/services';
import { getCachedTickets, getQueue } from '../../src/services/offlineStorage';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import TripGroup from '../../src/components/TripGroup';
import PrinterModal from '../../src/components/PrinterModal';
import { Filter, Search, X, Camera } from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';

export default function HistoryScreen() {
  const { THEME } = useTheme();
  const { userRole, isSuperAdmin } = useAuth();
  const styles = useMemo(() => createStyles(THEME), [THEME]);

  useEffect(() => {
    if (userRole === 'photographer' && !isSuperAdmin) {
      router.replace('/(tabs)');
    }
  }, [userRole, isSuperAdmin]);

  const [groups, setGroups] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [printTicket, setPrintTicket] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);

  const groupByTrip = (tickets) => {
    const acc = {};
    tickets.forEach((t) => {
      const key = t.trip?._id || t.trip || 'unknown';
      if (!acc[key]) acc[key] = { trip: t.trip || { _id: key }, tickets: [] };
      acc[key].tickets.push(t);
    });
    return Object.values(acc).sort((a, b) => {
      const da = new Date(a.trip?.tripDate || 0);
      const db = new Date(b.trip?.tripDate || 0);
      return db - da;
    });
  };

  const mergePendingTickets = useCallback((serverGroups, pendingQueue) => {
    const groupsCopy = serverGroups.map(g => ({ ...g, tickets: [...(g.tickets || [])] }));

    // 1. Apply pending UPDATE operations inline to existing tickets
    pendingQueue.forEach((q) => {
      if (q.type === 'UPDATE' && q.targetId) {
        for (const g of groupsCopy) {
          const idx = g.tickets.findIndex((t) => String(t._id) === String(q.targetId));
          if (idx !== -1) {
            g.tickets[idx] = {
              ...g.tickets[idx],
              ...q.data,
              _isPendingUpdate: true,
              _syncFailed: q.status === 'failed',
              _syncError: q.errorMessage,
            };
            break;
          }
        }
      }
    });

    // 2. Map pending CREATE operations as new tickets
    const pendingTickets = pendingQueue
      .filter((q) => q.type === 'CREATE')
      .map((q) => ({
        ...q.data,
        _id: `offline_${q.id}`,
        _isPending: true,
        _syncFailed: q.status === 'failed',
        _syncError: q.errorMessage,
        serialNumber: q.data.serialNumber || 'OFFLINE',
      }));

    pendingTickets.forEach((t) => {
      const tripId = t.trip?._id || t.trip || 'unknown';
      const existingGroup = groupsCopy.find((g) => (g.trip?._id || g.trip) === tripId);

      if (existingGroup) {
        const alreadyExists = existingGroup.tickets.some((st) => st.serialNumber === t.serialNumber);
        if (!alreadyExists) {
          existingGroup.tickets.unshift(t);
        }
      } else {
        groupsCopy.unshift({
          trip: t.trip && typeof t.trip === 'object' ? t.trip : { _id: tripId, name: 'Offline Trip' },
          tickets: [t]
        });
      }
    });

    return groupsCopy;
  }, []);

  const fetchTickets = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const queue = await getQueue();
    const pendingQueue = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
    setPendingCount(pendingQueue.length);

    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await ticketService.getAll(params);
      if (res.data.success) {
        const serverGroups = res.data.data || [];
        const merged = mergePendingTickets(serverGroups, pendingQueue);
        setGroups(merged);
        setFiltered(merged);
      }
    } catch {
      const cached = await getCachedTickets();
      let filteredCached = cached;
      if (startDate || endDate) {
        filteredCached = cached.filter((t) => {
          const tDate = t.trip?.tripDate ? new Date(t.trip.tripDate).toLocaleDateString('en-CA') : '';
          if (startDate && tDate < startDate) return false;
          if (endDate && tDate > endDate) return false;
          return true;
        });
      }
      const serverGroups = groupByTrip(filteredCached);
      const merged = mergePendingTickets(serverGroups, pendingQueue);
      setGroups(merged);
      setFiltered(merged);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [startDate, endDate, mergePendingTickets]);

  // Focus effect for automatic refresh when returning to tab
  useFocusEffect(
    useCallback(() => {
      fetchTickets(true);
    }, [fetchTickets])
  );

  // Event emitter listener for instant additions
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('tickets-updated', () => {
      fetchTickets(true);
    });
    return () => sub.remove();
  }, [fetchTickets]);

  useEffect(() => {
    if (!search.trim()) { setFiltered(groups); return; }
    const q = search.toLowerCase();
    const result = groups
      .map((g) => ({
        ...g,
        tickets: g.tickets.filter(
          (t) =>
            t.clientName?.toLowerCase().includes(q) ||
            t.serialNumber?.toLowerCase().includes(q) ||
            t.hotel?.toLowerCase().includes(q) ||
            String(t.roomNumber || '').includes(q)
        ),
      }))
      .filter((g) => g.tickets.length > 0);
    setFiltered(result);
  }, [search, groups]);

  const onRefresh = async () => { setRefreshing(true); await fetchTickets(); setRefreshing(false); };
  const totalCount = groups.reduce((s, g) => s + (g.tickets?.length || 0), 0);

  if (loading) return (
    <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary} /></View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <AppHeader title="سجل التذاكر" subtitle={`${totalCount} تذكرة محفوظة`} />

      {/* Search Input Bar */}
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.sm }}>
        <View style={styles.searchContainer}>
          <Search size={18} color={THEME.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="بحث برقم التذكرة، العميل، أو الفندق..."
            placeholderTextColor={THEME.textMuted}
            textAlign="right"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={16} color={THEME.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Date Filters */}
      <View style={styles.dateRow}>
        <View style={styles.dateInputContainer}>
          <TextInput
            style={styles.dateInput}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="من: YYYY-MM-DD"
            placeholderTextColor={THEME.textMuted}
            scrollEnabled={false}
            multiline={false}
          />
        </View>
        <View style={styles.dateInputContainer}>
          <TextInput
            style={styles.dateInput}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="إلى: YYYY-MM-DD"
            placeholderTextColor={THEME.textMuted}
            scrollEnabled={false}
            multiline={false}
          />
        </View>
        <TouchableOpacity style={styles.searchBtn} onPress={fetchTickets}>
          <Filter color="#fff" size={16} />
          <Text style={styles.searchBtnText}>تصفية</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => item.trip?._id || String(i)}
        renderItem={({ item }) => (
          <TripGroup
            trip={item.trip}
            tickets={item.tickets}
            onPrint={(t) => setPrintTicket(t)}
            onEdit={(t) => router.push(`/tickets/${t._id}/edit`)}
          />
        )}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <Camera color={THEME.primary} size={32} />
            </View>
            <Text style={styles.emptyText}>لا توجد تذاكر مسجلة</Text>
          </View>
        }
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}
      />
      {printTicket && <PrinterModal ticket={printTicket} onClose={() => setPrintTicket(null)} />}
    </View>
  );
}

const createStyles = (THEME) => StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  
  headerContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: THEME.bg,
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  headerTitle: { fontSize: typography['2xl'], fontWeight: '900', color: THEME.text },
  headerSubtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.lg },
  countNumber: { fontSize: typography.sm, color: THEME.primary, fontWeight: '800' },
  countText: { fontSize: typography.sm, color: THEME.textMuted },
  
  headerActions: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  refreshBtn: {
    width: 48, height: 48, backgroundColor: THEME.surface, borderRadius: radius.md,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: THEME.border, ...shadows.sm,
  },
  searchContainer: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: THEME.surface,
    borderWidth: 1, borderColor: THEME.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 48,
    ...shadows.sm,
  },
  searchIcon: { marginRight: 8 },
  search: {
    flex: 1, height: '100%', paddingVertical: 0, fontSize: typography.base, color: THEME.text,
  },

  dateRow: {
    flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md, backgroundColor: THEME.bg,
  },
  dateInputContainer: {
    flex: 1, backgroundColor: THEME.surface,
    borderWidth: 1, borderColor: THEME.border, borderRadius: radius.md,
    height: 44,
  },
  dateInput: {
    height: '100%', paddingHorizontal: spacing.sm, paddingVertical: 0, fontSize: typography.sm, color: THEME.text, textAlign: 'center'
  },
  searchBtn: { 
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: THEME.primary, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center',
    ...shadows.sm
  },
  searchBtnText: { color: '#fff', fontWeight: '800', fontSize: typography.sm },
  
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: THEME.surface,
    borderRadius: radius.lg,
    borderWidth: 1, borderStyle: 'dashed', borderColor: THEME.border,
    marginTop: spacing.xl,
  },
  emptyIconBg: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.primary + '1a',
    justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg,
  },
  emptyText: { fontSize: typography.lg, fontWeight: '700', color: THEME.text },
});
