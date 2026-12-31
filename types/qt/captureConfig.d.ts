/**
 * captureConfig 相关 QT 桥接协议类型（capture.db 三实体管理面）
 * channel key：captureConfig；契约以 mock-api-server 仓 Qt 侧为准
 * */
export declare namespace CaptureConfigType {
  /**
   * 操作结果
   * 注：信封 status_code 已承载成败语义，载荷只剩业务字段
   * */
  interface OperationResult {
    id?: string;
  }

  /** 分页返回信封（三实体 list 统一形态） */
  interface PageResult<T> {
    list?: T[];
    total?: number;
    page_num?: number;
    page_size?: number;
  }

  // ---------- /capture_event_type/* ----------

  /** 事件类型词表行（page 行附 ref_count=被规则引用数） */
  interface CaptureEventType {
    code?: string;
    name?: string;
    description?: string;
    enabled?: boolean;
    ref_count?: number;
    created_at?: string;
    updated_at?: string;
  }

  /**
   * 词表分页传参
   * 协议：/capture_event_type/list（code/name 模糊，enabled 精确）
   * */
  interface GetEventTypePageParams {
    page_num?: number;
    page_size?: number;
    code?: string;
    name?: string;
    enabled?: boolean;
  }

  type EventTypePageResult = PageResult<CaptureEventType>;

  /**
   * 词表写传参（upsert 幂等覆盖）
   * 协议：/capture_event_type/upsert
   * */
  interface UpsertEventTypeParams {
    code?: string;
    name?: string;
    description?: string;
    enabled?: boolean;
  }

  /**
   * 词表删除传参（RESTRICT：ref_count>0 时后端拒删）
   * 协议：/capture_event_type/delete
   * */
  interface DeleteEventTypeParams {
    code?: string;
  }

  // ---------- /capture_rule/* ----------

  /** HTTP 方法枚举（trigger.method 与搜索行共用） */
  type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

  /** 触发谓词：条件间 AND，缺省/空 = 任意不约束 */
  interface RuleTrigger {
    /** 触发源类型，当前恒 'capture'（表单隐藏固定） */
    source?: string;
    method?: string[];
    url_pattern?: string;
    response_status?: number[];
  }

  /** 命中后产出事件的语义封装 */
  interface RuleEvent {
    type?: string;
    /** 规则级投递备注：单一来源，空即空 */
    description?: string;
    /** 词表释义：DAO 读侧附加，写侧不送 */
    type_description?: string;
  }

  /** 投递策略 */
  interface RuleDispatch {
    cooldown_seconds?: number;
    sinks?: string[];
  }

  /** 触发规则（capture.db capture_rule 行，list/page 返回形态） */
  interface CaptureRule {
    code?: string;
    name?: string;
    /** 缺省语义：传了采用；没传 → INSERT 默认 false / UPDATE 保留原值（读面恒有值） */
    enabled?: boolean;
    trigger?: RuleTrigger;
    event?: RuleEvent;
    dispatch?: RuleDispatch;
    created_at?: string;
    updated_at?: string;
  }

  /**
   * 规则分页传参
   * 协议：/capture_rule/list
   * （code/name/url 模糊；event_type/sink_code/method/enabled 过滤；create_*_time 区间）
   * */
  interface GetRulePageParams {
    page_num?: number;
    page_size?: number;
    code?: string;
    name?: string;
    event_type?: string;
    sink_code?: string;
    enabled?: boolean;
    url?: string;
    method?: string;
    create_start_time?: string;
    create_end_time?: string;
  }

  type RulePageResult = PageResult<CaptureRule>;

  /** 协议：/capture_rule/delete */
  interface DeleteRuleParams {
    code?: string;
  }

  /** 协议：/capture_rule/test_match（后端真 match_capture_rule 语义） */
  interface TestMatchParams {
    method?: string;
    url?: string;
    status_code?: number;
  }

  interface TestMatchResult {
    matched?: string[];
  }

  // ---------- /agent_sink/* ----------

  /** sink 分页行形态：{code, **config, ref_count, created_at, updated_at} */
  interface AgentSinkRow {
    code?: string;
    type?: string;
    enabled?: boolean;
    session_id?: string;
    workdir?: string;
    retry_seconds?: number;
    queue_cap?: number;
    /** devin_acp 专属：单回合超时（秒）→ session/cancel */
    prompt_timeout?: number;
    /** 被规则绑定数（删除警告的前置信号） */
    ref_count?: number;
    created_at?: string;
    updated_at?: string;
  }

  /**
   * sink 分页传参
   * 协议：/agent_sink/list（code 模糊；type/enabled 精确）
   * */
  interface GetSinkPageParams {
    page_num?: number;
    page_size?: number;
    code?: string;
    type?: string;
    enabled?: boolean;
  }

  type SinkPageResult = PageResult<AgentSinkRow>;

  /** sink config（upsert 载荷的 config 子树，不含 code） */
  interface SinkConfig {
    type?: string;
    enabled?: boolean;
    session_id?: string;
    workdir?: string;
    retry_seconds?: number;
    queue_cap?: number;
    /** devin_acp 专属：单回合超时（秒）→ session/cancel */
    prompt_timeout?: number;
  }

  /** 协议：/agent_sink/upsert */
  interface UpsertSinkParams {
    code?: string;
    config?: SinkConfig;
  }

  /** 协议：/agent_sink/delete */
  interface DeleteSinkParams {
    code?: string;
  }

  /** 协议：/agent_sink/probe_devin */
  interface ProbeDevinParams {
    devin_path?: string;
  }

  /**
   * devin 探测结果
   * path=探测到的绝对路径（null=未探测到）；
   * source 指示来源：'configured'|'path_env'|'candidate'|null
   * */
  interface ProbeDevinResult {
    path?: string | null;
    source?: string | null;
  }

  // ---------- /system/* ----------

  /** 协议：/system/pick_directory */
  interface PickDirectoryParams {
    title?: string;
    default?: string;
  }

  /** 协议：/system/pick_file */
  interface PickFileParams {
    title?: string;
    filter?: string;
    default?: string;
  }

  /** 路径选择返回（path=null 表示用户取消） */
  interface PickPathResult {
    path?: string | null;
  }
}
