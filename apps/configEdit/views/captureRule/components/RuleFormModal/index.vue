<template>
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑触发规则' : '新建触发规则'"
    :width="640"
    :mask-closable="false"
    :keyboard="false"
    :confirm-loading="loading"
    centered
    destroy-on-close
    @ok="triggerSubmit"
    @cancel="close"
  >
    <div v-if="visible" class="content">
      <BaseForm
        ref="baseFormRef"
        :columns="formColumns"
        :init-form-values="initFormValues"
        :form-item-col="24"
        :form-props="formProps"
        @submit="onSubmit"
      >
        <!-- 表单项底部：词表/sink 空态时的注册入口 -->
        <template #after="scoped">
          <div
            v-if="isRegisterTipKey(scoped.options.key) && !scoped.options.options?.length"
            class="after-tip"
          >
            <span>
              {{
                scoped.options.key === 'event_type'
                  ? '暂无可用事件类型，请先注册'
                  : '暂无可用 sink，请先注册'
              }}
            </span>
            <a-button
              type="link"
              size="small"
              @click="onGotoRegister(scoped.options.key === 'event_type' ? 'eventType' : 'sink')"
            >
              前往注册 →
            </a-button>
          </div>
        </template>
      </BaseForm>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="RuleFormModal">
import { ref, toRef } from 'vue';
import { cloneDeep } from 'lodash-es';
import { message } from 'ant-design-vue';
import BaseForm from '@/components/form/BaseForm/index.vue';
import { useFormColumns } from './useFormColumns';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureRuleManager } from '../../type';
import type { CommonObject } from '@/components/form/types';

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
const baseFormRef = ref<InstanceType<typeof BaseForm> | null>(null);

/** 表单扁平初始态（提交时装配为三层结构；enabled 出表单，服务端缺省语义接管） */
const initFormValues = ref<CaptureRuleManager.RuleForm>({});

const formProps = {
  labelCol: { style: { width: '110px' } },
};

const { formColumns } = useFormColumns({
  isEdit,
  initFormValues,
  eventTypes: toRef(props, 'eventTypes'),
  sinks: toRef(props, 'sinks'),
});

/** #after 插槽渲染白名单：仅词表/sink 两项挂注册入口 */
const isRegisterTipKey = (key?: string): boolean => key === 'event_type' || key === 'sinks';

/** 打开弹窗并初始化表单 */
const show = (options: CaptureRuleManager.ShowOptions = {}): void => {
  isEdit.value = Boolean(options.isEdit);
  const init: CaptureRuleManager.RuleForm = cloneDeep(options.formData ?? {});
  // 新建默认空数组控件值；enabled 不在表单内（服务端默认停用）
  init.method = init.method ?? [];
  init.response_status = init.response_status ?? [];
  init.sinks = init.sinks ?? [];
  initFormValues.value = init;
  visible.value = true;
};

/** 关闭弹窗 */
const close = (): void => {
  visible.value = false;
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

/** 提交入口：BaseForm 内部完成校验后 emit submit */
const triggerSubmit = (): void => {
  baseFormRef.value?.submit?.();
};

/** 提交：装配 CaptureRule 三层结构上抛（enabled 不在表单内，提交不携带） */
const onSubmit = (form: CommonObject = {}): void => {
  // url_pattern 软提示：JS 无法编译不硬拦（Python re 方言以 test_match 为准）
  try {
    new RegExp(form.url_pattern ?? '');
  } catch {
    message.warning('该 pattern 在 JS 中无法编译，请确认是合法 Python re 语法');
  }

  const rule: CaptureConfigType.CaptureRule = {
    code: form.code,
    name: form.name,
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
};

/** 「前往注册」跳转 */
const onGotoRegister = (target: string): void => {
  close();
  emits('gotoRegister', target);
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 8px;
  scrollbar-gutter: stable;

  .after-tip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 2px;
    font-size: 12px;
    color: $qt-text;
    opacity: 0.75;
    line-height: 1.4;
  }
}
</style>
