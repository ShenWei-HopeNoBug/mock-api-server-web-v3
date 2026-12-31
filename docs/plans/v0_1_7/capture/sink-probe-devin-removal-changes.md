# sink tab「探测 devin」入口移除 + 协议类型清理

> 上游契约：`mock-api-server` 仓 `docs/plans/v0_1_7/capture/capture-probe-devin-removal-changes.md`——`/agent_sink/probe_devin` 桥接口下线；本仓侧为按钮/hook/协议类型同步移除，同批发布。

## 1. 变更动机

- 探测可见化职责已由 Qt 侧 env 域 devin_path 全局入口承担（抓包配置弹窗只读行 + 选择文件/清空，留空=自动探测）；
- 探测对象是全局环境而非某个 sink，devin 专属入口挂通用 sink 管理页在类型扩展（webhook/toast 等）后语义错位；
- 行级「探测」已随 devin_path 出 sink 表单批次删除，表头按钮为残留。

## 2. 变更内容

- `views/captureSink/index.vue`：删「探测 devin」按钮 + `probing` 状态 + `onProbe` + `PROBE_SOURCE_LABEL`；
- `hooks/useCaptureSinkApi.ts`：删 `probeDevin` 方法与返回导出；
- `types/qt/captureConfig.d.ts`：删 `ProbeDevinParams`/`ProbeDevinResult`。

## 3. 影响面

| 面   | 影响                                                                                       |
| ---- | ------------------------------------------------------------------------------------------ |
| 协议 | `/agent_sink/probe_devin` 移除为破坏性变更——v0.1.7 未发布 + 与 Qt 侧同批打包，无存量消费方 |
| 视图 | 仅删按钮与关联状态/helpers，列与行操作不变                                                 |
| 功能 | devin 探测走 env 域全局入口（抓包配置弹窗），诊断能力不降                                  |

## 4. 验证

- `npm run lint:changed`（0 error）+ `format:changed` + `build`；
- 手测：sink tab 无探测按钮，新建/编辑/启停/删除正常。

## 5. 实施记录

| 日期       | commit     | 内容                                                                                                                                                                                   |
| ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-31 | 见 git log | `refactor(configEdit)`：删「探测 devin」按钮 + `probing`/`onProbe`/`PROBE_SOURCE_LABEL` + `probeDevin` api + `ProbeDevin*` 类型；回归 eslint 0 error / prettier 干净 / vite build 通过 |

## 6. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
