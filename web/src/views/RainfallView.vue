<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">降雨记录</h2>
        <p class="page-subtitle">按站点/时间/等级查询降雨记录，支持单条录入与批量导入</p>
      </div>
      <div class="btn-group">
        <el-button :icon="Upload" @click="importVisible = true">批量导入</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">新增记录</el-button>
      </div>
    </div>

    <div class="app-card">
      <div class="filter-bar">
        <el-select v-model="query.stationId" placeholder="选择站点" clearable filterable style="width: 220px">
          <el-option
            v-for="s in stationOptions"
            :key="s.id"
            :label="`${s.stationCode} ${s.stationName}`"
            :value="s.id"
          />
        </el-select>
        <el-date-picker
          v-model="timeRange"
          type="datetimerange"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 360px"
        />
        <el-select v-model="query.rainLevel" placeholder="降雨等级" clearable style="width: 130px">
          <el-option v-for="l in RAIN_LEVELS" :key="l" :label="l" :value="l" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column label="站点" min-width="200">
          <template #default="{ row }">
            <div class="station-cell">
              <span class="station-code">{{ row.stationCode }}</span>
              <span class="station-name">{{ row.stationName }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="monitorTime" label="监测时间" width="170" />
        <el-table-column label="1h 雨量" width="100" align="right">
          <template #default="{ row }">{{ Number(row.rain1h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="24h 雨量" width="100" align="right">
          <template #default="{ row }">{{ Number(row.rain24h).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="累计雨量" width="110" align="right">
          <template #default="{ row }">{{ Number(row.rainTotal).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="降雨等级" width="110" align="center">
          <template #default="{ row }">
            <RainLevelTag :level="row.rainLevel" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" size="small" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无降雨记录" :image-size="80" />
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
      :title="editing ? '编辑降雨记录' : '新增降雨记录'"
      width="520px"
      @closed="resetForm"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="站点" prop="stationId">
          <el-select
            v-model="form.stationId"
            filterable
            :disabled="editing"
            placeholder="请选择站点"
            style="width: 100%"
          >
            <el-option
              v-for="s in stationOptions"
              :key="s.id"
              :label="`${s.stationCode} ${s.stationName}`"
              :value="s.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="监测时间" prop="monitorTime">
          <el-date-picker
            v-model="form.monitorTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择监测时间"
            :disabled-date="disableFuture"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="1 小时雨量" prop="rain1h">
          <el-input-number v-model="form.rain1h" :min="0" :precision="2" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="24 小时雨量" prop="rain24h">
          <el-input-number v-model="form.rain24h" :min="0" :precision="2" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="累计雨量" prop="rainTotal">
          <el-input-number v-model="form.rainTotal" :min="0" :precision="2" :step="0.1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="降雨等级">
          <span :class="['level-tag', `level-${formLevel}`]">{{ formLevel }}</span>
          <span class="level-hint">（按 24 小时雨量自动计算，无需提交）</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="importVisible" title="批量导入降雨记录" width="680px" @closed="resetImport">
      <el-alert type="info" :closable="false" show-icon class="import-alert">
        <template #title>
          支持 .csv / .xlsx 文件，列头必须为：站点编号、监测时间、1小时雨量、24小时雨量、累计雨量
        </template>
        <div>单文件不超过 5MB，最多 2000 行；任一行校验失败则整批不写入。时间格式：YYYY-MM-DD HH:mm:ss</div>
      </el-alert>

      <div class="import-toolbar">
        <el-button :icon="Download" @click="downloadTemplate">下载 CSV 模板</el-button>
        <el-upload :auto-upload="false" :show-file-list="false" accept=".csv,.xlsx" :on-change="onFileChange">
          <el-button :icon="FolderOpened">选择文件</el-button>
        </el-upload>
        <span v-if="selectedFile" class="file-name">{{ selectedFile.name }}</span>
      </div>

      <el-button
        type="primary"
        :icon="Upload"
        :loading="importing"
        :disabled="!selectedFile"
        class="import-submit"
        @click="doImport"
      >
        开始导入
      </el-button>

      <div v-if="importResult" class="import-result">
        <el-result
          :icon="importResult.errors?.length ? 'error' : 'success'"
          :title="importResult.errors?.length ? '导入失败' : '导入成功'"
        >
          <template #sub-title>
            <span v-if="importResult.errors?.length">共 {{ importResult.errors.length }} 处错误，整批未写入</span>
            <span v-else>
              文件 {{ importResult.fileName }}，共 {{ importResult.totalRows }} 行，成功导入
              {{ importResult.importedRows }} 行
            </span>
          </template>
        </el-result>
        <el-table v-if="importResult.errors?.length" :data="importResult.errors" max-height="260" border>
          <el-table-column prop="row" label="行号" width="80" />
          <el-table-column prop="field" label="字段" width="140" />
          <el-table-column prop="message" label="原因" />
        </el-table>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Search, Refresh, Upload, Download, FolderOpened } from '@element-plus/icons-vue';
import { stationsApi } from '../api/stations.js';
import { rainfallApi } from '../api/rainfall.js';
import RainLevelTag from '../components/RainLevelTag.vue';

const RAIN_LEVELS = ['无雨', '小雨', '中雨', '大雨', '暴雨', '大暴雨', '特大暴雨'];

const loading = ref(false);
const list = ref([]);
const total = ref(0);
const stationOptions = ref([]);
const timeRange = ref([]);

const query = reactive({
  page: 1,
  pageSize: 10,
  stationId: undefined,
  startTime: undefined,
  endTime: undefined,
  rainLevel: '',
});

watch(timeRange, (val) => {
  query.startTime = val?.[0] || undefined;
  query.endTime = val?.[1] || undefined;
});

const dialogVisible = ref(false);
const editing = ref(false);
const editingId = ref(null);
const submitting = ref(false);
const formRef = ref();
const form = reactive({ stationId: undefined, monitorTime: '', rain1h: 0, rain24h: 0, rainTotal: 0 });

const formLevel = computed(() => {
  const v = Number(form.rain24h || 0);
  if (v < 0.1) return '无雨';
  if (v < 10) return '小雨';
  if (v < 25) return '中雨';
  if (v < 50) return '大雨';
  if (v < 100) return '暴雨';
  if (v < 250) return '大暴雨';
  return '特大暴雨';
});

const rules = {
  stationId: [{ required: true, message: '请选择站点', trigger: 'change' }],
  monitorTime: [{ required: true, message: '请选择监测时间', trigger: 'change' }],
  rain1h: [
    { required: true, message: '请输入 1 小时雨量', trigger: 'blur' },
    {
      validator: (rule, value, cb) => {
        if (Number(value) > Number(form.rain24h)) cb(new Error('1 小时雨量不能大于 24 小时雨量'));
        else cb();
      },
      trigger: 'blur',
    },
  ],
  rain24h: [
    { required: true, message: '请输入 24 小时雨量', trigger: 'blur' },
    {
      validator: (rule, value, cb) => {
        if (Number(value) > Number(form.rainTotal)) cb(new Error('24 小时雨量不能大于累计雨量'));
        else cb();
      },
      trigger: 'blur',
    },
  ],
  rainTotal: [{ required: true, message: '请输入累计雨量', trigger: 'blur' }],
};

function disableFuture(date) {
  return date.getTime() > Date.now();
}

async function loadStationOptions() {
  try {
    const res = await stationsApi.options({ enabledOnly: 'false' });
    stationOptions.value = res.data;
  } catch {
    stationOptions.value = [];
  }
}

async function load() {
  loading.value = true;
  try {
    const res = await rainfallApi.list({
      page: query.page,
      pageSize: query.pageSize,
      stationId: query.stationId,
      startTime: query.startTime,
      endTime: query.endTime,
      rainLevel: query.rainLevel || undefined,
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
  query.stationId = undefined;
  query.rainLevel = '';
  timeRange.value = [];
  query.startTime = undefined;
  query.endTime = undefined;
  query.page = 1;
  load();
}

function openCreate() {
  editing.value = false;
  editingId.value = null;
  Object.assign(form, { stationId: undefined, monitorTime: '', rain1h: 0, rain24h: 0, rainTotal: 0 });
  dialogVisible.value = true;
}

function openEdit(row) {
  editing.value = true;
  editingId.value = row.id;
  Object.assign(form, {
    stationId: row.stationId,
    monitorTime: row.monitorTime,
    rain1h: Number(row.rain1h),
    rain24h: Number(row.rain24h),
    rainTotal: Number(row.rainTotal),
  });
  dialogVisible.value = true;
}

function resetForm() {
  formRef.value?.clearValidate();
}

async function submit() {
  await formRef.value.validate(async (valid) => {
    if (!valid) return;
    submitting.value = true;
    try {
      if (editing.value) {
        await rainfallApi.update(editingId.value, {
          monitorTime: form.monitorTime,
          rain1h: form.rain1h,
          rain24h: form.rain24h,
          rainTotal: form.rainTotal,
        });
        ElMessage.success('修改成功');
      } else {
        await rainfallApi.create({ ...form });
        ElMessage.success('新增成功');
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

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确定删除「${row.stationName}」在 ${row.monitorTime} 的记录吗？`,
      '删除确认',
      { type: 'warning' },
    );
  } catch {
    return;
  }
  try {
    await rainfallApi.remove(row.id);
    ElMessage.success('删除成功');
    load();
  } catch {
    // 错误提示由拦截器处理
  }
}

const importVisible = ref(false);
const importing = ref(false);
const selectedFile = ref(null);
const importResult = ref(null);

function onFileChange(file) {
  selectedFile.value = file.raw || file;
  importResult.value = null;
}

function resetImport() {
  selectedFile.value = null;
  importResult.value = null;
  importing.value = false;
}

function downloadTemplate() {
  window.open(rainfallApi.templateUrl, '_blank');
}

async function doImport() {
  if (!selectedFile.value) {
    ElMessage.warning('请先选择文件');
    return;
  }
  importing.value = true;
  importResult.value = null;
  try {
    const fd = new FormData();
    fd.append('file', selectedFile.value);
    const res = await rainfallApi.import(fd);
    importResult.value = res.data;
    ElMessage.success(`导入成功，共 ${res.data.importedRows} 行`);
    load();
  } catch (err) {
    if (err.status === 422 && err.errors) {
      importResult.value = { errors: err.errors };
    } else {
      importResult.value = { errors: [{ row: '-', field: '-', message: err.message }] };
    }
  } finally {
    importing.value = false;
  }
}

onMounted(() => {
  loadStationOptions();
  load();
});
</script>

<style scoped>
.btn-group {
  display: flex;
  gap: 8px;
}

.station-cell {
  display: flex;
  flex-direction: column;
  line-height: 1.5;
}

.station-code {
  font-weight: 600;
  color: #1f6feb;
  font-size: 13px;
}

.station-name {
  color: #4b5b70;
  font-size: 13px;
}

.level-hint {
  color: #9aa9bd;
  font-size: 12px;
  margin-left: 6px;
}

.import-alert {
  margin-bottom: 16px;
}

.import-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.file-name {
  color: #4b5b70;
  font-size: 13px;
}

.import-submit {
  margin-bottom: 16px;
}

.import-result {
  border-top: 1px dashed #e6ecf5;
  padding-top: 12px;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>



