<template>
  <contextHolder />
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑事件类型' : '新建事件类型'"
    :width="480"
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
        :label-col="{ style: { width: '80px' } }"
        :rules="formRules"
      >
        <a-form-item label="Code" name="code">
          <a-input
            v-model:value="formState.code"
            :disabled="isEdit"
            :maxlength="100"
            placeholder="如 order.paid，注册后不可改"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="名称" name="name">
          <a-input
            v-model:value="formState.name"
            :maxlength="100"
            placeholder="请输入事件类型名称"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="描述" name="description">
          <a-textarea
            v-model:value="formState.description"
            :rows="3"
            :maxlength="500"
            placeholder="该类型事件的规范释义（可选）"
          />
        </a-form-item>
      </a-form>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="TypeFormModal">
import { ref } from 'vue';
import { cloneDeep, isEqual } from 'lodash-es';
import { Modal, message } from 'ant-design-vue';
import type { FormInstance } from 'ant-design-vue';
import type { CaptureEventTypeManager } from '../../type';

// 4.x 起 Modal.confirm 等静态方法不消费 ConfigProvider 上下文，
// 改用 useModal 使 confirm 继承 a-config-provider 的 zhCN locale
const [modal, contextHolder] = Modal.useModal();

interface Props {
  /** 提交按钮 loading */
  loading?: boolean;
}

withDefaults(defineProps<Props>(), {
  loading: false,
});

const emits = defineEmits<{
  (e: 'submit', form: CaptureEventTypeManager.EventTypeForm): void;
}>();

const visible = ref<boolean>(false);
const isEdit = ref<boolean>(false);
const formRef = ref<FormInstance | null>(null);

const formState = ref<CaptureEventTypeManager.EventTypeForm>({});
/** 打开时快照，dirty check 基准 */
const initSnapshot = ref<string>('');

const formRules = {
  code: [{ required: true, message: '请输入 code' }],
  name: [{ required: true, message: '请输入名称' }],
};

/** 表单是否已改动 */
const isDirty = (): boolean => {
  return !isEqual(JSON.parse(initSnapshot.value || '{}'), formState.value);
};

/** 打开弹窗并初始化表单 */
const show = (
  options: { isEdit?: boolean; formData?: CaptureEventTypeManager.EventTypeForm } = {},
): void => {
  isEdit.value = Boolean(options.isEdit);
  const init: CaptureEventTypeManager.EventTypeForm = cloneDeep(options.formData ?? {});
  formState.value = init;
  initSnapshot.value = JSON.stringify(init);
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

/** 提交：校验后原样上抛（code/name/description） */
const onSave = (): void => {
  formRef.value
    ?.validate()
    .then(() => {
      emits('submit', { ...formState.value });
    })
    .catch(() => {
      message.error('请完整填写表单');
    });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  padding-top: 14px;
}
</style>
