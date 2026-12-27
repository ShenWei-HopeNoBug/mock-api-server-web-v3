# RuleFormModal → BaseForm 迁移 + enabled 操作列化方案

> 前置方案：[capture-config-web-plan](capture-config-web-plan.md)（`/capture` 路由组三 tab）
> 上游契约：`mock-api-server` 仓 `docs/plans/v0_1_7/capture/`（本方案含 Qt 侧 `upsert_rule` enabled 缺省语义变更，须同批发布）
> 状态：已实施（2026-12-27，Qt `4ac0fab` / web `680e407`）
> 范围定位：web 仓 `apps/configEdit/views/captureRule/` + `src/components/form/`；Qt 仓 `lib/db/capture_db.py`

## 1. 目标与决策汇总

RuleFormModal 自手写 `a-form` 迁到 `BaseForm` 声明式体系（对齐 `UserApiEditorDialog` 惯例），`enabled` 字段出表单改表格操作列启停。

| 决策点 | 结论 |
|---|---|
| 表单体系 | `a-modal` 壳 + `BaseForm` + `useFormColumns`（不用 `ModalForm`——需自定义 ok/cancel） |
| `a-divider` 三段分组 | 删除 |
| dirty check | 删除（cancel/gotoRegister confirm、`Modal.useModal`、snapshot/isDirty 全撤） |
| `method` | checkbox-group → `select mode:'multiple'`（原生配置，不选=任意语义不变） |
| `event_type` | `select` 单选（`CaptureRule.event.type` 契约单值不动 schema） |
| `sinks` | `select mode:'multiple'`（同现状） |
| 注册入口 | 从下拉 `notFoundContent` 移出 → BaseForm 新增 `after` 插槽，表单项底部渲染、空态显示 |
| `enabled` | 出表单（9 字段全原生配置、零 `#input` slot）；表格 `enabled` 列 switch→纯文本；操作列加 `a-popconfirm` 启停按钮（outputManager 同款） |
| `enabled` 服务端语义 | **SQL 原生「缺省=不更新」**：INSERT `COALESCE(?,0)` 默认 `false`，UPDATE `COALESCE(?,capture_rule.enabled)` 保留旧值——仅 enabled 享 PATCH 语义，其余字段维持整行覆盖（清空靠显式空值，不破坏） |
| 待定项 | sink 表格 inline switch / Sink·Type 两表单 dirty check——本期不动 |

## 2. Qt 仓：`upsert_rule` enabled 缺省语义

`lib/db/capture_db.py` 现状：`1 if rule.get('enabled', True) else 0`（缺省→True，编辑不带会误启用）。

改为「缺省=不更新」单语句表达：

```python
enabled = rule.get('enabled')
enabled_int = None if enabled is None else (1 if enabled else 0)
```

```sql
VALUES (?, ?, COALESCE(?, 0), ...)                     -- 传了采用，没传→INSERT 默认 false
ON CONFLICT(code) DO UPDATE SET
  enabled = COALESCE(?, capture_rule.enabled),          -- 没传→保留旧值（不更新该字段）
  ...
```

- UPDATE 判 **bind 参数**而非 `excluded`（VALUES 侧 COALESCE 后 `excluded.enabled` 恒有值）；
- `enabled_int` 同值绑两处（VALUES/SET 各一）；显式 `enabled=None` 等同缺省，无害；
- 语义边界：仅 `enabled` 享 PATCH 语义（表单不管、行操作管），其余字段维持整行覆盖——调用方清空字段靠显式空值而非缺省；
- 行为变化：新建规则**默认停用**（对齐 `CopyFromBaseDialog` 默认禁用惯例），编辑不再触碰 enabled；
- `rule_sink` 整组重建、其余 `excluded.*` 覆盖逻辑不变；`get_rule` 读面 `enabled` 恒有值。

**测试**（`tests/**/test_capture_db.py`）：现有 upsert 断言调整 + 新增——①不带 `enabled` INSERT→`False`；②不带 `enabled` UPDATE→保留原值；③显式传→采用。

## 3. web 仓：BaseForm 增强（additive）

| 文件 | 改动 |
|---|---|
| `src/components/form/types/index.d.ts` | `FormItemOptions` +`after?: boolean`（与 `slot?: boolean` 对称） |
| `src/components/form/BaseForm/index.vue` | `a-form-item` 内 input/slot 渲染后 +`<slot v-if="item.after" name="after" :form="formState" :options="item" :columns="columns"/>` |
| `src/components/form/ModalForm/index.vue` | `#after` 透传（骨架插槽对称，本功能不依赖） |

## 4. web 仓：RuleFormModal 重构

### 4.1 `useFormColumns.ts`（新）

`useFormColumns(isEdit)` → `formColumns` computed（`UserApiEditorDialog/useFormColumns` 惯例）。`buildOptions` 保底逻辑保留、入参改 `initFormValues` 快照（编辑态 pinned 项在打开时已确定；columns computed 拿不到 BaseForm 内部 formState）。

### 4.2 字段映射（9 字段全原生）

| key | inputType | 要点 |
|---|---|---|
| code | input | `required`；`inputProps.disabled=isEdit`、`maxlength:100` |
| name | input | `required`；`maxlength:100` |
| method | select | `inputProps:{mode:'multiple',options:methodOptions}`；不选=任意 |
| url_pattern | input | `required` |
| response_status | select | `inputProps:{mode:'tags',tokenSeparators,options}`；`required:true`+`rules:[{validator}]`（空数组放行=非必填+格式校验——`required:false` 时 BaseForm 忽略 rules） |
| event_type | select | `required:true`、`after:true`；`optionFilterProp:'label'` |
| description | textarea | `inputProps:{rows:2,maxlength:500}` |
| sinks | select | `mode:'multiple'`、`after:true` |
| cooldown_seconds | inputNumber | `inputProps:{min:0,step:10,style}` |

内置 required 文案（`请输入{label}`/`请选择{label}`）与现有 message 一致。

### 4.3 模板/脚本

- `a-modal` 壳保留（`@ok=triggerSubmit`→`baseFormRef.submit()`、`@cancel=close`、`:confirm-loading="loading"`、`v-if="visible"`+`destroy-on-close`）；
- `formProps = { labelCol: { style: { width: '110px' } } }`，`formItemCol=24`；
- `#after="scoped"`：key ∈ {event_type, sinks} 且 `options` 空 → 「暂无可用 X，请先注册 → 前往注册」link（emit `gotoRegister`）；
- 删：`formState`/`formRef`/`initSnapshot`/`isDirty`/`formRules`/`Modal.useModal`+`contextHolder`/cancel confirm/gotoRegister confirm/`enabled` 全部痕迹；
- `processBeforeSubmit`/`onSubmit` 装配 `rule` 三层结构（**不含 `enabled` 键**）；`normalizeStatus` + url_pattern JS 软提示保留；
- `onGotoRegister` = `close()` + emit；
- emit/`show({isEdit,formData})` 契约不变 → 父视图 `index.vue` 调用面零改动。

## 5. web 仓：表格侧（`captureRule/index.vue` + `config.ts`）

- `enabled` 列：switch 模板 → `{{ record.enabled ? '启用' : '禁用' }}` 纯文本（outputManager 同款）；
- 操作列「编辑」前插 `<a-popconfirm :title="record.enabled?'确认禁用？':'确认启用？'" @confirm="onToggleEnabled(record)">` 包 `<a-button type="link">禁用/启用</a-button>`；
- `togglingCode` 删；`onToggleEnabled` 简化（无行级 loading，popconfirm 单次确认）；操作列宽 +~40px；
- `init.enabled` 默认值填充、`enabled` 相关注释清理。

## 6. 影响面

| 仓 | 文件 | 改动 |
|---|---|---|
| Qt | `lib/db/capture_db.py` | `upsert_rule` enabled COALESCE 两处 bind |
| Qt | `tests/**/test_capture_db.py` | 断言调整 + 3 新 case |
| Qt | `docs/plans/v0_1_7/capture/capture-config-db-plan.md` | §方案修正 +enabled 缺省语义 |
| web | `form/types/index.d.ts`、`BaseForm`、`ModalForm` | +after 插槽（additive 零回归） |
| web | `RuleFormModal/index.vue` + `useFormColumns.ts`(新) | 重构 ~378→~230 行 |
| web | `captureRule/index.vue`、`config.ts`、`captureConfig.d.ts` | 列/操作/`enabled?:` 可选标注 |
| web | `capture-config-web-plan.md` §11 | +方案修正条目 |

**行为变化清单**：新建规则默认停用（手动启用）；编辑不碰 enabled；关窗/跳转无丢弃确认；分组分隔线消失；method 改下拉多选；注册入口移表单项底部。

## 7. 实施步骤

1. `refactor(catch)`：`upsert_rule` enabled 语义 + 测试（pytest+ruff 绿）；
2. `refactor(configEdit)`：BaseForm after 插槽 → `useFormColumns` + index.vue 重构 → 表格列/操作 → eslint+prettier+build；
3. `docs`：两仓方案修正回填（web §11 / Qt db-plan）。

## 8. 验证

- web：eslint 0 error / prettier clean / `npm run build`；
- Qt：pytest 全量 + ruff；
- 手测：新建→默认停用行、表格点启用生效、**编辑已启用规则保存后仍启用**（服务端保留验证）、空态注册链接、状态码 tags 校验、method 多选不选=任意。

## 9. 实施记录

| 日期 | commit | 内容 |
|---|---|---|
| 2026-12-27 | Qt `4ac0fab` | `refactor(catch)`：`upsert_rule` enabled `COALESCE(?,0)`+`COALESCE(?,capture_rule.enabled)` 缺省语义；`test_capture_db` +3 case（缺省 INSERT→False / UPDATE→保留 / 显式→采用）；`db-plan` §16-4、`ui-plan` §13 方案修正同 commit 顺带 |
| 2026-12-27 | web `680e407` | `refactor(configEdit)`：BaseForm `after` 插槽（types/BaseForm/ModalForm 三处 additive）；`useFormColumns.ts` 新增 + `RuleFormModal` 重构（9 字段纯配置、零 `#input` slot、dirty/divider/useModal 全撤）；表格 enabled 列纯文本 + 操作列 popconfirm 启停（操作列宽 180→230）；`type.d.ts`/`captureConfig.d.ts` 同步；web-plan §11 +1 条 |
| 2026-12-27 | 验证 | Qt pytest 全量 EXIT=0、ruff 归零；web eslint 0 error / prettier clean / `npm run build` ✓；实机手测项见 §8 |

## 10. 方案修正

（无——本方案即修正记录本体）
