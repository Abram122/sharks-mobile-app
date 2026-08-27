import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Multi-Tier Smart Cache Engine
 * Tier 1: In-Memory RAM Cache (0ms instant access)
 * Tier 2: AsyncStorage Disk Cache (Persistent across app restarts)
 * Features:
 * - Stale-While-Revalidate (SWR): returns cached data immediately while refreshing in background if stale
 * - In-flight request deduplication: prevents multiple simultaneous calls for the same resource
 * - TTL (Time-To-Live) management per data category
 * - Mutation-based cache invalidation
 */

// Default TTL configurations (in milliseconds)
export const CACHE_TTL = {
  // Static / Master data (boats, submarines, tours, hotels, suppliers, payment methods, rules)
  MASTER_DATA: {
    MEMORY: 1000 * 60 * 60 * 2,    // 2 hours in RAM
    STORAGE: 1000 * 60 * 60 * 24,  // 24 hours on Disk
  },
  // Semi-dynamic data (currency rates, photographers)
  SEMI_DYNAMIC: {
    MEMORY: 1000 * 60 * 15,        // 15 minutes in RAM
    STORAGE: 1000 * 60 * 60 * 2,   // 2 hours on Disk
  },
  // Dynamic daily data (trips, tasks, today tickets)
  DYNAMIC: {
    MEMORY: 1000 * 60 * 2,         // 2 minutes in RAM
    STORAGE: 1000 * 60 * 30,       // 30 minutes on Disk
  },
};

const CACHE_PREFIX = 'smart_cache_';
const memoryCache = new Map();
const inFlightRequests = new Map();

class SmartCache {
  /**
   * Fetch with Cache (SWR Strategy)
   * @param {string} key - Unique cache key
   * @param {Function} fetcher - Async function returning axios response or raw data
   * @param {Object} options - { memoryTtl, storageTtl, forceRefresh }
   */
  async fetch(key, fetcher, options = {}) {
    const memoryTtl = options.memoryTtl ?? CACHE_TTL.MASTER_DATA.MEMORY;
    const storageTtl = options.storageTtl ?? CACHE_TTL.MASTER_DATA.STORAGE;
    const forceRefresh = options.forceRefresh ?? false;
    const now = Date.now();

    // 1. Check RAM Memory Cache (Tier 1)
    if (!forceRefresh && memoryCache.has(key)) {
      const entry = memoryCache.get(key);
      const isMemoryFresh = (now - entry.timestamp) < memoryTtl;
      const isStorageFresh = (now - entry.timestamp) < storageTtl;

      if (isMemoryFresh) {
        return { data: entry.data, fromCache: true, source: 'ram' };
      }

      // Memory is stale, but if within storage TTL, return stale data immediately and revalidate in background
      if (isStorageFresh) {
        this._revalidateInBackground(key, fetcher, options);
        return { data: entry.data, fromCache: true, source: 'ram_swr' };
      }
    }

    // 2. Check Disk Cache (Tier 2 - AsyncStorage)
    if (!forceRefresh) {
      try {
        const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
        if (raw) {
          const entry = JSON.parse(raw);
          const isStorageFresh = (now - entry.timestamp) < storageTtl;

          // Populate RAM cache
          memoryCache.set(key, entry);

          if (isStorageFresh) {
            // Check if memory TTL expired to trigger background revalidation
            if ((now - entry.timestamp) >= memoryTtl) {
              this._revalidateInBackground(key, fetcher, options);
            }
            return { data: entry.data, fromCache: true, source: 'disk' };
          }
        }
      } catch (e) {
        console.warn(`[SmartCache] Error reading disk cache for key "${key}":`, e.message);
      }
    }

    // 3. Cache Miss or Force Refresh - Execute Network Fetch with In-Flight Deduplication
    const resData = await this._dedupFetch(key, fetcher, options);
    return { data: resData, fromCache: false, source: 'network' };
  }

  /**
   * In-Flight Request Deduplication:
   * If multiple components request the exact same key simultaneously,
   * only 1 network request is dispatched and all share the result.
   */
  _dedupFetch(key, fetcher, options) {
    if (inFlightRequests.has(key)) {
      return inFlightRequests.get(key);
    }

    const promise = (async () => {
      try {
        const response = await fetcher();
        const data = response?.data !== undefined ? response.data : response;
        
        // Save to RAM and Storage
        await this.set(key, data, options);
        return data;
      } finally {
        inFlightRequests.delete(key);
      }
    })();

    inFlightRequests.set(key, promise);
    return promise;
  }

  /**
   * Background silent revalidation without blocking UI
   */
  _revalidateInBackground(key, fetcher, options) {
    if (!inFlightRequests.has(key)) {
      this._dedupFetch(key, fetcher, { ...options, isBackground: true }).catch(err => {
        console.log(`[SmartCache] Background revalidation failed for "${key}":`, err.message);
      });
    }
  }

  /**
   * Store data in both RAM and AsyncStorage
   */
  async set(key, data, options = {}) {
    const entry = {
      timestamp: Date.now(),
      data,
    };

    // Store in RAM
    memoryCache.set(key, entry);

    // Store in AsyncStorage (async, non-blocking)
    try {
      await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
    } catch (e) {
      console.warn(`[SmartCache] Failed to write disk cache for "${key}":`, e.message);
    }
  }

  /**
   * Synchronous RAM get (instant check)
   */
  getSync(key) {
    if (memoryCache.has(key)) {
      return memoryCache.get(key).data;
    }
    return null;
  }

  /**
   * Invalidate specific keys or patterns
   */
  async invalidate(...keys) {
    const keysToRemove = [];
    
    for (const key of keys) {
      // Remove from RAM
      for (const memKey of memoryCache.keys()) {
        if (memKey === key || memKey.startsWith(`${key}_`)) {
          memoryCache.delete(memKey);
          keysToRemove.push(`${CACHE_PREFIX}${memKey}`);
        }
      }
      keysToRemove.push(`${CACHE_PREFIX}${key}`);
    }

    if (keysToRemove.length > 0) {
      try {
        await AsyncStorage.multiRemove(keysToRemove);
      } catch (e) {
        console.warn('[SmartCache] Failed to remove keys from storage:', e.message);
      }
    }
  }

  /**
   * Clear entire Smart Cache (e.g. on user logout)
   */
  async clearAll() {
    memoryCache.clear();
    inFlightRequests.clear();
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = allKeys.filter(k => k.startsWith(CACHE_PREFIX));
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
    } catch (e) {
      console.warn('[SmartCache] Failed to clear all cache:', e.message);
    }
  }

  /**
   * Preload critical static metadata in the background
   */
  async preloadMasterData(services) {
    if (!services) return;
    try {
      const {
        boatService, submarineService, speedService, marinaService,
        tourService, tourGuideService, paymentMethodService, currencyService, hotelService,
        supplierService, photographerService, rulesService
      } = services;

      const preloads = [];
      if (boatService?.getAll) preloads.push(boatService.getAll());
      if (submarineService?.getAll) preloads.push(submarineService.getAll());
      if (speedService?.getAll) preloads.push(speedService.getAll());
      if (marinaService?.getAll) preloads.push(marinaService.getAll());
      if (tourService?.getAll) preloads.push(tourService.getAll());
      if (tourGuideService?.getAll) preloads.push(tourGuideService.getAll());
      if (paymentMethodService?.getAll) preloads.push(paymentMethodService.getAll());
      if (currencyService?.getRates) preloads.push(currencyService.getRates());
      if (hotelService?.getAll) preloads.push(hotelService.getAll());
      if (supplierService?.getAll) preloads.push(supplierService.getAll());
      if (photographerService?.getAll) preloads.push(photographerService.getAll());
      if (rulesService?.getAll) preloads.push(rulesService.getAll('photographer'));

      await Promise.allSettled(preloads);
      console.log('[SmartCache] Master data preloaded.');
    } catch (e) {
      console.warn('[SmartCache] Preload error:', e.message);
    }
  }
}

export const smartCache = new SmartCache();
export default smartCache;
