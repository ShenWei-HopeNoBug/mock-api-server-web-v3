# TypeFormModal / SinkFormModal → BaseForm 迁移 + sink enabled 操作列化方案

> 前置方案：[capture-config-web-plan](capture-config-web-plan.md)（`/capture` 路由组三 tab）；同款迁移见 [rule-form-baseform-changes](rule-form-baseform-changes.md)、[test-match-baseform-changes](test-match-baseform-changes.md)
> 上游契约：`mock-api-server` 仓 `lib/db/capture_db.py`（本方案含 Qt 侧 `upsert_sink`/`upsert_event_type` enabled 缺省语义变更 + 桥处理器透传修正，须同批发布）
> 状态：已实施（2026-12-27，Qt `dcabef9` / web `60c84e3`）
> 范围定位：web 仓 `apps/configEdit/views/captureEventType/` + `apps/configEdit/views/captureSink/`；Qt 仓 `lib/db/capture_db.py` / `qt_win/capture_config_edit_dialog.py` / `tests`

## 1. 目标与决策汇总

capture 三实体表单弹窗全部收编 BaseForm 声明式体系；sink `enabled` 出表单改表格操作列启停（对齐 rule）；顺带统一三实体 DAO 的 `enabled` 缺省语义——`get('enabled', True)` 兜底方向全清。

| 决策点             | 结论                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 表单体系           | `a-modal` 壳 + `BaseForm` + 各自 `useFormColumns.ts`（不用 `ModalForm`——footer/ok 语义自定义，同 rule 决策）                           |
| dirty check        | 两弹窗全撤（`initSnapshot`/`isEqual`/`onCancel` confirm/`Modal.useModal`/`contextHolder`）                                             |
| TypeFormModal      | 3 字段全原生（code 编辑态 disabled）；emit 契约不变 → 父视图零改动                                                                     |
| SinkFormModal      | 8→7 字段：`workdir`/`devin_path` 走 `#input` 插槽（input+选择按钮组合）；type tip/`workdirWarning` 走 `#after` 插槽                    |
| enabled（sink）    | 出表单 → 表格 `enabled` 列纯文本 + 操作列 `a-popconfirm` 启停（rule 同款）；`SinkForm`/`sinkToForm` 去键，submit `config` 不携带       |
| enabled 服务端语义 | **统一「缺省=不更新」**：`upsert_sink`/`upsert_event_type` 改 COALESCE（INSERT 缺省→停用、UPDATE 缺省→保留）；`upsert_rule` 已是此语义 |
| 兜底方向修正       | `get('enabled', True)` 全清：DAO 两处 COALESCE + 桥 `_handle_event_type_upsert` 改 `params.get('enabled')` 透传                        |
| 新建默认           | 不带 `enabled` 一律**停用**（sink GUI 新建 → 停用行；词表 GUI 新建仍显式传 `true`，行为不变）                                          |
| `firstRule` 文案   | sink `code`/`session_id` 保留原自定义 message（`请输入 sink code`/`请输入 Devin 会话 id`）；其余吃内置 `请输入{label}`                 |

## 2. Qt 仓：enabled 缺省语义统一（3 处）

### 2.1 `lib/db/capture_db.py` — `upsert_sink`

现状：`1 if config.get('enabled', True) else 0`（缺省→启用；UPDATE 不带会误启用——逻辑错位）。

改为「缺省=不更新」（镜像 `upsert_rule` 既有写法）：

```python
enabled = config.get('enabled')
enabled_int = None if enabled is None else (1 if enabled else 0)
```

```sql
INSERT INTO agent_sink (code, type, enabled) VALUES (?, ?, COALESCE(?, 0))   -- 缺省 INSERT → 停用
ON CONFLICT(code) DO UPDATE SET
  type=excluded.type, enabled=COALESCE(?, agent_sink.enabled),               -- 缺省 UPDATE → 保留旧值
  updated_at=...
```

`enabled_int` 同值绑两处；`agent_sink_devin_cli` 子表写入逻辑不变；`validate_agent_sink` 的 `'enabled' in config` 检查已允许缺省，不动。

### 2.2 `lib/db/capture_db.py` — `upsert_event_type`

同型错位：`INSERT ... ON CONFLICT DO UPDATE SET enabled=excluded.enabled` + `get('enabled', True)`——不带 enabled 的 upsert 会把已停用词表静默重新启用。改同款 COALESCE（`capture_event_type.enabled`）。

### 2.3 `qt_win/capture_config_edit_dialog.py` — `_handle_event_type_upsert`

`'enabled': params.get('enabled', True)` → `params.get('enabled')` 透传（否则缺省语义到不了 DAO 层）。`_handle_sink_upsert`/`_handle_rule_upsert` 已是透传，不动。

### 2.4 测试（`tests/lib/db/test_capture_db.py`）

- `_sink()`/`_etype()` 夹具 base 补 `'enabled': True` → 原靠缺省兜底的断言全部保持；
- 新增缺省用例 ×2 实体（镜像 rule 的三个既有用例）：缺省 INSERT→`False` / 缺省 UPDATE→保留 / 显式→采用。

**语义边界**：三实体统一——`enabled` 独享 PATCH 语义（表单不管、操作列/显式传值管），其余字段维持整行覆盖；不带 `enabled` 的新建一律默认停用（对齐 rule 与 CopyFromBaseDialog 默认禁用惯例）。

## 3. web 仓：TypeFormModal → BaseForm

新增 `useFormColumns.ts`（接 `isEdit` ctx，对齐 RuleFormModal 结构）。

| key         | inputType | 要点                                                                                            |
| ----------- | --------- | ----------------------------------------------------------------------------------------------- |
| code        | input     | `required` + `firstRule:{message:'请输入 code'}`；`inputProps.disabled=isEdit`、`maxlength:100` |
| name        | input     | `required`（内置文案即「请输入名称」）；`maxlength:100`                                         |
| description | textarea  | `inputProps:{rows:3,maxlength:500}`                                                             |

- `formItemCol=24`、`formProps={labelCol:{style:{width:'80px'}}}`、width 480 不变；
- `@ok→triggerSubmit→baseFormRef.submit()`、`@cancel→close`；`@submit(form)` 原样 `emits('submit', form)`（本就是扁平 `{code,name,description}`）；
- 删：`formState`/`formRef`/`initSnapshot`/`isDirty`/`formRules`/`Modal.useModal`/`contextHolder`/cancel confirm；
- **emit 契约不变 → `captureEventType/index.vue` 零改动。**

## 4. web 仓：SinkFormModal → BaseForm + enabled 出表单

新增 `useFormColumns.ts`（接 `isEdit` ctx）。

| key           | inputType                | 要点                                                                                      |
| ------------- | ------------------------ | ----------------------------------------------------------------------------------------- |
| code          | input                    | `required` + `firstRule:{message:'请输入 sink code'}`；`disabled=isEdit`、`maxlength:100` |
| type          | select                   | `disabled`（恒 devin_cli）+ `after:true` 挂「当前仅支持 devin_cli 执行体」tip             |
| session_id    | input                    | `required` + `firstRule:{message:'请输入 Devin 会话 id'}`；`maxlength:200`                |
| workdir       | `slot:true` `after:true` | `#input`：input + 「选择目录…」按钮；`#after`：`workdirWarning`                           |
| devin_path    | `slot:true`              | `#input`：input + 「选择文件…」按钮                                                       |
| retry_seconds | inputNumber              | `inputProps:{min:0,step:10,style:{width:'200px'}}`                                        |
| queue_cap     | inputNumber              | `inputProps:{min:1,precision:0,style:{width:'200px'}}`                                    |

- `#input` 插槽用 `scoped.form[key]` v-model 直写 BaseForm formState（`VariantFormDialog` 既有写法）；`onPickDirectory`/`onPickFile`/`checkWorkdir` 签名改收 `form` 参数（`scoped.form` 为 reactive 代理，写回即生效）；
- `slot:true` 项 `inputType:'#input#'`（占位，rules 走字段配置）；`workdir` 的 `required` 文案用内置「请输入工作目录」；
- `formItemCol=24`、`labelCol 110px`、width 620 不变；内容区 `max-height/scrollbar-gutter` 样式保留；
- 删：`enabled` 表单项、`formRules`、dirty check 全套；`show()` 去 `init.enabled ?? true`；
- `submit` 装配 `{code, config:{type,session_id,workdir,devin_path,retry_seconds,queue_cap}, isEdit}`——**config 不携带 enabled**，缺省语义由 DAO 接管；
- `type.d.ts`：`SinkForm` 去 `enabled?: boolean` 键。

## 5. web 仓：sink 表格侧（`captureSink/index.vue` + `config.ts`）

- `enabled` 列：`a-switch`+`togglingCode` → `{{ record.enabled ? '启用' : '禁用' }}` 纯文本（rule 同款）；
- 操作列：「编辑」前插 `<a-popconfirm :title="record.enabled?'确认禁用？':'确认启用？'" @confirm="onToggleEnabled(record)">` 包 link 按钮；列宽 180→~230（启停/编辑/探测/删除 4 link）；
- `togglingCode` 删；`onToggleEnabled` 保留（config 显式传 `enabled: !record.enabled`），去行级 loading（popconfirm 单次确认）；
- `sinkToForm` 去 `enabled` 键。

## 6. 影响面

| 仓  | 文件                                                  | 改动                                                         |
| --- | ----------------------------------------------------- | ------------------------------------------------------------ |
| Qt  | `lib/db/capture_db.py`                                | `upsert_sink`/`upsert_event_type` enabled COALESCE 两处 bind |
| Qt  | `qt_win/capture_config_edit_dialog.py`                | `_handle_event_type_upsert` enabled 改透传                   |
| Qt  | `tests/lib/db/test_capture_db.py`                     | `_sink`/`_etype` 夹具 +enabled、~6 新缺省用例、断言适配      |
| Qt  | `docs/plans/v0_1_7/capture/capture-config-db-plan.md` | §方案修正 +enabled 缺省语义条目（实施时回填）                |
| web | `TypeFormModal/index.vue` + `useFormColumns.ts`(新)   | 重构 ~142→~110 行                                            |
| web | `SinkFormModal/index.vue` + `useFormColumns.ts`(新)   | 重构 ~285→~250 行，2 个 `#input` + 2 个 `#after` 插槽        |
| web | `captureSink/index.vue`、`config.ts`、`type.d.ts`     | enabled 列纯文本 + 操作列启停 + `SinkForm` 去 enabled        |
| web | `docs/plans/README.md` + 本文档                       | 登记                                                         |
| —   | `captureEventType/index.vue`                          | **零改动**（emit 契约不变）                                  |

## 7. 行为变化清单

1. 新建 sink **默认停用**（原表单默认启用）——须表格操作列手动启用；
2. 编辑 sink 不再触碰 enabled；不带 enabled 的词表/sink upsert 不再被静默重启用（兜底方向修正）；
3. 两弹窗关闭不再弹「放弃未保存修改」确认；
4. 校验失败统一走字段级内联红字 + 统一 toast（firstRule 保留原自定义文案）；
5. `type` 下拉获 `showSearch`/`filterOption` 默认 props（disabled 下无感）。

## 8. 实施步骤

1. `refactor(catch)`：`upsert_sink`/`upsert_event_type` enabled 缺省语义 + 桥透传 + 测试（pytest+ruff 绿）；
2. `refactor(configEdit)`：`useFormColumns` 两件 + 两弹窗重构 → sink 表格列/操作 → eslint+prettier+build；
3. `docs`：两仓方案修正回填（web README 状态翻转 / Qt db-plan §方案修正）。

## 9. 验证

- Qt：pytest 全量 + ruff 归零；
- web：`npm run lint:changed` / `format:changed` / `npm run build`；
- 手测：新建 sink→停用行→操作列启用生效；**编辑已启用 sink 保存后仍启用**（服务端保留验证）；workdir 选择目录回填 + 非法路径 warn；devin_path 选择文件回填；词表新建/编辑判重；两弹窗重复打开初值重置。

## 10. 实施记录

| 日期       | commit        | 内容                                                                                                                                                                                                                                       |
| ---------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-27 | —             | 方案落档（未实施）                                                                                                                                                                                                                         |
| 2026-12-27 | Qt `dcabef9`  | `refactor(catch)`：`upsert_sink`/`upsert_event_type` enabled COALESCE 缺省语义 + `_handle_event_type_upsert` 透传修正；`_sink`/`_etype` 夹具补 enabled + 缺省用例 ×6；db-plan §16-5 方案修正同批                                           |
| 2026-12-27 | web `60c84e3` | `refactor(configEdit)`：TypeFormModal/SinkFormModal 迁 BaseForm（各 `useFormColumns.ts`；sink 2×`#input`+2×`#after` 插槽、enabled 出表单）；sink 表格 enabled 列纯文本 + 操作列 popconfirm 启停（列宽 180→230）；dirty check/useModal 全撤 |
| 2026-12-27 | 验证          | Qt pytest 全量 EXIT=0、ruff 归零；web eslint 0 error / prettier clean / `npm run build` ✓；实机手测项见 §9                                                                                                                                 |

## 11. 方案修正

（无——本方案即修正记录本体）
