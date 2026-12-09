# 三表 ID 列展示改动（含一键复制）

> 状态：已实施
> 范围：本仓 `outputManager/index.vue`、`testGroupManager/index.vue`、`testGroupManager/detail/index.vue` 三张表 + 两处 `config.ts` 列配置
> 上游/数据面：`id` 字段三表行数据均已携带（`ApiData.id` / `TestGroup.id`），Qt/桥接零改动，纯展示层

## 1. 背景

outputManager 主表、testGroupManager 组列表、testGroupManager 组详情接口表均无行 id 展示，定位/核对具体数据行只能开详情弹窗。需求：三表统一加「ID」列，与 url/抓包会话列同一快速复制交互（文本 + `CopyIcon`）。

## 2. 现状核查

| 表                            | id 数据          | CopyIcon            | `.url-text` 样式               |
| ----------------------------- | ---------------- | ------------------- | ------------------------------ |
| outputManager                 | `ApiData.id` ✓   | 已引入              | 已有                           |
| testGroupManager 组列表       | `TestGroup.id` ✓ | 未引入（需 import） | 无（需补，另有 `.group-name`） |
| testGroupManager 组详情接口表 | `ApiData.id` ✓   | 已引入              | 已有                           |

id 形态：`{20位时间戳}-{10位序号}-{8位hex}`（Qt 侧 `generate_uuid`，40 字符，时间序）。

## 3. 改动清单

| #   | 位置                                | 改动                                                            | 说明                                                                             |
| --- | ----------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | `outputManager/config.ts`           | `tableColumns`「序号」后插「ID」列（width 220）                 | 与「抓包会话」列同宽，40 字符换行显示                                            |
| 2   | `outputManager/index.vue`           | `bodyCell` + `id` 分支：文本 + CopyIcon / 空值「-」             | 与 url/抓包会话列同模式                                                          |
| 3   | `testGroupManager/config.ts`        | `groupTableColumns`/`itemTableColumns`「序号」后各插「ID」列    | 两表同构                                                                         |
| 4   | `testGroupManager/index.vue`        | `bodyCell` + `id` 分支 + `import CopyIcon` + `.url-text` 样式块 | 样式与 detail/outputManager 同 rules（`margin-right:6px; word-break:break-all`） |
| 5   | `testGroupManager/detail/index.vue` | `bodyCell` + `id` 分支                                          | CopyIcon/`.url-text` 已有                                                        |

## 4. 细节定稿

- 列标题统一「ID」（简洁，不按行对象区分命名）；
- 列位置「序号」之后；列宽 220 与「抓包会话」列对齐（40 字符自然换行，CopyIcon 复制完整串不受影响）；
- 空值显式「-」兜底（理论不可达）；
- `scroll.x` 既有横向滚动消化新增列宽，不调整。

## 5. 影响面

| 项       | 评估                                                                  |
| -------- | --------------------------------------------------------------------- |
| 文件     | 5 个（config.ts ×2 + index.vue ×3），合计 ~40 行                      |
| 行为变化 | 三表各新增一列；点击图标复制整串 id                                   |
| 风险     | 低，纯展示层；Qt/类型/桥接零改动                                      |
| 验证     | `lint:changed`/`format:changed` 归零；真机目检三表 id 列 + 复制 toast |

## 6. 实施记录

| 日期       | 步骤           | 结果                                                                                                      | 备注 |
| ---------- | -------------- | --------------------------------------------------------------------------------------------------------- | ---- |
| 2026-12-09 | 全量实施       | 5 文件落地；`lint:changed` 0 error、`format:changed` 全过                                                 | ——   |
| 2026-12-09 | ID 列宽调整    | 三表 width 300→220（与「抓包会话」列同宽），文档同步                                                      | ——   |
| 2026-12-09 | 变体表补 ID 列 | `VariantFormDialog/config.ts` dragHandle 后插「ID」列 + `VariantEditorDialog` id 分支/import/`.url-text`  | ——   |
| 2026-12-09 | 拷入弹窗补两列 | `CopyFromBaseDialog` 补「ID」+「抓包会话」列（履约与 outputManager 展示列同步契约），`scroll.x` 1770→2210 | ——   |

## 7. 方案修正

| 日期       | 原方案                       | 实际做法                                                     | 原因                                 |
| ---------- | ---------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| 2026-12-09 | 变体表 id 分支取 slot `text` | `bodyCell` 仅解构 `{ column, record }`，实际取 `record.id`   | 该弹窗插槽签名未解构 text            |
| 2026-12-09 | 变体表排序态照常显示         | id 列保留文本，`CopyIcon` 加 `v-if="!isSortMode"` 排序态隐藏 | 减少拖拽排序时的交互干扰（用户定稿） |
