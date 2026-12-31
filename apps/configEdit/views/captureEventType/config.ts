import type { Form as FormType } from '@/components/form/types';
import { ENABLED_ENUM } from '@apps/configEdit/enum';
import type { CaptureEventTypeManager } from './type';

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

/** 词表搜索表单初始值（无默认筛选） */
const initSearchForm: CaptureEventTypeManager.SearchForm = {};

/** 词表搜索表单项配置 */
const searchFormColumns: FormType.FormItemOptions[] = [
  {
    label: 'Code',
    key: 'code',
    inputType: 'input',
  },
  {
    label: '名称',
    key: 'name',
    inputType: 'input',
  },
  {
    label: '启用状态',
    key: 'enabled',
    inputType: 'select',
    options: ENABLED_ENUM,
  },
];

/** 搜索表单布局配置 */
const searchFormFormProps: Record<string, any> = {
  labelCol: { style: { width: '80px' } },
};

/** 词表表格列配置 */
const eventTypeTableColumns: CaptureEventTypeManager.TableColumn[] = [
  {
    title: '序号',
    key: 'index',
    width: 70,
  },
  {
    title: 'Code',
    dataIndex: 'code',
    key: 'code',
    width: 220,
  },
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
    width: 200,
  },
  {
    title: '类型释义',
    dataIndex: 'description',
    key: 'description',
  },
  {
    title: '引用规则数',
    dataIndex: 'ref_count',
    key: 'ref_count',
    width: 110,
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
    width: 140,
    fixed: 'right',
  },
];

export {
  defaultTableHeight,
  tableHeightOffset,
  tableMinHeight,
  initPagination,
  initSearchForm,
  searchFormColumns,
  searchFormFormProps,
  eventTypeTableColumns,
};
