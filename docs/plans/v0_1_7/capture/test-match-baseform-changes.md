# TestMatchModal → BaseForm 迁移方案

> 前置方案：[capture-config-web-plan](capture-config-web-plan.md)（`/capture` 路由组三 tab）；同款迁移见 [rule-form-baseform-changes](rule-form-baseform-changes.md)
> 上游契约：无 Qt 侧变更（`/capture_rule/test_match` 协议不动，不涉同批发布）
> 状态：已实施（2026-12-27，web 工作区，待提交）
> 范围定位：web 仓 `apps/configEdit/views/captureRule/components/TestMatchModal/`

## 1. 目标与决策汇总

TestMatchModal 自手写 `a-form` 迁到 `BaseForm` 声明式体系，与 RuleFormModal 同构；`testMatch` 桥协议与弹窗对外契约（props/expose）不动。

| 决策点        | 结论                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 表单体系      | `a-modal` 壳 + `BaseForm` + SFC 内静态 `formColumns`（三字段无异步候选，不抽 `useFormColumns.ts`）                                 |
| 提交入口      | 自定义 `:footer="null"` 保留；「执行匹配」按钮 `baseFormRef.submit()` → `@submit`                                                  |
| 手写校验      | 删除（`message.error` 两段 + `message` import），全部下沉 columns rules                                                            |
| `method`      | `select`，`options: METHOD_ENUM` 直传（原 `.map` 冗余——枚举已是 `{label,value}`）；`allowClear:false` 对齐旧 UI                    |
| `url`         | `input`（默认已带 `allowClear`，与旧手写一致）                                                                                     |
| `status_code` | `inputNumber`，`required:true` + 完整 `rules` 覆盖（必填文案显式回写 + `type:'integer'` 区间规则）                                 |
| 初值重置      | `initFormValues={method:'GET', status_code:200}`，`show()` 内先赋值再 `visible=true`（`v-if`+`destroy-on-close` 保证重挂载读初值） |
| labelCol      | `formProps={labelCol:{style:{width:'100px'}}}`（BaseForm 默认 90px，须对齐 action-row 的 100px 缩进）                              |

## 2. 字段映射

| key         | inputType   | 要点                                                                                                                                      |
| ----------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| method      | select      | `required`；`options:METHOD_ENUM`、`allowClear:false`、`placeholder:'选择方法'`                                                           |
| url         | input       | `required`；`placeholder:'如 /api/order/123'`                                                                                             |
| status_code | inputNumber | `required:true` + `rules:[{required},{type:'integer',min:100,max:599}]`；`inputProps:{min:100,max:599,precision:0,style:{width:'200px'}}` |

BaseForm 规则坑位沿用：`required:false` 时 `rules` 被整体忽略，故 `status_code` 走 `required:true` + 完整 `rules` 覆盖（RuleFormModal `response_status` 同款写法）。

## 3. 模板/脚本

- `<a-form>` 块 → `<BaseForm ref :columns :init-form-values :form-item-col="24" :form-props @submit="onSearch"/>`；
- `action-row` / divider / 结果区不动，按钮改 `triggerSearch()` → `baseFormRef.submit()`；
- 删：`formState`、`methodOptions` 计算、`message` import、两段手校验；
- `onSearch(form)` 签名改收 `CommonObject`，载荷 `{method,url,status_code}` 直接取 form（BaseForm `filterSubmitFormValue` 已收窄至 columns key）；桥层错误提示沿用 `useCaptureRuleApi.onError`，不补 `.catch`。

## 4. 影响面

| 文件                       | 改动                                      |
| -------------------------- | ----------------------------------------- |
| `TestMatchModal/index.vue` | 重构（模板表单块 + script，~192→~160 行） |
| `docs/plans/README.md`     | capture 表 +1 行登记                      |

props/`defineExpose(show,close)` 不变 → 父视图 `captureRule/index.vue` 零改动；桥协议不变。

**行为变化**：校验失败由 toast 改字段级内联红字 + 统一 toast「请完善表单」；method select 获得 `showSearch`/`filterOption` 默认 props（7 项枚举，无害）；`status_code` 越界值 blur 即被 `a-input-number` clamp + 规则兜底（拦截时点更早）；`show()` 重置语义不变。

## 5. 实施步骤

1. `refactor(configEdit)`：TestMatchModal 迁 BaseForm；
2. `docs`：本方案归档 + README 登记。

## 6. 验证

- `npm run lint:changed` / `npm run format:changed`；
- 手测：三字段必填内联拦截、状态码越界拦截、执行匹配命中/空命中、重复打开表单重置。

## 7. 实施记录

| 日期       | commit             | 内容                                                                                         |
| ---------- | ------------------ | -------------------------------------------------------------------------------------------- |
| 2026-12-27 | （工作区，待提交） | `refactor(configEdit)`：TestMatchModal → BaseForm（3 字段纯配置、手写校验全删）；README 登记 |

## 8. 方案修正

（无——本方案即修正记录本体）
