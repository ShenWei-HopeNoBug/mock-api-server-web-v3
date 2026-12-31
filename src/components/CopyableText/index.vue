<template>
  <template v-if="text">
    <span class="copyable-text-value">{{ text }}</span>
    <CopyIcon v-if="copyable" :text="text" :tooltip="true" />
  </template>
  <template v-else>-</template>
</template>

<script lang="ts" setup>
import CopyIcon from '@/components/CopyIcon/index.vue';

interface Props {
  text?: string;
  copyable?: boolean;
}

withDefaults(defineProps<Props>(), {
  text: '',
  copyable: true,
});
</script>

<style scoped lang="scss">
.copyable-text-value {
  margin-right: 6px;
  word-break: break-all;
}
</style>
