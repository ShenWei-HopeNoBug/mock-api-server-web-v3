# CopyableText 共享组件抽取：文本 + 末尾复制图标模式收敛

> 独立模式重构，不依附单一 plan。`CopyIcon`（`src/components/CopyIcon`）之上的组合层；无契约变更，Qt 侧无感。

## 1. 变更动机

- 「文本 + 末尾 `CopyIcon` + 空值 `-`」四行模板在表格 bodyCell 中重复约 13 处（configEdit 5 + dataManager 8）；
- 配套 CSS `margin-right: 6px; word-break: break-all;` 以 `.code-text`/`.url-text` 名义在每个视图文件各复制一份（含 GroupPickerDialog `8px` 漂移副本）；
- 新增可复制列需重复粘贴模板 + CSS，且各副本易继续漂移。

## 2. 变更内容

- 新增 `src/components/CopyableText/index.vue`：props `text?: string`（空值渲染 `-`）、`copyable?: boolean`（默认 `true`；`false` 只隐图标保留文本，覆盖排序模式变体）；内置 `margin-right: 6px; word-break: break-all;`；
- 迁移 10 文件 13 处单元格为 `<CopyableText :text="..." />`：
  - configEdit：`captureEventType` code、`captureSink` code/workdir、`captureRule` code/url_pattern；
  - dataManager：`outputManager` id/url/capture_session_id、`testGroupManager` id、`testGroupManager/detail` id/url、`CopyFromBaseDialog` id/capture_session_id/url、`GroupPickerDialog` id、`DetailDialog` url、`VariantEditorDialog` id（`:copyable="!isSortMode"`）；
- 删除各文件内不再使用的 `.url-text`/`.code-text` CSS 块与 `CopyIcon` import。

## 3. 边界与保留项

| 项                                               | 处置              | 理由                                                |
| ------------------------------------------------ | ----------------- | --------------------------------------------------- |
| `TestMatchModal` 命中列表                        | 保持裸 `CopyIcon` | `.matched-code` 带 `monospace` 自有样式，非标准模式 |
| `captureSink` `session_id` 列                    | 不动              | 省略号 + tooltip、无复制图标，本就不是该模式        |
| `GroupPickerDialog` `:deep(.copy-icon)` 基线微调 | 保留              | 图标对齐的视觉微调仍可穿透生效                      |
| `GroupPickerDialog` `.url-text` 8px 间距         | 归一 6px          | 2px 漂移，视觉无感                                  |

## 4. 影响面

- 纯展示层重构，无外部行为变更；组件显式 `import`（与 `CopyIcon` 同约定），不走 `components.d.ts` 自动生成；
- 无协议/类型变更，Qt 侧无同批要求。

## 5. 验证

- `npm run lint:changed`（0 error）+ `format:changed` + `build`；
- 手测：各表可复制列显示/折行/复制正常；VariantEditorDialog 排序模式下图标隐藏。

## 6. 实施记录

| 日期       | commit | 内容                                                                                   |
| ---------- | ------ | -------------------------------------------------------------------------------------- |
| 2026-12-31 | `8af2077` | `refactor(components)`：新增 `CopyableText` + 10 文件 13 处迁移 + 冗余 CSS/import 清理 |

## 7. 方案修正

| 日期 | 修正 |
| ---- | ---- |
| -    | -    |
