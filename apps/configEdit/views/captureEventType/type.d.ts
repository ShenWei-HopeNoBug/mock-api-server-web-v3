import type { CaptureConfigType } from '#/qt/captureConfig';

export declare namespace CaptureEventTypeManager {
  /** 词表列表行 */
  type EventTypeRecord = CaptureConfigType.CaptureEventType;

  interface TableColumn {
    title: string;
    dataIndex?: string;
    key: string;
    width?: number;
    fixed?: 'left' | 'right';
  }

  /** 词表搜索表单值（提交态） */
  interface SearchForm {
    code?: string;
    name?: string;
    enabled?: boolean;
  }

  /** 词表表单弹窗值（ModalForm initFormValues / submit form） */
  interface EventTypeForm {
    code?: string;
    name?: string;
    description?: string;
  }
}
