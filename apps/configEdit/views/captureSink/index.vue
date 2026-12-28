<template>
  <contextHolder />
  <div class="capture-sink">
    <a-card class="header">
      <div class="collapse-row">
        <div class="left-actions">
          <a-button class="btn" type="primary" @click="onAdd">新建 Sink</a-button>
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
          :columns="sinkTableColumns"
          :data-source="tableData"
          :pagination="false"
          :loading="tableLoading"
          row-key="code"
          :row-class-name="getEnabledRowClass"
          :scroll="{ x: 1400, y: tableHeight }"
        >
          <template #bodyCell="{ text, column, record }">
            <template v-if="column.key === 'enabled'">
              {{ record.enabled ? '启用' : '禁用' }}
            </template>

            <template v-else-if="column.key === 'code'">
              <template v-if="text">
                <span class="code-text">{{ text }}</span>
                <CopyIcon :text="text" :tooltip="true" />
              </template>
              <template v-else>-</template>
            </template>

            <template v-else-if="column.key === 'session_id'">
              <a-tooltip v-if="text" placement="topLeft" :title="text">
                <span class="truncate-text">{{ text }}</span>
              </a-tooltip>
              <span v-else>-</span>
            </template>

            <template v-else-if="column.key === 'workdir'">
              <a-tooltip v-if="text" placement="topLeft" :title="text">
                <span class="truncate-text">{{ text }}</span>
              </a-tooltip>
              <span v-else>-</span>
            </template>

            <template v-else-if="column.key === 'devin_path'">
              <a-tooltip v-if="text" placement="topLeft" :title="text">
                <span class="truncate-text">{{ text }}</span>
              </a-tooltip>
              <span v-else class="any-text">自动探测</span>
            </template>

            <template v-else-if="column.key === 'ref_count'">
              {{ record.ref_count || 0 }}
            </template>

            <template v-else-if="column.key === 'operation'">
              <div class="operation">
                <a-popconfirm
                  :title="record.enabled ? '确认禁用？' : '确认启用？'"
                  placement="topRight"
                  @confirm="onToggleEnabled(record)"
                >
                  <a-button type="link">{{ record.enabled ? '禁用' : '启用' }}</a-button>
                </a-popconfirm>
                <a-button type="link" @click="onEdit(record)">编辑</a-button>
                <a-button
                  type="link"
                  :loading="probingCode === record.code"
                  @click="onProbe(record)"
                >
                  探测
                </a-button>
                <a-popconfirm
                  :title="
                    record.ref_count > 0
                      ? `被 ${record.ref_count} 条规则引用，删除后不再投递到本 sink，确认删除？`
                      : '确认删除该 sink？'
                  "
                  placement="topRight"
                  :overlay-style="{ maxWidth: '300px' }"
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

    <SinkFormModal
      ref="sinkFormModalRef"
      :loading="formLoading"
      :pick-directory="pickDirectory"
      :pick-file="pickFile"
      @submit="onFormSubmit"
    />
  </div>
</template>

<script lang="ts" setup name="captureSink">
import { computed, nextTick, reactive, ref, h } from 'vue';
import { message, Modal } from 'ant-design-vue';

// 4.x 起 Modal.info 等静态方法不消费 ConfigProvider 上下文，
// 改用 useModal 使弹窗继承 a-config-provider 的 zhCN locale
const [modal, contextHolder] = Modal.useModal();
import { DownOutlined, FilterOutlined } from '@ant-design/icons-vue';
import { cloneDeep, isPlainObject } from 'lodash-es';
import { generateUUID, getEnabledRowClass } from '@/utils';
import SearchForm from '@/components/form/SearchForm/index.vue';
import Spin from '@/components/Spin/index.vue';
import CopyIcon from '@/components/CopyIcon/index.vue';
import {
  defaultTableHeight,
  tableHeightOffset,
  tableMinHeight,
  initPagination,
  initSearchForm,
  searchFormColumns,
  searchFormFormProps,
  sinkTableColumns,
} from './config';
import type { CaptureSinkManager } from './type';
import useSearchFormResize from '@/hooks/useSearchFormResize';
import { useCaptureSinkApi } from './hooks/useCaptureSinkApi';
import SinkFormModal from './components/SinkFormModal/index.vue';

const { searchFormItemColRef } = useSearchFormResize();

const { getSinkPage, upsertSink, deleteSink, probeDevin, pickDirectory, pickFile } =
  useCaptureSinkApi({
    onReady: () => {
      nextTick(() => {
        onSearchSubmit(initSearchForm);
      });
    },
  });

/** sink 表单弹窗实例 */
const sinkFormModalRef = ref<InstanceType<typeof SinkFormModal> | null>(null);

/** 当前查询表单值 */
const searchForm = ref<CaptureSinkManager.SearchForm>({});
/** 搜索区折叠态：默认收起，v-show 保留表单状态 */
const searchCollapsed = ref<boolean>(true);
/** 查询/重置后是否自动收起筛选浮层：勾选态仅内存级 */
const autoCollapseAfterSearch = ref<boolean>(true);
/** 已生效筛选项数（提交态），>0 时 toggle 按钮带计数提示 */
const activeFilterCount = computed((): number => {
  return Object.values(searchForm.value).filter(v => v != null && v !== '').length;
});
/** sink 列表数据（来自 Qt 分页请求） */
const tableData = ref<CaptureSinkManager.SinkRecord[]>([]);
/** 当前过滤结果总数 */
const total = ref<number>(0);
/** 表格可视高度（单位 px） */
const tableHeight = ref<number>(defaultTableHeight);
/** 分页状态 */
const pagination = reactive(cloneDeep(initPagination));
/** sink 表单提交态 */
const formLoading = ref<boolean>(false);
/** 正在执行探测的 sink code（行级 loading） */
const probingCode = ref<string>('');

/** 各操作 loading 状态 */
const loadingMap = reactive<Record<string, boolean>>({
  get_sink_page: false,
  delete_sink: false,
});

/** 各请求的最新 token，用于竞态过滤 */
const requestTokenMap = reactive<Record<string, string>>({});

/** 表格级 loading（拉取/删除动作） */
const tableLoading = computed<boolean>(() => {
  return loadingMap.get_sink_page || loadingMap.delete_sink;
});

/**
 * 分页拉取 sink 列表。
 * @param pageNum 当前页码
 * @param pageSize 每页大小
 */
const getDataSource = (pageNum: number, pageSize: number): void => {
  const token = generateUUID();
  requestTokenMap.get_sink_page = token;
  loadingMap.get_sink_page = true;

  getSinkPage({
    ...searchForm.value,
    page_num: pageNum,
    page_size: pageSize,
  })
    .then(res => {
      // 竞态过滤：非最新 token 的响应直接丢弃
      if (requestTokenMap.get_sink_page !== token) {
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
      if (requestTokenMap.get_sink_page === token) {
        loadingMap.get_sink_page = false;
      }
    });
};

/**
 * 拉取 sink 列表。
 * @param refresh 是否重置到第一页
 */
const fetchData = (refresh: boolean = false): void => {
  const pageNum = refresh ? 1 : pagination.currentPage;
  getDataSource(pageNum, pagination.pageSize);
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
const onSearchSubmit = (form: CaptureSinkManager.SearchForm = {}): void => {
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

/** sink 行 → 表单值（编辑回填：行形态拆出 config 平铺） */
const sinkToForm = (record: CaptureSinkManager.SinkRecord): CaptureSinkManager.SinkForm => {
  return {
    code: record.code,
    type: record.type || 'devin_cli',
    session_id: record.session_id ?? '',
    workdir: record.workdir ?? '',
    devin_path: record.devin_path ?? '',
    retry_seconds: record.retry_seconds,
    queue_cap: record.queue_cap,
  };
};

/** 新建按钮点击 */
const onAdd = (): void => {
  sinkFormModalRef.value?.show?.({ isEdit: false, formData: {} });
};

/**
 * 编辑按钮点击。
 * @param record 行数据
 */
const onEdit = (record: CaptureSinkManager.SinkRecord = {}): void => {
  sinkFormModalRef.value?.show?.({ isEdit: true, formData: sinkToForm(record) });
};

/** sink 写入（upsert 幂等覆盖语义） */
const doUpsert = (payload: CaptureSinkManager.SubmitPayload): void => {
  upsertSink({ code: payload.code, config: payload.config })
    .then(() => {
      message.success('已保存，重启抓包后生效');
      sinkFormModalRef.value?.close?.();
      fetchData(!payload.isEdit);
    })
    .finally(() => {
      formLoading.value = false;
    });
};

/**
 * sink 表单提交。
 * 新建态先判重：code 模糊查询 + 精确匹配，存在 → 表单错误不提交。
 * @param payload 装配好的 {code, config} + 模式
 */
const onFormSubmit = (payload: CaptureSinkManager.SubmitPayload = {}): void => {
  const { code = '' } = payload;
  formLoading.value = true;
  if (payload.isEdit) {
    doUpsert(payload);
    return;
  }
  getSinkPage({ code, page_num: 1, page_size: 50 })
    .then(res => {
      const dup = (Array.isArray(res?.list) ? res.list : []).some(item => item.code === code);
      if (dup) {
        message.error(`code「${code}」已存在`);
        formLoading.value = false;
        return;
      }
      doUpsert(payload);
    })
    .catch(() => {
      formLoading.value = false;
    });
};

/**
 * 启用启停：popconfirm 确认后整行 upsert（DAO 无单字段接口；config 显式携带 enabled）。
 * @param record 行数据
 */
const onToggleEnabled = (record: CaptureSinkManager.SinkRecord = {}): void => {
  const { code = '' } = record;
  if (!code) {
    return;
  }
  upsertSink({
    code,
    config: {
      type: record.type || 'devin_cli',
      enabled: !record.enabled,
      session_id: record.session_id,
      workdir: record.workdir,
      devin_path: record.devin_path,
      retry_seconds: record.retry_seconds,
      queue_cap: record.queue_cap,
    },
  }).then(() => {
    message.success('已保存，重启抓包后生效');
    fetchData(false);
  });
};

/** 探测来源文案 */
const PROBE_SOURCE_LABEL: Record<string, string> = {
  configured: '配置路径',
  path_env: 'PATH 环境变量',
  candidate: '常见安装位',
};

/**
 * 探测按钮点击：走装配同款 resolve_devin_path 链，结果 Modal 展示。
 * @param record 行数据
 */
const onProbe = (record: CaptureSinkManager.SinkRecord = {}): void => {
  probingCode.value = record.code ?? '';
  probeDevin({ devin_path: record.devin_path ?? '' })
    .then(res => {
      const { path = null, source = null } = res || {};
      if (path) {
        modal.info({
          title: '探测结果',
          centered: true,
          content: h('div', [
            h('div', `路径：${path}`),
            h('div', `来源：${PROBE_SOURCE_LABEL[source ?? ''] ?? source ?? '未知'}`),
          ]),
        });
      } else {
        modal.warning({
          title: '探测结果',
          centered: true,
          content: '未探测到 devin 可执行文件（PATH 与常见安装位均无）',
        });
      }
    })
    .finally(() => {
      probingCode.value = '';
    });
};

/**
 * 删除按钮点击。
 * @param record 行数据
 */
const onDelete = (record: CaptureSinkManager.SinkRecord = {}): void => {
  const { code = '' } = record;
  if (!code) {
    return;
  }
  const token = generateUUID();
  requestTokenMap.delete_sink = token;
  loadingMap.delete_sink = true;
  deleteSink({ code })
    .then(() => {
      if (requestTokenMap.delete_sink !== token) {
        return;
      }
      message.success('删除成功，重启抓包后生效');
      fetchData(true);
    })
    .finally(() => {
      if (requestTokenMap.delete_sink === token) {
        loadingMap.delete_sink = false;
      }
    });
};
</script>

<style scoped lang="scss">
.capture-sink {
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

    .truncate-text {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: bottom;
      font-size: 12px;
    }

    .any-text {
      color: $qt-text;
      opacity: 0.45;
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
