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
      <a-form :model="formState" :label-col="{ style: { width: '100px' } }">
        <a-form-item label="请求方法" required>
          <a-select
            v-model:value="formState.method"
            :options="methodOptions"
            placeholder="选择方法"
          />
        </a-form-item>
        <a-form-item label="请求 Url" required>
          <a-input v-model:value="formState.url" placeholder="如 /api/order/123" allow-clear />
        </a-form-item>
        <a-form-item label="响应状态码" required>
          <a-input-number
            v-model:value="formState.status_code"
            :min="100"
            :max="599"
            :precision="0"
            placeholder="如 200"
            style="width: 200px"
          />
        </a-form-item>
      </a-form>
      <div class="action-row">
        <a-button type="primary" :loading="searching" @click="onSearch">执行匹配</a-button>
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
import { message } from 'ant-design-vue';
import { METHOD_ENUM } from '@apps/configEdit/enum';
import CopyIcon from '@/components/CopyIcon/index.vue';
import type { CaptureConfigType } from '#/qt/captureConfig';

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

const methodOptions = METHOD_ENUM.map(item => ({ label: item.label, value: item.value }));

const formState = ref<{
  method?: string;
  url?: string;
  status_code?: number;
}>({ method: 'GET', status_code: 200 });

const show = (): void => {
  formState.value = { method: 'GET', status_code: 200 };
  matchedCodes.value = [];
  searched.value = false;
  visible.value = true;
};

const close = (): void => {
  visible.value = false;
};

/** 执行匹配：入参校验后走桥请求，结果列示命中规则 code */
const onSearch = (): void => {
  const { method, url, status_code } = formState.value;
  if (!method || !url) {
    message.error('请填写请求方法与 Url');
    return;
  }
  if (!Number.isInteger(status_code) || status_code < 100 || status_code > 599) {
    message.error('状态码须为 100-599 整数');
    return;
  }
  searching.value = true;
  props
    .testMatch?.({ method, url, status_code })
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
