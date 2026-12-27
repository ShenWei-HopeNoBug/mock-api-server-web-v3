<template>
  <contextHolder />
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑投递 Sink' : '新建投递 Sink'"
    :width="620"
    :mask-closable="false"
    :keyboard="false"
    :confirm-loading="loading"
    centered
    destroy-on-close
    @ok="onSave"
    @cancel="onCancel"
  >
    <div v-if="visible" class="content">
      <a-form
        ref="formRef"
        :model="formState"
        :label-col="{ style: { width: '110px' } }"
        :rules="formRules"
      >
        <a-form-item label="Code" name="code">
          <a-input
            v-model:value="formState.code"
            :disabled="isEdit"
            :maxlength="100"
            placeholder="sink 标识，创建后不可改"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="类型" name="type">
          <a-select v-model:value="formState.type" :options="typeOptions" disabled />
          <div class="field-tip">当前仅支持 devin_cli 执行体</div>
        </a-form-item>
        <a-form-item label="启用状态" name="enabled">
          <a-switch v-model:checked="formState.enabled" />
        </a-form-item>
        <a-form-item label="Session ID" name="session_id">
          <a-input
            v-model:value="formState.session_id"
            :maxlength="200"
            placeholder="Devin 本地会话 id（须 Desktop 亲生的会话）"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="工作目录" name="workdir">
          <div class="path-input">
            <a-input
              v-model:value="formState.workdir"
              placeholder="agent 作业目录（spawn cwd）"
              allow-clear
              @blur="checkWorkdir"
            />
            <a-button :loading="pickingDir" @click="onPickDirectory">选择目录…</a-button>
          </div>
          <div v-if="workdirWarning" class="field-tip field-tip--warn">{{ workdirWarning }}</div>
        </a-form-item>
        <a-form-item label="devin 路径" name="devin_path">
          <div class="path-input">
            <a-input
              v-model:value="formState.devin_path"
              placeholder="留空自动探测（PATH → 常见安装位）"
              allow-clear
            />
            <a-button :loading="pickingFile" @click="onPickFile">选择文件…</a-button>
          </div>
        </a-form-item>
        <a-form-item label="重试间隔(秒)" name="retry_seconds">
          <a-input-number
            v-model:value="formState.retry_seconds"
            :min="0"
            :step="10"
            placeholder="session_locked 退避重试，默认 120"
            style="width: 200px"
          />
        </a-form-item>
        <a-form-item label="队列上限" name="queue_cap">
          <a-input-number
            v-model:value="formState.queue_cap"
            :min="1"
            :precision="0"
            placeholder="驻留队列条数，默认 50"
            style="width: 200px"
          />
        </a-form-item>
      </a-form>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="SinkFormModal">
import { ref } from 'vue';
import { cloneDeep, isEqual } from 'lodash-es';
import { Modal, message } from 'ant-design-vue';
import type { FormInstance } from 'ant-design-vue';

// 4.x 起 Modal.confirm 等静态方法不消费 ConfigProvider 上下文，
// 改用 useModal 使 confirm 继承 a-config-provider 的 zhCN locale
const [modal, contextHolder] = Modal.useModal();
import { SINK_TYPE_ENUM } from '@apps/configEdit/enum';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureSinkManager } from '../../type';

interface Props {
  /** 提交按钮 loading */
  loading?: boolean;
  /** 目录选择（/system/pick_directory，父视图注入走桥） */
  pickDirectory?: (
    params: CaptureConfigType.PickDirectoryParams,
  ) => Promise<CaptureConfigType.PickPathResult>;
  /** 文件选择（/system/pick_file，父视图注入走桥） */
  pickFile?: (
    params: CaptureConfigType.PickFileParams,
  ) => Promise<CaptureConfigType.PickPathResult>;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  pickDirectory: undefined,
  pickFile: undefined,
});

const emits = defineEmits<{
  (e: 'submit', payload: CaptureSinkManager.SubmitPayload): void;
}>();

const visible = ref<boolean>(false);
const isEdit = ref<boolean>(false);
const formRef = ref<FormInstance | null>(null);
const pickingDir = ref<boolean>(false);
const pickingFile = ref<boolean>(false);
const workdirWarning = ref<string>('');

const formState = ref<CaptureSinkManager.SinkForm>({});
/** 打开时快照，dirty check 基准 */
const initSnapshot = ref<string>('');

const typeOptions = SINK_TYPE_ENUM.map(item => ({ label: item.label, value: item.value }));

const formRules = {
  code: [{ required: true, message: '请输入 sink code' }],
  session_id: [{ required: true, message: '请输入 Devin 会话 id' }],
  workdir: [{ required: true, message: '请输入工作目录' }],
};

/** 表单是否已改动 */
const isDirty = (): boolean => {
  return !isEqual(JSON.parse(initSnapshot.value || '{}'), formState.value);
};

/** 打开弹窗并初始化表单 */
const show = (options: CaptureSinkManager.ShowOptions = {}): void => {
  isEdit.value = Boolean(options.isEdit);
  const init: CaptureSinkManager.SinkForm = cloneDeep(options.formData ?? {});
  init.type = init.type || 'devin_cli';
  init.enabled = init.enabled ?? true;
  formState.value = init;
  initSnapshot.value = JSON.stringify(init);
  workdirWarning.value = '';
  visible.value = true;
};

/** 关闭弹窗（内部走，不做 dirty 拦截） */
const close = (): void => {
  visible.value = false;
};

/** 取消/X：dirty check 丢弃确认 */
const onCancel = (): void => {
  if (!isDirty()) {
    close();
    return;
  }
  modal.confirm({
    title: '放弃未保存的修改？',
    centered: true,
    onOk: close,
  });
};

/** workdir blur 软提示（路径是否存在于前端无从判断，仅做非空/盘符形态粗检） */
const checkWorkdir = (): void => {
  const dir = formState.value.workdir?.trim() ?? '';
  if (!dir) {
    workdirWarning.value = '';
    return;
  }
  // 盘符/UNC 粗检：既非 X:\ 也非 \\ 开头提示可能是无效路径（不硬拦，后端写时仍存）
  const looksValid = /^[a-zA-Z]:[\\/]/.test(dir) || dir.startsWith('\\\\');
  workdirWarning.value = looksValid ? '' : '该路径看起来不是合法的绝对路径，请确认';
};

/** 选择目录 → 回填 workdir */
const onPickDirectory = (): void => {
  pickingDir.value = true;
  props
    .pickDirectory?.({ title: '选择工作目录', default: formState.value.workdir ?? '' })
    .then(res => {
      if (res?.path) {
        formState.value.workdir = res.path;
        workdirWarning.value = '';
      }
    })
    .finally(() => {
      pickingDir.value = false;
    });
};

/** 选择文件 → 回填 devin_path（*.exe 过滤） */
const onPickFile = (): void => {
  pickingFile.value = true;
  props
    .pickFile?.({
      title: '选择 devin 可执行文件',
      filter: 'Executable (*.exe)',
      default: formState.value.devin_path ?? '',
    })
    .then(res => {
      if (res?.path) {
        formState.value.devin_path = res.path;
      }
    })
    .finally(() => {
      pickingFile.value = false;
    });
};

/** 提交：装配 {code, config} 上抛 */
const onSave = (): void => {
  formRef.value
    ?.validate()
    .then(() => {
      const form = formState.value;
      emits('submit', {
        code: form.code,
        config: {
          type: form.type || 'devin_cli',
          enabled: form.enabled !== false,
          session_id: form.session_id,
          workdir: form.workdir,
          devin_path: form.devin_path ?? '',
          retry_seconds: form.retry_seconds,
          queue_cap: form.queue_cap,
        },
        isEdit: isEdit.value,
      });
    })
    .catch(() => {
      message.error('请完整填写表单');
    });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 8px;
  scrollbar-gutter: stable;

  .path-input {
    display: flex;
    gap: 8px;

    :deep(.ant-input) {
      flex: 1;
    }
  }

  .field-tip {
    margin-top: 4px;
    font-size: 12px;
    color: $qt-text;
    opacity: 0.55;
    line-height: 1.4;
  }

  .field-tip--warn {
    color: $qt-warning;
    opacity: 1;
  }
}
</style>
