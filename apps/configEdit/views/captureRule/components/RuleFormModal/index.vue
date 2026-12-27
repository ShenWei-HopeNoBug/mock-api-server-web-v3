<template>
  <contextHolder />
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑触发规则' : '新建触发规则'"
    :width="640"
    :mask-closable="false"
    :keyboard="false"
    :confirm-loading="loading"
    centered
    destroy-on-close
    @ok="onSave"
    @cancel="onCancel"
  >
    <div v-if="visible" class="content">
      <a-form
        ref="formRef"
        :model="formState"
        :label-col="{ style: { width: '110px' } }"
        :rules="formRules"
      >
        <a-divider class="section-divider" orientation="left" orientation-margin="0">
          基本信息
        </a-divider>
        <a-form-item label="规则 Code" name="code">
          <a-input
            v-model:value="formState.code"
            :disabled="isEdit"
            :maxlength="100"
            placeholder="稳定身份标识，创建后不可改"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="规则名称" name="name">
          <a-input
            v-model:value="formState.name"
            :maxlength="100"
            placeholder="请输入规则展示名"
            allow-clear
          />
        </a-form-item>
        <a-form-item v-if="isEdit" label="启用状态" name="enabled">
          <a-switch v-model:checked="formState.enabled" />
        </a-form-item>

        <a-divider class="section-divider" orientation="left" orientation-margin="0">
          触发条件（条件间为 AND）
        </a-divider>
        <a-form-item label="请求方法" name="method">
          <a-checkbox-group v-model:value="formState.method" :options="methodOptions" />
          <div class="field-tip">不勾选 = 任意方法</div>
        </a-form-item>
        <a-form-item label="Url Pattern" name="url_pattern">
          <a-input
            v-model:value="formState.url_pattern"
            placeholder="Python re 正则，如 ^/api/order/(?P<id>\d+)$"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="响应状态码" name="response_status">
          <a-select
            v-model:value="formState.response_status"
            mode="tags"
            :options="statusOptions"
            placeholder="输入状态码回车添加，如 200；不填 = 任意"
            :token-separators="[',', ' ']"
          />
        </a-form-item>

        <a-divider class="section-divider" orientation="left" orientation-margin="0">
          事件语义
        </a-divider>
        <a-form-item label="事件类型" name="event_type">
          <a-select
            v-model:value="formState.event_type"
            :options="eventTypeOptions"
            show-search
            option-filter-prop="label"
            placeholder="选择已注册的事件类型"
          >
            <template #notFoundContent>
              <div class="empty-options">
                <span>暂无可用事件类型，请先注册</span>
                <a-button type="link" size="small" @click="onGotoRegister('eventType')">
                  前往注册 →
                </a-button>
              </div>
            </template>
          </a-select>
        </a-form-item>
        <a-form-item label="事件描述" name="description">
          <a-textarea
            v-model:value="formState.description"
            :rows="2"
            :maxlength="500"
            placeholder="本规则语境的备注（可选，空即空投递）"
          />
        </a-form-item>

        <a-divider class="section-divider" orientation="left" orientation-margin="0">
          投递策略
        </a-divider>
        <a-form-item label="投递 Sink" name="sinks">
          <a-select
            v-model:value="formState.sinks"
            mode="multiple"
            :options="sinkOptions"
            placeholder="选择投递目标（不选 = 不投递）"
          >
            <template #notFoundContent>
              <div class="empty-options">
                <span>暂无可用 sink，请先注册</span>
                <a-button type="link" size="small" @click="onGotoRegister('sink')">
                  前往注册 →
                </a-button>
              </div>
            </template>
          </a-select>
        </a-form-item>
        <a-form-item label="冷却时间(秒)" name="cooldown_seconds">
          <a-input-number
            v-model:value="formState.cooldown_seconds"
            :min="0"
            :step="10"
            placeholder="同 key 抑制窗口，默认 120"
            style="width: 200px"
          />
        </a-form-item>
      </a-form>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="RuleFormModal">
import { computed, ref } from 'vue';
import { cloneDeep, isEqual } from 'lodash-es';
import { Modal, message } from 'ant-design-vue';
import type { FormInstance } from 'ant-design-vue';

// 4.x 起 Modal.confirm 等静态方法不消费 ConfigProvider 上下文，
// 改用 useModal 使 confirm 继承 a-config-provider 的 zhCN locale
const [modal, contextHolder] = Modal.useModal();
import { METHOD_ENUM } from '@apps/configEdit/enum';
import { RESPONSE_STATUS_OPTIONS } from '../../config';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureRuleManager } from '../../type';

interface Props {
  /** 提交按钮 loading */
  loading?: boolean;
  /** 词表候选（含停用项，用于已选值保底展示） */
  eventTypes?: CaptureConfigType.CaptureEventType[];
  /** sink 候选（含停用项） */
  sinks?: CaptureConfigType.AgentSinkRow[];
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  eventTypes: () => [],
  sinks: () => [],
});

const emits = defineEmits<{
  (e: 'submit', payload: CaptureRuleManager.SubmitPayload): void;
  /** 跳转注册页：target 为路由 name */
  (e: 'gotoRegister', target: string): void;
}>();

const visible = ref<boolean>(false);
const isEdit = ref<boolean>(false);
const formRef = ref<FormInstance | null>(null);

/** 表单扁平态（提交时装配为三层结构） */
const formState = ref<CaptureRuleManager.RuleForm>({});
/** 打开时快照，dirty check 基准 */
const initSnapshot = ref<string>('');

const methodOptions = METHOD_ENUM.map(item => ({ label: item.label, value: item.value }));
const statusOptions = RESPONSE_STATUS_OPTIONS;

/**
 * 候选选项装配：enabled!==false 的可用项 + 已选但停用/缺失的值保底展示
 * （停用置顶带「已停用」后缀允许保留或改选，缺失值标「缺失」防止显示裸 code）
 */
const buildOptions = (
  records: { code?: string; name?: string; enabled?: boolean }[] = [],
  selected: string[] = [],
) => {
  const enabledOptions = records
    .filter(item => item.code && item.enabled !== false)
    .map(item => ({
      label: item.name ? `${item.code}（${item.name}）` : String(item.code),
      value: String(item.code),
    }));

  const enabledSet = new Set(enabledOptions.map(item => item.value));
  const pinned = selected
    .filter(code => code && !enabledSet.has(code))
    .map(code => {
      const record = records.find(item => item.code === code);
      return {
        label: `${code}（${record ? '已停用' : '缺失'}）`,
        value: code,
      };
    });
  return [...pinned, ...enabledOptions];
};

/** 事件类型下拉选项 */
const eventTypeOptions = computed(() =>
  buildOptions(props.eventTypes, formState.value.event_type ? [formState.value.event_type] : []),
);

/** sink 多选选项 */
const sinkOptions = computed(() => buildOptions(props.sinks, formState.value.sinks ?? []));

/** 校验规则 */
const formRules = {
  code: [{ required: true, message: '请输入规则 Code' }],
  name: [{ required: true, message: '请输入规则名称' }],
  url_pattern: [{ required: true, message: '请输入 url 正则' }],
  event_type: [{ required: true, message: '请选择事件类型' }],
  response_status: [
    {
      validator: (_rule: any, value: string[] = []) => {
        const invalid = (value ?? []).find(tag => {
          const num = Number(tag);
          return !Number.isInteger(num) || num < 100 || num > 599;
        });
        return invalid
          ? Promise.reject(new Error(`状态码「${invalid}」须为 100-599 整数`))
          : Promise.resolve();
      },
    },
  ],
};

/** 表单是否已改动 */
const isDirty = (): boolean => {
  return !isEqual(JSON.parse(initSnapshot.value || '{}'), formState.value);
};

/** 打开弹窗并初始化表单 */
const show = (options: CaptureRuleManager.ShowOptions = {}): void => {
  isEdit.value = Boolean(options.isEdit);
  const init: CaptureRuleManager.RuleForm = cloneDeep(options.formData ?? {});
  // 新建默认启用、默认空数组控件值
  init.enabled = init.enabled ?? true;
  init.method = init.method ?? [];
  init.response_status = init.response_status ?? [];
  init.sinks = init.sinks ?? [];
  formState.value = init;
  initSnapshot.value = JSON.stringify(init);
  visible.value = true;
};

/** 关闭弹窗（内部走，不做 dirty 拦截） */
const close = (): void => {
  visible.value = false;
};

/** 取消/X：dirty check 丢弃确认 */
const onCancel = (): void => {
  if (!isDirty()) {
    close();
    return;
  }
  modal.confirm({
    title: '放弃未保存的修改？',
    centered: true,
    onOk: close,
  });
};

/**
 * tags → int/int[]：唯一值退化为 int（对齐 DAO 的 int/List[int] 契约）
 * @param tags tags 原始值
 */
const normalizeStatus = (tags: string[] = []): number | number[] | undefined => {
  const nums = (tags ?? []).map(tag => Number(tag));
  if (!nums.length) {
    return undefined;
  }
  return nums.length === 1 ? nums[0] : nums;
};

/** 提交：装配 CaptureRule 三层结构上抛 */
const onSave = (): void => {
  formRef.value
    ?.validate()
    .then(() => {
      // url_pattern 软提示：JS 无法编译不硬拦（Python re 方言以 test_match 为准）
      try {
        new RegExp(formState.value.url_pattern ?? '');
      } catch {
        message.warning('该 pattern 在 JS 中无法编译，请确认是合法 Python re 语法');
      }

      const form = formState.value;
      const rule: CaptureConfigType.CaptureRule = {
        code: form.code,
        name: form.name,
        enabled: form.enabled !== false,
        trigger: {
          source: 'capture',
          method: form.method ?? [],
          url_pattern: form.url_pattern,
          response_status: normalizeStatus(form.response_status),
        },
        event: {
          type: form.event_type,
          description: form.description ?? '',
        },
        dispatch: {
          cooldown_seconds: form.cooldown_seconds,
          sinks: form.sinks ?? [],
        },
      };
      emits('submit', { rule, isEdit: isEdit.value });
    })
    .catch(() => {
      message.error('请完整填写表单');
    });
};

/** 「前往注册」跳转：dirty 时交由外层 confirm 后跳转 */
const onGotoRegister = (target: string): void => {
  const jump = () => {
    visible.value = false;
    emits('gotoRegister', target);
  };
  if (!isDirty()) {
    jump();
    return;
  }
  modal.confirm({
    title: '当前表单有未保存内容，确认丢弃并跳转？',
    centered: true,
    onOk: jump,
  });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 8px;
  scrollbar-gutter: stable;

  .section-divider {
    font-size: 13px;
    color: $qt-text;
    opacity: 0.85;
    margin: 8px 0 18px;
  }

  .field-tip {
    margin-top: 4px;
    font-size: 12px;
    color: $qt-text;
    opacity: 0.55;
    line-height: 1.4;
  }

  .empty-options {
    padding: 8px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    color: $qt-text;
    opacity: 0.75;
  }
}
</style>
