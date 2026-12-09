# dataManager 两主表「按 ID 查询」筛选方案（Web 侧）

> 状态：已实施
> 范围：本仓 `apps/dataManager/views/{outputManager,testGroupManager}` + `types/qt/dataManager.d.ts`；上游 `mock-api-server` 仓查询层/桥接映射/协议登记（同批发布，版本对齐无错位顾虑）
> 上游方案：`mock-api-server` 仓 `docs/plans/v0_1_6/data-manager/data-manager-id-query-plan.md`（协议契约以该文档 §3 为准）

## 1. 背景

outputManager 与 testGroupManager 组列表均已展示「ID」列并配 CopyIcon（`id-column-display-changes` 已实施），但搜索表单没有 id 筛选项——拿到 id 无法反向定位行，只能翻页找。「复制 id → 粘贴定位」闭环缺最后一环。

## 2. 目标

1. outputManager 搜索表单新增「ID」输入框，`/mock_data/list` 支持 `id` 精确匹配；
2. testGroupManager 组列表搜索表单新增「ID」输入框，`/test_group/page` 支持 `id` 精确匹配；
3. `/mock_data/batch_delete` 协议类型同步 `id` 字段（Qt 侧同批，见上游方案）。

非目标：组详情页条目筛选（`/test_group/detail` 返回全量 items，需要时走前端本地过滤另行评估）；CopyFromBaseDialog 拉取弹窗不加 id 项；输入首尾空格不 trim（CopyIcon 复制的 id 无空白，粘贴带空格查 0 结果属可接受边界，后续需要再补）。

## 3. 现状核查

- `searchFormColumns` 声明式驱动；`SearchForm`/`BaseForm` 默认 `filterFormValue` 过滤 `undefined/null/''`；`onSearchSubmit` 把 form 原样存 `searchForm.value`，分页时 `{...searchForm.value, page_num, page_size}` 透传——新增字段自动随行，两个 index.vue 零代码改动；
- outputManager `processBeforeSearchFormSubmit` 仅拆 `create_time_range`，其余 key 直通（`id` 天然透传）；testGroupManager 未传 `process-before-submit`；
- `types/qt/dataManager.d.ts`：`GetMockDataPageParams`/`BatchDeleteMockDataParams`/`GetTestGroupPageParams` 均无 `id`；
- outputManager「批量删除」复用 `searchForm.value` 发 `/mock_data/batch_delete`（index.vue）。

## 4. 改动清单

| #   | 位置                            | 改动                                                                                                    | 说明                                                            |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | `types/qt/dataManager.d.ts`     | `GetMockDataPageParams`/`BatchDeleteMockDataParams`/`GetTestGroupPageParams` 各 + `id?: string`         | 协议类型单源补字段，注释「记录 ID 精确匹配」                    |
| 2   | `outputManager/config.ts`       | `searchFormColumns` 首位插 `{ label: 'ID', key: 'id', inputType: 'input' }`                             | id 最强定位条件置首；`processBeforeSearchFormSubmit` 直通无需特判 |
| 3   | `outputManager/type.d.ts`       | `SearchForm` + `id?: string`                                                                            |                                                                 |
| 4   | `testGroupManager/config.ts`    | `searchFormColumns` 首位插同款 `{ label: 'ID', key: 'id', inputType: 'input' }`                         |                                                                 |
| 5   | `testGroupManager/type.d.ts`    | `SearchForm` + `id?: string`                                                                            |                                                                 |
| 6   | `mock-api-server` 仓            | 查询对象/where 分支/三 handler 映射/协议类型 + `id`（详见上游方案改动清单）                              | 同批发布                                                        |

## 5. 行为语义

| 场景                                    | 行为                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| id 输入                                 | 精确匹配（`= ?`）；空值被 `filterFormValue` 剔除，不参与过滤                          |
| id + 其他条件                           | AND 取交集，无特判                                                                    |
| id 属 MITMPROXY 行 + 默认 `type:'USER'` | 查不到，改「数据来源」下拉即可（同 `capture_session_id` 先例）                         |
| id 属 TEST_GROUP 组条目                 | outputManager 查不到（`api_types` 白名单隔离组条目），属预期                           |
| id + 批量删除                           | `searchForm.value` 直通 `/mock_data/batch_delete`——「筛出单行 → 删这一行」语义闭环     |
| 输入含首尾空格                          | 不处理，精确匹配失配返回空列表                                                        |

## 6. 不改动的部分

- 两个 `index.vue` 零代码改动：`activeFilterCount` 自动计入 id、重置按钮连带清空、折叠/自动收起/`fetchData(true)` 回首页全走既有路径；
- `SearchForm`/`BaseForm`/`useDataManagerApi`/桥接信封格式/`initSearchForm`（`type:'USER'` 默认值保留，id 与其 AND）；
- CopyFromBaseDialog、组详情页、静态资源页；`onCopy`（读 `searchForm.value.type`）不受影响。

## 7. 影响面

| 项       | 评估                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| 文件     | 本仓 5 个（`dataManager.d.ts` + 两视图 config/type 各一）；Qt 仓见上游方案（查询对象/where/三 handler/文档/测试）   |
| 协议兼容 | `id` 纯增量可选：新 web + 旧 Qt 参数被忽略（id 筛选静默不生效）、旧 web + 新 Qt 无感；仍按红线**同批发布**          |
| 批量删除 | **必须同批**：list 支持 id 而 batch_delete 不支持 → 按 id 筛出 1 条 → 批删只认其余宽条件误删多行                  |
| 布局     | outputManager 浮层 `max-height: 200px` 已滚动，10→11 项无压力；testGroupManager 2→3 项；labelCol 对「ID」均够宽   |
| 风险     | 低，声明式配置增项 + 参数透传；无 schema/信封改动                                                                  |

## 8. 验证

- `npm run lint:changed` / `npm run format:changed` 归零
- 真机链路（产物拷入 Qt 后）：
  1. outputManager：CopyIcon 复制行 id → 粘贴筛选 → 命中单行；切「数据来源」验证 AND 语义；
  2. id 筛出单行 → 批量删除 → 确认只删该行；
  3. testGroupManager：复制组 id → 筛选 → 命中单组；
  4. 空 id / 重置 → 计数徽标与列表行为回归不变。

## 9. 实施记录

| 日期       | 步骤     | 结果                                                                                                              | 备注                 |
| ---------- | -------- | ----------------------------------------------------------------------------------------------------------------- | -------------------- |
| 2026-12-09 | 全量实施 | `dataManager.d.ts` 三 Params +`id`；两视图 config 首位插「ID」input 项 + `type.d.ts` `SearchForm` +`id`，零 vue 改动 | lint:changed 0 error / format:changed 全过 |

## 10. 方案修正

| 日期 | 原方案 | 实际做法 | 原因 |
| ---- | ------ | -------- | ---- |
| ——   | ——     | ——       | ——   |
