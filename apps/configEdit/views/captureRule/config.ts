import type { Form as FormType } from '@/components/form/types';
import { getRangePickerPresets } from '@/components/form/tools';
import { ENABLED_ENUM, METHOD_ENUM } from '@apps/configEdit/enum';
import type { CaptureRuleManager } from './type';

/** 表格默认可视高度（px） */
const defaultTableHeight = 550;
/** 表格高度计算偏移量（px） */
const tableHeightOffset = 140;
/** 表格最小高度（px） */
const tableMinHeight = 200;

/** 分页初始配置 */
const initPagination = {
  currentPage: 1,
  pageSize: 10,
  pageSizes: ['10', '20', '50', '100'],
};

/** 规则搜索表单初始值（无默认筛选） */
const initSearchForm: CaptureRuleManager.SearchForm = {};

/** 规则搜索表单项静态配置（event_type/sink_code 下拉为动态数据源，在视图组装） */
const searchFormColumns: FormType.FormItemOptions[] = [
  {
    label: '规则 Code',
    key: 'code',
    inputType: 'input',
  },
  {
    label: '规则名称',
    key: 'name',
    inputType: 'input',
  },
  {
    label: '事件类型',
    key: 'event_type',
    inputType: 'select',
  },
  {
    label: '投递 Sink',
    key: 'sink_code',
    inputType: 'select',
  },
  {
    label: '请求方法',
    key: 'method',
    inputType: 'select',
    options: METHOD_ENUM,
  },
  {
    label: '启用状态',
    key: 'enabled',
    inputType: 'select',
    options: ENABLED_ENUM,
  },
  {
    label: 'Url Pattern',
    key: 'url',
    inputType: 'input',
  },
  {
    label: '创建时间',
    key: 'create_time_range',
    inputType: 'rangePicker',
    inputProps: {
      presets: getRangePickerPresets(),
    },
  },
];

/** 搜索表单布局配置 */
const searchFormFormProps: Record<string, any> = {
  labelCol: { style: { width: '80px' } },
};

/** 规则表格列配置 */
const ruleTableColumns: CaptureRuleManager.TableColumn[] = [
  {
    title: '启用',
    dataIndex: 'enabled',
    key: 'enabled',
    width: 70,
  },
  {
    title: 'Code',
    dataIndex: 'code',
    key: 'code',
    width: 180,
  },
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
    width: 160,
  },
  {
    title: 'Url Pattern',
    dataIndex: 'url_pattern',
    key: 'url_pattern',
    width: 220,
  },
  {
    title: 'Method',
    dataIndex: 'method',
    key: 'method',
    width: 140,
  },
  {
    title: 'Status',
    dataIndex: 'response_status',
    key: 'response_status',
    width: 120,
  },
  {
    title: '事件类型',
    dataIndex: 'event_type',
    key: 'event_type',
    width: 160,
  },
  {
    title: '投递 Sink',
    dataIndex: 'sinks',
    key: 'sinks',
    width: 180,
  },
  {
    title: '冷却(s)',
    dataIndex: 'cooldown',
    key: 'cooldown',
    width: 90,
  },
  {
    title: '更新时间',
    dataIndex: 'updated_at',
    key: 'updated_at',
    width: 180,
  },
  {
    title: '操作',
    key: 'operation',
    width: 180,
    fixed: 'right',
  },
];

/** 表单 response_status tags 的建议候选（可任意输入其他 100-599 int） */
const RESPONSE_STATUS_OPTIONS = [
  { label: '200', value: '200' },
  { label: '201', value: '201' },
  { label: '204', value: '204' },
  { label: '301', value: '301' },
  { label: '302', value: '302' },
  { label: '400', value: '400' },
  { label: '401', value: '401' },
  { label: '403', value: '403' },
  { label: '404', value: '404' },
  { label: '500', value: '500' },
  { label: '502', value: '502' },
  { label: '503', value: '503' },
];

export {
  defaultTableHeight,
  tableHeightOffset,
  tableMinHeight,
  initPagination,
  initSearchForm,
  searchFormColumns,
  searchFormFormProps,
  ruleTableColumns,
  RESPONSE_STATUS_OPTIONS,
};
