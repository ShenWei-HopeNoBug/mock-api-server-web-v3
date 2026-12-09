# dataManager 抓包会话列展示与按会话筛选方案

> 状态：已实施
> 范围：本仓 `apps/dataManager/views/outputManager` + `types/qt/dataManager.d.ts`；上游 `mock-api-server` 仓桥接参数映射两行（同批发布，版本对齐无错位顾虑）
> 上游方案：`mock-api-server` 仓 `docs/plans/v0_1_6/capture/capture-micro-batch-plan.md`（`capture_session_id` 列/schema v7/查询过滤已全通）

## 1. 背景

抓包录制已落 `capture_session_id` 溯源列（`capture-YYYYMMDD-HHMMSS-xxxxxxxx` 形态），DB 查询与 `/mock_data/list` 响应已透传该字段，但 dataManager 表格不可见、不可筛——「哪些行是同一次抓包来的」在 UI 上仍不可读，主方案预埋的「按会话清理」能力也未兑现。

## 2. 目标

1. outputManager 表格新增「抓包会话」列展示 `capture_session_id`（可整串复制）；
2. 搜索表单新增「抓包会话」精确匹配筛选项；
3. 批量删除天然联动：筛选某会话 → 批量删除 = 「删除某次抓包的全部数据」UI 化。

非目标：DetailDialog 详情展示、静态资源页对称展示——后续需要再补。

## 3. 现状核查

- `ApiData`/`GetMockDataPageParams`/`BatchDeleteMockDataParams` 类型定义于 `types/qt/dataManager.d.ts`，行记录 `RowRecord = ApiData`；
- `tableColumns`/`searchFormColumns` 声明式驱动（`config.ts`），`bodyCell` 插槽分支渲染（`index.vue`）；
- `useDataManagerApi` 参数原样透传桥接，零改动；
- Qt 侧 `ApiQuery.capture_session_id` where 分支已在，仅 `_handle_get_mock_data_page`/`_handle_batch_delete_mock_data` 的 params→query dict 各缺 1 行映射。

## 4. 改动清单

| #   | 位置                                                        | 改动                                                                                                      | 说明                                                              |
| --- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1   | `types/qt/dataManager.d.ts`                                 | `ApiData` + `capture_session_id?: string`；`GetMockDataPageParams`/`BatchDeleteMockDataParams` + 同名字段 | 协议类型单源补字段，注释标明「仅 MITMPROXY 行有值、创建后不可变」 |
| 2   | `outputManager/config.ts`                                   | `tableColumns`「数据来源」后插「抓包会话」列（width 220）；`searchFormColumns` 尾部加 input 筛选项        | 会话串约 26 字符，220 刚好完整显示                                |
| 3   | `outputManager/type.d.ts`                                   | `SearchForm` + `capture_session_id?: string`                                                              | 筛选表单类型                                                      |
| 4   | `outputManager/index.vue`                                   | `bodyCell` 加 `capture_session_id` 分支：有值显示文本 + `CopyIcon`，空值显式「-」                         | 显式分支不赌 antd 空 slot 回退；复用 `.url-text` 样式零新增 CSS   |
| 5   | `mock-api-server` 仓 `qt_win/mitmproxy_data_edit_dialog.py` | 两个 handler 的 query dict 各 + `'capture_session_id': params.get('capture_session_id') or None`          | 与既有字段 `or None` 风格对齐；精确匹配语义由 DB where 分支承载   |

## 5. 行为语义

| 场景                                   | 行为                                                                |
| -------------------------------------- | ------------------------------------------------------------------- |
| 非抓包行（USER/MCP/TEST_GROUP/存量行） | `capture_session_id=''` → 显示「-」（区分"非抓包来源"与渲染异常）   |
| 会话筛选                               | 精确匹配（`= ?`）；空值不参与过滤                                   |
| 会话筛选 + 批量删除                    | 复用 `searchForm.value` 直通 batch_delete——先筛选核对再删的两步操作 |
| 编辑路径                               | 列只读、编辑表单不含该字段（与 DB 层 `update_api` 排除语义一致）    |

## 6. 不改动的部分

- schema/DB 层/抓包链路/`useDataManagerApi`/`SearchForm` 组件本体/协议信封格式——字段纯增量透传；
- 表格 `scroll.x=1200` 既有横向滚动消化新增列宽；
- DetailDialog / 静态资源页 / testGroupManager 各表不动。

## 7. 影响面

| 项       | 评估                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------- |
| 文件     | 本仓 4 个（d.ts + config + type + vue）；Qt 仓 1 个（2 行）+ plan 文档                          |
| 行为变化 | 新增一列 + 一个筛选项；会话串经 CopyIcon 复制→粘贴进筛选框形成闭环                              |
| 风险     | 低，纯展示层 + 参数透传；批量删除沿用既有确认弹窗与计数回执                                     |
| 验证     | `lint:changed`/`format:changed` 归零；真机：抓包 → 表格见会话串 → 筛选圈选 → 批量删除按会话清理 |

## 8. 实施记录

| 日期       | 步骤     | 结果                                                                                                                                                                                                           | 备注                                                       |
| ---------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 2026-12-09 | 全量实施 | 本仓 4 文件（dataManager.d.ts 3 处字段 + config.ts 列/筛选项 + type.d.ts SearchForm + index.vue bodyCell 分支）；Qt 仓两行 query 映射 + 两个 Params TypedDict 字段；lint:changed 0 error / format:changed 全过 | 批量删除按会话清理经 searchForm.value 直通联动，无额外代码 |

## 9. 方案修正

| 日期 | 原方案 | 实际做法 | 原因 |
| ---- | ------ | -------- | ---- |
| ——   | ——     | ——       | ——   |
