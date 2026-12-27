import { message } from 'ant-design-vue';
import { useCaptureConfigBridge } from '@apps/configEdit/hooks/useCaptureConfigBridge';
import type { CaptureConfigType } from '#/qt/captureConfig';

/** requestManager 未就绪时的统一报错文案 */
const NOT_READY_MSG = 'requestManager 未初始化';

interface UseCaptureSinkApiOptions {
  /** requestManager 初始化成功后的回调（通常用于拉取首屏数据） */
  onReady?: () => void;
}

/**
 * 封装 /agent_sink/* + /system/* 的 QT 请求接口。
 *
 * - 基于 useCaptureConfigBridge 管理 bridge + requestManager 生命周期
 * - 每个接口调用前校验 requestManager 就绪，未就绪时提示报错并返回 rejected Promise
 */
export const useCaptureSinkApi = (options: UseCaptureSinkApiOptions = {}) => {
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

  /** 获取 sink 分页数据（行形态 {code, **config, ref_count}） */
  const getSinkPage = (
    params: CaptureConfigType.GetSinkPageParams = {},
  ): Promise<CaptureConfigType.SinkPageResult> => guardedFetch('/agent_sink/list', params);

  /** sink 写入（upsert 幂等覆盖：同 code 整行替换） */
  const upsertSink = (
    params: CaptureConfigType.UpsertSinkParams = {},
  ): Promise<CaptureConfigType.OperationResult> => guardedFetch('/agent_sink/upsert', params);

  /** sink 删除 */
  const deleteSink = (
    params: CaptureConfigType.DeleteSinkParams = {},
  ): Promise<CaptureConfigType.OperationResult> => guardedFetch('/agent_sink/delete', params);

  /** devin 可执行文件探测（与装配同一条 resolve_devin_path 链） */
  const probeDevin = (
    params: CaptureConfigType.ProbeDevinParams = {},
  ): Promise<CaptureConfigType.ProbeDevinResult> => guardedFetch('/agent_sink/probe_devin', params);

  /** 目录选择（QFileDialog；path=null 表示取消） */
  const pickDirectory = (
    params: CaptureConfigType.PickDirectoryParams = {},
  ): Promise<CaptureConfigType.PickPathResult> => guardedFetch('/system/pick_directory', params);

  /** 文件选择（QFileDialog；path=null 表示取消） */
  const pickFile = (
    params: CaptureConfigType.PickFileParams = {},
  ): Promise<CaptureConfigType.PickPathResult> => guardedFetch('/system/pick_file', params);

  return { isReady, getSinkPage, upsertSink, deleteSink, probeDevin, pickDirectory, pickFile };
};
