# 规则表单 response_status 收窄 int[]（空 = 任意）

> 前置方案：[capture-config-web-plan](capture-config-web-plan.md)（`/capture` 路由组）、[rule-form-baseform-changes](rule-form-baseform-changes.md)
> 上游契约：`trigger.response_status` 由 `int | int[]` 收窄为 `int[]`（缺省/空 = 任意）——Qt 侧 `capture-rule-status-list-changes`，**同批发布**（写校验拒标量，旧前端发标量会被拒）
> 状态：已实施（2026-12-28，web 工作区，待提交）
> 范围定位：web 仓 `apps/configEdit/views/captureRule/` + `types/qt/captureConfig.d.ts`

## 1. 目标与决策汇总

「任意」语义端到端统一为 `[]` 单形态：存储 `'[]'` ⇄ 桥传输 `[]` ⇄ 表单提交 `[]`。表单侧删除「单值退化标量 int」的归一化分支，恒发数组；显示 helper 同步去标量兼容。

| 决策点            | 结论                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `normalizeStatus` | `(tags ?? []).map(Number)` 恒 `number[]`；空 tags → `[]`（合法「任意」，不再转 `undefined`）                                       |
| 启停 toggle       | `onToggleEnabled` 不动——整行回传 `response_status: []` 在收窄后合法过校验                                                          |
| 显示/回填         | `statusList` → `record.trigger?.response_status ?? []`；`statusToTags` → `(status ?? []).map(String)`，去 `Array.isArray` 标量分支 |
| 桥类型            | `RuleTrigger.response_status?: number                                                                                              | number[]`→`number[]`（`captureConfig.d.ts`）；`type.d.ts` 注释同步 |
| 表单校验          | `statusValidator` 不动（空数组放行=非必填，元素 100–599 整数）                                                                     |

## 2. 变更内容

- `components/RuleFormModal/index.vue`：`normalizeStatus` 收窄 `string[] → number[]`。
- `captureRule/index.vue`：`statusList`/`statusToTags` 两个 helper 收窄。
- `types/qt/captureConfig.d.ts`：`response_status?: number[]`。
- `apps/configEdit/views/captureRule/type.d.ts`：`RuleForm.response_status` 注释「归一为 int/int[]」→「int[]」。

## 3. 影响面

| 文件                          | 改动                                |
| ----------------------------- | ----------------------------------- |
| `RuleFormModal/index.vue`     | `normalizeStatus` 简化（-6 行分支） |
| `captureRule/index.vue`       | 两 helper 收窄（-4 行分支）         |
| `types/qt/captureConfig.d.ts` | 类型收窄 1 行                       |
| `type.d.ts`                   | 注释 1 行                           |
| `docs/plans/README.md`        | capture 表 +1 行登记                |

**行为变化**：表单「单状态码」提交由标量 `200` 变 `[200]`（契约要求）；「不填」由 `undefined`（键缺失）变 `[]`——后端两种均认「任意」，存储恒 `'[]'`。

**兼容性**：依赖 Qt 侧同批——新表单发 `[]`/数组对旧后端（`[]` 拒写）会报错，旧表单发标量对新后端（标量拒写）也会报错，两产物不可混发。

## 4. 实施步骤

1. `refactor(configEdit)`：`normalizeStatus`/`statusList`/`statusToTags` 收窄 int[]；
2. `docs`：本方案归档 + README 登记。

## 5. 验证

- `npm run lint:changed` / `npm run format:changed`；
- 手测（依赖 Qt 同批）：「任意」规则启用/禁用无报错、编辑回填显示「任意」、单状态码提交存 `[200]`、试匹配命中。

## 6. 实施记录

| 日期       | commit             | 内容                                                                                                                                                 |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-28 | `21d74d8` | `refactor(configEdit)`：`response_status` 恒发 `number[]`（`normalizeStatus` 去标量退化分支）+ 显示/回填 helper 去标量兼容 + 桥类型收窄；README 登记 |

## 7. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
