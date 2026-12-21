<template>
  <div class="not-found">
    <div class="not-found__code">404</div>
    <p class="not-found__text">抱歉，您访问的页面不存在或已被移除</p>
    <el-button type="primary" @click="router.push('/dashboard')">返回首页</el-button>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<style scoped>
.not-found {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--color-bg);
}

.not-found__code {
  font-size: 96px;
  font-weight: 800;
  background: linear-gradient(135deg, #1f6feb, #17b3c9);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  line-height: 1;
}

.not-found__text {
  color: #7a8aa0;
  font-size: 15px;
  margin: 0 0 12px;
}
</style>
