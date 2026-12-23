---
title: "脚本"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts"
published: true
---

Tern 可以由脚本驱动：由命令组成的纯文本文件，用来打开面板、向 shell 输入、点击、按键、把功能置于给定状态并截图。同样的命令也可以通过控制端点逐条发送给运行中的窗口。Tern 自己的截图和回归场景（`app/tern/goldens/*.txt`）就是脚本。

```text
# A split with git status beside a listing.
size 1280 800
ready
split right
run "git status"
expect "On branch"
focus left
run "ls"
shot split-status
```

## 运行脚本

| 命令 | 作用 |
| --- | --- |
| `tern shot [SCENARIO...] [--out DIR] [--size WxH[@S]] [--scale S] [--theme light\|dark\|both] [--flat]` | 在屏幕外运行场景，并为每条 `shot` 命令写出一张 PNG 及其布局 JSON，输出到 `DIR/<scenario>/`（默认 `target/shots/tern`）。`SCENARIO` 是一个 `.txt` 文件、一个存放这些文件的目录，或一个 Tern golden 的名称。 |
| `tern serve [--control EP] [--out DIR]` | 控制端点上的无头窗口，直到 `quit`。 |
| `tern --control EP [ARGS]` | 一个普通窗口，同时也在控制端点上监听。 |
| `tern ctl [--control EP] COMMAND...` | 向 `serve` 或窗口发送一条命令并打印其 JSON 回复。在 Tern 面板中且不带 `--control` 时：发送给显示该面板的窗口。 |
| `tern ctl [--control EP] --file SCENARIO` | 逐条发送脚本的命令，每条都等上一条的回复。 |

`EP` 是一个 Unix 域套接字路径，或 127.0.0.1 上的 TCP 端口（`0`：任意空闲端口）；`serve` 默认为 `/tmp/tern.sock`（Windows 上为临时目录中的 `tern.sock`），在 Tern 面板之外 `ctl` 也是如此。`tern help dev` 打印同样的摘要，包含每个命令族。每个回复是一行 JSON：`{"ok":true,…}` 或 `{"ok":false,"error":"…"}`。

无头运行（`shot`、`serve`）是确定性的：使用从不保存的默认设置、固定的时钟、不恢复会话、除非 `plugins fixtures` 加载 Tern 的测试插件否则没有插件，并且用合成的测试图案代替真实屏幕。

## 语法

- 每行一条命令。`#` 开始注释；空行被跳过。
- 参数以空格分隔。双引号字符串可以包含空格以及转义 `\"`、`\\`、`\n` 和 `\t`。
- 脚本选择器（`click`、`a11y`、`webview`，…）是一个参数：包含空格的要加引号。
- `ctl` 把它的词连接成一条命令行，因此脚本解析器需要加引号的文本要放在 shell 引号内：`tern ctl expect '"On branch"'`。

## 时序

每条命令在下一条运行之前先安定：动画结束，或命令等待它启动的工作（shell 提示符、git 读取、数据库查询）。依赖真实工作的等待在 20 秒后放弃并使脚本失败。在无头运行（`tern shot`、`serve`）中，命令等待真实工作时时间停止，因此无论工作耗时多久，同一个脚本给出同样的截图；录制会按真实节奏拍摄这类等待。`wait MS` 手动推进时间；`freeze-anims` 和 `motion-at MS` 停止它以捕捉飞行中的动作。

Tern 在此平台无法运行的命令会被跳过并给出警告。某些命令在前置条件不成立时停止脚本的其余部分，但不算脚本失败。

## Fixture

打开 fixture 的命令（`file fixture`、`sqlite fixture`、`board fixture`、`run` 中的 `{fixtures}`，…）从 Tern 的源码树读取它们：开发者构建中的 `app/tern/goldens/fixtures`。已发布的 Tern 需要把 `STENCIL_FIXTURE_ROOT` 设置为某个检出的 `app/tern` 才行；接受你自己路径的命令则不需要它。

## 状态

`tern ctl state` 以 JSON 打印 Tern 的状态：面板、标签页、会话、设置以及每种块的一个条目（`file_blocks`、`git_blocks`、`sqlite_blocks`、`carly`，…）。脚本用它检查一条命令做了什么；下方每一页都写明它填充的部分。

## 命令族

脚本混合三类命令：harness 的输入与捕捉命令，每个 Stencil 应用共享；控制命令，只有控制端点应答；以及 Tern 自己的命令，按 Tern 所驱动的部分分组。

| 命令族 | 命令 | 页面 |
| --- | --- | --- |
| Harness | `size`, `wait`, `move`, `down`, `up`, `click`, `dblclick`, `hover`, `key`, `type`, `wheel`, `swipe`, `touch`, `drop`, `shot`, `record`, `freeze-anims`, `motion-at`, `appearance`, `menu`, `a11y`, `dialog`, `webview`, `spelling`, … | [Harness 命令](/notes/tern/scripts/harness/) |
| 控制 | `dump`, `tree`, `pick`, `state`, `stats`, `layers`, `a11y`, `menus`, `system`, `css`, `perf`, `trace`, `resize`, `quit`, `webcall`, `webreports` | [控制命令](/notes/tern/scripts/control/) |
| 终端与面板 | `ready`, `git-read`, `link-read`, `run`, `expect`, `expect-gone`, `expect-cursor`, `finished`, `exited`, `completing`, `split`, `close`, `zoom`, `equalize`, `focus`, `resize`, `tab`, `rename`, `palette`, `find`, `context`, `font`, `ui-font-size`, `font-family`, `font-weight`, `adjust-cell-height`, `adjust-cell-width`, `font-thicken`, `padding`, `ui-font`, `code-font`, `program-icon`, `decorations`, `layout`, `theme`, `themes`, `scroll`, `copy`, `alert`, `inbox`, `peek`, `power-off`, `feed`, `surface-play`, `plugins` | [终端与面板](/notes/tern/scripts/terminal/) |
| 标签页与导航 | `tabs`, `filter`, `widgets`, `pane-headers`, `style`, `interface-style`, `picker`, `goto`, `insert-path`, `running`, `drag-pane`, `move-pane`, `tidy`, `previous-tab`, `cross-session-click` | [标签页与导航](/notes/tern/scripts/navigation/) |
| 会话与块 | `session`, `sessions`, `block`, `agent-command`, `new-blocks`, `confirm-close` | [会话与块](/notes/tern/scripts/sessions/) |
| 远程主机 | `remote` | [远程主机](/notes/tern/scripts/remote/) |
| 偏好 | `prefs` | [偏好](/notes/tern/scripts/prefs/) |
| 浏览器块 | `browser` | [浏览器块](/notes/tern/scripts/browser/) |
| 画中画 | `pip` | [画中画](/notes/tern/scripts/pip/) |
| 文件面板 | `files` | [文件面板](/notes/tern/scripts/files/) |
| 文件块 | `file` | [文件块](/notes/tern/scripts/file/) |
| 任务管理器 | `procs` | [任务管理器](/notes/tern/scripts/procs/) |
| 屏幕块 | `screen` | [屏幕块](/notes/tern/scripts/screen/) |
| Git 块 | `git` | [Git 块](/notes/tern/scripts/git/) |
| SQLite 块 | `sqlite` | [SQLite 块](/notes/tern/scripts/sqlite/) |
| Notebook 块 | `notebook` | [Notebook 块](/notes/tern/scripts/notebook/) |
| 面板块 | `board` | [面板块](/notes/tern/scripts/board/) |
| 画布块 | `canvas` | [画布块](/notes/tern/scripts/canvas/) |
| 工作平面 | `workplane` | [工作平面](/notes/tern/scripts/workplane/) |
| 性能分析块 | `profile` | [性能分析块](/notes/tern/scripts/profile/) |
| 账户、更新与云 | `account`, `update`, `kickoff` | [账户、更新与 Kickoff](/notes/tern/scripts/status/) |
| Carly | `carly` | [Carly](/notes/tern/scripts/carly/) |

git、notebook、Carly 和 kickoff 命令只在桌面构建上运行。

## 另见

- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：从脚本测试一个插件。
- [命令行](/notes/tern/reference/cli/)：`tern plugin` 命令。
