/* Cliente HTTP central: una sola puerta para todas las llamadas al API. */

const TOKEN_KEY = 'delifood.token';

let memoryToken = null;

try {
  memoryToken = window.localStorage.getItem(TOKEN_KEY);
} catch {
  memoryToken = null;
}

export function getStoredToken() {
  return memoryToken;
}

export function setStoredToken(token) {
  memoryToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    /* modo privado: seguimos solo con memoria */
  }
}

export async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { Accept: 'application/json' };

  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && memoryToken) headers.Authorization = `Bearer ${memoryToken}`;

  let response;

  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('No pudimos conectar con el servidor. Revisa que el API esté corriendo.');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.error || `Error ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

const query = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const authApi = {
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  me: () => request('/auth/me', { auth: true }),
  updateProfile: (payload) => request('/auth/me', { method: 'PATCH', body: payload, auth: true }),
  changePassword: (payload) =>
    request('/auth/password', { method: 'PATCH', body: payload, auth: true }),
};

export const catalogApi = {
  products: (params) => request(`/products${query(params)}`),
  categories: () => request('/products/categories'),
  plans: () => request('/plans'),
};

export const ordersApi = {
  create: (payload) => request('/orders', { method: 'POST', body: payload, auth: true }),
  mine: () => request('/orders/mine', { auth: true }),
  get: (id) => request(`/orders/${id}`, { auth: true }),
};

export const subscriptionsApi = {
  create: (payload) => request('/subscriptions', { method: 'POST', body: payload, auth: true }),
  mine: () => request('/subscriptions/mine', { auth: true }),
  update: (id, payload) => request(`/subscriptions/${id}`, { method: 'PATCH', body: payload, auth: true }),
};

export const adminApi = {
  stats: () => request('/admin/stats', { auth: true }),
  orders: (params) => request(`/admin/orders${query(params)}`, { auth: true }),
  updateOrder: (id, status) =>
    request(`/admin/orders/${id}`, { method: 'PATCH', body: { status }, auth: true }),
  subscriptions: (params) => request(`/admin/subscriptions${query(params)}`, { auth: true }),
  updateSubscription: (id, payload) =>
    request(`/admin/subscriptions/${id}`, { method: 'PATCH', body: payload, auth: true }),
  customers: () => request('/admin/customers', { auth: true }),
  products: () => request('/admin/products', { auth: true }),
  createProduct: (payload) => request('/admin/products', { method: 'POST', body: payload, auth: true }),
  updateProduct: (id, payload) =>
    request(`/admin/products/${id}`, { method: 'PATCH', body: payload, auth: true }),
  deactivateProduct: (id) =>
    request(`/admin/products/${id}`, { method: 'DELETE', auth: true }),
};

let configPromise = null;

export function getStoreConfig() {
  if (!configPromise) {
    configPromise = request('/config').catch(() => {
      // No cacheamos el respaldo: el siguiente intento vuelve a preguntar al servidor.
      configPromise = null;
      return {
        currency: 'BOB',
        deliveryFeeCents: 1500,
        freeDeliveryFromCents: 20000,
        deliverySlots: ['09:00 - 12:00', '15:00 - 18:00', '18:00 - 21:00'],
      };
    });
  }
  return configPromise;
}
