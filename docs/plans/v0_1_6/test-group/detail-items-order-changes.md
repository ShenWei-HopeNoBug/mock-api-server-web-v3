# 组详情 items 倒序展示 + 生效顺序 tooltip

> test-group-web-plan 的增量修正：组详情条目表改按创建时间倒序展示（上游 Qt 侧同批变更），header tooltip 补同条件生效顺序说明。

## 1. 变更动机

`/test_group/detail` 返回的 items 原为 `created_at/id` 正序，组详情表与全站表格页（数据列表、组列表均倒序）口径不一致，最新拷入条目沉底。Qt 侧 `_fetch_group_items` 同批改 `reverse=True`，本仓只需消化顺序变化并同步文案。

## 2. 变更内容

`apps/dataManager/views/testGroupManager/detail/index.vue` header tooltip 新增一行：「同条件多条时，序号最小（最新创建）的条目生效」。表格本身渲染 `res.items` 原样顺序，无逻辑改动。

## 3. 影响面

- 单文件一行模板改动；桥契约字段不变，仅 items 顺序由后端决定；
- 排序改动后同匹配条件生效者为序号最小行，与 tooltip 表述一致；实际 mock 命中行为不变（仍是创建最新者赢）；
- 其余视图、弹窗、hook 零影响。

## 4. 实施记录

| 日期       | 步骤                                | 结果                                          | 备注   |
| ---------- | ----------------------------------- | --------------------------------------------- | ------ |
| 2026-11-30 | detail/index.vue tooltip 补一行说明 | `lint:changed` 0 error；`format:changed` 全过 | 未提交 |

## 方案修正

无。
