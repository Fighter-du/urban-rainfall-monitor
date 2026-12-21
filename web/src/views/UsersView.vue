<template>
  <div>
    <div class="page-header">
      <div>
        <h2 class="page-title">用户管理</h2>
        <p class="page-subtitle">管理系统用户，可新增、编辑、重置密码、启用/停用</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增用户</el-button>
    </div>

    <div class="app-card">
      <div class="filter-bar">
        <el-input
          v-model="query.keyword"
          placeholder="用户名/姓名"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <el-select v-model="query.role" placeholder="角色" clearable style="width: 130px">
          <el-option label="管理员" value="admin" />
          <el-option label="操作员" value="operator" />
        </el-select>
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
          <el-option label="启用" :value="1" />
          <el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
        <el-button :icon="Refresh" @click="handleReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="list" stripe>
        <el-table-column prop="username" label="用户名" width="150" />
        <el-table-column prop="realName" label="姓名" width="130" />
        <el-table-column label="角色" width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="row.role === 'admin' ? 'primary' : 'info'" size="small">
              {{ row.role === 'admin' ? '管理员' : '操作员' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastLoginAt" label="最近登录" width="170" />
        <el-table-column prop="createdAt" label="创建时间" width="170" />
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button link type="warning" size="small" @click="openReset(row)">重置密码</el-button>
            <el-button
              link
              :type="row.status === 1 ? 'danger' : 'success'"
              size="small"
              @click="toggleStatus(row)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无用户" :image-size="80" />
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
      :title="editing ? '编辑用户' : '新增用户'"
      width="480px"
      @closed="resetForm"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" :disabled="editing" placeholder="3~30 位字母/数字/下划线" />
        </el-form-item>
        <el-form-item v-if="!editing" label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="8~32 位，含字母和数字" />
        </el-form-item>
        <el-form-item label="姓名" prop="realName">
          <el-input v-model="form.realName" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-radio-group v-model="form.role">
            <el-radio value="admin">管理员</el-radio>
            <el-radio value="operator">操作员</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="editing" label="状态" prop="status">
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

    <el-dialog v-model="resetVisible" title="重置密码" width="420px" @closed="resetPwdForm">
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-width="90px">
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="8~32 位，含字母和数字" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdSubmitting" @click="submitReset">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Plus, Search, Refresh } from '@element-plus/icons-vue';
import { usersApi } from '../api/users.js';

const loading = ref(false);
const list = ref([]);
const total = ref(0);

const query = reactive({ page: 1, pageSize: 10, keyword: '', role: '', status: undefined });

const dialogVisible = ref(false);
const editing = ref(false);
const editingId = ref(null);
const submitting = ref(false);
const formRef = ref();
const form = reactive({ username: '', password: '', realName: '', role: 'operator', status: 1 });

const resetVisible = ref(false);
const pwdSubmitting = ref(false);
const pwdFormRef = ref();
const resetUserId = ref(null);
const pwdForm = reactive({ newPassword: '' });

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { pattern: /^[A-Za-z0-9_]{3,30}$/, message: '3~30 位字母/数字/下划线', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    {
      pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,32}$/,
      message: '8~32 位，至少包含字母和数字',
      trigger: 'blur',
    },
  ],
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
};

const pwdRules = {
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    {
      pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,32}$/,
      message: '8~32 位，至少包含字母和数字',
      trigger: 'blur',
    },
  ],
};

async function load() {
  loading.value = true;
  try {
    const res = await usersApi.list({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      role: query.role || undefined,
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
  query.role = '';
  query.status = undefined;
  query.page = 1;
  load();
}

function openCreate() {
  editing.value = false;
  editingId.value = null;
  Object.assign(form, { username: '', password: '', realName: '', role: 'operator', status: 1 });
  dialogVisible.value = true;
}

function openEdit(row) {
  editing.value = true;
  editingId.value = row.id;
  Object.assign(form, {
    username: row.username,
    password: '',
    realName: row.realName,
    role: row.role,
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
        await usersApi.update(editingId.value, {
          realName: form.realName,
          role: form.role,
          status: form.status,
        });
        ElMessage.success('修改成功');
      } else {
        await usersApi.create({
          username: form.username,
          password: form.password,
          realName: form.realName,
          role: form.role,
        });
        ElMessage.success('新增用户成功');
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

function openReset(row) {
  resetUserId.value = row.id;
  pwdForm.newPassword = '';
  resetVisible.value = true;
}

function resetPwdForm() {
  pwdFormRef.value?.clearValidate();
}

async function submitReset() {
  await pwdFormRef.value.validate(async (valid) => {
    if (!valid) return;
    pwdSubmitting.value = true;
    try {
      await usersApi.resetPassword(resetUserId.value, { newPassword: pwdForm.newPassword });
      ElMessage.success('密码重置成功');
      resetVisible.value = false;
    } catch {
      // 错误提示由拦截器处理
    } finally {
      pwdSubmitting.value = false;
    }
  });
}

async function toggleStatus(row) {
  const next = row.status === 1 ? 0 : 1;
  const action = next === 1 ? '启用' : '停用';
  try {
    await ElMessageBox.confirm(`确定${action}用户「${row.username}」吗？`, '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await usersApi.update(row.id, { realName: row.realName, role: row.role, status: next });
    ElMessage.success(`${action}成功`);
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

