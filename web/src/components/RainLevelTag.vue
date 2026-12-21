<template>
  <span :class="['level-tag', `level-${level}`]">{{ level }}</span>
</template>

<script setup>
defineProps({
  level: { type: String, default: '无雨' },
});
</script>
