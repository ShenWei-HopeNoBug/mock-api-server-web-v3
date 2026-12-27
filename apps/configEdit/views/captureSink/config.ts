import type { Form as FormType } from '@/components/form/types';
import { ENABLED_ENUM, SINK_TYPE_ENUM } from '@apps/configEdit/enum';
import type { CaptureSinkManager } from './type';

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

/** sink 搜索表单初始值（无默认筛选） */
const initSearchForm: CaptureSinkManager.SearchForm = {};

/** sink 搜索表单项配置 */
const searchFormColumns: FormType.FormItemOptions[] = [
  {
    label: 'Code',
    key: 'code',
    inputType: 'input',
  },
  {
    label: '类型',
    key: 'type',
    inputType: 'select',
    options: SINK_TYPE_ENUM,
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

/** sink 表格列配置 */
const sinkTableColumns: CaptureSinkManager.TableColumn[] = [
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
    title: '类型',
    dataIndex: 'type',
    key: 'type',
    width: 110,
  },
  {
    title: 'Session ID',
    dataIndex: 'session_id',
    key: 'session_id',
    width: 220,
  },
  {
    title: '工作目录',
    dataIndex: 'workdir',
    key: 'workdir',
    width: 220,
  },
  {
    title: 'devin 路径',
    dataIndex: 'devin_path',
    key: 'devin_path',
    width: 220,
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
    width: 180,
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
  sinkTableColumns,
};
