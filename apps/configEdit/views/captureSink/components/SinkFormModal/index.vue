<template>
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑投递 Sink' : '新建投递 Sink'"
    :width="620"
    :mask-closable="false"
    :keyboard="false"
    :confirm-loading="loading"
    centered
    destroy-on-close
    @ok="triggerSubmit"
    @cancel="close"
  >
    <div v-if="visible" class="content">
      <BaseForm
        ref="baseFormRef"
        :columns="formColumns"
        :init-form-values="initFormValues"
        :form-item-col="24"
        :form-props="formProps"
        @submit="onSubmit"
      >
        <!-- workdir/devin_path：input + 选择按钮组合（写回 BaseForm formState） -->
        <template #input="scoped">
          <div v-if="scoped.options.key === 'workdir'" class="path-input">
            <a-input
              v-model:value="scoped.form.workdir"
              placeholder="agent 作业目录（spawn cwd）"
              allow-clear
              @blur="checkWorkdir(scoped.form.workdir)"
            />
            <a-button :loading="pickingDir" @click="onPickDirectory(scoped.form)">
              选择目录…
            </a-button>
          </div>
          <div v-else-if="scoped.options.key === 'devin_path'" class="path-input">
            <a-input
              v-model:value="scoped.form.devin_path"
              placeholder="留空自动探测（PATH → 常见安装位）"
              allow-clear
            />
            <a-button :loading="pickingFile" @click="onPickFile(scoped.form)">选择文件…</a-button>
          </div>
        </template>
        <!-- 表单项底部：type 固定提示 + workdir 路径形态警告 -->
        <template #after="scoped">
          <div v-if="scoped.options.key === 'type'" class="field-tip">
            当前仅支持 devin_cli 执行体
          </div>
          <div
            v-else-if="scoped.options.key === 'workdir' && workdirWarning"
            class="field-tip field-tip--warn"
          >
            {{ workdirWarning }}
          </div>
        </template>
      </BaseForm>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="SinkFormModal">
import { ref } from 'vue';
import { cloneDeep } from 'lodash-es';
import BaseForm from '@/components/form/BaseForm/index.vue';
import { useFormColumns } from './useFormColumns';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { CaptureSinkManager } from '../../type';
import type { CommonObject } from '@/components/form/types';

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
const baseFormRef = ref<InstanceType<typeof BaseForm> | null>(null);
const pickingDir = ref<boolean>(false);
const pickingFile = ref<boolean>(false);
const workdirWarning = ref<string>('');

/** 表单扁平初始态（BaseForm 于挂载前读入；enabled 出表单，服务端缺省语义接管） */
const initFormValues = ref<CaptureSinkManager.SinkForm>({});

const formProps = {
  labelCol: { style: { width: '110px' } },
};

const { formColumns } = useFormColumns({ isEdit });

/** 打开弹窗并初始化表单 */
const show = (options: CaptureSinkManager.ShowOptions = {}): void => {
  isEdit.value = Boolean(options.isEdit);
  const init: CaptureSinkManager.SinkForm = cloneDeep(options.formData ?? {});
  init.type = init.type || 'devin_cli';
  initFormValues.value = init;
  workdirWarning.value = '';
  visible.value = true;
};

/** 关闭弹窗 */
const close = (): void => {
  visible.value = false;
};

/** workdir blur 软提示（路径是否存在于前端无从判断，仅做非空/盘符形态粗检） */
const checkWorkdir = (workdir?: string): void => {
  const dir = workdir?.trim() ?? '';
  if (!dir) {
    workdirWarning.value = '';
    return;
  }
  // 盘符/UNC 粗检：既非 X:\ 也非 \\ 开头提示可能是无效路径（不硬拦，后端写时仍存）
  const looksValid = /^[a-zA-Z]:[\\/]/.test(dir) || dir.startsWith('\\\\');
  workdirWarning.value = looksValid ? '' : '该路径看起来不是合法的绝对路径，请确认';
};

/** 选择目录 → 回填 workdir（form 为 BaseForm formState 代理，写回即生效） */
const onPickDirectory = (form: CommonObject): void => {
  pickingDir.value = true;
  props
    .pickDirectory?.({ title: '选择工作目录', default: form.workdir ?? '' })
    .then(res => {
      if (res?.path) {
        form.workdir = res.path;
        workdirWarning.value = '';
      }
    })
    .finally(() => {
      pickingDir.value = false;
    });
};

/** 选择文件 → 回填 devin_path（*.exe 过滤） */
const onPickFile = (form: CommonObject): void => {
  pickingFile.value = true;
  props
    .pickFile?.({
      title: '选择 devin 可执行文件',
      filter: 'Executable (*.exe)',
      default: form.devin_path ?? '',
    })
    .then(res => {
      if (res?.path) {
        form.devin_path = res.path;
      }
    })
    .finally(() => {
      pickingFile.value = false;
    });
};

/** 提交入口：BaseForm 内部完成校验后 emit submit */
const triggerSubmit = (): void => {
  baseFormRef.value?.submit?.();
};

/** 提交：装配 {code, config} 上抛（enabled 出表单不携带，服务端缺省语义接管） */
const onSubmit = (form: CommonObject = {}): void => {
  emits('submit', {
    code: form.code,
    config: {
      type: form.type || 'devin_cli',
      session_id: form.session_id,
      workdir: form.workdir,
      devin_path: form.devin_path ?? '',
      retry_seconds: form.retry_seconds,
      queue_cap: form.queue_cap,
    },
    isEdit: isEdit.value,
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
