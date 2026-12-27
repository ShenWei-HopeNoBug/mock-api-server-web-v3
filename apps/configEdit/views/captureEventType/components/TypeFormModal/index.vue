<template>
  <a-modal
    v-model:open="visible"
    :title="isEdit ? '编辑事件类型' : '新建事件类型'"
    :width="480"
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
      />
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="TypeFormModal">
import { ref } from 'vue';
import { cloneDeep } from 'lodash-es';
import BaseForm from '@/components/form/BaseForm/index.vue';
import { useFormColumns } from './useFormColumns';
import type { CaptureEventTypeManager } from '../../type';
import type { CommonObject } from '@/components/form/types';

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
const baseFormRef = ref<InstanceType<typeof BaseForm> | null>(null);

/** 表单扁平初始态（BaseForm 于挂载前读入） */
const initFormValues = ref<CaptureEventTypeManager.EventTypeForm>({});

const formProps = {
  labelCol: { style: { width: '80px' } },
};

const { formColumns } = useFormColumns({ isEdit });

/** 打开弹窗并初始化表单 */
const show = (
  options: { isEdit?: boolean; formData?: CaptureEventTypeManager.EventTypeForm } = {},
): void => {
  isEdit.value = Boolean(options.isEdit);
  initFormValues.value = cloneDeep(options.formData ?? {});
  visible.value = true;
};

/** 关闭弹窗 */
const close = (): void => {
  visible.value = false;
};

/** 提交入口：BaseForm 内部完成校验后 emit submit */
const triggerSubmit = (): void => {
  baseFormRef.value?.submit?.();
};

/** 提交：原样上抛（code/name/description） */
const onSubmit = (form: CommonObject = {}): void => {
  emits('submit', { ...form });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  padding-top: 14px;
}
</style>
