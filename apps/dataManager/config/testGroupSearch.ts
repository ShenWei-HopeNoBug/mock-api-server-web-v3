import type { Form as FormType } from '@/components/form/types';
import { ENABLED_ENUM } from '@apps/dataManager/enum';
import type { DataManagerType } from '#/qt/dataManager';

/** test_group 列表搜索表单初始值（无默认筛选） */
const initTestGroupSearchForm: DataManagerType.GetTestGroupPageParams = {};

/** test_group 列表搜索表单项配置（testGroupManager 主表与拷入测试组弹窗单源共用） */
const testGroupSearchFormColumns: FormType.FormItemOptions[] = [
  {
    label: 'ID',
    key: 'id',
    inputType: 'input',
  },
  {
    label: '组名称',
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
const testGroupSearchFormProps: Record<string, any> = {
  labelCol: { style: { width: '80px' } },
};

export { initTestGroupSearchForm, testGroupSearchFormColumns, testGroupSearchFormProps };
