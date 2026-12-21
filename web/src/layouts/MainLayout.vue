<template>
  <el-container class="layout">
    <el-aside :width="collapsed ? '68px' : '232px'" class="sidebar">
      <div class="brand">
        <el-icon :size="26" class="brand__icon"><Pouring /></el-icon>
        <div v-if="!collapsed" class="brand__text">
          <div class="brand__name">城市降雨监测</div>
          <div class="brand__sub">RAINFALL MONITOR</div>
        </div>
      </div>
      <el-menu
        :default-active="activeMenu"
        :collapse="collapsed"
        :collapse-transition="false"
        class="sidebar__menu"
        background-color="transparent"
        text-color="#b7c8e0"
        active-text-color="#ffffff"
        router
      >
        <el-menu-item v-for="item in menus" :key="item.path" :index="item.path">
          <el-icon><component :is="item.icon" /></el-icon>
          <template #title>{{ item.title }}</template>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container class="layout__main">
      <el-header class="topbar">
        <div class="topbar__left">
          <el-button text class="collapse-btn" @click="collapsed = !collapsed">
            <el-icon :size="20"><Fold v-if="!collapsed" /><Expand v-else /></el-icon>
          </el-button>
          <div>
            <div class="topbar__title">{{ currentTitle }}</div>
            <div class="topbar__date">{{ today }}</div>
          </div>
        </div>
        <div class="topbar__right">
          <el-dropdown @command="handleCommand">
            <span class="user-trigger">
              <el-avatar :size="32" class="user-avatar">{{ avatarText }}</el-avatar>
              <span class="user-name">{{ auth.user?.realName }}</span>
              <el-tag size="small" :type="auth.isAdmin ? 'primary' : 'info'" effect="light">
                {{ auth.roleLabel }}
              </el-tag>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="password">
                  <el-icon><Lock /></el-icon> 修改密码
                </el-dropdown-item>
                <el-dropdown-item command="logout" divided>
                  <el-icon><SwitchButton /></el-icon> 退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="content">
        <router-view v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>

    <el-dialog v-model="pwdVisible" title="修改密码" width="420px" @closed="resetPwdForm">
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="90px">
        <el-form-item label="旧密码" prop="oldPassword">
          <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入旧密码" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="8~32 位，含字母和数字" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="请再次输入新密码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdLoading" @click="submitPassword">确定</el-button>
      </template>
    </el-dialog>
  </el-container>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import dayjs from 'dayjs';
import { useAuthStore } from '../stores/auth.js';
import { authApi } from '../api/auth.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const collapsed = ref(false);

const menus = computed(() => {
  const base = [
    { path: '/dashboard', title: '首页看板', icon: 'DataBoard' },
    { path: '/stations', title: '站点管理', icon: 'Location' },
    { path: '/rainfall', title: '降雨记录', icon: 'Pouring' },
    { path: '/forecasts', title: '天气预报', icon: 'Sunny' },
    { path: '/statistics', title: '统计分析', icon: 'TrendCharts' },
  ];
  if (auth.isAdmin) {
    base.push(
      { path: '/users', title: '用户管理', icon: 'User' },
      { path: '/logs', title: '操作日志', icon: 'Document' },
    );
  }
  return base;
});

const activeMenu = computed(() => route.path);
const currentTitle = computed(() => route.meta.title || '首页看板');
const today = dayjs().format('YYYY年MM月DD日 dddd');
const avatarText = computed(() => (auth.user?.realName || 'U').slice(0, 1));

const pwdVisible = ref(false);
const pwdLoading = ref(false);
const pwdFormRef = ref();
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

const pwdRules = {
  oldPassword: [{ required: true, message: '请输入旧密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    {
      pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,32}$/,
      message: '8~32 位，至少包含字母和数字',
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (rule, value, cb) => {
        if (value !== pwdForm.newPassword) cb(new Error('两次输入的密码不一致'));
        else cb();
      },
      trigger: 'blur',
    },
  ],
};

function resetPwdForm() {
  pwdForm.oldPassword = '';
  pwdForm.newPassword = '';
  pwdForm.confirmPassword = '';
  pwdFormRef.value?.clearValidate();
}

async function submitPassword() {
  await pwdFormRef.value.validate(async (valid) => {
    if (!valid) return;
    pwdLoading.value = true;
    try {
      await authApi.changePassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword });
      ElMessage.success('密码修改成功，请重新登录');
      pwdVisible.value = false;
      await auth.logout();
      router.replace('/login');
    } catch {
      // 错误提示由拦截器处理
    } finally {
      pwdLoading.value = false;
    }
  });
}

async function handleCommand(command) {
  if (command === 'password') {
    pwdVisible.value = true;
  } else if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定退出登录吗？', '提示', { type: 'warning' });
    } catch {
      return;
    }
    await auth.logout();
    ElMessage.success('已退出登录');
    router.replace('/login');
  }
}
</script>

<style scoped>
.layout {
  height: 100vh;
  overflow: hidden;
}

.layout__main {
  min-width: 0;
}

.sidebar {
  background: linear-gradient(180deg, var(--sidebar-from), var(--sidebar-to));
  transition: width 0.2s ease;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 22px 20px;
  color: #fff;
  white-space: nowrap;
}

.brand__icon {
  color: var(--color-cyan);
  flex-shrink: 0;
}

.brand__name {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 1px;
}

.brand__sub {
  font-size: 10px;
  opacity: 0.5;
  letter-spacing: 2px;
}

.sidebar__menu {
  border-right: none;
  flex: 1;
  padding: 8px;
  overflow-y: auto;
}

.sidebar__menu :deep(.el-menu-item) {
  height: 46px;
  border-radius: 10px;
  margin-bottom: 6px;
}

.sidebar__menu :deep(.el-menu-item.is-active) {
  background: rgba(23, 179, 201, 0.22);
  box-shadow: inset 3px 0 0 var(--color-cyan);
}

.sidebar__menu :deep(.el-menu-item:hover) {
  background: rgba(255, 255, 255, 0.08);
}

.topbar {
  height: 64px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  box-shadow: 0 2px 12px rgba(31, 45, 61, 0.05);
  z-index: 10;
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.collapse-btn {
  color: #4b5b70;
}

.topbar__title {
  font-size: 16px;
  font-weight: 600;
  color: #10233f;
}

.topbar__date {
  font-size: 12px;
  color: #9aa9bd;
  margin-top: 2px;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  outline: none;
}

.user-avatar {
  background: linear-gradient(135deg, var(--color-primary), var(--color-cyan));
  color: #fff;
  font-weight: 600;
}

.user-name {
  font-size: 14px;
  color: #1f2d3d;
}

.content {
  background: var(--color-bg);
  padding: 20px;
  overflow-y: auto;
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s ease;
}
.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.fade-slide-leave-to {
  opacity: 0;
}
</style>
