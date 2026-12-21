<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">站点管理</h2>
        <p class="page-subtitle">维护城市雨量监测站档案，支持启用/停用与删除保护</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增站点</el-button>
    </div>

    <div class="app-card">
      <div class="filter-bar">
        <el-input
          v-model="query.keyword"
          placeholder="站点编号/名称/地址"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        />
        <el-select v-model="query.district" placeholder="所在区" clearable style="width: 160px">
          <el-option v-for="d in DISTRICTS" :key="d" :label="d" :value="d" />
        </el-select>
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column prop="stationCode" label="站点编号" width="130" />
        <el-table-column prop="stationName" label="站点名称" min-width="170" />
        <el-table-column prop="district" label="所在区" width="110" />
        <el-table-column prop="address" label="地址" min-width="220" show-overflow-tooltip />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="recordCount" label="记录数" width="90" align="center" />
        <el-table-column prop="lastMonitorTime" label="最近监测时间" width="170" />
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button
              link
              :type="row.status === 1 ? 'warning' : 'success'"
              size="small"
              @click="toggleStatus(row)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </el-button>
            <el-button link type="danger" size="small" :disabled="!canDelete(row)" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无站点" :image-size="80" />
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑站点' : '新增站点'" width="520px" @closed="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="站点编号" prop="stationCode">
          <el-input v-model="form.stationCode" placeholder="如 ZZ-JS-004" :disabled="editing" />
        </el-form-item>
        <el-form-item label="站点名称" prop="stationName">
          <el-input v-model="form.stationName" placeholder="请输入站点名称" />
        </el-form-item>
        <el-form-item label="所在区" prop="district">
          <el-select
            v-model="form.district"
            filterable
            allow-create
            default-first-option
            placeholder="请选择或输入所在区"
            style="width: 100%"
          >
            <el-option v-for="d in DISTRICTS" :key="d" :label="d" :value="d" />
          </el-select>
        </el-form-item>
        <el-form-item label="地址" prop="address">
          <el-input v-model="form.address" type="textarea" :rows="2" placeholder="请输入详细地址" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Search, Refresh } from '@element-plus/icons-vue';
import { useAuthStore } from '../stores/auth.js';
import { stationsApi } from '../api/stations.js';

const DISTRICTS = [
  '金水区',
  '中原区',
  '二七区',
  '管城回族区',
  '惠济区',
  '郑东新区',
  '高新区',
  '经开区',
  '航空港区',
  '上街区',
];

const auth = useAuthStore();
const loading = ref(false);
const list = ref([]);
const total = ref(0);

const query = reactive({ page: 1, pageSize: 10, keyword: '', district: '', status: undefined });

const dialogVisible = ref(false);
const editing = ref(false);
const editingId = ref(null);
const submitting = ref(false);
const formRef = ref();
const form = reactive({ stationCode: '', stationName: '', district: '', address: '', status: 1 });

const rules = {
  stationCode: [
    { required: true, message: '请输入站点编号', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9-]{3,20}$/, message: '3~20 位，仅字母、数字、短横线', trigger: 'blur' },
  ],
  stationName: [
    { required: true, message: '请输入站点名称', trigger: 'blur' },
    { min: 2, max: 100, message: '2~100 字', trigger: 'blur' },
  ],
  district: [{ required: true, message: '请选择所在区', trigger: 'change' }],
  address: [
    { required: true, message: '请输入地址', trigger: 'blur' },
    { min: 2, max: 255, message: '2~255 字', trigger: 'blur' },
  ],
};

async function load() {
  loading.value = true;
  try {
    const res = await stationsApi.list({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      district: query.district || undefined,
      status: query.status,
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
  query.keyword = '';
  query.district = '';
  query.status = undefined;
  query.page = 1;
  load();
}

function canDelete(row) {
  return auth.isAdmin && Number(row.recordCount) === 0;
}

function openCreate() {
  editing.value = false;
  editingId.value = null;
  Object.assign(form, { stationCode: '', stationName: '', district: '', address: '', status: 1 });
  dialogVisible.value = true;
}

function openEdit(row) {
  editing.value = true;
  editingId.value = row.id;
  Object.assign(form, {
    stationCode: row.stationCode,
    stationName: row.stationName,
    district: row.district,
    address: row.address,
    status: row.status,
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
        await stationsApi.update(editingId.value, { ...form });
        ElMessage.success('修改站点成功');
      } else {
        await stationsApi.create({ ...form });
        ElMessage.success('新增站点成功');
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

async function toggleStatus(row) {
  const next = row.status === 1 ? 0 : 1;
  const action = next === 1 ? '启用' : '停用';
  try {
    await ElMessageBox.confirm(`确定${action}站点「${row.stationName}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await stationsApi.updateStatus(row.id, next);
    ElMessage.success(`${action}成功`);
    load();
  } catch {
    // 错误提示由拦截器处理
  }
}

async function handleDelete(row) {
  if (!canDelete(row)) {
    ElMessage.warning('该站点存在降雨记录或您无权限删除，请先处理记录或停用站点');
    return;
  }
  try {
    await ElMessageBox.confirm(`确定删除站点「${row.stationName}」吗？删除后不可恢复。`, '删除确认', {
      type: 'warning',
    });
  } catch {
    return;
  }
  try {
    await stationsApi.remove(row.id);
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

