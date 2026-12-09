<template>
  <a-modal
    v-model:open="visible"
    title="拷入测试组"
    :width="'calc(100vw - 48px)'"
    :mask-closable="false"
    :keyboard="false"
    centered
    destroy-on-close
    wrap-class-name="__modal-wrap-no-scroll__"
    :confirm-loading="loading"
    ok-text="确定"
    cancel-text="取消"
    @ok="onOk"
    @cancel="close"
  >
    <div class="container">
      <div class="search-anchor">
        <div class="collapse-row">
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
          <SearchForm
            :columns="testGroupSearchFormColumns"
            :form-item-col="searchFormItemColRef"
            :form-props="testGroupSearchFormProps"
            :loading="listLoading"
            @submit="onSearchSubmit"
          />
        </div>
      </div>

      <div v-dom-resize="onResize" class="content">
        <a-table
          :columns="pickerTableColumns"
          :data-source="tableData"
          :loading="listLoading"
          row-key="id"
          size="small"
          :row-class-name="getEnabledRowClass"
          :row-selection="rowSelection"
          :pagination="paginationProps"
          :scroll="{ x: 980, y: tableHeight }"
          @change="onTableChange"
        >
          <template #bodyCell="{ text, column, record }">
            <template v-if="column.key === 'id'">
              <template v-if="text">
                <span class="url-text">{{ text }}</span>
                <CopyIcon :text="text" :tooltip="true" />
              </template>
              <template v-else>-</template>
            </template>
            <template v-else-if="column.key === 'name'">
              <span class="group-name">{{ text || '未命名组' }}</span>
            </template>
            <template v-else-if="column.key === 'enabled'">
              <a-tag :color="record.enabled ? 'green' : 'red'">
                {{ record.enabled ? '启用' : '禁用' }}
              </a-tag>
            </template>
          </template>

          <template #emptyText>
            <a-empty>
              <template #description>
                <span>暂无测试组，</span>
                <a-button type="link" class="empty-link" @click="onGoCreate">
                  去测试组页新建
                </a-button>
              </template>
            </a-empty>
          </template>
        </a-table>
      </div>

      <div class="footer-bar">
        <a-checkbox v-model:checked="copyVariants">连带复制响应变体</a-checkbox>
        <span class="selected-count">已选 {{ selectedRow ? 1 : 0 }} 条</span>
        <span v-if="targetEnabled" class="tip">
          目标组当前处于启用状态，拷入数据需重启 mock 服务后生效
        </span>
      </div>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="GroupPickerDialog">
import { computed, reactive, ref } from 'vue';
import { cloneDeep } from 'lodash-es';
import { message } from 'ant-design-vue';
import { DownOutlined, FilterOutlined } from '@ant-design/icons-vue';
import type { TableRowSelection } from 'ant-design-vue/es/table/interface';
import { useRouter } from 'vue-router';
import SearchForm from '@/components/form/SearchForm/index.vue';
import CopyIcon from '@/components/CopyIcon/index.vue';
import { getEnabledRowClass } from '@/utils';
import {
  testGroupSearchFormColumns,
  testGroupSearchFormProps,
} from '@apps/dataManager/config/testGroupSearch';
import useSearchFormResize from '@/hooks/useSearchFormResize';
import type { DataManagerType } from '#/qt/dataManager';
import type { GroupPickerDialogType } from './type';
import { useDataManagerApi } from '@apps/dataManager/hooks/useDataManagerApi';

interface Props {
  loading?: boolean;
}

withDefaults(defineProps<Props>(), {
  loading: false,
});

const emits = defineEmits<{
  (e: 'submit', payload: GroupPickerDialogType.GroupPickerSubmitPayload): void;
  (e: 'close'): void;
}>();

const router = useRouter();

const { getTestGroupPage } = useDataManagerApi();
const { searchFormItemColRef } = useSearchFormResize();

/** 表格列：picker 精简版（辨识 + 选择），与组列表展示列对齐 */
const pickerTableColumns: { title: string; dataIndex?: string; key: string; width?: number }[] = [
  { title: 'ID', dataIndex: 'id', key: 'id', width: 220 },
  { title: '组名称', dataIndex: 'name', key: 'name', width: 280 },
  { title: '接口条目数', dataIndex: 'item_count', key: 'item_count', width: 100 },
  { title: '启用状态', dataIndex: 'enabled', key: 'enabled', width: 100 },
  { title: '操作人', dataIndex: 'operator', key: 'operator', width: 100 },
  { title: '更新时间', dataIndex: 'updated_at', key: 'updated_at', width: 180 },
];

const visible = ref<boolean>(false);
const listLoading = ref<boolean>(false);
const tableData = ref<DataManagerType.TestGroupSummary[]>([]);
const total = ref<number>(0);
/** 分页状态 */
const pagination = reactive({
  currentPage: 1,
  pageSize: 10,
  pageSizes: ['10', '20', '50'],
});
/** 表格滚动区域高度，由内容区尺寸监听驱动 */
const tableHeight = ref<number>(400);

const searchForm = ref<GroupPickerDialogType.SearchForm>({});
/** 搜索区折叠态：默认收起，v-show 保留表单状态 */
const searchCollapsed = ref<boolean>(true);
/** 查询/重置后是否自动收起筛选浮层：勾选态仅内存级，弹窗重开还原默认 */
const autoCollapseAfterSearch = ref<boolean>(true);
/** 已生效筛选项数（提交态），>0 时 toggle 按钮带计数提示 */
const activeFilterCount = computed((): number => {
  return Object.values(searchForm.value).filter(v => v != null && v !== '').length;
});
/** 已选行整行数据：targetEnabled 提示依赖其 enabled，翻页后 tableData 换页查不到该行 */
const selectedRow = ref<DataManagerType.TestGroupSummary | null>(null);
/** 连带复制响应变体：默认勾选 */
const copyVariants = ref<boolean>(true);

/** 目标组当前是否启用中（启用时提示需重启生效） */
const targetEnabled = computed<boolean>(() => Boolean(selectedRow.value?.enabled));

const rowSelection = computed<TableRowSelection<DataManagerType.TestGroupSummary>>(() => ({
  type: 'radio',
  selectedRowKeys: selectedRow.value?.id ? [selectedRow.value.id] : [],
  onChange: (_keys, rows) => {
    selectedRow.value = rows?.[0] ?? null;
  },
}));

const paginationProps = computed(() => ({
  total: total.value,
  current: pagination.currentPage,
  pageSize: pagination.pageSize,
  showSizeChanger: true,
  pageSizeOptions: pagination.pageSizes,
  showTotal: (num: number) => `共 ${num} 条`,
}));

/** 内容区尺寸变化时重算表格滚动高（扣除表头与内置分页条占位） */
const onResize = (entry: ResizeObserverEntry): void => {
  if (!entry?.target) {
    return;
  }

  const { height } = entry.target.getBoundingClientRect();
  const offset = 80;
  const minHeight = 100;
  tableHeight.value = Math.max(minHeight, height - offset);
};

/** 分页拉取组列表（SearchForm 已过滤空值） */
const getDataSource = (num: number, size: number): void => {
  listLoading.value = true;
  getTestGroupPage({
    ...searchForm.value,
    page_num: num,
    page_size: size,
  })
    .then(res => {
      const { list = [], total: resTotal = 0 } = res || {};
      tableData.value = Array.isArray(list) ? list : [];
      total.value = resTotal;
      pagination.currentPage = num;
      pagination.pageSize = size;
    })
    .finally(() => {
      listLoading.value = false;
    });
};

/** 打开弹窗并重置状态拉取首屏（ref 跨开关存活，折叠态/表单值逐项手动重置） */
const show = (): void => {
  searchForm.value = {};
  searchCollapsed.value = true;
  autoCollapseAfterSearch.value = true;
  selectedRow.value = null;
  copyVariants.value = true;
  visible.value = true;
  getDataSource(1, pagination.pageSize);
};

const close = (): void => {
  visible.value = false;
  emits('close');
};

/** 搜索表单提交：记录表单值并重置到第一页 */
const onSearchSubmit = (form: GroupPickerDialogType.SearchForm = {}): void => {
  searchForm.value = cloneDeep(form);
  // SearchForm 的「重置」与「查询」共用 submit 出口，此处一处门控同时覆盖
  if (autoCollapseAfterSearch.value) {
    searchCollapsed.value = true; // 提交即收起悬浮层看结果
  }
  getDataSource(1, pagination.pageSize);
};

/** 表格分页变化 */
const onTableChange = (pag: { current?: number; pageSize?: number }): void => {
  getDataSource(pag.current || 1, pag.pageSize || pagination.pageSize);
};

const onOk = (): void => {
  if (!selectedRow.value?.id) {
    message.error('请选择目标测试组');
    return;
  }
  emits('submit', {
    group_id: selectedRow.value.id,
    copy_variants: copyVariants.value,
  });
};

/** 空态跳转：关闭弹窗后跳测试组页新建 */
const onGoCreate = (): void => {
  close();
  router.push({ name: 'testGroupManager' });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.container {
  width: 100%;
  height: calc(100vh - 220px);
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .search-anchor {
    position: relative; // 筛选浮层锚点
    flex-shrink: 0;
    margin-bottom: 14px;

    .collapse-row {
      display: flex;
      align-items: center;
      justify-content: flex-end;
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

    // 悬浮层：出文档流不占高，从锚点下沿展开盖住表格上部（与主表 popover 语义一致）
    .search-area {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      margin-top: 8px;
      z-index: 10; // 压 content 表格与 sticky 表头
      background: $qt-panel-bg;
      border: 1px solid $qt-border-soft;
      border-radius: 8px;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
      padding: 14px 20px 20px;

      :deep(.search-form) {
        .form-wrapper {
          scrollbar-gutter: stable;
          max-height: 200px;
          overflow: hidden;
          overflow-y: auto;
        }
      }
    }

    // 浮层顶部薄选项行：右对齐
    .search-options {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 14px;
    }
  }

  .content {
    width: 100%;
    flex: 1;
    overflow: hidden;

    // 内置分页条默认 margin 16px 过大，收紧与下方勾选行的视觉间距
    :deep(.ant-table-pagination.ant-pagination) {
      margin: 8px 0;
    }

    .group-name {
      font-weight: 500;
      word-break: break-all;
    }

    // ID 单元格：文本内联折行、图标跟末行结尾，margin 留出与图标的间距
    .url-text {
      margin-right: 8px;
      word-break: break-all;
    }

    :deep(.copy-icon) {
      vertical-align: -1px; // 图标对齐文本基线略下沉，跟末行字符视觉对齐
    }

    .empty-link {
      padding: 0;
      height: auto;
    }
  }

  .footer-bar {
    display: flex;
    align-items: center;
    margin-top: 8px;
    flex-shrink: 0;

    .selected-count {
      display: inline-flex;
      align-items: center;
      margin-left: 16px;
      color: $qt-text;
      opacity: 0.65;
      font-size: 12px;
    }

    .tip {
      margin-left: 16px;
      color: $qt-warning;
      font-size: 12px;
    }
  }
}
</style>
