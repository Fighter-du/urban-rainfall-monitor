<template>
  <div v-loading="loading" class="dashboard">
    <div class="welcome">
      <div>
        <h2 class="welcome__title">你好，{{ auth.user?.realName }} 👋</h2>
        <p class="welcome__sub">当前为「近 30 天」降雨监测概览</p>
      </div>
      <el-tag type="primary" effect="light" size="large" round>{{ rangeText }}</el-tag>
    </div>

    <el-row :gutter="16" class="stat-row">
      <el-col v-for="card in statCards" :key="card.label" :xs="12" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-card__label">{{ card.label }}</div>
          <div class="stat-card__value">
            {{ card.value }}<span class="stat-card__unit">{{ card.unit }}</span>
          </div>
          <el-icon class="stat-card__icon"><component :is="card.icon" /></el-icon>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="mt-16">
      <el-col :md="8" :xs="24">
        <div class="app-card forecast-card">
          <div class="card-head">
            <span class="card-title"><el-icon><Sunny /></el-icon> 最新天气预报</span>
          </div>
          <template v-if="overview.latestForecast">
            <div class="forecast-item">
              <span class="forecast-date">
                {{ overview.latestForecast.forecastDate }} · {{ overview.latestForecast.period }}
              </span>
              <RainLevelTag :level="overview.latestForecast.rainLevel" />
            </div>
            <p class="forecast-content">{{ overview.latestForecast.content || '暂无详细说明' }}</p>
            <div class="forecast-meta">
              <span>{{ overview.latestForecast.issuer }}</span>
              <span>发布于 {{ overview.latestForecast.publishTime }}</span>
            </div>
          </template>
          <el-empty v-else description="暂无已发布预报" :image-size="80" />
        </div>
      </el-col>

      <el-col :md="16" :xs="24">
        <div class="app-card">
          <div class="card-head">
            <span class="card-title"><el-icon><TrendCharts /></el-icon> 近 30 天降雨趋势</span>
          </div>
          <ChartCard v-if="overview.trend && overview.trend.length" :option="trendOption" height="300px" />
          <el-empty v-else description="暂无降雨数据" :image-size="80" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="mt-16">
      <el-col :md="12" :xs="24">
        <div class="app-card">
          <div class="card-head">
            <span class="card-title"><el-icon><Histogram /></el-icon> 站点雨量排行（前 5）</span>
          </div>
          <ChartCard
            v-if="overview.stationRanking && overview.stationRanking.length"
            :option="rankingOption"
            height="300px"
          />
          <el-empty v-else description="暂无数据" :image-size="80" />
        </div>
      </el-col>
      <el-col :md="12" :xs="24">
        <div class="app-card">
          <div class="card-head">
            <span class="card-title"><el-icon><PieChart /></el-icon> 降雨等级分布</span>
          </div>
          <ChartCard v-if="hasLevelData" :option="levelOption" height="300px" />
          <el-empty v-else description="暂无数据" :image-size="80" />
        </div>
      </el-col>
    </el-row>

    <div class="app-card mt-16">
      <div class="card-head">
        <span class="card-title"><el-icon><Clock /></el-icon> 最近降雨记录</span>
        <el-button text type="primary" @click="router.push('/rainfall')">查看全部</el-button>
      </div>
      <el-table :data="overview.recentRecords || []" stripe>
        <el-table-column prop="stationName" label="站点名称" min-width="180" />
        <el-table-column prop="monitorTime" label="监测时间" width="180" />
        <el-table-column label="降雨等级" width="120">
          <template #default="{ row }">
            <RainLevelTag :level="row.rainLevel" />
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无记录" :image-size="70" />
        </template>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';
import { statsApi } from '../api/stats.js';
import ChartCard from '../components/ChartCard.vue';
import RainLevelTag from '../components/RainLevelTag.vue';

const router = useRouter();
const auth = useAuthStore();
const loading = ref(false);
const overview = ref({});

const rangeText = computed(() => {
  const r = overview.value.range;
  return r ? `${r.startDate} ~ ${r.endDate}` : '近 30 天';
});

const fmt = (v) => Number(v || 0).toFixed(2);

const statCards = computed(() => [
  {
    label: '监测站点',
    value: `${overview.value.stationEnabled ?? 0} / ${overview.value.stationTotal ?? 0}`,
    unit: '启用/总数',
    icon: 'Location',
  },
  { label: '监测记录', value: overview.value.recordCount ?? 0, unit: '条', icon: 'DataLine' },
  { label: '累计雨量（1h）', value: fmt(overview.value.sumRain1h), unit: 'mm', icon: 'Pouring' },
  { label: '最大 24h 雨量', value: fmt(overview.value.maxRain24h), unit: 'mm', icon: 'Warning' },
]);

const trendOption = computed(() => {
  const trend = overview.value.trend || [];
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${Number(v).toFixed(2)} mm` },
    legend: { data: ['日合计 1h 雨量', '日最大 24h 雨量'], top: 0 },
    grid: { left: 44, right: 20, top: 40, bottom: 32 },
    xAxis: {
      type: 'category',
      data: trend.map((d) => d.date.slice(5)),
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
        name: '日合计 1h 雨量',
        type: 'bar',
        data: trend.map((d) => d.sumRain1h),
        itemStyle: { color: '#1f6feb', borderRadius: [4, 4, 0, 0] },
        barMaxWidth: 16,
      },
      {
        name: '日最大 24h 雨量',
        type: 'line',
        smooth: true,
        data: trend.map((d) => d.maxRain24h),
        itemStyle: { color: '#17b3c9' },
        lineStyle: { width: 2 },
        symbolSize: 6,
      },
    ],
  };
});

const rankingOption = computed(() => {
  const ranking = overview.value.stationRanking || [];
  return {
    tooltip: { trigger: 'axis', valueFormatter: (v) => `${Number(v).toFixed(2)} mm` },
    grid: { left: 10, right: 40, top: 10, bottom: 10, containLabel: true },
    xAxis: {
      type: 'value',
      name: 'mm',
      splitLine: { lineStyle: { color: '#eef2f7' } },
      axisLabel: { color: '#7a8aa0' },
    },
    yAxis: {
      type: 'category',
      data: ranking.map((r) => r.stationName).reverse(),
      axisLine: { lineStyle: { color: '#dce4ef' } },
      axisLabel: { color: '#4b5b70' },
    },
    series: [
      {
        type: 'bar',
        data: ranking.map((r) => r.sumRain1h).reverse(),
        itemStyle: { color: '#1f6feb', borderRadius: [0, 4, 4, 0] },
        barMaxWidth: 18,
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

const hasLevelData = computed(() => (overview.value.levelDistribution || []).some((d) => d.count > 0));

const levelOption = computed(() => {
  const dist = overview.value.levelDistribution || [];
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} 条 ({d}%)' },
    legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10, textStyle: { color: '#4b5b70' } },
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '44%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        data: dist.map((d) => ({ name: d.level, value: d.count, itemStyle: { color: levelColors[d.level] } })),
      },
    ],
  };
});

async function load() {
  loading.value = true;
  try {
    const res = await statsApi.overview();
    overview.value = res.data;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.welcome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.welcome__title {
  font-size: 22px;
  font-weight: 700;
  color: #10233f;
  margin: 0;
}

.welcome__sub {
  color: #7a8aa0;
  font-size: 13px;
  margin: 6px 0 0;
}

.stat-row :deep(.el-col) {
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

.forecast-card {
  min-height: 340px;
}

.forecast-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}

.forecast-date {
  font-size: 15px;
  font-weight: 600;
  color: #1f2d3d;
}

.forecast-content {
  color: #4b5b70;
  line-height: 1.8;
  font-size: 14px;
  min-height: 52px;
  margin: 0 0 16px;
}

.forecast-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #9aa9bd;
  font-size: 12px;
  border-top: 1px dashed #e6ecf5;
  padding-top: 12px;
}
</style>


