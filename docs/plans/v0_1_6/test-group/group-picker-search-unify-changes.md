# GroupPickerDialog 对齐主表：全宽 + ID 筛选/列 + 折叠浮层

> 状态：已实施
> 范围：`apps/dataManager`（新增 testGroup 共享搜索配置 + testGroupManager re-export + GroupPickerDialog 改造）；Qt 侧零改动（`/test_group/page` 的 `id` 参数已随 id-query-filter 变更端到端发布）
> 关联：[copy-dialog-search-unify-changes](copy-dialog-search-unify-changes.md)（同范式前置）；[id-query-filter-plan](../data-manager/id-query-filter-plan.md)（协议侧 id 字段来源）

## 1. 变更动机

「拷入测试组」弹窗（outputManager 行内「拷入测试组」→ GroupPickerDialog）现状：宽 960、搜索区 2 字段（组名称/启用状态）常显、表格无 ID 列。主表已演进为 ID 精确筛选 + 徽标折叠浮层，拷入弹窗（CopyFromBaseDialog）亦已完成同范式改造；本弹窗做同构对齐。

## 2. 目标

1. 弹窗宽度 `960` → `calc(100vw - 48px)`（与 CopyFromBaseDialog 一致）；
2. 弹窗筛选项与组主表**单源一致**（ID/组名称/启用状态）；
3. 搜索区折叠浮层复刻主表：徽标筛选按钮 + 默认收起 + 「查询后自动收起」+ 浮层覆盖表格；
4. 表格新增 ID 列（CopyIcon 复制）。

非目标：弹窗 `init-form-values` 保持 `{}`（与主表 `initSearchForm` 同值，无差异点）；Qt 侧与协议。

## 3. 现状核查

- 弹窗 `destroy-on-close`，ref 跨开关存活——`show()` 手动重置必须；
- 组主表 `searchFormColumns` 恰为 {ID/组名称/启用状态} 三字段、`searchFormFormProps` labelCol 80px、`initSearchForm={}`——弹窗筛选面与主表完全相同，沿用 mockDataSearch 共享单源范式；
- `GetTestGroupPageParams` = `{id?, name?, enabled?, page_num?, page_size?}`，剔分页字段即弹窗 SearchForm 完整面；
- `getDataSource` 原样透传 `searchForm.value`，新字段自动随行；选中行存 `selectedRow` ref（radio），跨筛选保留天然成立；
- 加 ID 列（220）后列宽合计 980，全宽弹窗视口收窄时仍需 `scroll.x` 兜底。

## 4. 变更内容

### 4.1 共享单源与类型

| #   | 文件                                                     | 改动                                                                                                                                                                  | 说明                                                            |
| --- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | `apps/dataManager/config/testGroupSearch.ts`（**新增**） | 平移 testGroupManager 搜索配置导出 `testGroupSearchFormColumns`（ID/组名称/启用状态）、`initTestGroupSearchForm`（`{}`）、`testGroupSearchFormProps`（labelCol 80px） | 与 `mockDataSearch.ts` 同构同目录；无时间区间故无 processBefore |
| 2   | `testGroupManager/config.ts`                             | 删本地 `searchFormColumns`/`initSearchForm`/`searchFormFormProps` 三定义，改 re-export 同名透出                                                                       | `index.vue` 导入零改动；表格/分页/高度常量不动                  |
| 3   | `GroupPickerDialog/type.d.ts`                            | `SearchForm` → `Omit<DataManagerType.GetTestGroupPageParams, 'page_num' \| 'page_size'>`                                                                              | 与 `CopySearchForm` 同写法，协议剔分页字段即筛选面              |

### 4.2 弹窗结构改造（`GroupPickerDialog/index.vue`）

**模板**：

- `:width="960"` → `:width="'calc(100vw - 48px)'"`；
- `.search-bar` 块 → `.search-anchor`（relative 锚点）→ `.collapse-row`（右对齐「筛选 (N)」徽标按钮）→ `v-show` `.search-area`（absolute 浮层：`search-options` 勾选 + SearchForm）；
- `pickerTableColumns` 首位插 `{ title: 'ID', dataIndex: 'id', key: 'id', width: 220 }`（镜像主表列宽）；
- `#bodyCell` 补 `id` 分支：`url-text` + `CopyIcon :tooltip` + 空 `-`；
- `:scroll="{ y: tableHeight }"` → `{ x: 980, y: tableHeight }`。

**SearchForm 接线**：

```html
<SearchForm
  :columns="testGroupSearchFormColumns"
  :form-item-col="searchFormItemColRef"
  :form-props="testGroupSearchFormProps"
  :loading="listLoading"
  @submit="onSearchSubmit"
/>
```

`init-form-values` 不传（`{}`，与主表同值）；3 字段无 processBefore。

**脚本**：删本地 `searchFormColumns` 及 `ENABLED_ENUM`/`FormType` 引入；引入共享配置 + `useSearchFormResize` + `FilterOutlined`/`DownOutlined`/`CopyIcon`；+`searchCollapsed`/`autoCollapseAfterSearch`/`activeFilterCount` 三状态；`show()` 补折叠态重置；`onSearchSubmit` 补自动收起门控。

**样式**：镜像 `.search-anchor`/`collapse-row`/`filter-toggle`/`search-area`/`search-options`/`form-wrapper` 200px 滚动块 + `.url-text`。

## 5. 行为语义

| 场景     | 行为                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 打开弹窗 | 全宽 modal；`show()` 重置折叠态/`searchForm={}`/`selectedRow=null`/`copyVariants=true`；默认收起、筛选按钮无计数、首屏全量组列表 |
| 展开筛选 | 浮层覆盖表格上沿，箭头转 180°；3 字段按窗口宽 2/3/4 列排布，超出 `form-wrapper` 200px 内部滚动                                   |
| ID 查询  | `id` 精确匹配（`g.id = ?`，协议已支持）→ 勾选自动收起 → 回首页；徽标计数 = 非空提交态字段数                                      |
| ID 列    | `url-text` + CopyIcon 复制；空值 `-`                                                                                             |
| 选中行   | `selectedRow` ref 持有整行，跨筛选/翻页保留（现状不变）                                                                          |
| 浮层边界 | 被 `.container` `overflow:hidden` 裁在弹窗体内                                                                                   |

## 6. 不改动的部分

- 单选 radio/勾选变体/footer/空态跳转/outputManager 调用侧（`submit` payload 不变）；
- testGroupManager 页面行为零变化（re-export 等价透出）；
- `useDataManagerApi`、协议、Qt 侧全部；
- CopyFromBaseDialog。

## 7. 影响面

| 项       | 评估                                                                      |
| -------- | ------------------------------------------------------------------------- |
| 文件     | 4 个（1 新增 + config re-export + 弹窗 vue + type.d.ts）；Qt 零改动       |
| 行为变化 | 弹窗 960→全宽；2→3 筛选项 + 常显→默认收起浮层；+ID 列；窄窗口出现横向滚动 |
| 兼容性   | `id` 已是 `/test_group/page` 协议现状，纯前端增量                         |
| 风险     | 低：折叠结构/样式为 CopyFromBaseDialog 同款照搬，共享配置平移不改值       |

## 8. 验证

`lint:changed`/`format:changed` 归零；手测：

1. 开弹窗：全宽、默认收起、筛选按钮无计数、全量组列表；
2. 展开浮层 → ID 粘贴查询 → 命中单组 + 自动收起 + 徽标 (1)；
3. 取消「查询后自动收起」→ 提交不收起；重置清空刷新；
4. ID 列 CopyIcon 复制成功；`enabled/name` 组合筛选 AND 正常；
5. testGroupManager 回归：筛选/徽标/自动收起不变；
6. 窗口收窄 → 表格横向滚动正常。

## 9. 实施记录

| 日期       | 步骤                                                                                           | 结果 | 备注                                             |
| ---------- | ---------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------ |
| 2026-12-09 | 新建 `apps/dataManager/config/testGroupSearch.ts` 共享搜索配置（ID/组名称/启用状态，原值平移） | 完成 | 方案 §4.1 项 1                                   |
| 2026-12-09 | `testGroupManager/config.ts` 删本地 3 定义改 re-export 同名透出                                | 完成 | `index.vue` 导入零改动，页面行为不变             |
| 2026-12-09 | `GroupPickerDialog/index.vue` 全宽 + 折叠浮层 + ID 列/筛选改造                                 | 完成 | 方案 §4.2；`scroll.x=980`；`show()` 补折叠态重置 |
| 2026-12-09 | `GroupPickerDialog/type.d.ts` `SearchForm` 改 `Omit` 别名                                      | 完成 | 协议字段即筛选面                                 |
| 2026-12-09 | `lint:changed` 0 error（1 warning 为平移代码存量 `any`）+ `format:changed` 全过                | 通过 | 手测项待真机验证                                 |

## 10. 方案修正

（预留：偏离正文的修正以增量章节追加。）
