# 组详情 items 表补创建/更新时间列

> test-group-web-plan 的增量修正：组详情条目表新增「创建时间」「更新时间」两列，对齐 outputManager 列序口径。

## 1. 变更动机

组详情条目表缺时间列，无法直观确认条目拷入/更新先后；同匹配条件下生效者依赖创建时间判定，展示后便于人工核对遮蔽关系。

## 2. 变更内容

- `apps/dataManager/views/testGroupManager/config.ts`：`itemTableColumns` 在「启用状态」与「操作」之间插入 `created_at`/`updated_at` 两列，`width: 180`，与 `outputManager/config.ts`、`groupTableColumns` 列序/列宽一致；
- `apps/dataManager/views/testGroupManager/detail/index.vue`：表格 `:scroll.x` `1200 → 1750`（= 全列宽合计），避免固定右侧操作列挤压。

items 数据（`DataManagerType.ApiData`）本就带 `created_at`/`updated_at`，无桥契约与类型改动。

## 3. 影响面

- 两文件展示层改动；`ItemRecord` 类型、接口、其余视图零影响；
- 列仅纯文本渲染原始时间字符串，无 formatter。

## 4. 实施记录

| 日期       | 步骤                                                                      | 结果                                                              | 备注   |
| ---------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------ |
| 2026-11-30 | config.ts `itemTableColumns` +2 列；detail/index.vue `scroll.x` 1200→1750 | `lint:changed` 0 error（2 条存量 warning）；`format:changed` 全过 | 未提交 |

## 方案修正

无。
