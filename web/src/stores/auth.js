import { defineStore } from 'pinia';
import { authApi } from '../api/auth.js';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    // 是否已尝试从后端恢复登录态（路由守卫使用）
    initialized: false,
  }),
  getters: {
    isLoggedIn: (state) => !!state.user,
    isAdmin: (state) => state.user?.role === 'admin',
    roleLabel: (state) => (state.user?.role === 'admin' ? '管理员' : '操作员'),
  },
  actions: {
    async fetchMe() {
      try {
        const res = await authApi.me();
        this.user = res.data;
      } catch {
        this.user = null;
      } finally {
        this.initialized = true;
      }
      return this.user;
    },
    async login(username, password) {
      const res = await authApi.login({ username, password });
      this.user = res.data;
      this.initialized = true;
      return res.data;
    },
    async logout() {
      try {
        await authApi.logout();
      } catch {
        // 忽略退出接口错误，仍然清理本地态
      } finally {
        this.clear();
      }
    },
    clear() {
      this.user = null;
      this.initialized = true;
    },
  },
});
