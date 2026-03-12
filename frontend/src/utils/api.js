/**
 * API Client — calls backend at localhost:3001 directly.
 *
 * We bypass the CRA dev proxy (package.json "proxy") because CRA's proxy
 * strips custom headers like x-session-id, causing all auth to fail.
 * Direct calls to port 3001 preserve all headers correctly.
 */
import axios from 'axios';

const SESSION_KEY = 'ga4_sid';

export const getSessionId = () => localStorage.getItem(SESSION_KEY);
export const setSessionId = (sid) => localStorage.setItem(SESSION_KEY, sid);
export const clearSessionId = () => localStorage.removeItem(SESSION_KEY);

// Always point directly at the backend — never go through the CRA proxy
const BACKEND_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL: BACKEND_URL,
  withCredentials: false,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach session ID to every request
api.interceptors.request.use((config) => {
  const sid = getSessionId();
  if (sid) config.headers['x-session-id'] = sid;
  return config;
});

// Response interceptor — handle auth errors globally
api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const { response } = error;
    if (response?.status === 401 && response?.data?.authRequired) {
      clearSessionId();
      window.dispatchEvent(new CustomEvent('auth:required'));
    }
    return Promise.reject(response?.data || error);
  }
);

// ─── Auth ──────────────────────────────────────────────────────────────────

export const authApi = {
  getMe: () => api.get('/auth/me'),
  getLoginUrl: () => api.get('/auth/login'),
  logout: () => api.post('/auth/logout').finally(clearSessionId),
};

// ─── Accounts ─────────────────────────────────────────────────────────────

export const accountsApi = {
  listAccounts: () => api.get('/api/accounts'),
  listProperties: (accountId) => api.get(`/api/accounts/${accountId}/properties`),
};

// ─── Channel Groups ────────────────────────────────────────────────────────

export const channelGroupsApi = {
  list: (propertyId) => api.get(`/api/channel-groups/${propertyId}`),
  get: (propertyId, groupId) => api.get(`/api/channel-groups/${propertyId}/${groupId}`),
  create: (propertyId, data) => api.post(`/api/channel-groups/${propertyId}`, data),
  update: (propertyId, groupId, data) => api.patch(`/api/channel-groups/${propertyId}/${groupId}`, data),
  delete: (propertyId, groupId) => api.delete(`/api/channel-groups/${propertyId}/${groupId}`),
  copy: (propertyId, groupId, targetPropertyId, newName) =>
    api.post(`/api/channel-groups/${propertyId}/${groupId}/copy`, { targetPropertyId, newName }),
  bulkCopy: (propertyId, groupId, targetPropertyIds, nameTemplate) =>
    api.post(`/api/channel-groups/${propertyId}/${groupId}/bulk-copy`, { targetPropertyIds, nameTemplate }),
};

// ─── Suggestions ──────────────────────────────────────────────────────────

export const suggestionsApi = {
  getSourceMedium: (channel) => api.get(`/api/suggestions/source-medium?channel=${encodeURIComponent(channel)}`),
  getChannels: () => api.get('/api/suggestions/channels'),
  getFilterTemplate: (channel) => api.get(`/api/suggestions/filter-templates?channel=${encodeURIComponent(channel)}`),
};

export default api;
