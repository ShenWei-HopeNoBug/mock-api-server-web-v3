# CopyFromBaseDialog 筛选项与展开收起对齐 outputManager

> 状态：已实施
> 范围：`apps/dataManager`（新增共享搜索配置 + outputManager re-export + CopyFromBaseDialog 改造 + type.d.ts）；Qt 侧零改动（`GetMockDataPageParams` 已含全部筛选字段，`id` 增量参数随本改造直接受益）

## 1. 变更动机

拷入弹窗搜索区现状：3 个字段（请求Url/请求类型/数据来源）常驻不折叠、`form-item-col=8` 写死、`CopySearchForm` 仅 3 字段；主表已演进为 11 字段 + 徽标折叠浮层。两侧筛选面不一致，弹窗定位能力落后于主表（尤其主表刚补的「ID 精确查询」无法受益到弹窗）。

## 2. 目标

1. 弹窗筛选项与主表**单源一致**（11 项：ID/数据来源/请求Url/请求类型/Content-Type/启用状态/请求参数/响应数据/操作人/抓包会话/创建时间）；
2. 弹窗筛选区展开收起逻辑与主表一致：筛选徽标按钮 + 默认收起 + 「查询后自动收起」勾选 + 浮层覆盖表格上沿。

非目标：GroupPickerDialog（2 字段组搜索，不在范围）；`pickerTableColumns` 手动同步现状；Qt 侧与协议；弹窗 `init-form-values` 保持 `{}`（打开无初始筛选，不引入主表 `type:'USER'` 默认）。

## 3. 变更内容

### 3.1 共享单源（方案 A，已定）

| # | 文件 | 改动 | 说明 |
|---|---|---|---|
| 1 | `apps/dataManager/config/mockDataSearch.ts`（**新增**） | 从 `outputManager/config.ts` 平移 4 个搜索配置，`mockData` 前缀导出：`mockDataSearchFormColumns`/`initMockDataSearchForm`/`processBeforeMockDataSearchSubmit`/`mockDataSearchFormProps` | 新建 config 目录，与 `enum/`、`hooks/` 同级同构；一致性结构保证，后续加字段两页自动同步 |
| 2 | `outputManager/config.ts` | 删本地 4 定义，改 `export { mockDataSearchFormColumns as searchFormColumns, initMockDataSearchForm as initSearchForm, processBeforeMockDataSearchSubmit as processBeforeSearchFormSubmit, mockDataSearchFormProps as searchFormFormProps } from '@apps/dataManager/config/mockDataSearch'` | re-export 同名透出，`index.vue` 导入零改动；表格/分页/高度常量不动 |
| 3 | `testGroupManager/type.d.ts` | `CopySearchForm` 改为 `Omit<DataManagerType.GetMockDataPageParams, 'page_num' \| 'page_size'>` | 自维护别名，协议字段即筛选面，零漂移 |

### 3.2 弹窗结构改造（`CopyFromBaseDialog/index.vue`）

**模板**：`.search-bar` 块替换为复刻主表的折叠结构——

```
.search-anchor（position:relative 锚点）
├─ .collapse-row        右对齐「筛选 (N)」徽标按钮（FilterOutlined + DownOutlined 旋转）
└─ .search-area (v-show) absolute top:100% 浮层，覆盖 .content 上沿
   ├─ .search-options   「查询后自动收起」勾选
   └─ SearchForm        全量 props 接线
```

**SearchForm 接线**：

```html
<SearchForm
  :columns="mockDataSearchFormColumns"
  :process-before-submit="processBeforeMockDataSearchSubmit"
  :form-item-col="searchFormItemColRef"
  :form-props="mockDataSearchFormProps"
  :loading="listLoading"
  @submit="onSearchSubmit"
/>
```

`init-form-values` 不传（默认 `{}`，弹窗打开无初始筛选）。

**脚本**：删本地 `searchFormColumns` 及 `API_TYPE_ENUM`/`METHOD_ENUM`/`FormType` 引入；引入共享配置 + `useSearchFormResize` + `FilterOutlined`/`DownOutlined`；+`searchCollapsed`/`autoCollapseAfterSearch`/`activeFilterCount` 三状态。

**样式**：镜像主表 `collapse-row`/`filter-toggle`/`search-area`/`search-options`/`:deep(.search-form) .form-wrapper` 200px 滚动块。

## 4. 行为语义

| 场景 | 行为 |
|---|---|
| 打开弹窗 | `show()` 重置 `searchCollapsed=true`/`autoCollapseAfterSearch=true`/`searchForm={}`/`selectedRowKeys=[]`（`destroy-on-close` 只销 modal 内容 DOM，组件 ref 跨开关存活，手动重置必须）；默认收起、筛选按钮无计数、表格即出全量 base 行 |
| 展开筛选 | 浮层覆盖 `.content` 上沿，箭头转 180°；11 字段按窗口宽度 2/3/4 列排布，超出 `form-wrapper` 200px 内部滚动 |
| 查询/重置 | 提交记录 `searchForm` → 勾选自动收起则收起 → `getDataSource(1, pageSize)` 回首页；`create_time_range` 经共享 process 拆 `create_start_time`/`create_end_time` |
| 徽标计数 | `activeFilterCount` 同算法（非空值计数，提交态口径） |
| 浮层边界 | absolute 于 `.search-anchor`，被 `.container` `overflow:hidden` 裁在弹窗体内；展开不挤压表格、收起无跳动 |
| 选中行 | `preserveSelectedRowKeys` 跨页/跨筛选累计保留，现状不动 |

## 5. 不改动的部分

- outputManager 页面行为零变化（re-export 同名透出，index.vue 不动导入）；
- 弹窗表格列/勾选/内置分页/footer 拷入链路/DetailDialog 内嵌；
- `useDataManagerApi`、协议其余接口、Qt 侧全部；
- GroupPickerDialog。

## 6. 影响面

| 项 | 评估 |
|---|---|
| 文件 | 4 个（1 新增 + config re-export + 弹窗 vue + type.d.ts） |
| 行为变化 | 弹窗 3→11 筛选项；常显 → 默认收起浮层；打开无初始筛选（与主表 `type:'USER'` 差异点已确认保留） |
| 兼容性 | `GetMockDataPageParams` 全字段已是协议现状——纯前端改造，无需等 Qt 版本 |
| 风险 | 低。折叠结构/样式照搬主表现存模式；共享配置平移不改值 |

## 7. 验证

`lint:changed`/`format:changed` 归零；手测：

1. 开弹窗：筛选按钮无计数、默认收起、表格即出全量 base 行；
2. 展开浮层盖表格上沿 → ID/url/时间区间等查询 → 自动收起 + 徽标计数正确；
3. 取消「查询后自动收起」→ 提交不收起；
4. 重置清空刷新；跨页勾选累计保留；
5. outputManager 回归：筛选行为/徽标/自动收起不变（re-export 等价性）。

## 8. 实施记录

| 日期 | 步骤 | 结果 | 备注 |
| ---- | ---- | ---- | ---- |
| 2026-12-09 | 新建 `apps/dataManager/config/mockDataSearch.ts` 共享搜索配置（11 项含 ID，原值平移不改） | 完成 | 方案 §3.1 项 1 |
| 2026-12-09 | `outputManager/config.ts` 删本地 4 定义改 re-export 同名透出 | 完成 | `index.vue` 导入零改动，页面行为不变 |
| 2026-12-09 | `CopyFromBaseDialog/index.vue` 模板/脚本/样式复刻主表折叠浮层（`init-form-values` 不传保持 `{}`） | 完成 | 方案 §3.2；`show()` 内补折叠态手动重置 |
| 2026-12-09 | `testGroupManager/type.d.ts` `CopySearchForm` 改 `Omit` 别名 | 完成 | 协议字段即筛选面 |
| 2026-12-09 | `lint:changed` 0 error（4 warning 为平移代码存量 `any`）+ `format:changed` 全过 | 通过 | 手测项待真机验证 |

## 9. 方案修正

（预留：偏离正文的修正以增量章节追加。）
