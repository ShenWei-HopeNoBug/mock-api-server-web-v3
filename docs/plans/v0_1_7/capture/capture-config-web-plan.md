# capture.db 配置管理面板 web 侧实施方案

> 上游契约：桥协议与 DAO 设计以 `mock-api-server` 仓 `docs/plans/v0_1_7/capture/capture-config-ui-plan.md` 为准；功能源流见同仓 `capture-config-db-plan.md`（三实体入库）
> 状态：待实施
> 范围：`apps/configEdit/`（路由/layout/三视图/hooks）/ `types/qt/captureConfig.d.ts`（新增）

## 1. 背景与范围

`capture.db` 三实体（事件类型词表/触发规则/投递 sink）入库后需要 GUI 管理面。本方案在 `configEdit` 子应用新增 `/capture` 路由组：独立 `CaptureLayout`（`dataManager` 的 `BasicLayout` 同款水平 nav-menu）包三 tab 视图，经新 channel 对象 `captureConfig` 走桥调 DAO。

**本仓做**：`/capture` 嵌套路由组、`CaptureLayout`、三视图（表格+搜索+分页+表单 Modal）、桥 hooks、协议类型声明。

**本仓不做**：桥 handler 实现（Qt 侧同批）、`downloadProxy` 视图改动（原位不进新 layout）、其他子应用。

## 2. 上游桥协议依赖（契约以 Qt 侧方案为准）

channel key：`captureConfig`（`channelObj.captureConfig`）。

| 请求名                       | 参数                                 | 返回                                               | 用途                                            |
| ---------------------------- | ------------------------------------ | -------------------------------------------------- | ----------------------------------------------- |
| `/capture_event_type/list`   | 查询平铺 + `page_num`/`page_size`    | `{list(含 ref_count), total, page_num, page_size}` | 词表分页主数据                                  |
| `/capture_event_type/upsert` | `{code, name, description, enabled}` | `OperationResult`                                  | 词表写                                          |
| `/capture_event_type/delete` | `{code}`                             | `OperationResult`                                  | RESTRICT 错误透出                               |
| `/capture_rule/list`         | 查询平铺 + `page_num`/`page_size`    | `{list, total, page_num, page_size}`               | 规则分页主数据（`event.type_description` 随行） |
| `/capture_rule/upsert`       | `CaptureRule` 全量 dict              | `OperationResult`                                  | 规则写（含 inline switch 整行回写）             |
| `/capture_rule/delete`       | `{id}`                               | `OperationResult`                                  |                                                 |
| `/capture_rule/test_match`   | `{method, url, status_code}`         | `{matched: [rule_id]}`                             | 试匹配                                          |
| `/agent_sink/list`           | 查询平铺 + `page_num`/`page_size`    | `{list(含 ref_count), total, page_num, page_size}` | sink 分页主数据（行形态）                       |
| `/agent_sink/upsert`         | `{code, config}`                     | `OperationResult`                                  | sink 写                                         |
| `/agent_sink/delete`         | `{code}`                             | `OperationResult`                                  |                                                 |
| `/agent_sink/probe_devin`    | `{devin_path}`                       | `{path, source}`                                   | devin 路径探测可见化                            |
| `/system/pick_directory`     | `{title?, default?}`                 | `{path}`（null=取消）                              | workdir 选择                                    |
| `/system/pick_file`          | `{title?, filter?, default?}`        | `{path}`（null=取消）                              | devin_path 选择（`filter='*.exe'`）             |

`sink_code`/`event_type` 等筛选需要候选数据源：sink 字典取 `/agent_sink/list` 第一页全量（量级小，下拉候选足够）；词表候选同理取 `/capture_event_type/list` 首页——分页场景下候选以第一页+搜索行已选值为准，实施时若发现截断再补 unpaged 候选请求。

## 3. 路由与布局

```ts
// staticRoute.ts
{
  path: '/',
  name: 'root',
  redirect: '/downloadProxy',
  children: [
    { path: '/downloadProxy', name: 'downloadProxy', ... },   // 原位不动
  ],
},
{
  path: '/capture',
  name: 'captureConfig',
  component: () => import('@apps/configEdit/layouts/CaptureLayout/index.vue'),
  redirect: '/capture/rule',
  children: [
    { path: 'eventType', name: 'captureEventType', component: ..., meta: { title: '事件类型' } },
    { path: 'rule',      name: 'captureRule',      component: ..., meta: { title: '触发规则' } },
    { path: 'sink',      name: 'captureSink',      component: ..., meta: { title: '投递 sink' } },
  ],
},
```

`CaptureLayout`：`BasicLayout` 同款——`a-menu` 水平导航 + `router-view`；菜单项由 `/capture` 路由 children 的 `meta.title` 生成（`meta.hidden`/`activeMenu` 机制沿用，本批不用）。入口由 Qt 侧 `resolve_webview_url` 指定 `#/capture/rule`（默认落规则 tab）。

## 4. 视图设计（三视图同构）

通用骨架（对齐 dataManager 视图结构）：`.header` 卡（左「新建」+「刷新」，右筛选 toggle + 计数角标）→ `.search-area` 悬浮层（`search-options` + `SearchForm`）→ `.table` 区（`a-table` `:pagination="false"`）→ `.pagination` 栏（`a-pagination` size-changer + `共 N 条`）。

数据流照抄 outputManager 同构集：`searchForm`/`pagination(initPagination)`/`tableData`/`total`/`tableHeight`/`searchCollapsed`/`autoCollapseAfterSearch` + `loadingMap`/`requestTokenMap` 分 key 竞态过滤 + `fetchData(refresh)` 刷新语义（新建/删除回第一页，编辑/switch 保当前页）。

### 4.1 事件类型 tab（captureEventType）

| 列                 | 说明                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| code               | 主键，只读标识                                                        |
| name / description | 展示                                                                  |
| 引用规则数         | `ref_count`（>0 时删除按钮禁用 + tooltip「被 N 条规则引用，先解绑」） |
| 更新时间           | `updated_at`                                                          |
| 操作               | 编辑 / 删除（Popconfirm）                                             |

搜索行：code 模糊 input + name 模糊 input + 启用状态 select（`ENABLED_ENUM` 复用；UI 不开放 enabled 编辑但筛选仍按字段过滤）。

表单 Modal（`TypeFormModal`）：code（编辑态只读）/ name / description textarea。新建态 code 本地判重（现有列表已存在 → 表单错误「该 code 已存在」）。`enabled` 字段不暴露（新建默认 1）。

### 4.2 触发规则 tab（captureRule）

| 列                            | 说明                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| 启用                          | inline switch（改字段 + **整行 upsert**——DAO 无单字段接口）                              |
| id / name                     | 展示                                                                                     |
| url_pattern / method / status | trigger 三谓词，method/status 数组 tag 渲染（空=「任意」）                               |
| event_type                    | code + tooltip 词表 description                                                          |
| sinks                         | tag 渲染 + join sink 字典标色：停用 sink 灰 tag+tooltip、缺失（FK 理论兜住，防御）红 tag |
| cooldown                      | 秒                                                                                       |
| 更新时间                      |                                                                                          |
| 操作                          | 编辑 / 复制 / 删除（Popconfirm 注明 rule_sink 级联）                                     |

搜索行：id/name 模糊 + event_type 下拉 + sink 下拉（`sink_code` 精确过滤）+ 启用 select + method select + create 时间范围。

`RuleFormModal` 三段分组：

```
基本信息  id（编辑只读）/ name / 启用（编辑态显示）
trigger   source=capture（隐藏固定）/ method checkbox组(GET POST PUT DELETE PATCH HEAD OPTIONS，空=任意)
          / url_pattern（JS RegExp 软提示不硬拦，后端 re 权威）
          / response_status tags 输入（仅 100–599 int，空=任意）
event     event_type 下拉（词表 enabled≠0 项；空态「请先注册」+「前往注册 →」跳词表 tab，
          跳转前 Modal.confirm 丢弃草稿）/ description textarea（placeholder 说明空回落词表释义）
dispatch  sinks 多选（enabled≠0 项；空态同款「前往注册 sink →」）
          / cooldown_seconds 数字输入（≥0 可小数）
```

新建态 id 判重；「复制」操作打开新建态表单预填（id 清空聚焦）。Modal 有改动时关闭走 dirty check 确认。

「试匹配」按钮 → Modal：method 下拉 + url input + status_code input → `/capture_rule/test_match` 返回命中 id 清单列示（不做 JS 版匹配——方言差异给假答案）。

### 4.3 投递 sink tab（captureSink）

| 列                                | 说明                                                                    |
| --------------------------------- | ----------------------------------------------------------------------- |
| 启用                              | inline switch（整行 upsert）                                            |
| code / type                       | type 当前恒 `devin_cli`                                                 |
| session_id / workdir / devin_path | 长值列内 truncate + tooltip                                             |
| 引用规则数                        | `ref_count`（删除确认文案「被 N 条规则引用，删除后不再投递到本 sink」） |
| 更新时间                          |                                                                         |
| 操作                              | 编辑 / 删除 / 探测                                                      |

搜索行：code 模糊 + type select + 启用 select。

`SinkFormModal`：code（编辑只读，新建判重）/ type select（仅 devin_cli，参数区按 type 切子组件留扩展位）/ session_id / workdir（input+「选择目录…」→ `/system/pick_directory`；手输不存在路径 blur warning 不硬拦）/ devin_path（input+「选择文件…」→ `/system/pick_file` filter `*.exe`；占位「留空自动探测」）/ retry_seconds、queue_cap 数字输入 / enabled switch。

「探测」操作 → `/agent_sink/probe_devin` 展示 `{path, source}`（`path`/`candidate`/`configured`/未探测到）。

## 5. 通用交互（三视图统一）

- 写操作成功 toast 统一「已保存，重启抓包后生效」（快照语义提示）；
- 词表 `enabled` 列不开放：字段仍进 `type.d.ts`（筛选/防御过滤用），表单/表格无编辑位；
- `event_type`/`sinks` 下拉按 `enabled !== 0` 过滤；当前值已停用 → 禁选项置顶 +「已停用」tag，允许保留或改选；
- 错误透出：桥层 `OperationResult` 非零 code 经 `defaultInterceptors` `message.error`；RESTRICT 引用错误直接透出 DAO message；
- Modal 表单统一 dirty check 关闭确认；跳「前往注册」先 confirm 丢弃草稿；
- 表格无导出/批量操作；行数据量级小不做虚拟滚动。

## 6. 文件组织

```
apps/configEdit/
  layouts/CaptureLayout/index.vue       # nav-menu 壳
  router/staticRoute.ts                 # +/capture 组
  hooks/useCaptureConfigBridge.ts       # channelObj.captureConfig → bridge+requestManager 生命周期
  views/captureEventType/index.vue + config.ts + type.d.ts + hooks/useCaptureEventTypeApi.ts
  views/captureRule/index.vue + config.ts + type.d.ts + hooks/useCaptureRuleApi.ts + components/RuleFormModal/ + components/TestMatchModal/
  views/captureSink/index.vue + config.ts + type.d.ts + hooks/useCaptureSinkApi.ts + components/SinkFormModal/
types/qt/captureConfig.d.ts             # CaptureConfigType namespace（协议类型声明）
```

bridge hook 照 `useDownloadProxyBridge` 骨架（`register` 监听 → init/destroy）；api hook 照 `useDownloadProxyApi`（每请求一方法 + `NOT_READY_MSG` 守卫）。

## 7. 影响面（本仓）

| 位置                                                                | 改动                                            |
| ------------------------------------------------------------------- | ----------------------------------------------- |
| `apps/configEdit/router/staticRoute.ts`                             | +`/capture` 嵌套组                              |
| `apps/configEdit/layouts/CaptureLayout/`                            | 新增                                            |
| `apps/configEdit/hooks/useCaptureConfigBridge.ts`                   | 新增                                            |
| `apps/configEdit/views/{captureEventType,captureRule,captureSink}/` | 新增（各含 index/config/type/hooks/components） |
| `types/qt/captureConfig.d.ts`                                       | 新增协议类型                                    |

**零影响**：`downloadProxy` 视图与路由；dataManager/apiTester/根入口；`App.vue`/`main.ts`/`components.d.ts`（自动注册）。

## 8. 验证

- `lint:check`（0 error）+ `format:check`；`build` 产物 configEdit 入口可达 `#/capture/rule`；
- 无单测基建 → 手测矩阵随 Qt 侧 handler 联调执行（见上游方案 §8）。

## 9. 明确不做

- 词表 enabled 编辑位；
- 规则编辑态 id/sink code/词表 code 改名；
- 前端版试匹配（走后端 `test_match`）；
- 批量操作/导入导出/`capture_event` 页；
- `meta.hidden`/`activeMenu` 隐藏页机制使用（本批三页全可见）。

## 10. 实施记录

> 增量追加，不改正文。

### 2026-12-27 实施落地（commit `3dc96e2`，21 文件 +3965）

- `types/qt/captureConfig.d.ts`：`CaptureConfigType` 命名空间——三实体行类型 + `PageResult<T>` + 全部请求/返回契约；
- `apps/configEdit/enum/index.ts`：`ENABLED_ENUM`/`METHOD_ENUM`/`SINK_TYPE_ENUM` 本地枚举（不跨 app 引 dataManager）；
- `apps/configEdit/hooks/useCaptureConfigBridge.ts`：`useDownloadProxyBridge` 同骨架（channel `captureConfig`）；无 `closeDialog`——Qt 侧未注册事件 handler；
- `layouts/CaptureLayout` + `staticRoute.ts`：`/capture` 二级路由组（`rule`/`eventType`/`sink` 三 children，菜单由 `meta.title` 生成），`downloadProxy` 原位不动；
- `views/captureEventType`：表格（code/name/desc/ref_count/更新时间）+ `TypeFormModal`；`ref_count>0` 删除禁用+tooltip；
- `views/captureRule`：enabled inline switch 整行 upsert、method/status tag 列、event_type 词表 tooltip、sinks 三色 tag（缺失红/停用灰/正常）、`RuleFormModal` 三段分组（基本信息/trigger/event/dispatch）+ 复制预填 + `TestMatchModal`；
- `views/captureSink`：enabled switch、长值 truncate+tooltip、行内「探测」（`probe_devin` 展示 path/source）、`ref_count>0` 删除警告文案、`SinkFormModal`（pick_directory/pick_file `*.exe` 回填）；
- 验证：`eslint` 0 error（29 warning 与既有代码同级）+ `prettier --check` 干净 + `vite build` 通过；Qt 弹窗 + webview 实机联调 smoke 待人工执行。

## 11. 方案修正

### 2026-12-27 —— `event.type_description` 随行表述作废（§2 契约表 `/capture_rule/list` 行）

- 修正点：上游已改 `description` 单一来源（规则级备注，不回落词表释义），规则行不含 `type_description`；词表释义 tooltip 由前端经 `/capture_event_type/list` 候选 join 取得。

### 2026-12-27 —— 判重强化（§4 各 tab「本地判重」表述）

- 修正点：新建态判重由「查当前页 tableData」改为提交前 `code/id` 模糊查询（`page_size=50`）+ 精确匹配——当前页外的同标识记录也要拦住，防 upsert 语义静默覆盖既有行；仍纯前端语义（不新增后端判重接口）。

### 2026-12-27 —— 表单 Modal 载体（§5「Modal-based forms」/§6 文件组织）

- 修正点：三表单统一为自定义 `a-modal`+`a-form` 组件（`TypeFormModal`/`RuleFormModal`/`SinkFormModal`），未复用 `ModalForm`/`BaseForm`——「统一 dirty check 关闭确认」需直接比对 `formState` 快照，`ModalForm` 不暴露内部态无法实现；对外统一 `show({isEdit, formData})` + `submit` emit 契约。

### 2026-12-27 —— `Modal.useModal()` 替代静态调用

- 修正点：dirty check/探测结果的 `Modal.confirm/info/warning` 全部走 `Modal.useModal()` + `<contextHolder />`——antd 4.x 静态方法不消费 `ConfigProvider` 上下文，按钮文案会变英文（`ModalForm` 源码注释同款约定）。

### 2026-12-27 —— 规则标识 `id` → `code` 更名（§2 契约表 + §4/§5 captureRule 全部 `id` 口径）

- 修正点：上游 `capture_rule.id` 更名为 `code`（破坏性桥契约变更，同批发布）——`CaptureRule.code`/`GetRulePageParams.code`/`DeleteRuleParams.code`，表格列 `ID`→`Code`，表单 label「规则 ID」→「规则 Code」，搜索 `id`→`code`，`row-key`/bodyCell/`togglingCode`/`ruleToForm`/`onCopy`/判重 `item.code`/`onDelete` 同步；`test_match` 返回 `matched` 语义即 code 清单。详见 Qt 仓 [capture-rule-code-rename-plan]。

### 2026-12-27 —— RuleFormModal 迁 BaseForm + enabled 出表单（§5 表单 Modal 载体/§4 captureRule 字段表）

- 修正点：RuleFormModal 由自定义 `a-form` 迁到 `BaseForm` 声明式体系（`useFormColumns`，9 字段纯配置+`after` 插槽）——前文「表单统一自定义 a-form 实现 dirty check」修正条目对 RuleFormModal 作废（dirty check 按新决策整体放弃，TypeFormModal/SinkFormModal 是否对齐另行评估）；新增 BaseForm `after` 插槽承载词表/sink 空态「前往注册」入口；`method` checkbox-group 改 `select mode:'multiple'`；
- `enabled` 出表单：表格 `enabled` 列 switch→纯文本，启停走操作列 `a-popconfirm` 按钮（outputManager 同款）；`enabled` 语义下沉服务端——提交不携带时 INSERT 默认 `false`（新建默认停用）、UPDATE 保留原值（Qt 侧 `upsert_rule` `COALESCE` 实现）；
- 详见同目录 [rule-form-baseform-changes](rule-form-baseform-changes.md)。

### 2026-12-31 —— `event.type_description` 随行恢复 + 表单 label 消歧（§2 契约表 + §4 表单字段）

- 修正点：规则行 `event` 恢复携带 `type_description`（词表释义，读侧附加，写侧不回传）——与 12-27 作废条形态不同：彼时该键为「回落值」，此次为独立分字段投递、无覆写；词表表单/表格「描述」→「类型释义」，规则表单「事件描述」→「投递备注」，placeholder 明示投递去向；规则列表 `eventTypeTooltip` 改取随行值免候选 join。详见同目录 [event-desc-dispatch-changes](event-desc-dispatch-changes.md)。

### 2026-12-31 —— sink tab「探测 devin」下线（§2 契约表行 / §4.3 探测表述 / §5）

- 修正点：`/agent_sink/probe_devin` 接口与表头「探测 devin」按钮移除（上游决议：env 域 devin_path 全局入口已担探测可见化，devin 专属接口挂 sink 命名空间错位）；`probeDevin` api 与 `ProbeDevin*` 类型同删。破坏性契约变更，与 Qt 侧同批。详见同目录 [sink-probe-devin-removal-changes](sink-probe-devin-removal-changes.md)。

### 2026-12-31 —— code 分实体格式校验 + 范本引导（§4 表单字段 code 项）

- 修正点：三表单 code 字段接入 `extraRules` 镜像 Qt 收紧后的双正则（事件类型 `EVENT_TYPE_CODE_PATTERN` 小写蛇形分段点分层级 / 规则·sink `ENTITY_CODE_PATTERN` 全大写蛇形），新建态注入（antd 对 disabled 字段仍跑校验，避免存量老 code 卡死编辑保存）；placeholder 换分实体范本引导。详见同目录 [code-format-validation-changes](code-format-validation-changes.md)。
