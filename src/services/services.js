import api, { uploadFormData } from './api';
import smartCache, { CACHE_TTL } from './smartCache';

export const ticketService = {
  getTodaysTrips: (date) =>
    api.get('/tickets/trips/today', date ? { params: { date } } : {}),

  getAll: (params) => api.get('/tickets', { params }),

  getById: (id) => api.get(`/tickets/${id}`),

  create: async (data) => {
    const res = await api.post('/tickets', data);
    smartCache.invalidate('trips', 'assigned_trips', 'tasks');
    return res;
  },

  update: async (id, data) => {
    const res = await api.put(`/tickets/${id}`, data);
    smartCache.invalidate('trips', 'assigned_trips', 'tasks');
    return res;
  },

  delete: async (id) => {
    const res = await api.delete(`/tickets/${id}`);
    smartCache.invalidate('trips', 'assigned_trips', 'tasks');
    return res;
  },

  checkStock: (deliveryMethods) =>
    api.post('/tickets/check-stock', { deliveryMethods }),
};

export const tripService = {
  getToday: (date) => {
    const todayDate = date || new Date().toLocaleDateString('en-CA');
    return api.get('/tickets/trips/today', { params: { date: todayDate } });
  },
  getTomorrow: () => api.get('/tickets/trips/tomorrow'),
  getAll: (params = {}) => {
    // If fetching default list (no search query), cache it with dynamic TTL
    const isDefault = Object.keys(params).length === 0;
    if (isDefault) {
      return smartCache.fetch(
        'trips_all_default',
        () => api.get('/trips', { params: { limit: 100, ...params } }),
        {
          memoryTtl: CACHE_TTL.DYNAMIC.MEMORY,
          storageTtl: CACHE_TTL.DYNAMIC.STORAGE,
        }
      );
    }
    return api.get('/trips', { params: { limit: 100, ...params } });
  },
  createBulk: async (data) => {
    const res = await api.post('/trips/bulk', data);
    smartCache.invalidate('trips', 'trips_today', 'trips_all_default');
    return res;
  },
  create: async (data) => {
    const res = await api.post('/trips', data);
    smartCache.invalidate('trips', 'trips_today', 'trips_all_default');
    return res;
  },
  update: async (id, data) => {
    const res = await api.put(`/trips/${id}`, data);
    smartCache.invalidate('trips', 'trips_today', 'trips_all_default');
    return res;
  },
  delete: async (id) => {
    const res = await api.delete(`/trips/${id}`);
    smartCache.invalidate('trips', 'trips_today', 'trips_all_default');
    return res;
  },
};

// ─── Master / Static Data Services (Cached via smartCache) ────────────────────

export const boatService = {
  getAll: (options = {}) =>
    smartCache.fetch('boats_all', () => api.get('/boats?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const submarineService = {
  getAll: (options = {}) =>
    smartCache.fetch('submarines_all', () => api.get('/submarines?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const speedService = {
  getAll: (options = {}) =>
    smartCache.fetch('speeds_all', () => api.get('/speeds?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const marinaService = {
  getAll: (options = {}) =>
    smartCache.fetch('marina_all', () => api.get('/marina?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const tourService = {
  getAll: (options = {}) =>
    smartCache.fetch('tours_all_v2', () => api.get('/tours?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const tourGuideService = {
  getAll: (options = {}) =>
    smartCache.fetch('tour_guides_all', () => api.get('/tour-guides'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
  create: async (data) => {
    const res = await api.post('/tour-guides', data);
    smartCache.invalidate('tour_guides_all');
    return res;
  },
};

export const paymentMethodService = {
  getAll: (options = {}) =>
    smartCache.fetch('payment_methods_all', () => api.get('/payment-methods'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const currencyService = {
  getRates: (options = {}) =>
    smartCache.fetch('currency_rates_all', () => api.get('/currency-rates'), {
      memoryTtl: CACHE_TTL.SEMI_DYNAMIC.MEMORY,
      storageTtl: CACHE_TTL.SEMI_DYNAMIC.STORAGE,
      ...options,
    }),
};

export const hotelService = {
  getAll: (options = {}) =>
    smartCache.fetch('hotels_all', () => api.get('/delivery/hotels'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const taskService = {
  getAll: (params) => api.get('/tasks', { params }),
  getForPhotographer: () => api.get('/tasks'),
  start: (id) => api.patch(`/tasks/${id}/start`, {}),
  complete: (id) => api.patch(`/tasks/${id}/complete`, {}),
  batchComplete: (taskIds) => api.patch('/tasks/batch-complete', { taskIds }),
  returnToQueue: (id) => api.patch(`/tasks/${id}/return-to-queue`, {}),
  updateDelivery: async (id, data) => {
    if (Array.isArray(data?.photos) && data.photos.length > 0) {
      let lastRes = null;
      for (let idx = 0; idx < data.photos.length; idx++) {
        const photo = data.photos[idx];
        const isLast = idx === data.photos.length - 1;
        const formData = new FormData();
        if (isLast) {
          if (data.cashCollected !== undefined) formData.append('cashCollected', String(data.cashCollected));
          if (data.deliveryNotes !== undefined) formData.append('deliveryNotes', String(data.deliveryNotes));
          if (data.unlockGallery !== undefined) formData.append('unlockGallery', String(data.unlockGallery));
        } else {
          formData.append('unlockGallery', 'false');
        }
        const uri = photo.uri;
        const extMatch = uri ? uri.match(/\.([a-zA-Z0-9]+)(\?|$)/) : null;
        const rawExt = extMatch ? extMatch[1].toLowerCase() : (photo.mimeType?.includes('png') ? 'png' : 'jpg');
        const ext = ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(rawExt) ? rawExt : 'jpg';
        const baseName = (photo.fileName || photo.name || `delivery_${Date.now()}_${idx + 1}`).replace(/\.[^.]+$/, '');
        const name = `${baseName}.${ext}`;
        const type = photo.mimeType || (ext === 'png' ? 'image/png' : 'image/jpeg');
        formData.append('photos', { uri, name, type });
        lastRes = await uploadFormData(`/tasks/${id}/update-delivery`, formData, 'PATCH');
      }
      return lastRes;
    }
    const { photos, ...jsonBody } = data || {};
    return api.patch(`/tasks/${id}/update-delivery`, jsonBody);
  },
  updateStatus: (id, data) => api.patch(`/tasks/${id}/status`, data),
};

export const deliveryService = {
  getAll: (params) => {
    // Map 'date' to 'deliveryDate' for the tickets endpoint
    const queryParams = { ...params };
    if (queryParams.date) {
      queryParams.deliveryDate = queryParams.date;
      delete queryParams.date;
    }
    return api.get('/tickets', { params: queryParams });
  },
};

export const rulesService = {
  getAll: (role, options = {}) => {
    const roleKey = role || 'photographer';
    return smartCache.fetch(
      `rules_${roleKey}`,
      () => api.get(`/rules/role/${roleKey}`),
      {
        memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
        storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
        ...options,
      }
    );
  },
};

export const supplierService = {
  getAll: (options = {}) =>
    smartCache.fetch('suppliers_all', () => api.get('/suppliers?limit=1000'), {
      memoryTtl: CACHE_TTL.MASTER_DATA.MEMORY,
      storageTtl: CACHE_TTL.MASTER_DATA.STORAGE,
      ...options,
    }),
};

export const photographerService = {
  getAll: (params = {}, options = {}) => {
    const isDefault = Object.keys(params).length === 0 || (params.limit === 1000 && Object.keys(params).length === 1);
    if (isDefault) {
      return smartCache.fetch(
        'photographers_all',
        () => api.get('/photographers', { params: { limit: 1000, ...params } }),
        {
          memoryTtl: CACHE_TTL.SEMI_DYNAMIC.MEMORY,
          storageTtl: CACHE_TTL.SEMI_DYNAMIC.STORAGE,
          ...options,
        }
      );
    }
    return api.get('/photographers', { params: { limit: 1000, ...params } });
  },
};

export const adminTaskService = {
  getTasks: (params) => api.get('/admin-tasks', { params }),
  getAll: (params) => api.get('/admin-tasks', { params }),
  getTaskById: (id) => api.get(`/admin-tasks/${id}`),
  updateTaskStatus: (id, statusData) => api.put(`/admin-tasks/${id}/status`, statusData),
  addComment: (id, commentData) => api.post(`/admin-tasks/${id}/comments`, commentData),
  addReply: (id, commentId, replyData) => api.post(`/admin-tasks/${id}/comments/${commentId}/replies`, replyData),
  markAsSeen: (id) => api.put(`/admin-tasks/${id}/seen`),
};

export const galleryAccessService = {
  getAll: (params) => api.get('/gallery-access', { params }),
  toggle: (id, accessEnabled) =>
    api.put(`/gallery-access/${id}/toggle`, typeof accessEnabled === 'boolean' ? { accessEnabled } : {}),
};
