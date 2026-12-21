<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">天气预报</h2>
        <p class="page-subtitle">管理气象预报信息，支持草稿保存与正式发布</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增预报</el-button>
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
        <el-select v-model="query.period" placeholder="时段" clearable style="width: 110px">
          <el-option v-for="p in PERIODS" :key="p" :label="p" :value="p" />
        </el-select>
        <el-select v-model="query.rainLevel" placeholder="降雨等级" clearable style="width: 130px">
          <el-option v-for="l in RAIN_LEVELS" :key="l" :label="l" :value="l" />
        </el-select>
        <el-input v-model="query.issuer" placeholder="发布单位" clearable style="width: 180px" />
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 110px">
          <el-option label="草稿" value="draft" />
          <el-option label="已发布" value="published" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column prop="forecastDate" label="预报日期" width="120" />
        <el-table-column prop="period" label="时段" width="90" align="center" />
        <el-table-column label="降雨等级" width="110" align="center">
          <template #default="{ row }"><RainLevelTag :level="row.rainLevel" /></template>
        </el-table-column>
        <el-table-column prop="issuer" label="发布单位" min-width="140" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'published' ? 'success' : 'info'" size="small">
              {{ row.status === 'published' ? '已发布' : '草稿' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="publishTime" label="发布时间" width="170" />
        <el-table-column prop="content" label="内容摘要" min-width="200" show-overflow-tooltip />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="row.status === 'draft'" link type="success" size="small" @click="handlePublish(row)">
              发布
            </el-button>
            <el-button link type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无预报" :image-size="80" />
        </template>
      </el-table>

      <div class="pagination">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="load"
          @size-change="handleSearch"
        />
      </div>
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="editing ? '编辑预报' : '新增预报'"
      width="560px"
      @closed="resetForm"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="预报日期" prop="forecastDate">
          <el-date-picker
            v-model="form.forecastDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择日期"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="时段" prop="period">
          <el-select v-model="form.period" placeholder="请选择时段" style="width: 100%">
            <el-option v-for="p in PERIODS" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item label="降雨等级" prop="rainLevel">
          <el-select v-model="form.rainLevel" placeholder="请选择降雨等级" style="width: 100%">
            <el-option v-for="l in RAIN_LEVELS" :key="l" :label="l" :value="l" />
          </el-select>
        </el-form-item>
        <el-form-item label="发布单位" prop="issuer">
          <el-input v-model="form.issuer" placeholder="如 郑州市气象局" />
        </el-form-item>
        <el-form-item label="预报内容" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="请输入预报内容" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <template v-if="!editing">
          <el-button :loading="submitting" @click="submit(false)">保存草稿</el-button>
          <el-button type="primary" :loading="submitting" @click="submit(true)">直接发布</el-button>
        </template>
        <el-button v-else type="primary" :loading="submitting" @click="submit(false)">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Search, Refresh } from '@element-plus/icons-vue';
import { forecastsApi } from '../api/forecasts.js';
import RainLevelTag from '../components/RainLevelTag.vue';

const RAIN_LEVELS = ['无雨', '小雨', '中雨', '大雨', '暴雨', '大暴雨', '特大暴雨'];
const PERIODS = ['白天', '夜间', '全天'];

const loading = ref(false);
const list = ref([]);
const total = ref(0);
const dateRange = ref([]);

const query = reactive({
  page: 1,
  pageSize: 10,
  startDate: undefined,
  endDate: undefined,
  period: '',
  rainLevel: '',
  issuer: '',
  status: '',
});

watch(dateRange, (val) => {
  query.startDate = val?.[0] || undefined;
  query.endDate = val?.[1] || undefined;
});

const dialogVisible = ref(false);
const editing = ref(false);
const editingId = ref(null);
const submitting = ref(false);
const formRef = ref();
const form = reactive({
  forecastDate: '',
  period: '白天',
  rainLevel: '无雨',
  issuer: '郑州市气象局',
  content: '',
});

const rules = {
  forecastDate: [{ required: true, message: '请选择预报日期', trigger: 'change' }],
  period: [{ required: true, message: '请选择时段', trigger: 'change' }],
  rainLevel: [{ required: true, message: '请选择降雨等级', trigger: 'change' }],
  issuer: [{ required: true, message: '请输入发布单位', trigger: 'blur' }],
};

async function load() {
  loading.value = true;
  try {
    const res = await forecastsApi.list({
      page: query.page,
      pageSize: query.pageSize,
      startDate: query.startDate,
      endDate: query.endDate,
      period: query.period || undefined,
      rainLevel: query.rainLevel || undefined,
      issuer: query.issuer || undefined,
      status: query.status || undefined,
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
  query.period = '';
  query.rainLevel = '';
  query.issuer = '';
  query.status = '';
  dateRange.value = [];
  query.startDate = undefined;
  query.endDate = undefined;
  query.page = 1;
  load();
}

function openCreate() {
  editing.value = false;
  editingId.value = null;
  Object.assign(form, {
    forecastDate: '',
    period: '白天',
    rainLevel: '无雨',
    issuer: '郑州市气象局',
    content: '',
  });
  dialogVisible.value = true;
}

function openEdit(row) {
  editing.value = true;
  editingId.value = row.id;
  Object.assign(form, {
    forecastDate: row.forecastDate,
    period: row.period,
    rainLevel: row.rainLevel,
    issuer: row.issuer,
    content: row.content || '',
  });
  dialogVisible.value = true;
}

function resetForm() {
  formRef.value?.clearValidate();
}

async function submit(publishNow) {
  await formRef.value.validate(async (valid) => {
    if (!valid) return;
    submitting.value = true;
    try {
      if (editing.value) {
        await forecastsApi.update(editingId.value, { ...form });
        ElMessage.success('修改成功');
      } else {
        await forecastsApi.create({ ...form, publishNow: !!publishNow });
        ElMessage.success(publishNow ? '已发布' : '草稿已保存');
      }
      dialogVisible.value = false;
      load();
    } catch {
      // 错误提示由拦截器处理
    } finally {
      submitting.value = false;
    }
  });
}

async function handlePublish(row) {
  try {
    await ElMessageBox.confirm(
      `确定发布「${row.forecastDate} ${row.period} ${row.rainLevel}」预报吗？`,
      '发布确认',
      { type: 'warning' },
    );
  } catch {
    return;
  }
  try {
    await forecastsApi.publish(row.id);
    ElMessage.success('发布成功');
    load();
  } catch {
    // 错误提示由拦截器处理
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确定删除「${row.forecastDate} ${row.period}」预报吗？`, '删除确认', {
      type: 'warning',
    });
  } catch {
    return;
  }
  try {
    await forecastsApi.remove(row.id);
    ElMessage.success('删除成功');
    load();
  } catch {
    // 错误提示由拦截器处理
  }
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

