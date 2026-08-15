import api from './api';

export const ticketService = {
  getTodaysTrips: (date) =>
    api.get('/tickets/trips/today', date ? { params: { date } } : {}),

  getAll: (params) => api.get('/tickets', { params }),

  getById: (id) => api.get(`/tickets/${id}`),

  create: (data) => api.post('/tickets', data),

  update: (id, data) => api.put(`/tickets/${id}`, data),

  delete: (id) => api.delete(`/tickets/${id}`),

  checkStock: (deliveryMethods) =>
    api.post('/tickets/check-stock', { deliveryMethods }),
};

export const tripService = {
  getToday: (date) =>
    api.get('/tickets/trips/today', date ? { params: { date } } : {}),
  getTomorrow: () => api.get('/tickets/trips/tomorrow'),
  getAll: (params = {}) => api.get('/trips', { params: { limit: 100, ...params } }),
  createBulk: (data) => api.post('/trips/bulk', data),
  create: (data) => api.post('/trips', data),
  update: (id, data) => api.put(`/trips/${id}`, data),
  delete: (id) => api.delete(`/trips/${id}`),
};

export const boatService = {
  getAll: () => api.get('/boats?limit=1000'),
};

export const submarineService = {
  getAll: () => api.get('/submarines?limit=1000'),
};

export const speedService = {
  getAll: () => api.get('/speeds?limit=1000'),
};

export const marinaService = {
  getAll: () => api.get('/marina?limit=1000'),
};

export const tourService = {
  getAll: () => api.get('/tours'),
};

export const paymentMethodService = {
  getAll: () => api.get('/payment-methods'),
};

export const currencyService = {
  getRates: () => api.get('/currency-rates'),
};

export const hotelService = {
  getAll: () => api.get('/delivery/hotels'),
};

export const taskService = {
  getAll: (params) => api.get('/tasks', { params }),
  getForPhotographer: () => api.get('/tasks'),
  start: (id) => api.patch(`/tasks/${id}/start`, {}),
  complete: (id) => api.patch(`/tasks/${id}/complete`, {}),
  batchComplete: (taskIds) => api.patch('/tasks/batch-complete', { taskIds }),
  returnToQueue: (id) => api.patch(`/tasks/${id}/return-to-queue`, {}),
  updateDelivery: (id, data) => api.patch(`/tasks/${id}/update-delivery`, data),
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
  getAll: (role) => {
    // Fetch general active rules + role specific ones dynamically based on user role
    return api.get(`/rules/role/${role || 'photographer'}`);
  },
};

export const supplierService = {
  getAll: () => api.get('/suppliers?limit=1000'),
};

export const photographerService = {
  getAll: (params) => api.get('/photographers', { params: { limit: 1000, ...params } }),
};

export const adminTaskService = {
  getTasks: () => api.get('/admin-tasks'),
  getTaskById: (id) => api.get(`/admin-tasks/${id}`),
  updateTaskStatus: (id, statusData) => api.put(`/admin-tasks/${id}/status`, statusData),
  addComment: (id, commentData) => api.post(`/admin-tasks/${id}/comments`, commentData),
  addReply: (id, commentId, replyData) => api.post(`/admin-tasks/${id}/comments/${commentId}/replies`, replyData),
  markAsSeen: (id) => api.put(`/admin-tasks/${id}/seen`),
};

export const galleryAccessService = {
  getAll: (params) => api.get('/gallery-access', { params }),
  toggle: (id) => api.put(`/gallery-access/${id}/toggle`, {}),
};

