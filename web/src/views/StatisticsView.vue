<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">统计分析</h2>
        <p class="page-subtitle">按站点分组统计雨量（SUM / AVG / MAX），支持日/月趋势</p>
      </div>
    </div>

    <div class="app-card mb-16">
      <div class="filter-bar">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :shortcuts="shortcuts"
          style="width: 280px"
        />
        <el-radio-group v-model="granularity" @change="loadTrend">
          <el-radio-button value="day">按日</el-radio-button>
          <el-radio-button value="month">按月</el-radio-button>
        </el-radio-group>
        <el-button type="primary" :icon="Search" @click="loadAll">查询</el-button>
      </div>

      <el-row :gutter="16">
        <el-col v-for="card in statCards" :key="card.label" :md="6" :xs="12">
          <div class="stat-card">
            <div class="stat-card__label">{{ card.label }}</div>
            <div class="stat-card__value">
              {{ card.value }}<span class="stat-card__unit">{{ card.unit }}</span>
            </div>
          </div>
        </el-col>
      </el-row>
    </div>

    <el-row :gutter="16" class="mb-16">
      <el-col :md="16" :xs="24">
        <div class="app-card">
          <div class="card-head">
            <span class="card-title">
              <el-icon><TrendCharts /></el-icon> 降雨趋势（{{ granularity === 'day' ? '按日' : '按月' }}）
            </span>
          </div>
          <ChartCard v-if="trendItems.length" :option="trendOption" height="320px" />
          <el-empty v-else description="暂无数据" :image-size="80" />
        </div>
      </el-col>
      <el-col :md="8" :xs="24">
        <div class="app-card">
          <div class="card-head">
            <span class="card-title"><el-icon><PieChart /></el-icon> 等级分布</span>
          </div>
          <ChartCard v-if="hasLevelData" :option="levelOption" height="320px" />
          <el-empty v-else description="暂无数据" :image-size="80" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card">
      <div class="card-head">
        <span class="card-title"><el-icon><Grid /></el-icon> 站点分组统计</span>
        <span class="text-muted">按 1h 雨量合计降序</span>
      </div>
      <el-table v-loading="loading" :data="stationItems" stripe max-height="520">
        <el-table-column prop="stationCode" label="站点编号" width="130" />
        <el-table-column prop="stationName" label="站点名称" min-width="170" />
        <el-table-column prop="district" label="所在区" width="110" />
        <el-table-column prop="recordCount" label="记录数" width="90" align="right" />
        <el-table-column prop="sumRain1h" label="1h 合计" width="110" align="right">
          <template #default="{ row }">{{ Number(row.sumRain1h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="avgRain1h" label="1h 平均" width="110" align="right">
          <template #default="{ row }">{{ Number(row.avgRain1h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="maxRain1h" label="1h 最大" width="110" align="right">
          <template #default="{ row }">{{ Number(row.maxRain1h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="avgRain24h" label="24h 平均" width="110" align="right">
          <template #default="{ row }">{{ Number(row.avgRain24h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="maxRain24h" label="24h 最大" width="110" align="right">
          <template #default="{ row }">{{ Number(row.maxRain24h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="maxRainTotal" label="累计最大" width="110" align="right">
          <template #default="{ row }">{{ Number(row.maxRainTotal).toFixed(2) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无数据" :image-size="80" />
        </template>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { Search } from '@element-plus/icons-vue';
import { statsApi } from '../api/stats.js';
import ChartCard from '../components/ChartCard.vue';

const loading = ref(false);
const dateRange = ref([]);
const startDate = ref(undefined);
const endDate = ref(undefined);
const granularity = ref('day');

const stationItems = ref([]);
const trendItems = ref([]);
const levelDistribution = ref([]);
const overview = ref({});

watch(dateRange, (val) => {
  startDate.value = val?.[0] || undefined;
  endDate.value = val?.[1] || undefined;
});

const shortcuts = [
  {
    text: '近 7 天',
    value: () => {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 6);
      return [start, end];
    },
  },
  {
    text: '近 30 天',
    value: () => {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 29);
      return [start, end];
    },
  },
  {
    text: '近 90 天',
    value: () => {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 89);
      return [start, end];
    },
  },
];

const fmt = (v) => Number(v || 0).toFixed(2);

const statCards = computed(() => [
  { label: '记录数', value: overview.value.recordCount ?? 0, unit: '条' },
  { label: '累计雨量（1h）', value: fmt(overview.value.sumRain1h), unit: 'mm' },
  { label: '最大 24h 雨量', value: fmt(overview.value.maxRain24h), unit: 'mm' },
  { label: '站点数', value: overview.value.stationTotal ?? 0, unit: '个' },
]);

const trendOption = computed(() => {
  const items = trendItems.value;
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${Number(v).toFixed(2)} mm` },
    legend: { data: ['合计 1h 雨量', '平均 24h 雨量', '最大 1h 雨量'], top: 0 },
    grid: { left: 44, right: 20, top: 40, bottom: 32 },
    xAxis: {
      type: 'category',
      data: items.map((d) => d.period),
      axisLine: { lineStyle: { color: '#dce4ef' } },
      axisLabel: { color: '#7a8aa0' },
    },
    yAxis: {
      type: 'value',
      name: 'mm',
      splitLine: { lineStyle: { color: '#eef2f7' } },
      axisLabel: { color: '#7a8aa0' },
    },
    series: [
      {
        name: '合计 1h 雨量',
        type: 'bar',
        data: items.map((d) => d.sumRain1h),
        itemStyle: { color: '#1f6feb', borderRadius: [4, 4, 0, 0] },
        barMaxWidth: 28,
      },
      {
        name: '平均 24h 雨量',
        type: 'line',
        smooth: true,
        data: items.map((d) => d.avgRain24h),
        itemStyle: { color: '#17b3c9' },
        symbolSize: 6,
      },
      {
        name: '最大 1h 雨量',
        type: 'line',
        smooth: true,
        data: items.map((d) => d.maxRain1h),
        itemStyle: { color: '#e0a800' },
        symbolSize: 5,
      },
    ],
  };
});

const levelColors = {
  无雨: '#b0b9c6',
  小雨: '#1f6feb',
  中雨: '#0e8ea0',
  大雨: '#e0a800',
  暴雨: '#d2691e',
  大暴雨: '#d64545',
  特大暴雨: '#a020a0',
};

const hasLevelData = computed(() => levelDistribution.value.some((d) => d.count > 0));

const levelOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c} 条 ({d}%)' },
  legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10, textStyle: { color: '#4b5b70' } },
  series: [
    {
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '44%'],
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      data: levelDistribution.value.map((d) => ({
        name: d.level,
        value: d.count,
        itemStyle: { color: levelColors[d.level] },
      })),
    },
  ],
}));

async function loadSummary() {
  const res = await statsApi.stationSummary({ startDate: startDate.value, endDate: endDate.value });
  stationItems.value = res.data.items;
}

async function loadTrend() {
  const res = await statsApi.trend({
    startDate: startDate.value,
    endDate: endDate.value,
    granularity: granularity.value,
  });
  trendItems.value = res.data.items;
}

async function loadOverview() {
  const res = await statsApi.overview({ startDate: startDate.value, endDate: endDate.value });
  overview.value = res.data;
  levelDistribution.value = res.data.levelDistribution || [];
}

async function loadAll() {
  loading.value = true;
  try {
    await Promise.all([loadSummary(), loadTrend(), loadOverview()]);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);
</script>

<style scoped>
.mb-16 {
  margin-bottom: 16px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #10233f;
}

.card-title .el-icon {
  color: var(--color-primary);
}

.app-card :deep(.el-col) {
  margin-bottom: 16px;
}
</style>

