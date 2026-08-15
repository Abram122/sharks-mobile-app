import { useState, useEffect, useCallback, useRef } from 'react';
import { DeviceEventEmitter } from 'react-native';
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

export default function TodayTickets() {
  const { THEME } = useTheme();
  const { user } = useAuth();

  const userRole = user?.role || user?.admin?.role;
  const isDelivery = userRole === 'delivery-responsible';
  const isSuperAdmin =
    userRole === 'super-admin' || userRole === 'superadmin' ||
    userRole === 'admin' || user?.isAdmin === true;

  useEffect(() => {
    if (isDelivery) {
      router.replace('/(tabs)/deliveries');
    }
  }, [isDelivery]);

  const [groups, setGroups] = useState([]);
  const [assignedTrips, setAssignedTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false); // lightweight re-fetch indicator (no skeleton)
  const [pendingCount, setPendingCount] = useState(0);
  const [printTicket, setPrintTicket] = useState(null);
  const notificationFiredRef = useRef(false);
  const isFirstLoadRef = useRef(true); // distinguish first load vs. background re-fetch

  const checkNetwork = async () => {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected ?? true;
  };

  const mergePendingTickets = useCallback((serverGroups, pendingQueue, cachedTrips = []) => {
    const groupsCopy = JSON.parse(JSON.stringify(serverGroups));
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
      const tripId = t.trip?._id || t.trip || 'unknown';
      const existingGroup = groupsCopy.find((g) => (g.trip?._id || g.trip) === tripId);
      if (existingGroup) {
        const alreadyExists = existingGroup.tickets.some((st) => st.serialNumber === t.serialNumber);
        if (!alreadyExists) existingGroup.tickets.unshift(t);
      } else {
        const foundTrip = cachedTrips.find((ctr) => String(ctr._id) === String(tripId));
        groupsCopy.push({
          trip: foundTrip || (t.trip && typeof t.trip === 'object' ? t.trip : { _id: tripId, name: 'Offline Trip' }),
          tickets: [t]
        });
      }
    });

    return groupsCopy;
  }, []);

  const loadFromCache = useCallback(async () => {
    const cached = await getCachedTickets();
    const queue = await getQueue();
    const pendingQueue = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
    const cachedTrips = await getCachedFormData('trips') || [];
    const today = new Date();
    const todayTickets = cached.filter((t) => {
      if (t.day && t.month && t.year) {
        return t.day === today.getDate() && t.month === today.getMonth() + 1 && t.year === today.getFullYear();
      }
      return false;
    });

    const cachedAssignedTrips = await getCachedFormData('assigned_trips') || [];
    setAssignedTrips(cachedAssignedTrips.length > 0 ? cachedAssignedTrips : cachedTrips);

    const grouped = {};
    todayTickets.forEach((t) => {
      const key = t.trip?._id || t.trip || 'unknown';
      if (!grouped[key]) grouped[key] = { trip: t.trip || { _id: key }, tickets: [] };
      grouped[key].tickets.push(t);
    });

    const serverGroups = Object.values(grouped);
    const merged = mergePendingTickets(serverGroups, pendingQueue, cachedTrips);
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
          ticketService.getAll({ deliveryDate: today }),
          tripService.getToday(today).catch(() => ({ data: { data: [] } }))
        ]);

        const myTrips = Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : [];
        setAssignedTrips(myTrips);
        await cacheFormData('assigned_trips', myTrips);

        // Schedule local reminder — only once per day
        if (myTrips.length > 0 && !notificationFiredRef.current) {
          const todayKey = `notif_fired_${today}`;
          const alreadyFired = await AsyncStorage.getItem(todayKey).catch(() => null);
          if (!alreadyFired) {
            const vesselNames = myTrips
              .map(t => t.boatId?.name || t.submarineId?.name || t.speedId?.name || t.supplierId?.name)
              .filter(Boolean);
            const vesselText = vesselNames.length > 0 ? vesselNames.join('، ') : 'رحلة البحر';
            await notificationService.scheduleLocal(
              '🌊 رحلتك البحرية اليوم',
              `تم تعيينك اليوم على (${vesselText}). نتمنى لك يوماً سعيداً!`,
              { route: '/(tabs)' }
            );
            await AsyncStorage.setItem(todayKey, '1').catch(() => {});
            notificationFiredRef.current = true;
          }
        }

        if (res.data.success) {
          let serverGroups = res.data.data || [];
          if (myTrips.length > 0) {
            const myTripIds = new Set(myTrips.map(t => String(t._id || t.id)));
            serverGroups = serverGroups.filter(g => {
              const gTripId = String(g.trip?._id || g.trip || '');
              return myTripIds.has(gTripId) || (g.tickets && g.tickets.length > 0);
            });
          }
          const merged = mergePendingTickets(serverGroups, pendingItems, cachedTrips);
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
    // Only show the full skeleton on the very first load.
    // Subsequent re-fetches (focus, tickets-updated) just update data silently.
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
      // Show a subtle syncing indicator instead of the full skeleton loader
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

  // Route: Super Admin Dashboard
  if (isSuperAdmin) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: THEME.background }} edges={['top']}>
        <SuperAdminDashboardView THEME={THEME} onRefresh={onRefresh} refreshing={refreshing} />
      </SafeAreaView>
    );
  }

  // Route: Photographer Home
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
