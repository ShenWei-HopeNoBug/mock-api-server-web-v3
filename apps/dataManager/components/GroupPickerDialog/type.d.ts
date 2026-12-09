import type { DataManagerType } from '#/qt/dataManager';

export declare namespace GroupPickerDialogType {
  /** 拷入目标组选择结果（入口 A：outputManager 推入，条目默认禁用） */
  interface GroupPickerSubmitPayload {
    group_id?: string;
    copy_variants?: boolean;
  }

  /** 组选择搜索表单（/test_group/page 筛选面剔分页字段；独立定义不反向依赖视图类型） */
  type SearchForm = Omit<DataManagerType.GetTestGroupPageParams, 'page_num' | 'page_size'>;
}
