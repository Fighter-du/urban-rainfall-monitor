import axios from 'axios';

/**
 * 统一 axios 实例
 * - baseURL: /api（开发环境由 Vite 代理到 3000，生产由 Express 同源提供）
 * - withCredentials: 依赖 httpOnly Cookie 传递登录态
 */
const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
});

http.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const status = error.response?.status;
    const body = error.response?.data;
    const message = body?.message || error.message || '请求失败';

    if (status === 401) {
      const { useAuthStore } = await import('../stores/auth.js');
      const { default: router } = await import('../router/index.js');
      useAuthStore().clear();
      if (router.currentRoute.value.path !== '/login') {
        router.replace({ path: '/login', query: { redirect: router.currentRoute.value.fullPath } });
      }
    } else if (status === 403) {
      const { ElMessage } = await import('element-plus');
      ElMessage.error(message || '无权限执行该操作');
    } else if (status !== 422) {
      // 422 导入错误由页面自行展示明细
      const { ElMessage } = await import('element-plus');
      ElMessage.error(message);
    }

    return Promise.reject({ status, message, errors: body?.errors, raw: error });
  },
);

export default http;
