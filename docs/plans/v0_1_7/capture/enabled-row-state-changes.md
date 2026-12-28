# capture 启用/禁用表格行底色变更

> 状态：已实施
> 范围：`apps/configEdit` captureRule / captureSink 两表（复用 v0_1_6 data-manager 行底机制）

## 1. 背景

captureRule / captureSink 列表的启用状态只靠 `enabled` 列纯文本呈现，行级无视觉区分，规则/sink 多时启停状态难以扫读。v0_1_6 已为 dataManager 建好全局行底机制（见 `docs/plans/v0_1_6/data-manager/enabled-row-state-plan.md`），本变更为该机制向 capture 两表的接入。

## 2. 目标

启用行染 `$qt-row-enabled-bg`（STATUS_ON 浅绿）、禁用行染 `$qt-row-disabled-bg`（STATUS_OFF 浅灰）；不新增色值/样式/工具函数，全部复用既有单源。

## 3. 纳管表格

| 表格         | 文件                                          | 备注                       |
| ------------ | --------------------------------------------- | -------------------------- |
| 触发规则表   | `apps/configEdit/views/captureRule/index.vue` | `operation` 列 fixed right |
| 投递 sink 表 | `apps/configEdit/views/captureSink/index.vue` | `operation` 列 fixed right |

排除：`captureEventType` 事件类型表——无启用列，`enabled` 不开放编辑且恒为 true（新建默认启用、编辑保留原值），行底染色无区分意义。

## 4. 改动清单

| #   | 位置                    | 改动                                                                              | 说明  |
| --- | ----------------------- | --------------------------------------------------------------------------------- | ----- |
| 1   | `captureRule/index.vue` | `a-table` 加 `:row-class-name="getEnabledRowClass"` + `@/utils` import 补同名导出 | +2 行 |
| 2   | `captureSink/index.vue` | 同上                                                                              | +2 行 |

既有基建（零改动复用）：

- `src/utils/index.ts` `getEnabledRowClass(record)`：`enabled` → `qt-row--enabled` / `qt-row--disabled`
- `src/styles/global.scss`：`tr.qt-row--* > td` 上 `$qt-row-*-bg` 实色；td 级专为覆盖 fixed 列遮罩；`:not(.ant-table-row-selected)` 让位选中态
- `src/styles/variables.scss`：`$qt-row-enabled-bg #eff0d4` / `$qt-row-disabled-bg #f5eeda`

## 5. 不改动的部分

- `enabled` 列仍为纯文本「启用/禁用」：不换 outputManager 式绿/红 `a-tag`，行底色已是主提示
- Qt Bridge 契约零改动；主题色单源零新增
- captureEventType 表不染（见 §3 排除）

## 6. 影响面

| 项       | 评估                                                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 文件     | 2 个 vue（各 +2 行）                                                                                                          |
| 行为变化 | hover 色（`controlItemBgHover`）仍盖状态色；两表均无行选中场景，`:not(selected)` 分支不触发；fixed 列遮罩由 td 级实色正确覆盖 |
| 语义一致 | `getEnabledRowClass` 把 `enabled` 缺省/假值归禁用灰，与现有 `record.enabled ? '启用' : '禁用'` 文案同口径                     |
| 风险     | 低，纯展示层                                                                                                                  |
| 验证     | `lint:changed` 0 error（3 warning 为存量 `no-use-before-define`）；`format:changed` 全过                                      |

## 7. 实施记录

| 日期       | 步骤     | 结果                                                           | 备注                                                                           |
| ---------- | -------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 2026-12-28 | 全量实施 | 2 文件各 +2 行落地；lint:changed 0 error / format:changed 全过 | 3 条 `no-use-before-define` warning 为存量（onReady 回调前置引用），非本次引入 |

## 8. 方案修正

| 日期 | 原方案 | 实际做法 | 原因 |
| ---- | ------ | -------- | ---- |
| ——   | ——     | ——       | ——   |
