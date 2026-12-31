# code 分实体格式校验：前端镜像 Qt 写入约束 + 范本引导

> 上游契约：`mock-api-server` 仓 `docs/plans/v0_1_7/capture/capture-code-format-changes.md`——`CODE_PATTERN` 拆 `EVENT_TYPE_CODE_PATTERN`/`ENTITY_CODE_PATTERN` 双正则收紧；本仓侧为表单层同纹镜像 + placeholder 范本引导，同批发布。

## 1. 变更动机

- 三实体 code 手填无章法（大小写/层级混存）；Qt 侧校验收紧后，前端缺内联拦截仍是「提交后被后端打回」体验；
- 分实体范本（event=domain.action 小写点分 / 实体=UPPER_SNAKE）靠 placeholder 引导，不入校验语义。

## 2. 变更内容

- 新增 `apps/configEdit/constants/index.ts`：`EVENT_TYPE_CODE_PATTERN`/`ENTITY_CODE_PATTERN`/`EVENT_TYPE_CODE_MESSAGE`/`ENTITY_CODE_MESSAGE` 单源（注释标 Qt 源位置）；
- `TypeFormModal/useFormColumns`：code `extraRules` 挂 `EVENT_TYPE_CODE_PATTERN`，placeholder→`如 session.login（domain.action 小写点分），注册后不可改`；
- `RuleFormModal`/`SinkFormModal useFormColumns`：code `extraRules` 挂 `ENTITY_CODE_PATTERN`，placeholder 换 `LOGIN_MATCH_RULE`/`DEVIN_ACP_INBOX` 范本；
- 三处 `extraRules` 均按 `!isEdit.value` 条件注入：antd 对 disabled 字段仍跑 `validateFields`，编辑态存量行若被自身老 code 拦截则无法保存任何字段，故仅新建生效。

## 3. 影响面

| 面       | 影响                                                                      |
| -------- | ------------------------------------------------------------------------- |
| 契约     | 零新增——镜像 Qt 既有约束前置到表单层；与 Qt 收紧同批                      |
| 行为     | 新建非法 code 输入即内联报错（原提交后才被拒）；编辑态不新增拦截          |
| 漂移风险 | 前后端正则两份手写——constants 注释标 `capture_db` 源位置，Qt 若收紧须同步 |

## 4. 验证

- `npm run lint:changed`（0 error）+ `format:changed` + `build`；
- 手测：三表单新建输入 `Session.Login`/`rule_demo`/空串内联报错；合法 code 正常提交；存量行编辑其他字段可保存。

## 5. 实施记录

| 日期       | commit | 内容                                                                                 |
| ---------- | ------ | ------------------------------------------------------------------------------------ |
| 2026-12-31 | `818a874` | `feat(configEdit)`：constants 单源 + 三表单 `extraRules`（新建态）+ placeholder 范本；eslint/prettier/build 全过 |

## 6. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
