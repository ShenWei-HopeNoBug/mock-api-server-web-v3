<template>
  <a-modal
    v-model:open="visible"
    title="试匹配"
    :width="560"
    :mask-closable="false"
    :footer="null"
    centered
    destroy-on-close
    @cancel="close"
  >
    <div v-if="visible" class="content">
      <BaseForm
        ref="baseFormRef"
        :columns="formColumns"
        :init-form-values="initFormValues"
        :form-item-col="24"
        :form-props="formProps"
        @submit="onSearch"
      />
      <div class="action-row">
        <a-button type="primary" :loading="searching" @click="triggerSearch">执行匹配</a-button>
        <span class="hint">按后端真 match_capture_rule 语义评估全部规则</span>
      </div>

      <a-divider class="result-divider" orientation="left" orientation-margin="0">
        匹配结果
      </a-divider>
      <div class="result-area">
        <template v-if="searched">
          <template v-if="matchedCodes.length">
            <div class="matched-count">命中 {{ matchedCodes.length }} 条规则：</div>
            <div class="matched-list">
              <div v-for="code in matchedCodes" :key="code" class="matched-item">
                <span class="matched-code">{{ code }}</span>
                <CopyIcon :text="code" :tooltip="true" />
              </div>
            </div>
          </template>
          <a-empty v-else description="无规则命中" :image-style="{ height: '60px' }" />
        </template>
        <div v-else class="placeholder">输入条件后执行匹配</div>
      </div>
    </div>
  </a-modal>
</template>

<script lang="ts" setup name="TestMatchModal">
import { ref } from 'vue';
import BaseForm from '@/components/form/BaseForm/index.vue';
import { METHOD_ENUM } from '@apps/configEdit/enum';
import CopyIcon from '@/components/CopyIcon/index.vue';
import type { CaptureConfigType } from '#/qt/captureConfig';
import type { Form as FormType, CommonObject } from '@/components/form/types';

interface Props {
  /** 试匹配请求方法（父视图注入，走桥） */
  testMatch?: (
    params: CaptureConfigType.TestMatchParams,
  ) => Promise<CaptureConfigType.TestMatchResult>;
}

const props = withDefaults(defineProps<Props>(), {
  testMatch: undefined,
});

const visible = ref<boolean>(false);
const searching = ref<boolean>(false);
const searched = ref<boolean>(false);
const matchedCodes = ref<string[]>([]);
const baseFormRef = ref<InstanceType<typeof BaseForm> | null>(null);

/** 表单初始态（BaseForm 于挂载前读入；url 留空由用户填） */
const initFormValues = ref<CommonObject>({ method: 'GET', status_code: 200 });

const formProps = {
  labelCol: { style: { width: '100px' } },
};

/** 表单列配置：三字段纯静态；method/url 必填、status_code 必填且 100-599 整数 */
const formColumns: FormType.FormItemOptions[] = [
  {
    required: true,
    label: '请求方法',
    key: 'method',
    inputType: 'select',
    options: METHOD_ENUM,
    inputProps: {
      allowClear: false,
      placeholder: '选择方法',
    },
  },
  {
    required: true,
    label: '请求 Url',
    key: 'url',
    inputType: 'input',
    inputProps: {
      placeholder: '如 /api/order/123',
    },
  },
  {
    // required:false 时 BaseForm 忽略 rules → required + 完整 rules 覆盖（内置必填文案需显式回写）
    required: true,
    label: '响应状态码',
    key: 'status_code',
    inputType: 'inputNumber',
    rules: [
      { required: true, message: '请输入响应状态码' },
      { type: 'integer', min: 100, max: 599, message: '状态码须为 100-599 整数' },
    ],
    inputProps: {
      min: 100,
      max: 599,
      precision: 0,
      placeholder: '如 200',
      style: { width: '200px' },
    },
  },
];

const show = (): void => {
  initFormValues.value = { method: 'GET', status_code: 200 };
  matchedCodes.value = [];
  searched.value = false;
  visible.value = true;
};

const close = (): void => {
  visible.value = false;
};

/** 执行匹配入口：BaseForm 校验通过后 emit submit → onSearch */
const triggerSearch = (): void => {
  baseFormRef.value?.submit?.();
};

/** 执行匹配：走桥请求，结果列示命中规则 code（错误提示由桥层统一处理） */
const onSearch = (form: CommonObject = {}): void => {
  searching.value = true;
  props
    .testMatch?.({ method: form.method, url: form.url, status_code: form.status_code })
    .then(res => {
      matchedCodes.value = Array.isArray(res?.matched) ? res.matched : [];
      searched.value = true;
    })
    .finally(() => {
      searching.value = false;
    });
};

defineExpose({ show, close });
</script>

<style scoped lang="scss">
.content {
  padding-top: 10px;

  .action-row {
    display: flex;
    align-items: center;
    margin: 4px 0 0 100px;

    .hint {
      margin-left: 12px;
      font-size: 12px;
      color: $qt-text;
      opacity: 0.55;
    }
  }

  .result-divider {
    font-size: 13px;
    margin: 20px 0 12px;
  }

  .result-area {
    min-height: 100px;
    max-height: 320px;
    overflow-y: auto;

    .placeholder {
      color: $qt-text;
      opacity: 0.45;
      text-align: center;
      padding: 32px 0;
    }

    .matched-count {
      font-size: 13px;
      color: $qt-text;
      margin-bottom: 10px;
    }

    .matched-list {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .matched-item {
        display: flex;
        align-items: center;
        padding: 6px 10px;
        border: 1px solid $qt-border-soft;
        border-radius: 6px;
        background: $qt-panel-bg;

        .matched-code {
          margin-right: 6px;
          word-break: break-all;
          font-family: monospace;
        }
      }
    }
  }
}
</style>
