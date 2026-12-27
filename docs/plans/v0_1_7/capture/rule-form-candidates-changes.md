# RuleFormModal 候选数据自拉（props 下沉为弹窗自治）

> capture-config-web-plan / rule-form-baseform-changes 的增量修正：`eventTypes`/`sinks` 由父视图 props 透传改为 `useFormColumns` 内建桥自拉，弹窗数据自治。

## 1. 变更动机

- 现状 `eventTypes`/`sinks` 经 `captureRule/index.vue` props → `useFormColumns` ctx 两级透传，弹窗选项依赖父级备料；
- 诉求：候选请求下沉 `useFormColumns`，弹窗自治。

## 2. 方案选型

| 方案      | 做法                                                                   | 结论                                                                                                      |
| --------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| A（采纳） | `useFormColumns` 内 `useCaptureRuleApi` 自开桥自拉，`isReady` 就绪触发 | 弹窗完全自治；代价是页内第二套桥实例 + 同页两份候选拷贝                                                   |
| B         | props 改传 `requestManager`/fetch 函数，弹窗用父桥自拉                 | 单桥但仍是 props 依赖注入，未达自治诉求                                                                   |
| C         | 维持 props 透传                                                        | 父级本就要为搜索下拉/表格 join 拉同一份数据，改动无净收益时成立                                           |
| D         | pinia store 承载候选                                                   | 容器有效但请求触发仍须在组件层（桥生命周期绑 `onBeforeUnmount`）；纯通道版不划算，缓存+失效版超出本次诉求 |

## 3. 变更内容

- `useFormColumns.ts`：`Ctx` 删 `eventTypes`/`sinks` 两字段；内建 `eventTypes`/`sinks` refs + `useCaptureRuleApi()` + `watch(isReady, …, immediate)` 就绪即拉（immediate 覆盖挂载前已注册场景，对齐原 onReady 预拉语义）；返回面不变（`{ formColumns }`）；
- `RuleFormModal/index.vue`：Props 删 `eventTypes`/`sinks`，`toRef` 透传两行删除；
- `captureRule/index.vue`：模板删 `:event-types`/`:sinks` 绑定；`eventTypeList`/`sinkList`/`loadOptions` 保留（搜索区下拉 + 表格 `sinkMap`/`eventTypeMap` join 仍消费）。

## 4. 影响面

| 面         | 影响                                                                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 桥实例     | 页内第二套 `QtBridge`+`QtRequestManager`（弹窗级，随视图卸载销毁）：同一 channelObj 双倍 `qt2js_signal` 订阅，每条下发消息两 manager 各 parse 一次、非持有者按 `action_id` 丢弃——功能安全，无拦截器重复触发（响应在进入拦截链前已被 pendingMap 过滤）；初始化失败场景 `onError` toast 双条 |
| 数据一致性 | 父级 `loadOptions` 保留 → 同页两份候选拷贝；弹窗选项与搜索下拉/表格标色存在瞬时不同步窗口（同一 onReady 时机各自拉取，收敛快）                                                                                                                                                             |
| 拉取时机   | `watch(isReady, immediate)` 就绪即拉，与原 props 链路等价（首开即有数据）；无 show() 重拉——同挂载期内候选无自变更路径（注册页切走即整体卸载重建）                                                                                                                                          |
| 空态       | 「暂无可用…前往注册」兜底逻辑不变；bridge 未就绪期间短暂空态与现状一致                                                                                                                                                                                                                     |
| Qt 侧      | 桥协议零改动；`/capture_event_type/list`、`/agent_sink/list` 调用点新增弹窗侧一处                                                                                                                                                                                                          |

## 5. 验证

- `lint:changed` 0 error（存量 warning 未新增）、`format:changed` 通过、`npm run build` 成功；
- 手测项：新建/编辑/复制打开弹窗 → 事件类型/sink 下拉有数据；停用项「已停用」保底、缺失值「缺失」标显正常；注册空态「前往注册」跳转正常；连续开关切 tab 无异常 toast。

## 6. 实施记录

| 日期       | commit     | 内容                                                                                                                                               |
| ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-27 | `755fb4f` | `refactor(configEdit)` 候选 props 下沉 `useFormColumns` 自拉：Ctx 删两字段 + 内建 refs + `watch(isReady, immediate)` 就绪拉取；弹窗/父页 props 链拆除 |

## 7. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
