import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureRuleManager } from '../../type';
import type { Form as FormType } from '@/components/form/types';
import { ENTITY_CODE_MESSAGE, ENTITY_CODE_PATTERN } from '@apps/configEdit/constants';
import { METHOD_ENUM } from '@apps/configEdit/enum';
import { RESPONSE_STATUS_OPTIONS } from '../../config';
import { useCaptureRuleApi } from '../../hooks/useCaptureRuleApi';

interface Ctx {
  /** 编辑态：code 只读 */
  isEdit: Ref<boolean>;
  /** 打开时的表单初始快照（pinned 保底只认初始已选值） */
  initFormValues: Ref<CaptureRuleManager.RuleForm>;
}

/**
 * 候选选项装配：enabled!==false 的可用项 + 初始已选但停用/缺失的值保底展示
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

/** response_status tags 校验：非必填，但已输入项须为 100-599 整数 */
const statusValidator = (_rule: unknown, value: string[] = []): Promise<void> => {
  const invalid = (value ?? []).find(tag => {
    const num = Number(tag);
    return !Number.isInteger(num) || num < 100 || num > 599;
  });
  return invalid
    ? Promise.reject(new Error(`状态码「${invalid}」须为 100-599 整数`))
    : Promise.resolve();
};

/**
 * RuleFormModal 表单列配置。
 * BaseForm select 默认带 showSearch + label filterOption，optionFilterProp 不再重复配置。
 */
export const useFormColumns = (ctx: Ctx) => {
  const { isEdit, initFormValues } = ctx;

  /** 词表候选（含停用项，弹窗自拉自治不依赖父级备料） */
  const eventTypes = ref<CaptureConfigType.CaptureEventType[]>([]);
  /** sink 候选（含停用项） */
  const sinks = ref<CaptureConfigType.AgentSinkRow[]>([]);

  // 弹窗自带桥实例（与父视图桥并存，action_id 路由互不干扰）
  const { isReady, getEventTypeOptions, getSinkOptions } = useCaptureRuleApi();

  /** 拉取候选数据源（词表 + sink，互相独立不阻塞表单） */
  const loadOptions = (): void => {
    getEventTypeOptions().then(res => {
      eventTypes.value = Array.isArray(res?.list) ? res.list : [];
    });
    getSinkOptions().then(res => {
      sinks.value = Array.isArray(res?.list) ? res.list : [];
    });
  };

  // 桥就绪即拉候选：immediate 覆盖挂载前已注册场景（对齐父页 onReady 首开有数据语义）
  watch(isReady, ready => ready && loadOptions(), { immediate: true });

  /** 事件类型下拉选项（含初始已选保底） */
  const eventTypeOptions = computed(() =>
    buildOptions(
      eventTypes.value,
      initFormValues.value.event_type ? [initFormValues.value.event_type] : [],
    ),
  );

  /** sink 多选选项（含初始已选保底） */
  const sinkOptions = computed(() => buildOptions(sinks.value, initFormValues.value.sinks ?? []));

  /** 表单列配置：9 字段全原生，event_type/sinks 带 #after 注册入口 */
  const formColumns = computed<FormType.FormItemOptions[]>(() => [
    {
      required: true,
      // 编辑态 code 锁定且存量行可能不符新约束，格式校验仅新建生效
      extraRules: isEdit.value
        ? []
        : [{ pattern: ENTITY_CODE_PATTERN, message: ENTITY_CODE_MESSAGE }],
      label: '规则 Code',
      key: 'code',
      inputType: 'input',
      inputProps: {
        disabled: isEdit.value,
        maxlength: 100,
        placeholder: '如 LOGIN_MATCH_RULE（大写下划线），创建后不可改',
      },
    },
    {
      required: true,
      label: '规则名称',
      key: 'name',
      inputType: 'input',
      inputProps: {
        maxlength: 100,
        placeholder: '请输入规则展示名',
      },
    },
    {
      label: '请求方法',
      key: 'method',
      inputType: 'select',
      options: METHOD_ENUM,
      inputProps: {
        mode: 'multiple',
        placeholder: '不选 = 任意方法',
      },
    },
    {
      required: true,
      label: 'Url Pattern',
      key: 'url_pattern',
      inputType: 'input',
      inputProps: {
        placeholder: 'Python re 正则，如 ^/api/order/(?P<id>\\d+)$',
      },
    },
    {
      // required:false 时 BaseForm 忽略 rules；validator 对空值放行 → 非必填+格式校验
      required: true,
      rules: [{ validator: statusValidator }],
      label: '响应状态码',
      key: 'response_status',
      inputType: 'select',
      options: RESPONSE_STATUS_OPTIONS,
      inputProps: {
        mode: 'tags',
        tokenSeparators: [',', ' '],
        placeholder: '输入状态码回车添加，如 200；不填 = 任意',
      },
    },
    {
      required: true,
      label: '事件类型',
      key: 'event_type',
      inputType: 'select',
      options: eventTypeOptions.value,
      after: true,
      inputProps: {
        placeholder: '选择已注册的事件类型',
      },
    },
    {
      label: '投递备注',
      key: 'description',
      inputType: 'textarea',
      inputProps: {
        rows: 2,
        maxlength: 500,
        placeholder: '本规则语境的补充说明（可选，空即空；类型释义仍随事件投递）',
      },
    },
    {
      label: '投递 Sink',
      key: 'sinks',
      inputType: 'select',
      options: sinkOptions.value,
      after: true,
      inputProps: {
        mode: 'multiple',
        placeholder: '选择投递目标（不选 = 不投递）',
      },
    },
    {
      label: '冷却时间(秒)',
      key: 'cooldown_seconds',
      inputType: 'inputNumber',
      inputProps: {
        min: 0,
        step: 10,
        placeholder: '同 key 抑制窗口，默认 120',
        style: { width: '200px' },
      },
    },
  ]);

  return { formColumns };
};
