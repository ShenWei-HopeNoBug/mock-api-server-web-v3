import { message } from 'ant-design-vue';
import { useCaptureConfigBridge } from '@apps/configEdit/hooks/useCaptureConfigBridge';
import type { CaptureConfigType } from '#/qt/captureConfig';

/** requestManager 未就绪时的统一报错文案 */
const NOT_READY_MSG = 'requestManager 未初始化';

interface UseCaptureEventTypeApiOptions {
  /** requestManager 初始化成功后的回调（通常用于拉取首屏数据） */
  onReady?: () => void;
}

/**
 * 封装 /capture_event_type/* 的 QT 请求接口。
 *
 * - 基于 useCaptureConfigBridge 管理 bridge + requestManager 生命周期
 * - 每个接口调用前校验 requestManager 就绪，未就绪时提示报错并返回 rejected Promise
 */
export const useCaptureEventTypeApi = (options: UseCaptureEventTypeApiOptions = {}) => {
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

  /** 获取事件类型词表分页数据（行附 ref_count） */
  const getEventTypePage = (
    params: CaptureConfigType.GetEventTypePageParams = {},
  ): Promise<CaptureConfigType.EventTypePageResult> =>
    guardedFetch('/capture_event_type/list', params);

  /** 词表写入（upsert 幂等覆盖：同 code 整行替换） */
  const upsertEventType = (
    params: CaptureConfigType.UpsertEventTypeParams = {},
  ): Promise<CaptureConfigType.OperationResult> =>
    guardedFetch('/capture_event_type/upsert', params);

  /** 词表删除（RESTRICT：ref_count>0 时后端拒删，错误透出） */
  const deleteEventType = (
    params: CaptureConfigType.DeleteEventTypeParams = {},
  ): Promise<CaptureConfigType.OperationResult> =>
    guardedFetch('/capture_event_type/delete', params);

  return { isReady, getEventTypePage, upsertEventType, deleteEventType };
};
