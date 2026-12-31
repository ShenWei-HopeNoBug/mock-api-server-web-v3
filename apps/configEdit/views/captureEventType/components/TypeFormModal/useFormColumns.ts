import { computed } from 'vue';
import type { Ref } from 'vue';
import type { Form as FormType } from '@/components/form/types';
import { EVENT_TYPE_CODE_MESSAGE, EVENT_TYPE_CODE_PATTERN } from '@apps/configEdit/constants';

interface Ctx {
  /** 编辑态：code 只读 */
  isEdit: Ref<boolean>;
}

/** TypeFormModal 表单列配置：3 字段全原生 */
export const useFormColumns = (ctx: Ctx) => {
  const { isEdit } = ctx;

  const formColumns = computed<FormType.FormItemOptions[]>(() => [
    {
      required: true,
      firstRule: { message: '请输入 code' },
      // 编辑态 code 锁定且存量行可能不符新约束，格式校验仅新建生效
      extraRules: isEdit.value
        ? []
        : [{ pattern: EVENT_TYPE_CODE_PATTERN, message: EVENT_TYPE_CODE_MESSAGE }],
      label: 'Code',
      key: 'code',
      inputType: 'input',
      inputProps: {
        disabled: isEdit.value,
        maxlength: 100,
        placeholder: '如 session.login（domain.action 小写点分），注册后不可改',
      },
    },
    {
      required: true,
      label: '名称',
      key: 'name',
      inputType: 'input',
      inputProps: {
        maxlength: 100,
        placeholder: '请输入事件类型名称',
      },
    },
    {
      label: '类型释义',
      key: 'description',
      inputType: 'textarea',
      inputProps: {
        rows: 3,
        maxlength: 500,
        placeholder: '该类型事件的规范释义（可选；随事件投递给 agent）',
      },
    },
  ]);

  return { formColumns };
};
