---
title: "SDK"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/sdks"
published: true
---

四个库替你说 TSP，分别有 Rust、Python、Go 和 TypeScript 版本。它们位于 stencil-hq/tern 仓库的 [`sdk/`](https://github.com/stencil-hq/tern/tree/main/sdk) 文件夹中，并在传输线上逐字节一致。

每个 SDK 都以带类型的 props 构建每个 kind：[`button`](/notes/tern/elements/input/#button)、[`stats`](/notes/tern/elements/data/#stats)、带文本、徽章、按钮和迷你图单元格的可选择 `table`、带控件的 `card` 头、分段的 `tabs`，以及 `open` 的 `font` 选项。用它们构建应用之前先读[设计视图](/notes/tern/guides/design/)：它说明该伸手拿哪一个，让你的程序不用样式表就长得像 Tern 自己的。

| 语言 | 包 | 构建器 |
| --- | --- | --- |
| Rust | crate `tern-sdk`（[`rust/`](https://github.com/stencil-hq/tern/tree/main/sdk/rust)） | `ui::card().head("…").child(…)`，处理器为你的消息类型 |
| Python | `tern-sdk`，`import tern_sdk`（[`python/`](https://github.com/stencil-hq/tern/tree/main/sdk/python)） | `ui.card(…, head="…")`，处理器为可调用对象 |
| Go | `github.com/stencil-hq/tern/sdk/go/tern`（[`go/tern/`](https://github.com/stencil-hq/tern/tree/main/sdk/go/tern)） | `ui.Card{Head: ui.T("…")}`，处理器为函数 |
| TypeScript | `@stencil-hq/tern`（[`typescript/`](https://github.com/stencil-hq/tern/tree/main/sdk/typescript)） | TSX：`<card head="…">`，处理器为 props |

同一张卡片，在 Tern 中留在回滚缓冲里，在其他任何地方打印为纯文本：

```rust
tern_sdk::print(
	ui::card().head("cargo test").status(ui::Status::Done).child(ui::md("All **42** tests pass.")),
	PrintOptions::new(),
)?;
```

```python
tern_sdk.show(ui.card(ui.md("All **42** tests pass."), head="cargo test", status="done"))
```

```go
tern.Print(ctx, tern.Main(ui.Card{
	Head:     ui.T("cargo test"),
	Status:   ui.Done,
	Children: ui.Nodes(ui.Md{Text: "All **42** tests pass."}),
}), tern.PrintOptions{})
```

```tsx
await print(
   <card head="cargo test" status="done">
      <md>{'All **42** tests pass.'}</md>
   </card>
);
```

## 它们替你做什么

| 协议部分 | SDK |
| --- | --- |
| [Transport](/notes/tern/protocol/transport/) | 为每条消息分帧，在 Tern 解析器能把每一块整体读回的 `apc` 上限处分块正文，并编码 blob，返回点名每个 blob 的 SHA-256 id。其输入解析器把 `tsp;r` 和 `tsp;e`（APC 或 OSC 877）从 pty 输入中拆出来，按键原样放行；括号粘贴内的文本绝不会被当作 TSP 读。 |
| [Handshake](/notes/tern/protocol/handshake/) | 把 tty 置为 raw 模式，带 DA1 发送 `hello`，并在 `TERN_TSP=0`、无 tty、在 screen 或 zellij 内、DA1 先应答或一秒之后报告没有 TSP。在 tmux 内，只有当 Tern 绘制该会话时才探测，只用 `hello` 并保持该面板的 `allow-set-title` 关闭直到它停止（[tmux 之内](/notes/tern/protocol/handshake/#inside-tmux)）。让 `cols`、`dark` 和 `reduceMotion` 保持最新，并暴露 `hour12`（不发送它的终端为 false）。 |
| [Surfaces](/notes/tern/protocol/surfaces/) | 打开、设定样式并关闭 surface；关闭时发送最后一个待发帧，然后 `x`，撤销其终端模式并排空输入，让没有应答到达 shell。 |
| [Documents and Frames](/notes/tern/protocol/documents/) | 渲染整个视图并只发送差异，其 id 的派生方式与 Tern 的[插件 worker](/notes/tern/guides/blocks/#regions-node-ids-and-keys) 完全一致：`main.<key or index>…`。按后缀增长的文本以 `append` 发出。 |
| [Input and Events](/notes/tern/protocol/input/) | 解码按键（legacy xterm、kitty `CSI u`、粘贴），并把每条事件按其 surface 和节点 id 路由到该节点上的处理器；其余到达你的循环。 |
| [流控](/notes/tern/protocol/operations/#flow-control) | 最多保持 `credits` 帧未获确认，并把等待期间每次渲染折叠进一帧。 |
| [调试](/notes/tern/protocol/operations/#debugging) | `TERN_TSP_RECORD=<file>` 把每条消息记录为 JSONL，供 `surface-play` 使用。 |

两个助手覆盖大多数 CLI：`print`（Python 中为 `show`）在一个停留为命令输出的 `flow` surface 里绘制静态视图，`ask` 显示一个表单并返回提交它的动作，连同表单的 `values`。`plain` 把任何视图渲染为纯文本供回退使用。

每个 SDK 自带同样的五个示例：`table`（用 `print` 的目录列表）、`ask`（[上面的会话](/notes/tern/protocol/#a-whole-session)的表单）、`progress`（一张运行中卡片里的流式构建日志）、`chat`（一个 inline surface，带一个由程序用按键驱动的停靠编辑器）和 `dashboard`（一个以 sans 字形呈现的全屏应用，把[设计指南](/notes/tern/guides/design/)的配方组合在一起：一个头行、一条扁平的 stats 条、盖在三个视图上的 tabs，每个视图是一个全宽可选表格旁挨着一张装着主操作的详情卡片、dock 里的确认条和按键图例，以及实时更新）。

在 Tern 之外，`plain` 把每个 kind 写成文本：`button` 为 `[Label]`，`stats` 每格为 `label: value (sub)`，表格单元格为其文本（按钮单元格 `[Label]`，迷你图为 `▁▂▅` 块）。
