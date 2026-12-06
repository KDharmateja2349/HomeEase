import axios from 'axios';
const api = axios.create({ baseURL: '/api', timeout: 15000 });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = 'Bearer ' + t; return c; });
// If the login token expired (or was rejected) on a protected call, clear it and go back to the login page.
api.interceptors.response.use(r => r, err => {
  const url = err.config?.url || '';
  if (err.response?.status === 401 && !url.startsWith('/auth/')) {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    if (window.location.pathname !== '/login') window.location.assign('/login');
  }
  return Promise.reject(err);
});
export const errMsg = (e, fallback = 'Something went wrong') => e?.response?.data?.message || (e?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : fallback);
export default api;
