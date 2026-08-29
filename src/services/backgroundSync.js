import { Platform, DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getQueue, removeFromQueue, updateQueueItem, setCachedTickets, cacheFormData } from './offlineStorage';
import { notificationService } from './notificationService';
import api from './api';

const SYNC_TASK = 'SHARKS_BACKGROUND_SYNC';

// ─── Fetch today's tickets from the server and update the local cache ──────────
export const refreshTicketCache = async () => {
  try {
    const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const res = await api.get('/tickets', { params: { deliveryDate: today } });
    if (res.data?.success) {
      const serverGroups = res.data.data || [];
      const allTickets = serverGroups.flatMap((g) => g.tickets || []);
      await setCachedTickets(allTickets);
      return { refreshed: true, count: allTickets.length };
    }
    return { refreshed: false, count: 0 };
  } catch (err) {
    console.warn('[BGSync] Cache refresh failed:', err.message);
    return { refreshed: false, count: 0 };
  }
};

// ─── Fetch and cache lists needed for offline ticket creation dropdowns ───────
export const refreshFormCache = async () => {
  try {
    const todayStr = new Date().toLocaleDateString('en-CA');
    const [tripsRes, toursRes, pmRes, ratesRes, hotelsRes] = await Promise.all([
      api.get('/tickets/trips/today', { params: { date: todayStr } }),
      api.get('/tours'),
      api.get('/payment-methods'),
      api.get('/currency-rates'),
      api.get('/delivery/hotels'),
    ]);

    const trips = Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : [];
    const tours = Array.isArray(toursRes.data?.data) ? toursRes.data.data : [];
    const pms = Array.isArray(pmRes.data?.data) ? pmRes.data.data : [];
    const rates = Array.isArray(ratesRes.data?.data) ? ratesRes.data.data : [];
    const hotels = Array.isArray(hotelsRes.data?.data) ? hotelsRes.data.data : [];

    await cacheFormData('trips', trips);
    await cacheFormData('assigned_trips', trips);
    await cacheFormData('tours', tours);
    await cacheFormData('paymentMethods', pms);
    await cacheFormData('rates', rates);
    await cacheFormData('hotels', hotels);

    return { refreshed: true };
  } catch (err) {
    console.warn('[BGSync] Form cache refresh failed:', err.message);
    return { refreshed: false };
  }
};

// ─── Upload pending/failed queue items to the server ──────────────────────────
// Guard flag: prevents concurrent runSync() calls from backgroundSync + manual trigger
let _isSyncing = false;

const runSync = async () => {
  if (_isSyncing) {
    console.log('[BGSync] Already syncing, skipping concurrent run.');
    return { synced: 0, failed: 0 };
  }
  _isSyncing = true;

  try {
    const queue = await getQueue();
    const pending = queue.filter((q) => q.status === 'pending' || q.status === 'failed');
    if (pending.length === 0) return { synced: 0, failed: 0 };

    const BATCH_SIZE = 20;
    let syncedTotal = 0;
    let failedTotal = 0;

    // Process in batches of 20 to avoid body parser limits and database write timeouts
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      const chunk = pending.slice(i, i + BATCH_SIZE);

      try {
        const batchItems = chunk.map((q) => ({
          type: q.type === 'CREATE' ? 'create' : 'update',
          localId: q.id,
          syncKey: q.syncKey || q.id,   // idempotency key
          data: q.data,
          targetId: q.targetId || null,
        }));

        const res = await api.post('/sync/tickets', { queue: batchItems });
        const results = res.data?.results || [];

        for (const result of results) {
          const localId = result.localId;
          if (result.success) {
            await removeFromQueue(localId);
            syncedTotal++;
          } else {
            // Keep retryable failures as 'pending'; mark permanent errors as 'failed'
            await updateQueueItem(localId, {
              status: result.retryable !== false ? 'pending' : 'failed',
              errorMessage: result.error || 'Sync failed',
            });
            failedTotal++;
          }
        }
      } catch (err) {
        // Network / server error — leave all items in this chunk as pending for next retry
        console.warn('[BGSync] Batch sync chunk failed, will retry:', err.message);
        for (const item of chunk) {
          await updateQueueItem(item.id, {
            status: 'pending',
            errorMessage: err.message,
          });
        }
        failedTotal += chunk.length;
      }
    }

    if (syncedTotal > 0) {
      DeviceEventEmitter.emit('tickets-updated');
    }

    return { synced: syncedTotal, failed: failedTotal };
  } finally {
    _isSyncing = false;
  }
};


// ─── Full background job: sync queue + refresh cache + notify ─────────────────
const runFullBackgroundJob = async () => {
  // Do not run background job or send local notifications if user is not logged in
  const token = await AsyncStorage.getItem('authToken').catch(() => null);
  if (!token) {
    console.log('[BGSync] No active user session - skipping background job.');
    return { synced: 0, failed: 0, refreshed: false, count: 0 };
  }

  const todayKey = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  // Key from 2 days ago — safe to remove to keep AsyncStorage lean
  const staleKey = new Date(Date.now() - 86400000 * 2).toLocaleDateString('en-CA');

  // 1. Upload any pending offline tickets
  const { synced, failed } = await runSync();

  // 2. Always refresh today's ticket cache so the app opens with fresh data
  const { refreshed, count } = await refreshTicketCache();
  await refreshFormCache();

  // 3. Notifications — fire each type at most ONCE per calendar day
  //    to avoid waking photographers repeatedly during background fetches.

  // Sync success: notify only once per day (not on every 15-min cycle)
  if (synced > 0) {
    const syncKey = `notif_sync_${todayKey}`;
    const alreadyNotified = await AsyncStorage.getItem(syncKey).catch(() => null);
    if (!alreadyNotified) {
      await notificationService.scheduleLocal(
        '✅ تمت المزامنة',
        `تم رفع ${synced} تذكرة${synced > 1 ? ' بنجاح' : ''} إلى الخادم`,
        { type: 'sync', silent: true }
      );
      await AsyncStorage.setItem(syncKey, '1').catch(() => {});
      // Clean up stale key from 2 days ago
      AsyncStorage.removeItem(`notif_sync_${staleKey}`).catch(() => {});
    }
  }

  // Cache ready: notify only once per day, and only in early morning window
  const hour = new Date().getHours();
  const isMorning = hour >= 5 && hour < 10; // 5am–10am (not 1am — no one works at 1am)
  if (refreshed && isMorning && count > 0) {
    const cacheKey = `notif_cache_${todayKey}`;
    const alreadyNotified = await AsyncStorage.getItem(cacheKey).catch(() => null);
    if (!alreadyNotified) {
      await notificationService.scheduleLocal(
        '📋 تذاكر اليوم جاهزة',
        `تم تحميل ${count} تذكرة لليوم — يمكنك العمل بدون إنترنت`,
        { type: 'cache_refresh', silent: true }
      );
      await AsyncStorage.setItem(cacheKey, '1').catch(() => {});
      // Clean up stale key from 2 days ago
      AsyncStorage.removeItem(`notif_cache_${staleKey}`).catch(() => {});
    }
  }

  return { synced, failed, refreshed, count };
};

// ─── Register background task — native only ────────────────────────────────────
export const registerBackgroundSync = async () => {
  if (Platform.OS === 'web') {
    console.log('[BGSync] Background tasks not available on web');
    return;
  }
  try {
    const BackgroundFetch = require('expo-background-fetch');
    const TaskManager = require('expo-task-manager');

    // Define the task (must be called before registration)
    if (!TaskManager.isTaskDefined(SYNC_TASK)) {
      TaskManager.defineTask(SYNC_TASK, async () => {
        try {
          const { synced, refreshed } = await runFullBackgroundJob();
          return synced > 0 || refreshed
            ? BackgroundFetch.BackgroundFetchResult.NewData
            : BackgroundFetch.BackgroundFetchResult.NoData;
        } catch {
          return BackgroundFetch.BackgroundFetchResult.Failed;
        }
      });
    }

    const isRegistered =
      (await BackgroundFetch.getStatusAsync()) !== null &&
      (await TaskManager.isTaskRegisteredAsync(SYNC_TASK));

    if (!isRegistered) {
      await BackgroundFetch.registerTaskAsync(SYNC_TASK, {
        minimumInterval: 15 * 60, // every 15 minutes
        stopOnTerminate: false,   // keep running when app is closed
        startOnBoot: true,        // start after device reboot
      });
    }
    console.log('[BGSync] Registered');
  } catch (err) {
    console.warn('[BGSync] Registration failed:', err.message);
  }
};

// ─── Optional User-Triggered Battery Optimization Request (Android only) ────
// Call this from Settings UI when explicitly requested by user to prevent Play Store rejection
export const promptBatteryOptimizationExemption = async () => {
  if (Platform.OS !== 'android') return false;
  try {
    const IntentLauncher = require('expo-intent-launcher');
    const Application = require('expo-application');
    const pkg = Application.applicationId;
    if (pkg) {
      await IntentLauncher.startActivityAsync(
        IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        { data: `package:${pkg}` }
      );
      return true;
    }
  } catch (battErr) {
    console.warn('[BGSync] Battery opt prompt skipped:', battErr.message);
  }
  return false;
};

// ─── Manual trigger — called on app open / reconnect ──────────────────────────
// Runs the full job (sync queue + cache refresh) and returns results.
export const triggerManualSync = async () => {
  try {
    return await runFullBackgroundJob();
  } catch (err) {
    console.warn('[BGSync] Manual sync failed:', err.message);
    return { synced: 0, failed: 0, refreshed: false, count: 0 };
  }
};

