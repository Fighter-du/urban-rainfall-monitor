import { createRouter, createWebHistory } from 'vue-router';
import { ElMessage } from 'element-plus';
import { useAuthStore } from '../stores/auth.js';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: () => import('../layouts/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: { title: '首页看板', requiresAuth: true },
      },
      {
        path: 'stations',
        name: 'stations',
        component: () => import('../views/StationsView.vue'),
        meta: { title: '站点管理', requiresAuth: true },
      },
      {
        path: 'rainfall',
        name: 'rainfall',
        component: () => import('../views/RainfallView.vue'),
        meta: { title: '降雨记录', requiresAuth: true },
      },
      {
        path: 'forecasts',
        name: 'forecasts',
        component: () => import('../views/ForecastsView.vue'),
        meta: { title: '天气预报', requiresAuth: true },
      },
      {
        path: 'statistics',
        name: 'statistics',
        component: () => import('../views/StatisticsView.vue'),
        meta: { title: '统计分析', requiresAuth: true },
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('../views/UsersView.vue'),
        meta: { title: '用户管理', requiresAuth: true, roles: ['admin'] },
      },
      {
        path: 'logs',
        name: 'logs',
        component: () => import('../views/LogsView.vue'),
        meta: { title: '操作日志', requiresAuth: true, roles: ['admin'] },
      },
    ],
  },
  {
    path: '/404',
    name: 'not-found',
    component: () => import('../views/NotFoundView.vue'),
    meta: { title: '页面不存在', public: true },
  },
  { path: '/:pathMatch(.*)*', redirect: '/404' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) {
    await auth.fetchMe();
  }

  document.title = to.meta.title
    ? `${to.meta.title} - 城市降雨监测`
    : '城市降雨监测数据管理系统';

  if (to.meta.public) {
    if (to.path === '/login' && auth.isLoggedIn) return { path: '/dashboard' };
    return true;
  }

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && !to.meta.roles.includes(auth.user?.role)) {
    ElMessage.error('无权限访问该页面');
    return { path: '/dashboard' };
  }

  return true;
});

export default router;
