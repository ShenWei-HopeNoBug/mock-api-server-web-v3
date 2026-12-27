import type { CaptureConfigType } from '#/qt/captureConfig';

export declare namespace CaptureRuleManager {
  /** 规则列表行 */
  type RuleRecord = CaptureConfigType.CaptureRule;

  interface TableColumn {
    title: string;
    dataIndex?: string;
    key: string;
    width?: number;
    fixed?: 'left' | 'right';
  }

  /** 规则搜索表单值（提交态；create_time_range 提交前拆为 create_start/end_time） */
  interface SearchForm {
    code?: string;
    name?: string;
    event_type?: string;
    sink_code?: string;
    method?: string;
    enabled?: boolean;
    url?: string;
    create_time_range?: [any, any];
    create_start_time?: string;
    create_end_time?: string;
  }

  /** 规则表单弹窗扁平态（提交时装配为 CaptureRule 三层结构） */
  interface RuleForm {
    code?: string;
    name?: string;
    enabled?: boolean;
    /** trigger.method 多选 */
    method?: string[];
    url_pattern?: string;
    /** trigger.response_status tags 输入原始值（string[]），提交时归一为 int/int[] */
    response_status?: string[];
    event_type?: string;
    description?: string;
    sinks?: string[];
    cooldown_seconds?: number;
  }

  /** RuleFormModal show() 入参 */
  interface ShowOptions {
    /** true=编辑 / false=新建（复制入口也走 false+预填） */
    isEdit?: boolean;
    /** 预填表单值（编辑态=整行拍平，复制=拷贝行去 code） */
    formData?: RuleForm;
  }

  /** RuleFormModal submit 载荷：装配好的 CaptureRule */
  interface SubmitPayload {
    rule?: CaptureConfigType.CaptureRule;
    isEdit?: boolean;
  }
}
