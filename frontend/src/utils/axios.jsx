import axios from 'axios';
import { HOST_API_KEY } from '../config';

export const SESSION_EXPIRED_EVENT = 'auth:session-expired';

const axiosInstance = axios.create({ baseURL: HOST_API_KEY, withCredentials: true });
const skipRefresh = new Set([
  '/authorization/login',
  '/authorization/logout',
  '/authorization/refresh',
  '/authorization/forgot-password',
  '/authorization/validate-reset-token',
  '/authorization/reset-password',
  '/api/account/register',
]);
let refreshRequest;

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const path = config?.url?.split('?')[0];
    const canRefresh = response?.status === 401 && config && !config.signal?.aborted && !skipRefresh.has(path);

    if (canRefresh && !config.sessionRetried) {
      config.sessionRetried = true;
      refreshRequest ??= axiosInstance.post('/authorization/refresh').then(({ data }) => {
        if (data?.success === false) throw data;
      }).finally(() => { refreshRequest = undefined; });
      try {
        await refreshRequest;
      } catch {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        return Promise.reject(response.data || error);
      }
      return axiosInstance(config);
    }

    if (canRefresh) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    return Promise.reject(response?.data || error);
  },
);

export default axiosInstance;
