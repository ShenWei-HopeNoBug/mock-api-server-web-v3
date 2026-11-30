# 组详情「新增接口」入口

> test-group-web-plan 的增量变更：组详情页新增「新增接口」入口，复用 `UserApiEditorDialog` 新增模式手工创建组内 api 条目。上游桥契约方案见 `mock-api-server` 仓 `test-group-create-api-changes.md`（`/test_group/create_api`）。

## 1. 变更动机

组详情页录入仅「从已有接口拷入」一条路径（依赖 base 已存在接口），无法凭空手写组内条目。本期补手工新增入口，录入与拷入同构的 `TEST_GROUP` 条目。

## 2. 变更内容

### 2.1 契约消费

新增 `/test_group/create_api`：`group_id`（必填）+ 接口字段可选，type 由后端固定 `TEST_GROUP`，`enabled` 缺省启用；返回 `{ id }`。组不存在/参数非法由后端错误码兜底。

### 2.2 类型与 hook

- `types/qt/dataManager.d.ts`：+`AddTestGroupApiParams`（`group_id` + `url`/`method`/`request_content_type`/`params`/`response`/`timeout`/`enabled` 可选）；
- `hooks/useDataManagerApi.ts`：+`addTestGroupApi`（内部命名对齐 `addMockData`/`addVariant` 的 add 动词约定），`/test_group/*` 区段追加并导出。

### 2.3 `detail/index.vue`

- header 右侧「从已有接口拷入」左侧加「新增接口」按钮；
- `onAdd`：`curRow = {}` 后 `userApiEditorDialogRef.show({ isEdit: false, recordType: 'TEST_GROUP' })`；
- `onUserApiEditorSubmit` 按 `payload.isEdit` 分支：`isEdit` → 原 `editMockData` 不变；否则 → `addTestGroupApi({ ...form, group_id: groupId })`，成功提示 + 关弹窗 + `fetchDetail()`（详情 items 已倒序，新条目落序号 1，与「同条件序号最小者生效」tooltip 表述自洽）。

### 2.4 `UserApiEditorDialog` 零改动

`isEdit:false` 新增模式现成：标题自动「新增 Mock 接口」、`getDefaultFormValues` 默认值、`processBeforeSubmit`（type 不提交、JSON 归一、GET 参数展开）全兼容；「数据来源」disabled select 显示 `TEST_GROUP` 原值。

**注意：`API_TYPE_ENUM` 不补 TEST_GROUP 项**——它是 base 筛选枚举，加了会漏进 outputManager 的 type 筛选。

## 3. 影响面

- 改动文件：`types/qt/dataManager.d.ts`、`hooks/useDataManagerApi.ts`、`detail/index.vue` 三处；`UserApiEditorDialog`、枚举、其余视图/弹窗零改动；
- 桥契约纯增量；`/mock_data/create` 收紧（Qt 侧同批）对本仓无感知；
- 新条目默认启用但需重启 mock 服务生效（tooltip 已有提示）；变体走现有「响应变体」入口。

## 4. 实施记录

| 日期       | 步骤                                                                   | 结果                                                                | 备注   |
| ---------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| 2026-11-30 | `dataManager.d.ts` +`AddTestGroupApiParams`；hook +`addTestGroupApi`   | `lint:changed` 0 error；`format:changed` 全过；`npm run build` 通过 | 未提交 |
| 2026-11-30 | `detail/index.vue` 加「新增接口」按钮 + `onAdd` + submit `isEdit` 分支 | 同上                                                                | 未提交 |

## 方案修正

无。
