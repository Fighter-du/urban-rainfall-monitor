<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">操作日志</h2>
        <p class="page-subtitle">记录系统关键操作，便于审计追溯</p>
      </div>
    </div>

    <div class="app-card">
      <div class="filter-bar">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 260px"
        />
        <el-select v-model="query.module" placeholder="模块" clearable style="width: 130px">
          <el-option v-for="m in MODULES" :key="m" :label="m" :value="m" />
        </el-select>
        <el-select v-model="query.action" placeholder="动作" clearable style="width: 150px">
          <el-option v-for="a in ACTIONS" :key="a" :label="a" :value="a" />
        </el-select>
        <el-input
          v-model="query.keyword"
          placeholder="用户名/详情"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column prop="createdAt" label="时间" width="170" />
        <el-table-column prop="username" label="用户" width="120" />
        <el-table-column label="模块" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.module }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="动作" width="130" />
        <el-table-column label="目标" width="150">
          <template #default="{ row }">
            <span v-if="row.targetType">
              {{ row.targetType }}<span v-if="row.targetId">#{{ row.targetId }}</span>
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="detail" label="详情" min-width="240" show-overflow-tooltip />
        <el-table-column prop="ip" label="IP" width="140" />
        <template #empty>
          <el-empty description="暂无日志" :image-size="80" />
        </template>
      </el-table>

      <div class="pagination">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="load"
          @size-change="handleSearch"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { Search, Refresh } from '@element-plus/icons-vue';
import { logsApi } from '../api/logs.js';

const MODULES = ['AUTH', 'USER', 'STATION', 'RAINFALL', 'FORECAST', 'SYSTEM'];
const ACTIONS = [
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS',
  'IMPORT',
  'PUBLISH',
  'PASSWORD',
];

const loading = ref(false);
const list = ref([]);
const total = ref(0);
const dateRange = ref([]);

const query = reactive({
  page: 1,
  pageSize: 20,
  startDate: undefined,
  endDate: undefined,
  module: '',
  action: '',
  keyword: '',
});

watch(dateRange, (val) => {
  query.startDate = val?.[0] || undefined;
  query.endDate = val?.[1] || undefined;
});

async function load() {
  loading.value = true;
  try {
    const res = await logsApi.list({
      page: query.page,
      pageSize: query.pageSize,
      startDate: query.startDate,
      endDate: query.endDate,
      module: query.module || undefined,
      action: query.action || undefined,
      keyword: query.keyword || undefined,
    });
    list.value = res.data.items;
    total.value = res.data.total;
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  query.page = 1;
  load();
}

function handleReset() {
  query.module = '';
  query.action = '';
  query.keyword = '';
  dateRange.value = [];
  query.startDate = undefined;
  query.endDate = undefined;
  query.page = 1;
  load();
}

onMounted(load);
</script>

<style scoped>
.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
