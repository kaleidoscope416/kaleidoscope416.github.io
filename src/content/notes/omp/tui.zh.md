---
title: "扩展与自定义工具的 TUI 集成"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tui'
published: true
---

本文档介绍 `packages/coding-agent` 和 `packages/tui`（`@oh-my-pi/pi-tui`）目前用于扩展 UI、自定义工具 UI 和自定义渲染器的 **当前** UI 契约。

## 该子系统是什么

运行时分为两层：

- **UI 库（`packages/tui`）**：响应式运行时与 JSX、保留节点树、原生后端（Tern Surface Protocol）与终端后端（布局、按种类的绘制器、焦点/输入控件、帧写入器）、终端驱动（I/O）、文本与主题。
- **集成层（`packages/coding-agent/src/ui/**`、`src/modes/**`）**：交互式 shell、屏幕、工具呈现器，以及负责挂载扩展/自定义工具视图、接入键位绑定/主题并恢复 composer 的控制器。

## 按模式划分的运行时行为

| 模式                | `ctx.ui.custom(...)` 可用性 | 说明                                                                                                                          |
| ------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 交互式 TUI          | 支持                              | 视图显示在 composer 的位置或作为覆盖层显示，获得焦点，且必须调用 `done(result)` 才能完成。                                   |
| 后台/无头           | 不可交互                          | UI 上下文为空操作（`hasUI === false`）。                                                                                       |
| RPC 模式            | 不挂载                            | `custom()` 被实现为不受支持的 UI 并返回 `undefined as never`；不要在 RPC 处理器中依赖交互式 UI。                              |

如果你的扩展/工具可以在无头模式下运行，请使用 `ctx.hasUI` / `pi.hasUI` 进行保护。RPC 可以为基于协议的对话框暴露 `hasUI === true`，但仍不支持 `custom()`；仅凭 `hasUI` 不能保证组件可以被挂载。

## 项目本地的 TUI 调试工具

`.omp/tools/tui.ts` 提供本仓库的 `tui` 调试工具。`start` 接受 TypeScript/JavaScript `file`（用 Bun 运行；在编译后的 `omp` 二进制下，使用 `PATH` 中的 `bun`）或带独立 `args` 的可执行 `bin`。
Windows 使用原生 ConPTY，不需要 POSIX shell；macOS/Linux 使用 Bun 的 PTY。
调试连接使用 Windows 命名管道或 POSIX Unix socket。
在 Windows 上，`start` 和 `resize` 使用原生 `normalizePtyDimensions(cols, rows)` 辅助函数，返回限制在 20–400 列和 5–200 行范围内的整数尺寸。
PTY、模拟屏幕和报告的尺寸使用相同的有效尺寸。

`screen`、`send`、`resize` 和 `stop` 也适用于没有 `OMP_TUI_DEBUG` 服务器的程序。渲染器查询（`info`、`tree`、`values` 和 `frame`）需要 omp/pi-ui 宿主：当设置 `OMP_TUI_DEBUG` 时，`startHost`（`packages/tui/src/host.ts`）会惰性加载 `packages/tui/src/debug/server.ts` 中的服务器。
`packages/tui/examples/debug-demo.tsx` 是一个可用于试用这些查询的最小宿主。

服务器每行应答一个 JSON 对象：

| 操作 | 应答 |
| --- | --- |
| `text` | 最后呈现帧中屏幕上的 `lines`（全屏层在备用屏幕上的行）、`window_top`（视口上方的历史行）、`alt_screen`、`cursor`（`{x, y, visible}`，隐藏时不存在）。首帧之前为 `no frame painted yet`。 |
| `frame` | `lines`：终端确认写入的每一行历史行，然后是屏幕行。 |
| `tree` | `root`：一个持有 `main` 和 `dock` 区域节点的 `surface` 节点；`overlays`：每个 `layer` 节点一条记录，包含 `band`（其 `anchor`/`size`）和 `hidden`。节点带有 `kind`、`id`（节点键）、`hidden`、`focused` 和 `focusable`（终端渲染器将按键路由到该种类的控件）。 |
| `values` | 对每个带有终端控件的节点以及焦点节点：其线上属性（wire props，不含 `term` 和函数属性）和控件状态，键为 `kind#key` 或 `kind[region:index.index…]`。 |
| `info` | `columns`、`rows`、`pid`、`native`、`overlays`（layer 节点）、`focused`（种类）、`focus`（`region:keypath`）、`alt_screen`、`cursor`。 |
| `doc` | `doc`：每个区域描述为其原生（TSP）树（`describeTree`），外加焦点键路径。两个渲染器都提供。 |
| `tsp` | `native`，以及 `frames`：原生 surface 发送的最近 TSP 帧（保留 64 个；`n` 用于限制数量）。 |
| `keys`、`bytes`、`paste`、`mouse` | 注入输入：组合键与字面量会被编码为终端字节，由驱动的输入解码器解码，并分发给驱动的输入监听器，因此拦截器、焦点路由和 `onKey` 会将其视为真实输入。`paste` 投递一个粘贴事件。 |
| `quit` | 应答、停止宿主并以 0 退出。 |

没有组件矩形：覆盖层的 `band` 就是 layer 节点的 `anchor`/`size` 属性，`values` 报告属性和控件状态，`doc` 描述实时 surface。原生（Tern）surface 没有终端帧：`text` 和 `frame` 应答 `native surface: the terminal renders it`；在那里使用 `doc`、`tsp`、`tree` 和 `values`。

`send` 接受字面文本以及 `\e`、`\r`、`\n`、`\t` 和 `\xNN` 转义。
在 Windows 上，每个载荷必须包含完整、有效的 UTF-8；无效或截断的序列会在写入任何输入之前被拒绝。任意非 UTF-8 字节（如 `\x9b` 8 位 CSI）不受 Windows PTY 字符串 API 支持。
请改用兼容 UTF-8 的 `\e[` CSI 序列。macOS/Linux 保留原始字节。

使用 `bun install --cwd .omp/tools` 安装该工具的依赖。
原生 PTY API 变更需要在运行该工具之前用 `bun --cwd=packages/natives run build` 重新构建 addon。
使用 `bun test ./.omp/tests/tui.test.ts` 运行其真实 PTY 回归测试。CI 仅在 Linux 上运行它们；Windows 特有测试用例仅在本机 Windows 宿主上运行。

## 组件模型（`@oh-my-pi/pi-tui`）

- **信号（Signals）**（`packages/tui/src/reactive.ts`）：`signal`、`computed`、`effect`、`batch`、`untrack`、`onCleanup`、上下文。同步且无毛刺（glitch-free）。
- **无编译器的 JSX**（`jsx-runtime.ts`、`element.ts`）：在 `.tsx` 文件开头使用 `/** @jsxImportSource @oh-my-pi/pi-tui */`。函数组件只运行一次；作为属性或子节点传入的函数是响应式的。控制流：`Show`、`For`、`Index`、`Switch`/`Match`、`Dynamic`（`flow.ts`）。
- **节点（Nodes）**（`node.ts`）：小写标签创建保留的 `UiNode`。它们的种类是 TSP 线上种类（`col`、`row`、`text`、`md`、`code`、`card`、`spinner`、`list`、`picker`、`editor` 等）加上终端专用的 `canvas`。节点拥有响应式属性、子节点、`key` 以及处理函数（`onSelect`、`onActivate`、`onRange`、`onAction`、`onChange`、`onEdit`、`onSend`、`onKey`、`onPaste` 等）。
- **Surface**（`surface.ts`）：`createSurface(template)` 构建三个区域：`main`（对话流记录；`settle(node)` 将块标记为最终状态，以便终端后端将其写入 scrollback 一次）、`dock`（实时界面元素，例如 composer）和 `layer`（覆盖层；全屏层使用备用屏幕）。surface 拥有键盘焦点。
- **Host**（`host.ts`）：`startHost({ surface, theme, onKey, intercept, … })` 在终端支持 TSP（Tern）时原生渲染 surface，在其他所有情况下使用终端后端渲染。

### 终端后端：绘制器、角色、控件

- **绘制器（Painters）**（`packages/tui/src/term/paint.ts`、`term/painters/*`）：`definePainter(kind, painter)` 注册 `paint(node, cx) → Block`（`rows`、可选光标、命中矩形、图像）。块按节点、宽度及其读取的信号进行缓存。
- **角色（Roles）**：`defineRolePainter(kind, role, painter)` 为 `role` 属性匹配的节点覆盖某一类的外观；coding-agent 用它来实现保持特定外观的屏幕（`packages/coding-agent/src/ui/styles/**`）。
- **控件（Widgets）**（`term/widgets.ts`、`term/widgets/*`）：`defineWidget(kind, widget)` / `defineRoleWidget` 为可聚焦种类提供 `key`、`paste` 和 `mouse` 行为。控件发出与 Tern 终端相同的事件（`editor` 编辑、`picker` 选择/激活、`button` 动作）。

Coding-agent 将 surface 包装在 `Shell`（`packages/coding-agent/src/ui/shell/shell.ts`）中：控制器追加对话记录块（`shell.transcript`）、填充 dock 槽位（`shell.dock`）并打开覆盖层；它们从不自行构建区域。

## 渲染约束（终端安全）

节点由 pi-tui 布局和绘制；你只需在 rows 对象（`{ render(width): string[] }`，绘制为 `canvas` 节点）中自行管理宽度：

1. 宽于 `width` 的行会被截断；无论如何请返回宽度安全的行。
2. **测量视觉宽度**，而非字符串长度：`visibleWidth()`。
3. 使用 `truncate()` / `wrap()` 对 ANSI 感知的文本进行**截断/换行**。
4. 使用 `replaceTabs()` 清理外部内容中的**制表符**。

这四者都来自 `@oh-my-pi/pi-tui/text/width`。

```ts
import { replaceTabs, truncate } from "@oh-my-pi/pi-tui/text/width";

const rows = { render: (width: number) => lines.map(line => truncate(replaceTabs(line), width)) };
```

## 输入处理与键位绑定

### 按键

在终端后端中，按键首先从焦点节点沿焦点路径向上提供给 `onKey(key)` 处理函数（返回 `true` 可阻止继续传递），然后提供给焦点种类的控件（`editor` 会将其转换为 `edit` 事件），最后提供给宿主的全局 `onKey`。`KeyEvent.id` 是规范化的（`ctrl+c`、`shift+enter`、`up`、`a`）；`kind` 为 `press`、`repeat` 或 `release`。`ctx.ui.custom` 中的 rows 对象则改在 `handleInput(data)` 中接收原始按键和粘贴输入。

### 匹配应用键位绑定动作

扩展 UI 工厂函数会收到一个 `KeybindingsManager`（交互模式；一个携带默认绑定的内存实例，而非用户的 `keybindings.yml`），因此你可以匹配动作 ID 而不是硬编码按键：

```ts
<col onKey={key => (keybindings.matches(key, "app.interrupt") ? (done(undefined), true) : false)}>…</col>
```

### 内置控件遵循键位映射

pi-tui 的终端控件（`picker`、`prefs`、`menu`、`button`/`buttons`、`editor`/`input`）从控件键位映射读取按键，而不是使用固定的按键 ID：`select.up`/`down`/`pageUp`/`pageDown`/`confirm`/`cancel` 以及 `editor.*` 移动和编辑动作（`@oh-my-pi/pi-tui/term/keymap`）。当键位映射加载或重新加载时，omp 用用户的 `tui.select.*`、`tui.editor.*` 和 `tui.input.newLine` 绑定填充它（`setWidgetKeymap`），因此你 UI 中的列表或文本字段无需自行匹配按键即可遵循重新映射。以 `esc`（或 `enter`）为键的 picker 动作也会在其他 `select.cancel`（`select.confirm`）按键上运行。

### 鼠标

要在终端覆盖层中接收滚轮输入，请使用 `ctx.ui.custom(factory, { overlay: true, mouse: "click" })` 打开它。使用 `"drag"` 还可获得按键拖拽，使用 `"any"` 可获得所有移动。`"off"` 禁用报告；省略则继承底层模式。关闭覆盖层会恢复该模式。

`<canvas>` 通过 `onMouse(event)` 在其绘制的行上接收报告。`row` 和 `col` 是从零开始的 canvas 坐标。滚轮刻度使用 `button: "wheel-up"` 或 `"wheel-down"`（还有 `"wheel-left"` 和 `"wheel-right"`），并带有 `action: "press"`。返回 `true` 以消费该报告。Canvas 的 `onMouse` 仅限终端；它在 Tern 中不会运行。

## 焦点、覆盖层与光标

- surface 跟踪一个焦点节点；两个后端都在那里绘制插入符/焦点环并将按键路由到它。
- 不带选项的 `ctx.ui.custom(factory)` 将视图显示在 composer 位置（在 Tern 中位于其正上方：视图持有按键时，composer 折叠为视图下方的一行）；`{ overlay: true }` 将其绘制在对话记录之上，`fullscreen: true` 则绘制在备用屏幕上。`onHandle` 接收 `{ closed, close(), isFocused() }`；`isFocused()` 报告键盘焦点是在覆盖层上还是在其内部的某个节点上。
- `editor`/`input` 节点自行放置终端光标；rows 对象没有光标。

### 内置全屏 surface

coding-agent 集成还会在 `ctx.ui.custom(...)` 之外挂载内置全屏 surface。[Agent Hub](/notes/omp/agent-hub/) 是子代理的实时名册与控制 surface。其文件支持的对话记录查看器在打开时借用备用屏幕，关闭后再恢复其下的 Hub 显示。

## 挂载点与返回契约

## 1）扩展 UI（`ExtensionUIContext`）

当前签名（`extensibility/extensions/types.ts`）：

```ts
custom<T>(factory: ExtensionCustomFactory<T>, options?: ExtensionCustomOptions): Promise<T>

type ExtensionCustomFactory<T> = (
  ui: ExtensionUiHost, // requestRender(), size(), suspend(run)
  theme: ExtensionTheme,
  keybindings: KeybindingsManager,
  done: (result: T) => void,
) => ExtensionRender | Promise<ExtensionRender>;
```

`ExtensionRender`（`extensibility/extensions/render-types.ts`）是 pi-tui 节点或 rows 对象（`render(width)`、可选的 `handleInput(data)`、`dispose()`）。

交互模式下的行为（`extension-ui-controller.ts`）：

- 保存 composer 文本。
- 不带 `options.overlay` 时，在 composer 位置显示你的视图（Tern 会保留 composer 并折叠在其下）；带该选项时则作为覆盖层显示（`fullscreen` 使用备用屏幕）。
- `options.onHandle` 接收覆盖层句柄。
- `options.signal` 会中止流程并以 signal 的原因（或 `AbortError`）拒绝其 promise；取消之后返回的视图会被释放而不是挂载。
- 聚焦你的视图：节点根会获得焦点（用 `onKey` 处理按键）；rows 对象则在 `handleInput` 中接收原始输入。
- 在 `done(result)` 时：释放视图，关闭存在的覆盖层，恢复 composer 及其文本，并兑现 promise。
  调用 `done(...)` 以成功完成；工厂函数失败和信号取消会拒绝 promise。

## 2）Hook/自定义工具 UI 上下文（`HookUIContext`）

`extensibility/hooks/types.ts` 中的 `custom(factory)` 接受与 `ExtensionUIContext.custom` 相同的工厂函数（无选项）。当 hook 也可能在无头模式下运行时，请用 `pi.hasUI` 保护仅限终端的 UI。

## 3）自定义工具调用/结果渲染器

自定义工具和扩展工具可以从以下方法返回 `ExtensionRender`：

- `renderCall(args, options, theme)`
- `renderResult(result, options, theme, args?)`

`options`（`RenderResultOptions`，`tools/details/renderer.ts`）包含 `expanded`、`isPartial`、`spinnerFrame?`，以及诸如 `argsComplete` 之类的调用状态标志。

`packages/coding-agent/src/ui/tools/legacy.ts` 运行这些 hook 并在自定义工具框内绘制它们的各部分。节点会由终端和 Tern 绘制；rows 对象仅由终端绘制（Tern 保留通用的工具卡片）。参见[渲染扩展点](/notes/omp/extensions/#rendering-extension-points)。

## 生命周期与取消

- 节点随视图一起释放；在视图内使用 `onCleanup` 为定时器、子进程、监视器或 socket 注册清理逻辑，或在 rows 对象上使用 `dispose()`。清理必须幂等。
- `done(...)` 应从你的视图中恰好调用一次。
- 对于可取消的长时间运行的 UI，通过 `options.signal` 传入 `AbortSignal`，或使用你自己的取消键调用 `done(undefined)`。

## 暂停状态

`/pause` 屏幕以 ANSI 和 TSP 显示相同的本地轮次与任务状态：正在收尾（draining）的轮次和正在运行的任务计入，而挂起或已完成的轮次不计入。当两个计数都达到零时，它隐藏这些行并发出就绪信号。这些计数仅涵盖 OMP 跟踪的工作，而非设备范围的空闲状态。

## 真实的扩展命令自定义视图示例

```tsx
/** @jsxImportSource @oh-my-pi/pi-tui */
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import { signal } from "@oh-my-pi/pi-tui";

export default function extension(pi: ExtensionAPI): void {
	pi.registerCommand("pick-model", {
		description: "Pick a model profile",
		handler: async (_args, ctx) => {
			if (!ctx.hasUI) return;

			const cursor = signal("fast");
			const selected = await ctx.ui.custom<string | undefined>((_ui, _theme, keybindings, done) => (
				<picker
					items={[
						{ id: "fast", label: "Fast" },
						{ id: "balanced", label: "Balanced" },
						{ id: "quality", label: "Quality" },
					]}
					selected={cursor}
					onSelect={id => cursor.set(id)}
					onActivate={id => done(id)}
					onKey={key => (keybindings.matches(key, "app.interrupt") ? (done(undefined), true) : false)}
				/>
			));

			if (selected) ctx.ui.notify(`Selected profile: ${selected}`, "info");
		},
	});
}
```

## 关键实现文件

- `packages/tui/src/reactive.ts`、`element.ts`、`flow.ts`、`node.ts` —— 信号、JSX、控制流、节点模型。
- `packages/tui/src/surface.ts` / `host.ts` —— 区域、焦点、settle；原生与终端渲染。
- `packages/tui/src/term/paint.ts`、`term/painters/*`、`term/widgets.ts`、`term/widgets/*`、`term/keymap.ts` —— 绘制器、角色、控件、控件键位映射。
- `packages/tui/src/driver/input/*` —— 终端输入解码（`keys.ts`：按键 ID）。
- `packages/tui/src/text/width.ts` —— 宽度/截断/换行/制表符基础函数。
- `packages/coding-agent/src/config/keybindings/keybindings.ts` / `app-keybindings.ts` —— 动作映射、磁盘加载、控件键位映射填充。
- `packages/coding-agent/src/ui/shell/*` —— 交互式 shell（对话记录、dock、覆盖层）。
- `packages/coding-agent/src/modes/controllers/extension-ui-controller.ts` —— 扩展/hook/自定义工具 UI 的交互式挂载/卸载。
- `packages/coding-agent/src/ui/extensions/render-output.tsx` —— 将 `ExtensionRender` 转换为节点（rows → `canvas`）。
- `packages/coding-agent/src/extensibility/extensions/types.ts`、`render-types.ts` —— 扩展 UI 与渲染器契约。
- `packages/coding-agent/src/extensibility/hooks/types.ts` —— hook UI 契约。
- `packages/coding-agent/src/extensibility/custom-tools/types.ts` —— 自定义工具执行/渲染契约。
- `packages/coding-agent/src/ui/tools/legacy.ts` —— 运行 `renderCall`/`renderResult` hook。
- `packages/coding-agent/src/tools/context.ts` —— 工具 UI 上下文传播（`hasUI`、`ui`）。
