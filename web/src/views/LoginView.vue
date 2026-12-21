<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand-panel">
        <div class="brand-panel__glow"></div>
        <div class="brand-panel__content">
          <div class="brand-logo">
            <el-icon :size="32"><Pouring /></el-icon>
          </div>
          <h1 class="brand-title">城市降雨监测<br />数据管理系统</h1>
          <p class="brand-desc">
            集站点档案、雨量采集、气象预报与统计分析于一体，<br />
            为城市防洪排涝预报预警提供数据支撑。
          </p>
          <ul class="brand-features">
            <li><el-icon><Location /></el-icon> 雨量监测站点档案管理</li>
            <li><el-icon><DataLine /></el-icon> 降雨记录采集与批量导入</li>
            <li><el-icon><TrendCharts /></el-icon> 按站点/时间多维统计</li>
          </ul>
        </div>
        <div class="rain-lines">
          <span v-for="n in 14" :key="n" class="rain-line" :style="rainStyle(n)"></span>
        </div>
      </div>

      <div class="form-panel">
        <div class="form-panel__header">
          <h2>账号登录</h2>
          <p>请输入您的账号和密码</p>
        </div>
        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="submit">
          <el-form-item prop="username">
            <el-input v-model="form.username" placeholder="用户名" :prefix-icon="User" clearable />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-button type="primary" class="login-btn" :loading="loading" @click="submit">
            登 录
          </el-button>
        </el-form>
        <div class="form-panel__footer">
          <span>城市降雨监测数据管理系统 · 数据库课程设计</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const formRef = ref();
const loading = ref(false);
const form = reactive({ username: '', password: '' });

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

function rainStyle(n) {
  return {
    left: `${(n * 7.3) % 100}%`,
    animationDelay: `${(n * 0.35) % 4}s`,
    animationDuration: `${2.4 + (n % 5) * 0.4}s`,
    opacity: 0.08 + (n % 4) * 0.05,
  };
}

async function submit() {
  await formRef.value.validate(async (valid) => {
    if (!valid) return;
    loading.value = true;
    try {
      await auth.login(form.username.trim(), form.password);
      ElMessage.success('登录成功');
      const redirect = route.query.redirect || '/dashboard';
      router.replace(redirect);
    } catch {
      // 错误提示由拦截器处理
    } finally {
      loading.value = false;
    }
  });
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 20% 20%, #123b6d 0%, #0b2545 45%, #071a33 100%);
  padding: 24px;
}

.login-card {
  width: 960px;
  max-width: 100%;
  min-height: 540px;
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 30px 80px rgba(4, 16, 36, 0.55);
  background: #fff;
}

.brand-panel {
  position: relative;
  background: linear-gradient(150deg, #0b2545 0%, #123b6d 70%, #16558f 100%);
  color: #fff;
  padding: 56px 44px;
  overflow: hidden;
}

.brand-panel__glow {
  position: absolute;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(23, 179, 201, 0.4), transparent 70%);
  top: -80px;
  right: -80px;
}

.brand-panel__content {
  position: relative;
  z-index: 2;
}

.brand-logo {
  width: 60px;
  height: 60px;
  border-radius: 16px;
  background: rgba(23, 179, 201, 0.18);
  border: 1px solid rgba(23, 179, 201, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4fd8ea;
  margin-bottom: 28px;
}

.brand-title {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.4;
  margin: 0 0 18px;
  letter-spacing: 1px;
}

.brand-desc {
  font-size: 14px;
  line-height: 1.9;
  color: #b7c8e0;
  margin: 0 0 32px;
}

.brand-features {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.brand-features li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: #d7e3f2;
}

.brand-features li .el-icon {
  color: #4fd8ea;
}

.rain-lines {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.rain-line {
  position: absolute;
  top: -10%;
  width: 1.5px;
  height: 18%;
  background: linear-gradient(180deg, transparent, #7fe0ee, transparent);
  animation-name: rainFall;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}

@keyframes rainFall {
  from {
    transform: translateY(-20%);
  }
  to {
    transform: translateY(720%);
  }
}

.form-panel {
  padding: 60px 52px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.form-panel__header h2 {
  font-size: 26px;
  color: #10233f;
  margin: 0 0 8px;
}

.form-panel__header p {
  color: #8a97a8;
  font-size: 14px;
  margin: 0 0 32px;
}

.login-btn {
  width: 100%;
  height: 46px;
  font-size: 16px;
  letter-spacing: 4px;
  border-radius: 10px;
  background: linear-gradient(135deg, #1f6feb, #17b3c9);
  border: none;
}

.form-panel__footer {
  margin-top: 40px;
  text-align: center;
  color: #b0b9c6;
  font-size: 12px;
}

@media (max-width: 768px) {
  .login-card {
    grid-template-columns: 1fr;
  }
  .brand-panel {
    display: none;
  }
  .form-panel {
    padding: 44px 28px;
  }
}
</style>
