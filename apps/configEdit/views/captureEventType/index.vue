<template>
  <div class="capture-event-type">
    <a-card class="header">
      <div class="collapse-row">
        <div class="left-actions">
          <a-button class="btn" type="primary" @click="onAdd">新建事件类型</a-button>
        </div>
        <a-button class="btn filter-toggle" @click="searchCollapsed = !searchCollapsed">
          <FilterOutlined />
          筛选{{ activeFilterCount > 0 ? ` (${activeFilterCount})` : '' }}
          <DownOutlined class="toggle-icon" :class="{ 'toggle-icon--up': !searchCollapsed }" />
        </a-button>
      </div>
      <div v-show="!searchCollapsed" class="search-area">
        <div class="search-options">
          <a-checkbox v-model:checked="autoCollapseAfterSearch">查询后自动收起</a-checkbox>
        </div>
        <div class="search-bar">
          <SearchForm
            :columns="searchFormColumns"
            :init-form-values="initSearchForm"
            :form-item-col="searchFormItemColRef"
            :form-props="searchFormFormProps"
            @submit="onSearchSubmit"
          />
        </div>
      </div>
    </a-card>
    <a-card v-dom-resize="onResize" class="content">
      <Spin>
        <a-table
          :columns="eventTypeTableColumns"
          :data-source="tableData"
          :pagination="false"
          :loading="tableLoading"
          row-key="code"
          :scroll="{ x: 900, y: tableHeight }"
        >
          <template #bodyCell="{ text, column, record, index }">
            <template v-if="column.key === 'index'">
              {{ getRowIndex(index) }}
            </template>

            <template v-else-if="column.key === 'code'">
              <template v-if="text">
                <span class="code-text">{{ text }}</span>
                <CopyIcon :text="text" :tooltip="true" />
              </template>
              <template v-else>-</template>
            </template>

            <template v-else-if="column.key === 'description'">
              <span class="desc-text">{{ text || '-' }}</span>
            </template>

            <template v-else-if="column.key === 'ref_count'">
              {{ record.ref_count || 0 }}
            </template>

            <template v-else-if="column.key === 'operation'">
              <div class="operation">
                <a-button type="link" @click="onEdit(record)">编辑</a-button>
                <a-tooltip
                  v-if="record.ref_count > 0"
                  placement="topRight"
                  :title="`被 ${record.ref_count} 条规则引用，先解绑再删除`"
                >
                  <a-button danger type="link" disabled>删除</a-button>
                </a-tooltip>
                <a-popconfirm
                  v-else
                  title="确认删除该事件类型？"
                  placement="topRight"
                  @confirm="onDelete(record)"
                >
                  <a-button danger type="link">删除</a-button>
                </a-popconfirm>
              </div>
            </template>
          </template>
        </a-table>

        <div class="pagination">
          <a-pagination
            :total="total"
            :current="pagination.currentPage"
            :page-size="pagination.pageSize"
            :page-size-options="pagination.pageSizes"
            show-size-changer
            show-quick-jumper
            :show-total="(num: number) => `共 ${num} 条`"
            @change="onPageChange"
            @show-size-change="onSizeChange"
          />
        </div>
      </Spin>
    </a-card>

    <TypeFormModal ref="typeFormDialogRef" :loading="formLoading" @submit="onFormSubmit" />
  </div>
</template>

<script lang="ts" setup name="captureEventType">
import { computed, nextTick, reactive, ref } from 'vue';
import { message } from 'ant-design-vue';
import { DownOutlined, FilterOutlined } from '@ant-design/icons-vue';
import { cloneDeep, isPlainObject } from 'lodash-es';
import { generateUUID } from '@/utils';
import SearchForm from '@/components/form/SearchForm/index.vue';
import Spin from '@/components/Spin/index.vue';
import CopyIcon from '@/components/CopyIcon/index.vue';
import TypeFormModal from './components/TypeFormModal/index.vue';
import {
  defaultTableHeight,
  tableHeightOffset,
  tableMinHeight,
  initPagination,
  initSearchForm,
  searchFormColumns,
  searchFormFormProps,
  eventTypeTableColumns,
} from './config';
import type { CaptureEventTypeManager } from './type';
import useSearchFormResize from '@/hooks/useSearchFormResize';
import { useCaptureEventTypeApi } from './hooks/useCaptureEventTypeApi';

const { searchFormItemColRef } = useSearchFormResize();

const { getEventTypePage, upsertEventType, deleteEventType } = useCaptureEventTypeApi({
  onReady: () => {
    nextTick(() => {
      onSearchSubmit(initSearchForm);
    });
  },
});

/** 词表表单弹窗实例 */
const typeFormDialogRef = ref<InstanceType<typeof TypeFormModal> | null>(null);

/** 弹窗入口模式：false=新建 / true=编辑 */
const isEdit = ref<boolean>(false);
/** 编辑态整行数据（新建为空对象） */
const curRow = ref<CaptureEventTypeManager.EventTypeRecord>({});

/** 当前查询表单值 */
const searchForm = ref<CaptureEventTypeManager.SearchForm>({});
/** 搜索区折叠态：默认收起，v-show 保留表单状态 */
const searchCollapsed = ref<boolean>(true);
/** 查询/重置后是否自动收起筛选浮层：勾选态仅内存级 */
const autoCollapseAfterSearch = ref<boolean>(true);
/** 已生效筛选项数（提交态），>0 时 toggle 按钮带计数提示 */
const activeFilterCount = computed((): number => {
  return Object.values(searchForm.value).filter(v => v != null && v !== '').length;
});
/** 词表列表数据（来自 Qt 分页请求） */
const tableData = ref<CaptureEventTypeManager.EventTypeRecord[]>([]);
/** 当前过滤结果总数 */
const total = ref<number>(0);
/** 表格可视高度（单位 px） */
const tableHeight = ref<number>(defaultTableHeight);
/** 分页状态 */
const pagination = reactive(cloneDeep(initPagination));
/** 词表表单提交态 */
const formLoading = ref<boolean>(false);

/** 各操作 loading 状态 */
const loadingMap = reactive<Record<string, boolean>>({
  get_event_type_page: false,
  delete_event_type: false,
});

/** 各请求的最新 token，用于竞态过滤 */
const requestTokenMap = reactive<Record<string, string>>({});

/** 表格级 loading（拉取/删除动作） */
const tableLoading = computed<boolean>(() => {
  return loadingMap.get_event_type_page || loadingMap.delete_event_type;
});

/**
 * 分页拉取词表列表。
 * @param pageNum 当前页码
 * @param pageSize 每页大小
 */
const getDataSource = (pageNum: number, pageSize: number): void => {
  const token = generateUUID();
  requestTokenMap.get_event_type_page = token;
  loadingMap.get_event_type_page = true;

  getEventTypePage({
    ...searchForm.value,
    page_num: pageNum,
    page_size: pageSize,
  })
    .then(res => {
      // 竞态过滤：非最新 token 的响应直接丢弃
      if (requestTokenMap.get_event_type_page !== token) {
        return;
      }

      const receiveData = isPlainObject(res) ? res : {};
      const {
        list = [],
        page_num: resPageNum = pageNum,
        page_size: resPageSize = pageSize,
        total: resTotal = 0,
      } = receiveData;

      tableData.value = Array.isArray(list) ? list : [];
      pagination.currentPage = resPageNum;
      pagination.pageSize = resPageSize;
      total.value = resTotal;
    })
    .finally(() => {
      if (requestTokenMap.get_event_type_page === token) {
        loadingMap.get_event_type_page = false;
      }
    });
};

/**
 * 拉取词表列表。
 * @param refresh 是否重置到第一页
 */
const fetchData = (refresh: boolean = false): void => {
  const pageNum = refresh ? 1 : pagination.currentPage;
  getDataSource(pageNum, pagination.pageSize);
};

/**
 * 计算当前页序号。
 * @param index 当前页下标
 */
const getRowIndex = (index: number): number => {
  const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
  return startIndex + index + 1;
};

/**
 * 分页大小变化处理。
 * @param current 当前页码
 * @param pageSize 每页大小
 */
const onSizeChange = (current: number, pageSize: number): void => {
  pagination.currentPage = current;
  pagination.pageSize = pageSize;
  getDataSource(current, pageSize);
};

/**
 * 页码变化处理。
 * @param page 目标页码
 * @param pageSize 每页大小
 */
const onPageChange = (page: number, pageSize: number): void => {
  pagination.currentPage = page;
  pagination.pageSize = pageSize;
  getDataSource(page, pageSize);
};

/**
 * 搜索表单提交。
 * @param form 搜索表单值
 */
const onSearchSubmit = (form: CaptureEventTypeManager.SearchForm = {}): void => {
  searchForm.value = cloneDeep(form);
  // SearchForm 的「重置」与「查询」共用 submit 出口，此处一处门控同时覆盖
  if (autoCollapseAfterSearch.value) {
    searchCollapsed.value = true; // 提交即收起悬浮层看结果
  }
  fetchData(true);
};

/**
 * 容器尺寸变化回调，用于重算表格高度。
 * @param entry ResizeObserverEntry
 */
const onResize = (entry: ResizeObserverEntry): void => {
  if (!entry?.target) {
    return;
  }

  const { height } = entry.target.getBoundingClientRect();
  tableHeight.value = Math.max(tableMinHeight, height - tableHeightOffset);
};

/** 新建按钮点击 */
const onAdd = (): void => {
  isEdit.value = false;
  curRow.value = {};
  typeFormDialogRef.value?.show?.({ isEdit: false, formData: {} });
};

/**
 * 编辑按钮点击。
 * @param record 行数据
 */
const onEdit = (record: CaptureEventTypeManager.EventTypeRecord = {}): void => {
  isEdit.value = true;
  curRow.value = cloneDeep(record);
  typeFormDialogRef.value?.show?.({
    isEdit: true,
    formData: {
      code: record.code,
      name: record.name,
      description: record.description,
    },
  });
};

/** 词表写入（upsert 幂等覆盖语义） */
const doUpsert = (form: CaptureEventTypeManager.EventTypeForm = {}): void => {
  const { code = '', name = '', description = '' } = form;
  upsertEventType({
    code,
    name,
    description,
    // enabled 不开放编辑：编辑保留原值，新建默认启用
    enabled: isEdit.value ? curRow.value.enabled !== false : true,
  })
    .then(() => {
      message.success('已保存，重启抓包后生效');
      typeFormDialogRef.value?.close?.();
      fetchData(!isEdit.value);
    })
    .finally(() => {
      formLoading.value = false;
    });
};

/**
 * 词表表单提交（新建/编辑共用出口）。
 * 新建态先判重：code 模糊查询 + 精确匹配（当前页外的同 code 也要拦住），
 * 存在 → 表单错误不再提交（避免 upsert 语义静默覆盖既有词表）。
 * @param form 表单数据
 */
const onFormSubmit = (form: CaptureEventTypeManager.EventTypeForm = {}): void => {
  const { code = '' } = form;
  formLoading.value = true;
  if (isEdit.value) {
    doUpsert(form);
    return;
  }
  getEventTypePage({ code, page_num: 1, page_size: 50 })
    .then(res => {
      const dup = (Array.isArray(res?.list) ? res.list : []).some(item => item.code === code);
      if (dup) {
        message.error(`code「${code}」已存在`);
        formLoading.value = false;
        return;
      }
      doUpsert(form);
    })
    .catch(() => {
      formLoading.value = false;
    });
};

/**
 * 删除按钮点击。
 * @param record 行数据
 */
const onDelete = (record: CaptureEventTypeManager.EventTypeRecord = {}): void => {
  const { code = '' } = record;
  if (!code) {
    return;
  }
  const token = generateUUID();
  requestTokenMap.delete_event_type = token;
  loadingMap.delete_event_type = true;
  deleteEventType({ code })
    .then(() => {
      if (requestTokenMap.delete_event_type !== token) {
        return;
      }
      message.success('删除成功，重启抓包后生效');
      fetchData(true);
    })
    .finally(() => {
      if (requestTokenMap.delete_event_type === token) {
        loadingMap.delete_event_type = false;
      }
    });
};
</script>

<style scoped lang="scss">
.capture-event-type {
  width: 100%;
  height: 100%;
  display: flex;
  overflow: hidden;
  flex-direction: column;

  .header {
    width: 100%;
    margin-bottom: 24px;
    flex-shrink: 0;
    position: relative; // 悬浮搜索层锚点（antd card 根不裁切，absolute 子级可溢出卡片边界）

    :deep(.search-form) {
      .form-wrapper {
        scrollbar-gutter: stable;
        max-height: 168px;
        overflow: hidden;
        overflow-y: auto;
      }
    }

    .collapse-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .left-actions {
      display: flex;
      align-items: center;
    }

    .filter-toggle {
      .toggle-icon {
        font-size: 10px;
        transition: transform 0.2s;
      }

      .toggle-icon--up {
        transform: rotate(180deg);
      }
    }

    // 悬浮层：出文档流不占高，从 header 卡下沿展开盖住表格上部（popover 语义）
    .search-area {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      margin-top: 8px;
      z-index: 10; // 压 content 卡与表格 sticky 表头
      background: $qt-panel-bg;
      border: 1px solid $qt-border-soft;
      border-radius: 8px;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
      padding: 14px 20px 20px;
    }

    .search-options {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 14px;
    }

    .search-bar {
      width: 100%;
    }
  }

  .content {
    flex: 1;
    overflow: hidden;
    width: 100%;
    height: 100%;

    :deep(.ant-card-body) {
      padding: 14px 20px 0;
      height: 100%;
    }

    .code-text {
      margin-right: 6px;
      word-break: break-all;
    }

    .desc-text {
      word-break: break-all;
    }

    .operation {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 2px;
    }

    .pagination {
      height: 60px;
      display: flex;
      flex-direction: row-reverse;
      align-items: center;
    }
  }
}
</style>
