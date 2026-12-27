<template>
  <div class="capture-rule">
    <a-card class="header">
      <div class="collapse-row">
        <div class="left-actions">
          <a-button class="btn" type="primary" @click="onAdd">新建规则</a-button>
          <a-button class="btn" @click="onTestMatch">试匹配</a-button>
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
            :columns="searchColumns"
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
          :columns="ruleTableColumns"
          :data-source="tableData"
          :pagination="false"
          :loading="tableLoading"
          row-key="code"
          :scroll="{ x: 1500, y: tableHeight }"
        >
          <template #bodyCell="{ text, column, record }">
            <template v-if="column.key === 'enabled'">
              <a-switch
                :checked="Boolean(record.enabled)"
                :loading="record.code === togglingCode"
                @change="onToggleEnabled(record)"
              />
            </template>

            <template v-else-if="column.key === 'code'">
              <template v-if="text">
                <span class="code-text">{{ text }}</span>
                <CopyIcon :text="text" :tooltip="true" />
              </template>
              <template v-else>-</template>
            </template>

            <template v-else-if="column.key === 'url_pattern'">
              <span class="code-text">{{ record.trigger?.url_pattern || '-' }}</span>
            </template>

            <template v-else-if="column.key === 'method'">
              <template v-if="record.trigger?.method?.length">
                <a-tag v-for="m in record.trigger.method" :key="m" class="cell-tag">{{ m }}</a-tag>
              </template>
              <span v-else class="any-text">任意</span>
            </template>

            <template v-else-if="column.key === 'response_status'">
              <template v-if="statusList(record).length">
                <a-tag v-for="s in statusList(record)" :key="s" class="cell-tag">{{ s }}</a-tag>
              </template>
              <span v-else class="any-text">任意</span>
            </template>

            <template v-else-if="column.key === 'event_type'">
              <a-tooltip
                v-if="eventTypeTooltip(record)"
                placement="topLeft"
                :title="eventTypeTooltip(record)"
              >
                <span class="event-type-text">{{ record.event?.type || '-' }}</span>
              </a-tooltip>
              <span v-else>{{ record.event?.type || '-' }}</span>
            </template>

            <template v-else-if="column.key === 'sinks'">
              <template v-if="record.dispatch?.sinks?.length">
                <a-tooltip
                  v-for="code in record.dispatch.sinks"
                  :key="code"
                  placement="topLeft"
                  :title="sinkTagTooltip(code)"
                >
                  <a-tag :color="sinkTagColor(code)" class="cell-tag">{{ code }}</a-tag>
                </a-tooltip>
              </template>
              <span v-else class="any-text">不投递</span>
            </template>

            <template v-else-if="column.key === 'cooldown'">
              {{ record.dispatch?.cooldown_seconds ?? '—' }}
            </template>

            <template v-else-if="column.key === 'operation'">
              <div class="operation">
                <a-button type="link" @click="onEdit(record)">编辑</a-button>
                <a-button type="link" @click="onCopy(record)">复制</a-button>
                <a-popconfirm
                  title="确认删除该规则？其 sink 绑定关系将一并移除"
                  placement="topRight"
                  :overlay-style="{ maxWidth: '280px' }"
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

    <RuleFormModal
      ref="ruleFormModalRef"
      :loading="formLoading"
      :event-types="eventTypeList"
      :sinks="sinkList"
      @submit="onFormSubmit"
      @goto-register="onGotoRegister"
    />
    <TestMatchModal ref="testMatchModalRef" :test-match="testMatchRule" />
  </div>
</template>

<script lang="ts" setup name="captureRule">
import { computed, nextTick, reactive, ref } from 'vue';
import { message } from 'ant-design-vue';
import { DownOutlined, FilterOutlined } from '@ant-design/icons-vue';
import { cloneDeep, isPlainObject } from 'lodash-es';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';
import { generateUUID } from '@/utils';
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
  ruleTableColumns,
} from './config';
import type { Form as FormType } from '@/components/form/types';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureRuleManager } from './type';
import useSearchFormResize from '@/hooks/useSearchFormResize';
import { useCaptureRuleApi } from './hooks/useCaptureRuleApi';
import RuleFormModal from './components/RuleFormModal/index.vue';
import TestMatchModal from './components/TestMatchModal/index.vue';

const router = useRouter();
const { searchFormItemColRef } = useSearchFormResize();

const { getRulePage, upsertRule, deleteRule, testMatchRule, getEventTypeOptions, getSinkOptions } =
  useCaptureRuleApi({
    onReady: () => {
      nextTick(() => {
        loadOptions();
        onSearchSubmit(initSearchForm);
      });
    },
  });

/** 规则表单弹窗实例 */
const ruleFormModalRef = ref<InstanceType<typeof RuleFormModal> | null>(null);
/** 试匹配弹窗实例 */
const testMatchModalRef = ref<InstanceType<typeof TestMatchModal> | null>(null);

/** 词表候选（event_type 搜索/表单下拉源） */
const eventTypeList = ref<CaptureConfigType.CaptureEventType[]>([]);
/** sink 候选（sinks 搜索/表单下拉 + 行标色 join 源） */
const sinkList = ref<CaptureConfigType.AgentSinkRow[]>([]);

/** sink code → 记录字典（行标色 join 用） */
const sinkMap = computed<Record<string, CaptureConfigType.AgentSinkRow>>(() => {
  const map: Record<string, CaptureConfigType.AgentSinkRow> = {};
  sinkList.value.forEach(item => {
    if (item.code) {
      map[item.code] = item;
    }
  });
  return map;
});

/** 词表 code → 记录字典（event_type tooltip 用） */
const eventTypeMap = computed<Record<string, CaptureConfigType.CaptureEventType>>(() => {
  const map: Record<string, CaptureConfigType.CaptureEventType> = {};
  eventTypeList.value.forEach(item => {
    if (item.code) {
      map[item.code] = item;
    }
  });
  return map;
});

/** 搜索表单项（event_type/sink_code 下拉为动态数据源，随候选装配） */
const searchColumns = computed<FormType.FormItemOptions[]>(() => {
  return searchFormColumns.map(item => {
    if (item.key === 'event_type') {
      return {
        ...item,
        options: eventTypeList.value
          .filter(o => o.code)
          .map(o => ({ label: o.name ? `${o.code}（${o.name}）` : o.code, value: o.code })),
        inputProps: { showSearch: true, optionFilterProp: 'label', allowClear: true },
      };
    }
    if (item.key === 'sink_code') {
      return {
        ...item,
        options: sinkList.value.filter(o => o.code).map(o => ({ label: o.code, value: o.code })),
        inputProps: { showSearch: true, optionFilterProp: 'label', allowClear: true },
      };
    }
    return item;
  });
});

/** 当前查询表单值 */
const searchForm = ref<CaptureRuleManager.SearchForm>({});
/** 搜索区折叠态：默认收起，v-show 保留表单状态 */
const searchCollapsed = ref<boolean>(true);
/** 查询/重置后是否自动收起筛选浮层：勾选态仅内存级 */
const autoCollapseAfterSearch = ref<boolean>(true);
/** 已生效筛选项数（提交态），>0 时 toggle 按钮带计数提示 */
const activeFilterCount = computed((): number => {
  return Object.values(searchForm.value).filter(v => v != null && v !== '').length;
});
/** 规则列表数据（来自 Qt 分页请求） */
const tableData = ref<CaptureRuleManager.RuleRecord[]>([]);
/** 当前过滤结果总数 */
const total = ref<number>(0);
/** 表格可视高度（单位 px） */
const tableHeight = ref<number>(defaultTableHeight);
/** 分页状态 */
const pagination = reactive(cloneDeep(initPagination));
/** 规则表单提交态 */
const formLoading = ref<boolean>(false);
/** 正在切换启用态的规则 code（switch 行级 loading） */
const togglingCode = ref<string>('');

/** 各操作 loading 状态 */
const loadingMap = reactive<Record<string, boolean>>({
  get_rule_page: false,
  delete_rule: false,
});

/** 各请求的最新 token，用于竞态过滤 */
const requestTokenMap = reactive<Record<string, string>>({});

/** 表格级 loading（拉取/删除动作） */
const tableLoading = computed<boolean>(() => {
  return loadingMap.get_rule_page || loadingMap.delete_rule;
});

/** 拉取候选数据源（词表 + sink，互相独立不阻塞表格） */
const loadOptions = (): void => {
  getEventTypeOptions().then(res => {
    eventTypeList.value = Array.isArray(res?.list) ? res.list : [];
  });
  getSinkOptions().then(res => {
    sinkList.value = Array.isArray(res?.list) ? res.list : [];
  });
};

/** status 归一为数组（int/int[] 契约 → 渲染列表） */
const statusList = (record: CaptureRuleManager.RuleRecord): number[] => {
  const status = record.trigger?.response_status;
  if (status == null) {
    return [];
  }
  return Array.isArray(status) ? status : [status];
};

/** 事件类型 tooltip：词表释义 */
const eventTypeTooltip = (record: CaptureRuleManager.RuleRecord): string => {
  const code = record.event?.type ?? '';
  return eventTypeMap.value[code]?.description ?? '';
};

/** sink tag 颜色：缺失红 / 停用灰 / 正常蓝 */
const sinkTagColor = (code: string): string => {
  const sink = sinkMap.value[code];
  if (!sink) {
    return 'error';
  }
  return sink.enabled === false ? 'default' : 'processing';
};

/** sink tag tooltip 文案 */
const sinkTagTooltip = (code: string): string => {
  const sink = sinkMap.value[code];
  if (!sink) {
    return '该 sink 不存在（引用已失效）';
  }
  return sink.enabled === false ? '该 sink 已停用' : code;
};

/** status int/int[] → tags string[]（表单回填用） */
const statusToTags = (status: number | number[] | undefined): string[] => {
  if (status == null) {
    return [];
  }
  return (Array.isArray(status) ? status : [status]).map(String);
};

/** 规则行 → 表单扁平态（编辑/复制回填） */
const ruleToForm = (record: CaptureRuleManager.RuleRecord): CaptureRuleManager.RuleForm => {
  return {
    code: record.code,
    name: record.name,
    enabled: record.enabled !== false,
    method: record.trigger?.method ?? [],
    url_pattern: record.trigger?.url_pattern ?? '',
    response_status: statusToTags(record.trigger?.response_status),
    event_type: record.event?.type,
    description: record.event?.description ?? '',
    sinks: record.dispatch?.sinks ?? [],
    cooldown_seconds: record.dispatch?.cooldown_seconds,
  };
};

/**
 * 分页拉取规则列表。
 * @param pageNum 当前页码
 * @param pageSize 每页大小
 */
const getDataSource = (pageNum: number, pageSize: number): void => {
  const token = generateUUID();
  requestTokenMap.get_rule_page = token;
  loadingMap.get_rule_page = true;

  const { create_time_range, ...rest } = searchForm.value;
  const params: CaptureConfigType.GetRulePageParams = {
    ...rest,
    page_num: pageNum,
    page_size: pageSize,
  };
  if (Array.isArray(create_time_range) && create_time_range[0] && create_time_range[1]) {
    params.create_start_time = dayjs(create_time_range[0])
      .startOf('day')
      .format('YYYY-MM-DD HH:mm:ss');
    params.create_end_time = dayjs(create_time_range[1]).endOf('day').format('YYYY-MM-DD HH:mm:ss');
  }

  getRulePage(params)
    .then(res => {
      // 竞态过滤：非最新 token 的响应直接丢弃
      if (requestTokenMap.get_rule_page !== token) {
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
      if (requestTokenMap.get_rule_page === token) {
        loadingMap.get_rule_page = false;
      }
    });
};

/**
 * 拉取规则列表。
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
const onSearchSubmit = (form: CaptureRuleManager.SearchForm = {}): void => {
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
  ruleFormModalRef.value?.show?.({ isEdit: false, formData: {} });
};

/**
 * 编辑按钮点击。
 * @param record 行数据
 */
const onEdit = (record: CaptureRuleManager.RuleRecord = {}): void => {
  ruleFormModalRef.value?.show?.({ isEdit: true, formData: ruleToForm(record) });
};

/**
 * 复制按钮点击：新建态预填原值（code 清空待重输）。
 * @param record 行数据
 */
const onCopy = (record: CaptureRuleManager.RuleRecord = {}): void => {
  const form = ruleToForm(record);
  form.code = '';
  form.name = record.name ? `${record.name}（副本）` : '';
  ruleFormModalRef.value?.show?.({ isEdit: false, formData: form });
};

/** 试匹配按钮点击 */
const onTestMatch = (): void => {
  testMatchModalRef.value?.show?.();
};

/** 规则写入（upsert 幂等覆盖语义） */
const doUpsert = (rule: CaptureConfigType.CaptureRule, isEdit: boolean): void => {
  upsertRule(rule)
    .then(() => {
      message.success('已保存，重启抓包后生效');
      ruleFormModalRef.value?.close?.();
      fetchData(!isEdit);
    })
    .finally(() => {
      formLoading.value = false;
    });
};

/**
 * 规则表单提交。
 * 新建态先判重：code 模糊查询 + 精确匹配，存在 → 表单错误不提交
 * （避免 upsert 语义静默覆盖既有规则）。
 * @param payload 装配好的规则 + 模式
 */
const onFormSubmit = (payload: CaptureRuleManager.SubmitPayload = {}): void => {
  const { rule = {}, isEdit = false } = payload;
  const { code = '' } = rule;
  formLoading.value = true;
  if (isEdit) {
    doUpsert(rule, true);
    return;
  }
  getRulePage({ code, page_num: 1, page_size: 50 })
    .then(res => {
      const dup = (Array.isArray(res?.list) ? res.list : []).some(item => item.code === code);
      if (dup) {
        message.error(`规则 Code「${code}」已存在`);
        formLoading.value = false;
        return;
      }
      doUpsert(rule, false);
    })
    .catch(() => {
      formLoading.value = false;
    });
};

/**
 * 启用开关切换：本地改字段后整行 upsert（DAO 无单字段接口）。
 * @param record 行数据
 */
const onToggleEnabled = (record: CaptureRuleManager.RuleRecord = {}): void => {
  const { code = '' } = record;
  if (!code) {
    return;
  }
  togglingCode.value = code;
  upsertRule({ ...cloneDeep(record), enabled: !record.enabled })
    .then(() => {
      message.success('已保存，重启抓包后生效');
      fetchData(false);
    })
    .finally(() => {
      togglingCode.value = '';
    });
};

/**
 * 删除按钮点击。
 * @param record 行数据
 */
const onDelete = (record: CaptureRuleManager.RuleRecord = {}): void => {
  const { code = '' } = record;
  if (!code) {
    return;
  }
  const token = generateUUID();
  requestTokenMap.delete_rule = token;
  loadingMap.delete_rule = true;
  deleteRule({ code })
    .then(() => {
      if (requestTokenMap.delete_rule !== token) {
        return;
      }
      message.success('删除成功，重启抓包后生效');
      fetchData(true);
    })
    .finally(() => {
      if (requestTokenMap.delete_rule === token) {
        loadingMap.delete_rule = false;
      }
    });
};

/**
 * 「前往注册」跳转（事件类型/sink 空态入口）。
 * @param target 目标类型（'eventType' | 'sink'）
 */
const onGotoRegister = (target: string): void => {
  router.push({ name: target === 'sink' ? 'captureSink' : 'captureEventType' });
};
</script>

<style scoped lang="scss">
.capture-rule {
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
      gap: 8px;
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
      font-family: monospace;
      font-size: 12px;
    }

    .cell-tag {
      margin-right: 4px;
      margin-bottom: 2px;
    }

    .any-text {
      color: $qt-text;
      opacity: 0.45;
    }

    .event-type-text {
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
