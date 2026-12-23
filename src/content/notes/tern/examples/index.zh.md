---
title: "示例插件"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/examples"
published: true
---

[SDK](/notes/tern/#the-sdk) 在
[`plugins/examples/`](https://github.com/stencil-hq/tern/tree/main/sdk/plugins/examples)
下自带八个完整插件。每一个都端到端地解决一个真实问题，而且是针对当前 API
编写的，因此也可以当作各部分如何组合的参考。每个页面先解释设计决策，然后附上完整源码。

## 示例列表

| 示例 | 功能 | 涉及的一半 | 演示的接口面 |
| --- | --- | --- | --- |
| [Terraform Plans](/notes/tern/examples/terraform/) (`terraform`) | 把 `terraform plan` 和 `tofu plan` 显示为摘要徽章、诊断信息和按操作分组的资源；点击可复制地址 | Host | 带 `match` 通配符的命令镜头、逐行解析、徽章色调、可折叠分区、通过镜头 `event` 上下文实现的点击动作、按角色限定的 manifest CSS |
| [Review Queue](/notes/tern/examples/review-queue/) (`review-queue`) | 列出等待你评审的拉取请求，每两分钟从 `gh` 轮询一次 | Host, window | 带按键、事件和保存状态的 block；带超时的 `tern.process.run`；`tern.timer` 轮询；错误视图；用 `cx:new_block` 打开该 block 的面板命令和键绑定 |
| [JSON Explorer](/notes/tern/examples/jsonx/) (`jsonx`) | 把 JSON 文件浏览为可折叠的树，并复制 jq 路径 | Host, window | 由 `files` 通配符和启动参数生成的文件型 block；尺寸检查之后的 `tern.fs.read`；列表选择与滚动；保存的状态；开关保存在 `tern.kv` 中的 `tern.route.open` |
| [Long-Running Commands](/notes/tern/examples/longrun/) (`longrun`) | 慢命令结束时弹出 toast 提示，并保留它们的历史 | Host, window | `command_started`/`command_finished` host 钩子、toast、带实时时钟的历史 block、状态段、两半共用的一个模块 |
| [Directory Variables](/notes/tern/examples/dirvars/) (`dirvars`) | 把 `.tern-env` 文件加载进每个新 shell 的环境 | Host | `spawn` 过滤器及其时限、文件变化时给出提示的 `cwd` 钩子、一个解析器模块 |
| [Project Workspaces](/notes/tern/examples/workspaces/) (`workspaces`) | 打开项目在 `.tern/workspace.json` 中描述的标签页和分屏 | Window | `cx.layout:tab` 布局、`window_start`、`new_tab` 覆盖、状态段、manifest CSS |
| [Canvas Dashboard](/notes/tern/reference/api-window/#canvas-cx) (`canvas-demo`) | 维护一个带 Refresh 动作的持久仪表盘 | Window | `cx.canvas` 所有权、副本读取、按键控补丁、仅所有者可用的 `canvas_action` 处理器 |
| [Word Hover](/notes/tern/reference/events/#editor_hover) (`word-hover`) | 在文件编辑器的悬浮卡中显示指针所指单词在文件其他位置的使用情况 | Window | `editor_hover` 事件、对未保存文本的 `ev:read()`、`ev:reply` Markdown、复数消息 |

## 该读哪个示例

| 你想… | 从这里开始 |
| --- | --- |
| 把命令输出变成原生视图 | [Terraform Plans](/notes/tern/examples/terraform/) |
| 构建带按键和保存状态的交互式 block | [JSON Explorer](/notes/tern/examples/jsonx/)，然后是 [Review Queue](/notes/tern/examples/review-queue/) |
| 在没有 host worker 的情况下显示持久内容 | [Canvas Dashboard](/notes/tern/reference/api-window/#canvas-cx) |
| 在 Tern 的文件编辑器中回答悬浮提示 | [Word Hover](/notes/tern/reference/events/#editor_hover) |
| 在后台运行程序并保持视图刷新 | [Review Queue](/notes/tern/examples/review-queue/) |
| 接管某一类文件的打开方式 | [JSON Explorer](/notes/tern/examples/jsonx/) |
| 对每个窗格中的命令做出反应 | [Long-Running Commands](/notes/tern/examples/longrun/) |
| 改变新 shell 的启动环境 | [Directory Variables](/notes/tern/examples/dirvars/) |
| 布置标签页和窗格，或替换内置命令 | [Project Workspaces](/notes/tern/examples/workspaces/) |

## 试用一个

每个示例都是一个插件文件夹，含一个 `plugin.toml`、它的 Luau 文件和一个
`README.md`。直接从 [SDK](/notes/tern/#the-sdk) 安装一份：

```sh
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/jsonx
```

或者克隆 SDK 并链接该文件夹，这样每次保存文件时 Tern 都会重新加载插件：

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/stencil-hq/tern
git -C tern sparse-checkout set sdk
tern plugin link tern/sdk/plugins/examples/jsonx
```

`tern plugin list` 显示它是否加载成功，`tern plugin unlink jsonx`
或 `tern plugin remove jsonx` 可以再把它移除。每个示例都以
`--!strict` 开头，并针对 `tern plugin types DIR` 写出的定义文件做类型检查；luau-lsp
设置见[快速上手](/notes/tern/guides/getting-started/)。

SDK 之外的插件以同样的方式从各自的仓库安装；社区目录见
[查找与分享插件](/notes/tern/guides/distribution/#finding-and-sharing-plugins)。
