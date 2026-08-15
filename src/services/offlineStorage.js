import AsyncStorage from '@react-native-async-storage/async-storage';

// AsyncStorage works on both native and web in this version of Expo
// (it uses localStorage under the hood on web automatically)

const QUEUE_KEY = 'offline_queue';
const CACHE_KEY = 'cached_tickets';

// ─── Queue Mutex Lock ──────────────────────────────────────────────────────────
// Prevents concurrent read/write race conditions when backgroundSync and
// the UI both attempt to mutate the queue at the same time.
let _queueLock = Promise.resolve();

const withQueueLock = (fn) => {
  // Chain onto the lock. The second arg to .then() is the rejection handler —
  // this ensures errors propagate correctly without re-running fn.
  _queueLock = _queueLock.then(fn, fn);
  return _queueLock;
};

// ─── Offline Queue ────────────────────────────────────────────────────────────

export const getQueue = async () => {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch (parseError) {
      console.error('[Storage] JSON parse failed on offline queue. Moving to recovery.', parseError);
      await AsyncStorage.setItem('offline_queue_corrupted_backup', raw);
      await AsyncStorage.setItem(QUEUE_KEY, '[]');
      return [];
    }
  } catch (err) {
    return [];
  }
};

const saveQueue = async (queue) => {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
};

export const addToQueue = (item) =>
  withQueueLock(async () => {
    const queue = await getQueue();
    const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const entry = { id, ...item, status: 'pending', createdAt: new Date().toISOString() };
    queue.push(entry);
    await saveQueue(queue);
    return id;
  });

export const removeFromQueue = (id) =>
  withQueueLock(async () => {
    const queue = await getQueue();
    await saveQueue(queue.filter((q) => q.id !== id));
  });

export const updateQueueItem = (id, updates) =>
  withQueueLock(async () => {
    const queue = await getQueue();
    const idx = queue.findIndex((q) => q.id === id);
    if (idx !== -1) {
      queue[idx] = { ...queue[idx], ...updates };
      await saveQueue(queue);
    }
  });

// ─── Ticket Cache ─────────────────────────────────────────────────────────────

export const getCachedTickets = async () => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const setCachedTickets = async (tickets) => {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(tickets));
  } catch (e) {
    console.warn('[Cache] Could not save tickets:', e.message);
  }
};

// ─── Form Data Cache (trips, tours, etc.) ─────────────────────────────────────

export const cacheFormData = async (key, data) => {
  try {
    await AsyncStorage.setItem(`form_${key}`, JSON.stringify(data));
  } catch {}
};

export const getCachedFormData = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(`form_${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const clearOfflineStorage = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const offlineKeys = keys.filter(k =>
      k === QUEUE_KEY ||
      k === CACHE_KEY ||
      k.startsWith('form_') ||
      // Notification dedup keys — clear on logout so they don't carry over to a new session
      k.startsWith('notif_sync_') ||
      k.startsWith('notif_cache_') ||
      k.startsWith('notif_fired_')
    );
    if (offlineKeys.length > 0) {
      await AsyncStorage.multiRemove(offlineKeys);
    }
  } catch (e) {
    console.warn('[Cache] Could not clear offline storage:', e.message);
  }
};
