---
title: "Tern 文档"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern"
published: true
---

Tern 是一款面向 macOS、Windows 和 Linux 的终端，并提供 iPhone、iPad 和 Android 应用。这些文档分为两部分：

- **使用 Tern：** [用户指南](/notes/tern/guide/)介绍 Tern 能做什么以及如何使用它：标签页与会话、终端、文件、git、代理（agents）、块（blocks）、远程主机、设置、快捷键与故障排查。从[入门](/notes/tern/guide/getting-started/)开始。
- **扩展 Tern：** 下方的 Plugin SDK 介绍如何用 Luau 编写插件，以及如何从任意程序绘制原生视图。

## Tern Plugin SDK

Tern 插件是扩展和修改 Tern 的 Luau 包。插件可以添加块类型（从 Lua 绘制的原生面板）、以命令透镜（command lens）的形式读取 shell 命令的输出、响应面板生命周期、添加面板命令和键绑定、覆盖内置命令、路由文件打开和链接操作、格式化标签栏与窗口标题、向部件栏（widget bar）提供部件、用 CSS 重塑应用样式，以及编写窗口布局脚本。

插件是一个包含 `plugin.toml` 清单和 Luau 入口文件的文件夹。把它放在 `<config>/plugins/` 下（或用 `tern plugin link` 链接过去），它就会在这台机器上改变 Tern。

```toml
schema = 1
id = "hello"
name = "Hello"
version = "0.1.0"
host = "host.luau"
window = "window.luau"
```

### 各入口的运行位置

host 与 window 两部分运行在各自独立的 Luau VM 中。块也可以附带[受限 UI 包](/notes/tern/guides/blocks/#client-side-ui-bundles)：

| 部分 | 入口 | 运行在 | 能做什么 |
| --- | --- | --- | --- |
| **Host** | `host = "host.luau"` | 会话守护进程，或不依赖守护进程运行面板的窗口 | 块、命令透镜、面板钩子、spawn 过滤器、向面板写入 |
| **Window** | `window = "window.luau"` | 每个 Tern 窗口，在其 UI 线程上 | 命令、键绑定、覆盖、路由、chrome 格式化器、Files 面板按钮、CSS、布局、窗口事件 |
| **Block UI** | `[ui.main] entry = "ui.luau"` | 原生副本，或 web 客户端对应的 host | 使用其模型绘制并更新块；把事件回传给服务 |

host 半部分运行在面板所在的地方，因此它定义的块就是一个普通面板：附加到会话的每个窗口都会显示它，并且它能在窗口退出后继续存在。window 半部分只能看到并修改一个窗口。参见[架构](/notes/tern/concepts/architecture/)。

### 选择路径

- **以原生方式读取命令输出：** [命令透镜](/notes/tern/guides/lenses/)通过清单中的 glob 认领命令行，并把它们的输出变成表格、树和徽章。
- **添加一种面板类型：** [块](/notes/tern/guides/blocks/)把状态保存在 Lua 中，用 [         ](/notes/tern/guides/views/) 渲染视图，并处理按键和点击。
- **改变 Tern 的行为：** [命令、按键与覆盖](/notes/tern/guides/commands/)、[路由](/notes/tern/guides/routing/)、[chrome 与样式](/notes/tern/guides/chrome/)以及[布局](/notes/tern/guides/layout/)运行在 window 半部分。
- **响应 shell 的行为：** [host 钩子](/notes/tern/guides/hooks/)能看到命令的开始与结束、目录与标题的变化，还可以改写 shell 的启动方式。
- **让任意程序原生绘图：** 不是插件的 CLI、TUI 或代理可以在其 pty 上使用 [Surface Protocol](/notes/tern/protocol/)，在自己的输出流中或全屏时获得同样的原生元素。
- **查找节点类型或样式钩子：** [元素](/notes/tern/elements/)记录视图可容纳的每种类型，[视图样式](/notes/tern/styles/)记录样式表可用的每个类、属性和变量。
- **编写 Tern 脚本：** [脚本](/notes/tern/scripts/)从打开面板到截图，逐条命令驱动窗口或无头运行。
- **为 Tern 重新配色或重塑样式：** [自定义主题](/notes/tern/guides/themes/)就是一个叠加在任意主题上的 CSS 文件，无需插件。
- **使用他人编写的插件：** 没有官方注册表；[查找与分享插件](/notes/tern/guides/distribution/#finding-and-sharing-plugins)指向社区目录，并展示如何从 GitHub 仓库或其中某个文件夹安装插件。

从[入门](/notes/tern/guides/getting-started/)开始，然后阅读[示例插件](/notes/tern/examples/)：每一个都是完整且贴近实际的插件。

### SDK

SDK 是 [stencil-hq/tern](https://github.com/stencil-hq/tern) 仓库的 [`sdk/`](https://github.com/stencil-hq/tern/tree/main/sdk) 文件夹。其中 `plugins/examples/` 存放[示例插件](/notes/tern/examples/)，每个都是可独立安装的文件夹；[Surface Protocol SDK](/notes/tern/protocol/sdks/) 就在它们旁边。若只想检出 SDK：

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/stencil-hq/tern
git -C tern sparse-checkout set sdk
```

插件用于类型检查的定义文件是仓库中的
[`app/tern-plugins/types/tern.d.luau`](https://github.com/stencil-hq/tern/blob/main/app/tern-plugins/types/tern.d.luau)，与这些文档一致；`tern plugin types DIR` 会写出你的 Tern 自带的那份。

### 文档约定

代码以 Tern 运行时的 Luau 为准：支持 `--!strict`，`tern plugin types DIR` 会写出 luau-lsp 所需的 `tern.d.luau` 声明文件。写作 `<config>` 与 `<state>` 的路径是 Tern 的配置目录和状态目录（[Packages and Manifests](/notes/tern/concepts/packages/#directories)）。[API 参考](/notes/tern/reference/api/)遵循运行时自带的 `tern.d.luau` 声明；当指南与参考内容不一致时，以参考为准。

每个页面还会以 Markdown 形式发布在自身路径上，用 `.md` 取代 `.html`（如 `protocol/surfaces.md`、`index.md`），供代理和其他读取纯文本的工具使用。

安装插件意味着信任它，就像对待 Neovim 或 WezTerm 插件一样：`tern` API 可以写文件和启动进程。参见[信任与安全](/notes/tern/concepts/security/)。
