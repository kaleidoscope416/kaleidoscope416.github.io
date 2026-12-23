---
title: "ask"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/ask'
published: true
---

> 请求交互式用户填写一个 HTML 表单，并返回提交的表单数据。

## 来源

- 入口：`packages/coding-agent/src/tools/ask.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/ask.md`
- 关键协作者：
   - `packages/coding-agent/src/tools/html-form/parse.ts` — `parseHtmlForm`：分区、字段、隐藏输入
   - `packages/coding-agent/src/tools/html-form/data.ts` — 表单数据形状、默认值、字段问题、校验
   - `packages/coding-agent/src/ui/forms/html-form/html-form.tsx` — `HtmlFormDialog`，交互式表单
   - `packages/coding-agent/src/ui/forms/html-form/swipe-deck.tsx` — `SwipeDeckDialog`，逐张卡片的 `<booldeck>` 牌组
   - `packages/coding-agent/src/modes/settings.ts` — `ask.timeout` / `ask.notify` 默认值
   - `packages/coding-agent/src/ui/tools/ask.tsx` — 调用/结果渲染

## 输入

| 字段  | 类型     | 必填     | 描述                                                                    |
| ------ | -------- | -------- | ------------------------------------------------------------------------------ |
| `html` | `string` | 是      | 一个 HTML `<form>`。存在时，第一个 `<form>` 之外的内容会被忽略。 |

表单是普通的语义化 HTML。控件：`<input type="radio">`（单选）、`type="checkbox"`（多个共享 name 时为多选，单独时为是/否标志）、`<select>` / `<select multiple>`、文本类输入（`text`、`number`、`range`、`date`、`email`、`url`、……）、`<textarea>` 和 `type="hidden"`。`checked`、`selected` 和 `value` 预选答案；`required`、`min`/`max`、`minlength`/`maxlength` 和 `pattern` 会被强制执行。上下文由 `<p>`、标题、列表、`<pre>`、`<table>` 和 `<fieldset>`/`<legend>` 分组渲染。图片由 `<img src>`（http(s) URL、`data:` URI、`file:` URL，或相对于会话工作目录解析的路径）和内联 `<svg>` 渲染；`<label>` 内的图片贡献的只有其 `alt` 文本。`<pre class="mermaid">`（或 `<pre><code class="language-mermaid">`）绘制为 Mermaid 图（TUI 中为终端图形）。`<script>`、`<style>` 和按钮会被丢弃。

一个 `<booldeck>` 牌组提出快节奏的是/否问题，每张 `<card name>` 对应一个。卡片只包含内容（图片、图表、文本、列表、代码、表格；其中的控件会被丢弃）；其第一个文本块是其问题，否则是其第一张图片的 `alt`，否则是其名称。`<booldeck>` 上的 `yes`/`no` 属性会重新标记每张卡片的两侧，`<card>` 上的则只重新标记该卡片。多个牌组会合并为一个；牌组之外的文本显示在其上方。

## 输出

- 单次结果。
- `content[0].text`：
   - 提交：`User answers:`，后跟缩进为 JSON 的表单数据
   - 超时：`No answer before the timeout; submitted the form's current values:`，后跟 JSON
- 表单数据（`HtmlFormData`）：以控件 `name` 为键。`<booldeck>` 卡片给出 `true`（向右滑动 / 是）或 `false`（向左滑动 / 否），跳过时省略。单选组或单个 `<select>` 给出选中的 `value`（未选择时省略）；复选框组或 `<select multiple>` 给出数组；单独的复选框在勾选时给出其 `value`，否则省略；`number`/`range` 输入在文本可解析时给出数字；其他文本字段给出其文本；隐藏输入直接传递。禁用的选项和未命名的控件永远不会出现。
- “其他”答案：每个有两个或更多选项的单选组和复选框组（`<select>` 除外），若其选项中不含标为 “Other…” 的选项，会获得一个由 UI 提供的自由文本“其他”答案（`ChoiceField.other`）。去除首尾空白后的文本成为单选组的值（`"db": "MySQL 8"`），或追加到复选框组的数组中（`["ci", "terraform"]`）；空白文本视为没有答案。回退方案会添加一行 `Other (type your own)` 以打开 `input`；collab 访客会得到同样的一行并带有编辑器；ACP 会添加一个可选的 `<name>_other` 字符串属性。
- 选项备注：在已高亮的选项上按 `n`（下拉菜单中为 `Alt+N`），或在 Tern 中点击 **＋ Add note** 或选项下方的已保存备注。其编辑器会就地打开，而不会选择该选项。`Shift+Enter` 开始新行。按 `Enter` 或点击别处保存；空白备注会被移除。`Escape` 丢弃本次编辑。点击另一个选项的备注会保存当前备注并打开另一个。在滑动牌组中，`↑` 为卡片添加备注。
- 备注跟在 JSON 之后的 `Option notes:` 下，并位于 `details.notes` 中（`{ name, question, option, value?, unchosen?, text }[]`）。未选中的选项上的备注带有 `unchosen: true` 且没有 value，显示为 `(not chosen)`。卡片的备注带有其选项侧标签和 `true`/`false`，若跳过则带有 `Skip` 且没有 value。回退方案、collab 访客和 ACP 不收集备注。
- 粘贴的图片：从剪贴板粘贴，或将图片文件路径粘贴到文本字段、“其他”答案或选项备注中。密码字段不接受图片。Tern 和 TUI 将每个附件显示为编辑器的彩色图片图标加编号。方向键在整个标签块中移动；删除它会移除图片。`Escape` 丢弃对选项备注未保存的更改。提交时，工具会将 `[Image #N, WxH]` 引用写入答案文本，并将对应图片作为单独的内容块发送。启用 `images.describeForTextModels` 时，纯文本模型还会收到描述。
- `details: AskToolDetails`：`{ answers: { name, question, answer }[]; notes?; timedOut? }`，每个具名字段按表单顺序有一个答案，然后每个具名卡片有一个答案（`answer` 是卡片的侧标签，跳过时为 `""`）。`question` 是字段的标签，否则是它前面的文本块，否则是其分区图例，否则是其 name；`answer` 显示选项标签而不是 value。
- 取消和无头情况会抛出异常，而不是返回结构化的成功结果。该工具不会流式发送更新。

## 流程

1. 注册要求 `ask.enabled`，并且 `AskTool.createIf()` 要求 `session.canPromptUser ?? session.hasUI`（或一个声明支持 `ask` 的无头分支）。
2. `execute()` 要求 `context.hasUI` 和 `context.ui`。缺少它们时，无头分支会收到一个 `ToolError`，告诉其模型将未决问题放入最终答案；其他任何会话都会中止上下文并抛出 `ToolAbortError("Ask tool requires interactive mode")`。
3. 表单被解析。没有具名控件的表单会返回错误文本结果，而不是抛出异常。
4. 它读取 `ask.timeout`（秒；`0` 禁用），并在启用计划模式时完全禁用超时。
5. 如果会话具有本地 UI 且 `ask.notify` 不是 `off`，它会发送终端通知：`Waiting for input`。当 `speech.enabled` 为 true 时，它会朗读字段问题。
6. 当 UI 提供 `formDialog` 时，整个表单会一次性打开：交互式 TUI 显示 `HtmlFormDialog`（提交时校验；任意按键重置倒计时），支持表单征集的 ACP 客户端会收到一次征集，每个字段一个属性，RPC 主机收到一次携带 HTML 的 `form` 请求，无需 opt-in。在 Tern 中，具有两个或更多顶层 `<fieldset>` 的表单会为每个 fieldset 显示一个标签页，再加一个 Review 标签页；位于 fieldset 之外的字段会获得自己的标签页，并带有其前面的上下文。问题标签页底部有 Hide/Cancel/Next 栏，Submit 只存在于 Review 上。每个标签页的内容在该栏上方滚动，该栏保持可见，`app.ask.hide`（`Alt+H`）或 Hide 会将表单折叠为一行。
   具有 `<booldeck>` 牌组的表单会改为以滑动牌组打开：牌堆顶部有一张卡片，向右（是）、向左（否）或跳过作出决定，并可从上方添加备注；作出决定后会移动到下一张未决定的卡片（循环回绕），向下则后退一张。后退到的卡片会保留其判定和备注，直到被更改，因此 `Enter` 会在每张卡片都有判定后发送，无论牌堆当前停在哪。TUI 将牌组绘制为栅格化为字符的 3D 卡片（图片作为卡面上的彩色字符）：牌堆斜着发出顶牌然后稳定，已决定的卡片滚转翻离并盖上其判定印记，同时下一张升起，后退的卡片则飞回且仍带印记；字母随卡片整体移动，在卡片倾斜时跨行断开。它还会显示顶牌前一张得到的标记（`»` 跳过，有备注时为 `✎`）、顶牌下方的备注、每张卡片一个圆点，以及按键（`←`/`h`/`n` 否、`→`/`l`/`y` 是、`s` 跳过、`↑`/`k` 备注、`↓`/`j`/`Backspace`/`u` 后退；按住按键只决定一张卡片）。打开的备注会接管按键：`Enter` 保存（空白则移除），`Escape` 保留已保存的备注。Tern 绘制 Tinder 风格的卡片，由指针抛出（`actions.swipe`，向上跳过），带有印记、重访卡片的判定以及每张卡片卡面上的备注，并有环绕式的返回/否/备注/是/跳过按钮；备注按钮在牌组下方打开一个带 Keep/Save 的编辑器，决定卡片的按钮会保存打开的备注。每个圆点在悬停时预览其卡片（问题、文本、判定、备注），点击时将其带到顶部（`go:<card>`）。提交会发送到目前为止已决定的卡片。ACP 将每张卡片作为可选布尔值询问；RPC 主机用布尔值回答每张卡片。
7. 否则（没有 `formDialog` 的扩展 UI）它会按顺序遍历具名字段，然后每张具名卡片作为一个包含其两侧和 `Skip` 的 `select`（第一张卡片的标题携带表单文本）。每个提示的标题是其字段周围的表单文本（分区图例以及自上一个字段以来的段落、列表、`<pre>` 块和表格，其自身选项之间的文本，以及对于最后一个字段，其后的文本，作为以空行分隔的纯文本），后跟字段的问题：
   - 单选组 / 单选 select：一个 `select`，打开时定位在预选项上
   - 复选框组 / 单个复选框 / 多选 select：一个带 `Done selecting` 行的复选框 `select` 循环（当必填组尚未勾选任何内容时隐藏）
   - 空的单行输入：带 placeholder 的 `input`
   - textarea 或预填 input：带当前文本的 `editor`
   - 文本答案会带着校验错误反复询问，直到有效
8. 超时会提交表单的当前值：在回退方案中，未回答字段保留其默认值，复选框组保留到目前为止已勾选的内容。设置 `details.timedOut`。
9. 用户取消会中止工具上下文并抛出 `ToolAbortError("Ask tool was cancelled by the user")`。

## 副作用

- 用户可见提示 / 交互 UI
   - 可用时使用 `context.ui.formDialog(...)`；否则使用 `context.ui.select(...)`、`input(...)` 和 `editor(...)`。
   - 当会话具有本地 UI 时发送终端通知，除非 `ask.notify=off`。
   - 当 `speech.enabled=true` 时通过语音合成器朗读字段问题。
- 会话状态
   - 读取计划模式状态以禁用超时。
   - 在无头使用或用户取消时调用 `context.abort()`。
- 后台工作 / 取消
   - 将 UI 等待包装在 `untilAborted(...)` 中，因此中止信号会中断待处理对话框。用户入队的消息会以 `ToolAbortError("Ask interrupted by message")` 关闭对话框，而不会中止轮次。

## 限制与上限

- 未知参数会因 `AskTool.strict=true` 而被拒绝。
- `ask.timeout` 默认为 `0` 秒（禁用）。计划模式始终禁用它。
- 在回退方案中，`editor` 提示（textarea、预填 input）没有超时；`select` 和 `input` 提示有超时。报告呈现/重置事件的提示界面会在这些事件处启动或重新设定截止时间；否则计时器在请求提示时启动。
- `execute` 首先等待同批次中所有较早调用（`ctx.toolCall.earlierSettled`），包括较早的 `ask`，因为对话框界面是共享的。
- `<booldeck>` 表单只包含卡片（隐藏输入除外）；牌组与其他具名控件并存、卡片缺少 `name`、或两张卡片共享一个名称，都会在显示任何内容之前返回一个列出每个问题的错误文本结果。
- 图片在表单打开期间于后台加载：每张最多 10 MiB，远程图片在 10 秒内；支持 PNG、JPEG、GIF、WebP 和 SVG。失败的图片显示其 `alt` 和原因。只有交互式 TUI/Tern 表单会绘制它们；回退提示和 ACP 不显示图片。

## 错误

- 缺少交互 UI：抛出 `ToolAbortError("Ask tool requires interactive mode")`。
- 用户取消：抛出 `ToolAbortError("Ask tool was cancelled by the user")`。
- 输入期间的中止信号：转换为 `ToolAbortError("Ask input was cancelled")`。
- 没有具名控件：文本错误结果，`details.answers` 为空。

## 备注

- `/tree` 的重新回答会从持久化的 `ask` 调用中恢复原始 `html`，并重新打开表单以创建同级的答案分支；没有 `html` 字符串的调用（旧版 `questions` 会话）会回退为普通的叶子移动。
- 扩展为它们自己的提示保留 `ui.askDialog`（基于问题）；只有该工具使用表单。
