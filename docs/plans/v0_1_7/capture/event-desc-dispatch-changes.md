# 事件语义 label 消歧 + event.type_description 类型补全

> 上游契约：`mock-api-server` 仓 `docs/plans/v0_1_7/capture/capture-event-desc-dispatch-changes.md`——词表释义以独立字段 `type_description` 随行 `/capture_rule/list` 并进投递载荷；本仓侧为协议类型补全 + 双「描述」label 消歧，同批发布。

## 1. 变更动机

- **label 歧义**：词表表单/表格与规则表单的描述类字段同为「描述」label——词表 = 类型规范释义（共享底座），规则 = 投递语境备注，两层含义被同一文案掩盖，用户两边填重复内容或误解字段去向；
- **契约随行**：上游 `RuleEvent` +`type_description`（读侧附加），d.ts 补全；placeholder 亦需改写为明示投递去向——词表释义自此进投递面，不再只是配置人可见的文档位。

## 2. 变更内容

### 协议类型（`types/qt/captureConfig.d.ts`）

- `RuleEvent` +`type_description?: string`，注释「词表释义，DAO 读侧附加，写侧不送」；
- `description` 注释改「规则级投递备注」。

### 词表视图（`views/captureEventType`）

- `config.ts` 表格列 `title: '描述'` → `'类型释义'`；
- `TypeFormModal/useFormColumns.ts`：label `'描述'` → `'类型释义'`；placeholder → `'该类型事件的规范释义（可选；随事件投递给 agent）'`。

### 规则视图（`views/captureRule`）

- `RuleFormModal/useFormColumns.ts`：label `'事件描述'` → `'投递备注'`；placeholder → `'本规则语境的补充说明（可选，空即空；类型释义仍随事件投递）'`；
- `index.vue::eventTypeTooltip`：改取随行 `record.event?.type_description`——词表释义已随行，不再依赖 `eventTypeMap` 候选 join（顺带解除候选分页截断导致 tooltip 缺失的边缘态）。

### 不需要动的

- `ruleToForm` 回填只取 `event.description`，`type_description` 不绑表单字段；
- 提交链路 `event: {type, description}` 两键组装，新增键不回传；
- 搜索表单/筛选参数：词表无 description 筛选位，规则侧无涉。

## 3. 影响面

| 面     | 影响                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 协议   | `/capture_rule/list` 行 `event` +`type_description` 纯增量可选键；新 web+旧后端字段缺省无碍，旧 web+新后端多键被忽略——双向兼容；与 Qt 侧同批发布 |
| 视图   | 仅 label/placeholder/tooltip 取值变化，无结构与交互变更                                                                                          |
| 写路径 | 表单提交键集不变，无回传污染                                                                                                                     |

## 4. 验证

- `npm run lint:changed`（0 error）+ `npm run format:changed` + `npm run build`；
- 手测：词表/规则两表单 label 与 placeholder 确认；规则列表 event_type tooltip 仍正常显示词表释义。

## 5. 实施记录

| 日期       | commit    | 内容                                                                                                                                                                                                                                |
| ---------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-31 | `10f7783` | `feat(configEdit)`：`RuleEvent` +`type_description`；双「描述」label 消歧（类型释义/投递备注）+ placeholder 明示投递去向；`eventTypeTooltip` 改取随行值、`eventTypeMap` 删除；回归 eslint 0 error / prettier 干净 / vite build 通过 |

## 6. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
