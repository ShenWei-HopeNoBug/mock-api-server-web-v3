import type { CommonType } from '#/common';

/** 启用状态枚举（搜索行/表单 select 共用） */
export const ENABLED_ENUM: CommonType.EnumItem[] = [
  { label: '启用', value: true },
  { label: '禁用', value: false },
];

/** HTTP 方法枚举（trigger.method 与搜索行共用；空 = 任意不约束） */
export const METHOD_ENUM: CommonType.EnumItem[] = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' },
  { label: 'PATCH', value: 'PATCH' },
  { label: 'HEAD', value: 'HEAD' },
  { label: 'OPTIONS', value: 'OPTIONS' },
];

/** sink 执行体类型枚举（devin_cli=瞬时注入 / devin_acp=常驻 pinned 会话；表单分类型参数区后置） */
export const SINK_TYPE_ENUM: CommonType.EnumItem[] = [
  { label: 'devin_cli', value: 'devin_cli' },
  { label: 'devin_acp', value: 'devin_acp' },
];
