import { computed } from 'vue';
import type { Ref } from 'vue';
import type { Form as FormType } from '@/components/form/types';
import { ENTITY_CODE_MESSAGE, ENTITY_CODE_PATTERN } from '@apps/configEdit/constants';
import { SINK_TYPE_ENUM } from '@apps/configEdit/enum';

interface Ctx {
  /** 编辑态：code 只读 */
  isEdit: Ref<boolean>;
}

/**
 * SinkFormModal 表单列配置。
 * workdir 走 #input 插槽（input+选择按钮组合），type 提示与 workdir 警告走 #after。
 */
export const useFormColumns = (ctx: Ctx) => {
  const { isEdit } = ctx;

  const formColumns = computed<FormType.FormItemOptions[]>(() => [
    {
      required: true,
      firstRule: { message: '请输入 sink code' },
      // 编辑态 code 锁定且存量行可能不符新约束，格式校验仅新建生效
      extraRules: isEdit.value
        ? []
        : [{ pattern: ENTITY_CODE_PATTERN, message: ENTITY_CODE_MESSAGE }],
      label: 'Code',
      key: 'code',
      inputType: 'input',
      inputProps: {
        disabled: isEdit.value,
        maxlength: 100,
        placeholder: '如 DEVIN_ACP_INBOX（大写下划线），创建后不可改',
      },
    },
    {
      label: '类型',
      key: 'type',
      inputType: 'select',
      options: SINK_TYPE_ENUM,
      after: true,
      inputProps: {
        disabled: true,
      },
    },
    {
      required: true,
      firstRule: { message: '请输入 Devin 会话 id' },
      label: 'Session ID',
      key: 'session_id',
      inputType: 'input',
      inputProps: {
        maxlength: 200,
        placeholder: 'Devin 本地会话 id（须 Desktop 亲生的会话）',
      },
    },
    {
      required: true,
      label: '工作目录',
      key: 'workdir',
      slot: true,
      after: true,
      inputType: '#input#',
    },
    {
      label: '重试间隔(秒)',
      key: 'retry_seconds',
      inputType: 'inputNumber',
      inputProps: {
        min: 0,
        step: 10,
        placeholder: 'session_locked 退避重试，默认 120',
        style: { width: '200px' },
      },
    },
    {
      label: '队列上限',
      key: 'queue_cap',
      inputType: 'inputNumber',
      inputProps: {
        min: 1,
        precision: 0,
        placeholder: '驻留队列条数，默认 50',
        style: { width: '200px' },
      },
    },
  ]);

  return { formColumns };
};
