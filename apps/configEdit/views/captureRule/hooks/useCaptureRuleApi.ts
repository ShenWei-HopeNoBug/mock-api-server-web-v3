import { message } from 'ant-design-vue';
import { useCaptureConfigBridge } from '@apps/configEdit/hooks/useCaptureConfigBridge';
import type { CaptureConfigType } from '#/qt/captureConfig';

/** requestManager 未就绪时的统一报错文案 */
const NOT_READY_MSG = 'requestManager 未初始化';

interface UseCaptureRuleApiOptions {
  /** requestManager 初始化成功后的回调（通常用于拉取首屏数据） */
  onReady?: () => void;
}

/**
 * 封装 /capture_rule/* 的 QT 请求接口（含候选数据所需的两只 list）。
 *
 * - 基于 useCaptureConfigBridge 管理 bridge + requestManager 生命周期
 * - 每个接口调用前校验 requestManager 就绪，未就绪时提示报错并返回 rejected Promise
 */
export const useCaptureRuleApi = (options: UseCaptureRuleApiOptions = {}) => {
  const { requestManager, isReady } = useCaptureConfigBridge({
    onReady: options.onReady,
    onError: message.error,
  });

  /** 统一守卫：requestManager 未就绪时弹 toast 并 reject，否则执行 fetch */
  const guardedFetch = <T = any, P extends Record<string, any> = Record<string, any>>(
    action: string,
    params: P,
  ): Promise<T> => {
    const manager = requestManager.value;
    if (!manager) {
      message.error(NOT_READY_MSG);
      return Promise.reject(new Error(NOT_READY_MSG));
    }
    return manager.fetch<T, P>(action, params);
  };

  /** 获取规则分页数据 */
  const getRulePage = (
    params: CaptureConfigType.GetRulePageParams = {},
  ): Promise<CaptureConfigType.RulePageResult> => guardedFetch('/capture_rule/list', params);

  /** 规则写入（upsert 幂等覆盖：同 code 整行替换，inline switch 走同款整行回写） */
  const upsertRule = (
    params: CaptureConfigType.CaptureRule = {},
  ): Promise<CaptureConfigType.OperationResult> => guardedFetch('/capture_rule/upsert', params);

  /** 规则删除（rule_sink 级联由后端处理） */
  const deleteRule = (
    params: CaptureConfigType.DeleteRuleParams = {},
  ): Promise<CaptureConfigType.OperationResult> => guardedFetch('/capture_rule/delete', params);

  /** 试匹配：后端真 match_capture_rule 语义（Python re 方言，不做 JS 版） */
  const testMatchRule = (
    params: CaptureConfigType.TestMatchParams = {},
  ): Promise<CaptureConfigType.TestMatchResult> => guardedFetch('/capture_rule/test_match', params);

  /** 词表候选（event_type 下拉/搜索行数据源；取首页大量级即可） */
  const getEventTypeOptions = (): Promise<CaptureConfigType.EventTypePageResult> =>
    guardedFetch('/capture_event_type/list', { page_num: 1, page_size: 500 });

  /** sink 候选（dispatch.sinks 多选/搜索行/行标色 join 数据源） */
  const getSinkOptions = (): Promise<CaptureConfigType.SinkPageResult> =>
    guardedFetch('/agent_sink/list', { page_num: 1, page_size: 500 });

  return {
    isReady,
    getRulePage,
    upsertRule,
    deleteRule,
    testMatchRule,
    getEventTypeOptions,
    getSinkOptions,
  };
};
