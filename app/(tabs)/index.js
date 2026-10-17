import { useState, useEffect, useCallback, useRef } from 'react';
import { View, DeviceEventEmitter } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as Network from 'expo-network';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ticketService, tripService } from '../../src/services/services';
import {
  getCachedTickets, setCachedTickets, getQueue,
  getCachedFormData, cacheFormData
} from '../../src/services/offlineStorage';
import { notificationService } from '../../src/services/notificationService';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import SuperAdminDashboardView from '../../src/components/SuperAdminDashboardView';
import PhotographerHomeView from '../../src/components/PhotographerHomeView';
import DeliveriesDashboard from './deliveries';
import ErrorBoundary from '../../src/components/ErrorBoundary';

// ── Super Admin Dashboard ──────────────────────────────────────────────────────
function SuperAdminScreen({ THEME }) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => setRefreshing(r => !r);
  return (
    <View style={{ flex: 1, backgroundColor: THEME.background }}>
      <SuperAdminDashboardView THEME={THEME} onRefresh={onRefresh} refreshing={refreshing} />
    </View>
  );
}

// ── Photographer / Main Home ───────────────────────────────────────────────────
function PhotographerScreen({ THEME, user, isDelivery }) {
  const [groups, setGroups] = useState([]);
  const [assignedTrips, setAssignedTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [printTicket, setPrintTicket] = useState(null);
  const notificationFiredRef = useRef(false);
  const isFirstLoadRef = useRef(true);

  const checkNetwork = async () => {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected ?? true;
  };

  const mergePendingTickets = useCallback((serverGroups, pendingQueue, cachedTrips = []) => {
    const groupsCopy = serverGroups.map(g => ({ ...g, tickets: [...(g.tickets || [])] }));
    const today = new Date();
    const todayDay = today.getDate();
    const todayMonth = today.getMonth() + 1;
    const todayYear = today.getFullYear();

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

    const pendingTickets = pendingQueue
      .filter((q) => q.type === 'CREATE')
      .map((q) => ({
        ...q.data,
        _id: `offline_${q.id}`,
        _isPending: true,
        _syncFailed: q.status === 'failed',
        _syncError: q.errorMessage,
        _createdAt: q.createdAt,
        serialNumber: q.data.serialNumber || 'OFFLINE',
      }))
      .filter((t) => {
        const tripId = t.trip?._id || t.trip;
        const foundTrip = cachedTrips.find((ctr) => String(ctr._id) === String(tripId));
        const tripDateStr = foundTrip?.tripDate || t.trip?.tripDate;
        if (tripDateStr) {
          const d = new Date(tripDateStr);
          return d.getDate() === todayDay && d.getMonth() + 1 === todayMonth && d.getFullYear() === todayYear;
        }
        if (t._createdAt) {
          const d = new Date(t._createdAt);
          return d.getDate() === todayDay && d.getMonth() + 1 === todayMonth && d.getFullYear() === todayYear;
        }
        return true;
      });

    pendingTickets.forEach((t) => {
      const tripId = t.trip?._id || t.trip;
      const existingGroup = groupsCopy.find((g) => String(g.trip?._id) === String(tripId));
      if (existingGroup) {
        const alreadyExists = existingGroup.tickets.some((st) =>
          (st.serialNumber && st.serialNumber !== 'OFFLINE' && st.serialNumber === t.serialNumber) ||
          (st.offlineLocalId && String(st.offlineLocalId) === String(t._id).replace('offline_', '')) ||
          (String(st._id) === String(t._id))
        );
        if (!alreadyExists) {
          existingGroup.tickets.unshift(t);
        }
      } else {
        const tripData = cachedTrips.find((ctr) => String(ctr._id) === String(tripId)) || t.trip || { _id: tripId };
        groupsCopy.unshift({ trip: tripData, tickets: [t] });
      }
    });

    return groupsCopy;
  }, []);

  const loadFromCache = useCallback(async () => {
    const cachedTickets = await getCachedTickets();
    const queue = await getQueue();
    const pendingItems = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
    setPendingCount(pendingItems.length);

    const cachedTrips = await getCachedFormData('trips') || [];
    const today = new Date();
    const todayDay = today.getDate();
    const todayMonth = today.getMonth() + 1;
    const todayYear = today.getFullYear();

    const todayTickets = cachedTickets.filter((t) => {
      const d = new Date(t.createdAt || t._createdAt || 0);
      return d.getDate() === todayDay && d.getMonth() + 1 === todayMonth && d.getFullYear() === todayYear;
    });

    const todayDateStr = today.toLocaleDateString('en-CA');
    const cachedAssignedTrips = await getCachedFormData('assigned_trips') || [];
    const validAssignedTrips = cachedAssignedTrips.filter(t => t.tripDate && new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
    const validCachedTrips = (cachedTrips || []).filter(t => t.tripDate && new Date(t.tripDate).toLocaleDateString('en-CA') === todayDateStr);
    const effectiveTrips = validAssignedTrips.length > 0 ? validAssignedTrips : validCachedTrips;
    setAssignedTrips(effectiveTrips);

    const grouped = {};
    // Ensure all assigned trips exist in grouped
    effectiveTrips.forEach(tr => {
      const key = String(tr._id || tr.id);
      grouped[key] = { trip: tr, tickets: [] };
    });

    todayTickets.forEach((t) => {
      const key = String(t.trip?._id || t.trip || 'unknown');
      if (!grouped[key]) grouped[key] = { trip: t.trip || { _id: key }, tickets: [] };
      grouped[key].tickets.push(t);
    });

    const serverGroups = Object.values(grouped);
    const merged = mergePendingTickets(serverGroups, pendingItems, effectiveTrips);
    setGroups(merged);
  }, [mergePendingTickets]);

  const fetchData = useCallback(async () => {
    const online = await checkNetwork();
    const queue = await getQueue();
    const pendingItems = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
    const cachedTrips = await getCachedFormData('trips') || [];
    setPendingCount(pendingItems.length);

    if (online) {
      try {
        const today = new Date().toLocaleDateString('en-CA');
        const [res, tripsRes] = await Promise.all([
          ticketService.getAll({ deliveryDate: today }).catch(err => {
            console.warn('[Today] ticketService.getAll error:', err.message);
            return { data: { success: false, data: [] } };
          }),
          tripService.getToday(today).catch(() => ({ data: { data: [] } }))
        ]);

        const myTrips = Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : [];
        setAssignedTrips(myTrips);
        await cacheFormData('assigned_trips', myTrips);
        await cacheFormData('trips', myTrips);

        if (myTrips.length > 0 && !notificationFiredRef.current) {
          const isPhotographer = user?.role === 'photographer';
          const isSuperAdmin = user?.role === 'super-admin' || user?.role === 'superadmin' || user?.role === 'accountant';

          // Filter strictly for photographer's own assigned trips if role is photographer
          let tripsToNotify = myTrips;
          if (isPhotographer && user?.employee) {
            const empId = (user.employee?._id || user.employee)?.toString();
            tripsToNotify = myTrips.filter(t => 
              empId && (t.photographers || []).some(p => (p._id || p)?.toString() === empId)
            );
          }

          if (tripsToNotify.length > 0 || isSuperAdmin) {
            const todayKey = `notif_fired_${user?._id || 'user'}_${today}`;
            const alreadyFired = await AsyncStorage.getItem(todayKey).catch(() => null);
            if (!alreadyFired) {
              const vesselNames = tripsToNotify
                .map(t => t.boatId?.name || t.submarineId?.name || t.speedId?.name || t.supplierId?.name)
                .filter(Boolean);
              const vesselText = vesselNames.length > 0 ? vesselNames.join('، ') : 'رحلة البحر';

              const title = isSuperAdmin ? '📊 جدول رحلات اليوم' : '🌊 رحلتك البحرية اليوم';
              const body = isSuperAdmin
                ? `يوجد اليوم إجمالي ${myTrips.length} رحلة مسجلة في النظام.`
                : `تم تعيينك اليوم على (${vesselText}). نتمنى لك يوماً سعيداً!`;

              await notificationService.scheduleLocal(
                title,
                body,
                { route: '/(tabs)' }
              );
              await AsyncStorage.setItem(todayKey, '1').catch(() => {});
              notificationFiredRef.current = true;
            }
          }
        }

        if (res.data.success) {
          let serverGroups = res.data.data || [];

          // Make sure every assigned trip is present in serverGroups
          if (myTrips.length > 0) {
            const existingTripIds = new Set(serverGroups.map(g => String(g.trip?._id || g.trip || '')));
            myTrips.forEach(tr => {
              const trId = String(tr._id || tr.id);
              if (!existingTripIds.has(trId)) {
                serverGroups.push({ trip: tr, tickets: [] });
                existingTripIds.add(trId);
              }
            });

            // Keep groups that are either in myTrips or have tickets
            const myTripIds = new Set(myTrips.map(t => String(t._id || t.id)));
            serverGroups = serverGroups.filter(g => {
              const gTripId = String(g.trip?._id || g.trip || '');
              return myTripIds.has(gTripId) || (g.tickets && g.tickets.length > 0);
            });
          }

          const merged = mergePendingTickets(serverGroups, pendingItems, myTrips.length > 0 ? myTrips : cachedTrips);
          setGroups(merged);
          const allTickets = serverGroups.flatMap((g) => g.tickets || []);
          await setCachedTickets(allTickets);
        }
      } catch (err) {
        console.warn('[Today] API error, loading cache:', err.message);
        await loadFromCache();
      }
    } else {
      await loadFromCache();
    }
    if (isFirstLoadRef.current) {
      isFirstLoadRef.current = false;
    }
    setLoading(false);
  }, [loadFromCache, mergePendingTickets]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('tickets-updated', async () => {
      setSyncing(true);
      await fetchData();
      setSyncing(false);
    });
    return () => sub.remove();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData().finally(() => setRefreshing(false));
  };

  const hasAssignedTrips = assignedTrips.length > 0 || groups.length > 0;
  const totalTicketsCount = groups.reduce((acc, g) => acc + (g.tickets?.length || 0), 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.background }} edges={['top']}>
      <PhotographerHomeView
        groups={groups}
        loading={loading}
        syncing={syncing}
        refreshing={refreshing}
        onRefresh={onRefresh}
        hasAssignedTrips={hasAssignedTrips}
        pendingCount={pendingCount}
        totalTicketsCount={totalTicketsCount}
        user={user}
        printTicket={printTicket}
        onPrint={setPrintTicket}
        onClosePrint={() => setPrintTicket(null)}
        THEME={THEME}
      />
    </SafeAreaView>
  );
}

// ── Entry point — routes by role ───────────────────────────────────────────────
export default function TodayTickets() {
  const { THEME } = useTheme();
  const { user, isSuperAdmin, isDelivery } = useAuth();

  // If not authenticated (or logging out), render nothing while redirecting to /login
  if (!user) {
    return null;
  }

  if (isSuperAdmin) {
    return (
      <ErrorBoundary THEME={THEME} title="لوحة تحكم الإدارة غير متاحة مؤقتاً">
        <SuperAdminScreen THEME={THEME} />
      </ErrorBoundary>
    );
  }

  if (isDelivery) {
    return (
      <ErrorBoundary THEME={THEME} title="جدول التسليمات غير متاح مؤقتاً">
        <DeliveriesDashboard />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary THEME={THEME} title="جدول تذاكر اليوم غير متاح مؤقتاً">
      <PhotographerScreen THEME={THEME} user={user} isDelivery={isDelivery} />
    </ErrorBoundary>
  );
}
