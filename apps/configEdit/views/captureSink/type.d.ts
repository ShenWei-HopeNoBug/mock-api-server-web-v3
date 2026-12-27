import type { CaptureConfigType } from '#/qt/captureConfig';

export declare namespace CaptureSinkManager {
  /** sink 列表行（{code, **config, ref_count, ...} 行形态） */
  type SinkRecord = CaptureConfigType.AgentSinkRow;

  interface TableColumn {
    title: string;
    dataIndex?: string;
    key: string;
    width?: number;
    fixed?: 'left' | 'right';
  }

  /** sink 搜索表单值（提交态） */
  interface SearchForm {
    code?: string;
    type?: string;
    enabled?: boolean;
  }

  /** sink 表单弹窗值（提交时装配为 {code, config}） */
  interface SinkForm {
    code?: string;
    type?: string;
    enabled?: boolean;
    session_id?: string;
    workdir?: string;
    devin_path?: string;
    retry_seconds?: number;
    queue_cap?: number;
  }

  /** SinkFormModal show() 入参 */
  interface ShowOptions {
    isEdit?: boolean;
    formData?: SinkForm;
  }

  /** SinkFormModal submit 载荷 */
  interface SubmitPayload {
    code?: string;
    config?: CaptureConfigType.SinkConfig;
    isEdit?: boolean;
  }
}
