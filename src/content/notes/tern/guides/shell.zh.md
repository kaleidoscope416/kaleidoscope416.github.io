---
title: "Shell 集成"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/shell"
published: true
---

Tern 的 shell 集成让面板中的 shell 告诉 Tern：每个提示符和命令从哪里开始、到哪里结束，命令是如何结束的，shell 当前在哪个目录，以及标题应该是什么。block、命令 lens、原生提示符、`command_started`/`command_finished` 钩子以及面板的忙碌状态都来自它。无需安装任何东西：Tern 在启动它认识的 shell 时把集成交给它们，位置在你自己的启动文件之后。

## Shell

| Shell | Tern 如何以集成方式启动它 | 原生提示符 |
| --- | --- | --- |
| zsh | `ZDOTDIR` 指向集成，集成再从 zsh 本来会读的地方读取你的文件（完全没有启动文件的 zsh 不被打扰，因此 `zsh-newuser-install` 仍会运行） | 每个预设；你自己的 powerlevel10k 配置（**你的 p10k 配置**） |
| bash | 交互式 shell 用 `--rcfile`，登录 shell 用 `--posix` 配合 `ENV`；集成读取你的 profile 和 `.bashrc` | 每个预设 |
| fish | 集成的目录加入 `XDG_DATA_DIRS`（`vendor_conf.d`） | 每个预设 |
| PowerShell | 你的 profile 之后 `-NoExit -Command` | 每个预设 |
| nushell | `-e "source …/tern-integration.nu"`，nu 在读完 `env.nu`、`config.nu`、其自动加载目录以及（登录 shell 时）`login.nu` 之后执行它 | 每个预设 |
| xonsh | `--rc` 指向集成，集成先读取你的运行控制文件 | 无 |
| cmd | `PROMPT` 报告目录 | 无 |
| WSL（`wsl.exe`） | 启动你发行版的登录 shell，当它是 bash 或 zsh 时以集成方式运行 | 与 bash 或 zsh 相同 |

以命令或脚本（`-c`、一个文件）启动的 shell 保持原样：只有会显示提示符的 shell 才会被集成。以 Tern 不确定是否无害的选项启动的 shell 同样保持原样。

每个被集成的 shell 除了标记之外还报告：

- 目录（OSC 7），在 shell 允许的地方随 `cd` 发生，否则在下一次提示符时；
- 窗口标题：目录，或正在运行的命令（xonsh 保留自己的）；
- 提示符处为竖线光标，命令运行时为方块光标；
- **命令 lens** 打开时，为 lens 读取的命令设置分页器变量（`GIT_PAGER=cat`、`MANPAGER=cat` 等），命令结束后还原；
- **原生提示符**打开时（Settings › Terminal › Prompt），在每个提示符处提供 shell 的状态（退出状态、耗时、任务、提示符各部分读取的变量），以及 Tern 绘制提示符所用的空白列。

它还会包装 `ssh` 以把 Tern 的 terminfo 条目带到主机上；以及在 agent CLI 以 ACP 聊天打开时包装 `claude`、`codex`、`copilot` 和 `agy`。`tern` 自己的命令行通过启动该 shell 的那个 Tern 补全。以 `?` 开头的行会询问 omp（[见下文](#asking-omp-with-)）。

### 用 `?` 询问 omp

在 zsh、bash（4.4 或更高）、fish、PowerShell 和 xonsh 中，以 `?` 开头的行是对 omp 的提问而不是命令：`? find the biggest files here`、`? why did that fail`。回车会让这一行按你输入的样子留在屏幕上，不运行任何东西；答案作为该行的输出出现在面板里：

- 当 omp 工作时，行下方的一张玻璃卡片显示 Stencil 标记以及 omp 思考流的末尾；
- 需要 omp 回答的问题以粗体显示，问题下方有一个供你输入答案的字段；
- 答案以粗体显示，到此结束；
- omp 提议的命令会取代那张卡片，其下方是它做的事。回车（或绿色的回车按钮）会把它放到你的下一个提示符处，代替 `?` 行，供你运行或编辑；Escape（或红色的退格）则不带它离开。开始输入来说明要改什么，然后回车，omp 会再次提议。

单独一个 `?` 会询问面板中的问题。在 nushell 中，空提示符处的 `?` 就是这样做；行中其他位置则输入一个 `?`。cmd 没有能接走 `?` 的行编辑器。omp 能看到目录、shell，以及你上一条命令及其退出状态；它可以在那里读取和搜索文件，但不运行任何东西。它使用 `@smol` 模型且低思考度：设置 `TERN_ASK_MODEL` 和 `TERN_ASK_THINKING` 可以更改它们。同样的对话在任何 shell 中都可以用 `tern ask QUESTION` 完成，它会打印一个命令供你采用，而不是放到提示符上。

### nushell

nushell 不需要在配置里做任何事。集成会：

- 接管 `PROMPT_COMMAND`、`PROMPT_COMMAND_RIGHT`、提示符指示器（包括 vi 模式）和多行指示器，以及当你设置它们时的 `TRANSIENT_` 对应项。你自己的提示符仍会被绘制，位于标记之内；之后你手动或通过钩子设置的提示符，从下一个提示符起又归还给你。预设使用原生提示符时，nu 只绘制 Tern 覆盖的空白列。
- 关闭 nu 自己的提示符标记、目录和标题报告（`$env.config.shell_integration.osc133`、`osc7`、`osc9_9` 和 `osc2`），它们被 Tern 的取代：nu 的命令标记不携带命令行，而 lens 和 block 需要它。
- 把自己的钩子加在你的钩子周围：最后一条命令的结束在你 `pre_prompt` 钩子之前，提示符的报告在它们之后，命令行在你 `pre_execution` 钩子之后。
- 包装你的外部补全器（`$env.config.completions.external.completer`）以补全 `tern` 的命令行，并把其他所有命令行交给你的补全器。
- 定义 `ssh`（在 macOS 和 Linux 上），以及在 agent CLI 以 ACP 聊天打开时定义 `claude`、`codex`、`copilot` 和 `agy`。它们取代你的配置中定义的同名命令。

手动搭建原生提示符的配置（打印 `npp` 状态的 `pre_prompt` 钩子、读取 `TERN_PROMPT_FILE` 的 `PROMPT_COMMAND`）可以删掉了。原生补全（Settings › Terminal › Native completion）只支持 zsh、bash 和 fish；`cd dir; program` 会在下一个提示符到来时报告 `dir`，因为 nu 在一行的命令之间没有钩子。该集成需要 nushell 0.103 或更高版本。

## 从 shell 中检测 Tern

### 环境变量

| 变量 | 设置在 | 内容 |
| --- | --- | --- |
| `TERM_PROGRAM`, `TERM_PROGRAM_VERSION` | 每个面板的程序 | `tern` 和 Tern 的版本 |
| `TERN_PANE`, `TERN_PANE_SOCKET` | Tern 会话守护进程启动的面板 | 面板的 id，以及 `tern` 命令与之通信的守护进程 socket |
| `TERN_WINDOW_KEY` | 守护进程启动的面板 | 面板所在的窗口（为空：第一个） |
| `TERN_IDENTITY` | 守护进程启动的面板 | 谁启动了面板，以 JSON 表示：从键盘到这个用户的由人和机器组成的链条（即 `tern whoami` 打印的内容） |
| `TERN_EXE` | 每个面板 | 启动它的那个 `tern` 可执行文件 |

从启动文件检查时使用 `TERM_PROGRAM=tern`：

```sh
if [ "$TERM_PROGRAM" = tern ]; then
	# set up what only makes sense in Tern
fi
```

`TERN_IDENTITY` 用于访问决策和审计（`tern whoami`、远程面板），而不是检测：它说明谁启动了面板，而且像每个变量一样，它会被面板之下运行的任何东西继承；而 `TERM_PROGRAM` 也会被其他所有自报家门的终端设置，因此在 Tern 面板中启动另一个终端时它会改变。

没有任何变量能说明现在正在绘制你输出的是哪个终端：在 Tern 中启动的 `tmux` 或 `screen` 会话在你从另一个终端重新连接时仍保持它的环境，而 `ssh` 不携带这些变量中的任何一个，除非服务器接受它们（当服务器的 `AcceptEnv` 列出 `TERM_PROGRAM` 时会发送它）。

### 询问终端

要确切知道，就用表面协议的 [`hello`](/notes/tern/protocol/handshake/) 直接问终端：Tern 在回复每个终端都会回应的 `ESC [ c` 之前以 `"term":"tern"` 回答它，因此不是 Tern 的终端也只需付出那一次回复的代价。对 POSIX shell：

```sh
in_tern() {
	[ -t 0 ] && [ -t 1 ] || return 1
	saved=$(stty -g) || return 1
	stty raw -echo min 0 time 10
	printf '\033_tsp;q;{"q":"hello","v":[1]}\033\\\033[c'
	esc=$(printf '\033') reply=
	while byte=$(dd bs=1 count=1 2>/dev/null) && [ -n "$byte" ]; do
		reply=$reply$byte
		case $reply in *"$esc[?"*c) break ;; esac
	done
	stty "$saved"
	case $reply in *'tsp;r;'*'"term":"tern"'*) return 0 ;; esac
	return 1
}
```

Tern 只在**原生程序表面**打开时（Settings › Terminal › Programs）回答。在 tmux 内，请改按 [tmux 内部](/notes/tern/protocol/handshake/#inside-tmux) 执行。一秒内没有任何回答的终端被读作非 Tern。

## 环境捕获

Tern 启动的除你的提示符之外的程序（agent block、omp、供文件和 git 视图使用的 `git`）以你的提示符本会拥有的环境启动：`PATH`、XDG 目录和你的启动文件导出的每个变量。在 macOS 和 Linux 上，Tern 通过在后台运行你的登录 shell 学到它，每个 Tern 进程一次（直到它回答之前会重试）：

```sh
$SHELL -l -i -c 'printf MARK; /usr/bin/env -0; printf MARK'
```

它既是登录 shell 也是交互式 shell，因此它读取与你的提示符相同的文件（`.zprofile` 和 `.zshrc`、`.bash_profile` 和 `.bashrc`、`config.fish`、`env.nu` 和 `config.nu`），并且 `[[ -o interactive ]]`、`case $- in *i*)` 和 `status is-interactive` 在那里都为真。它从你的主目录运行，没有终端（输入是 `/dev/null`，在它自己的会话里），第一次有 3 秒，之后 10 秒，并且一旦回答就会被连同它启动的一切一起停止。它在标记之外打印的内容会被忽略。Windows 上没有捕获：程序以注册表中保存的用户环境启动。

Tern 为那个 shell——并且只为那个 shell——设置 `TERN_ENV_CAPTURE=1`，并把它排除在捕获内容之外。在这种 shell 里，跳过只有提示符才需要的东西，例如启动一个要求输入 PIN 的 SSH agent：

```sh
# ~/.bashrc or ~/.zshrc
if [ -z "$TERN_ENV_CAPTURE" ]; then
	# start or unlock ssh-agent, gpg-agent, a password prompt…
fi
```

```fish
# ~/.config/fish/config.fish
if not set -q TERN_ENV_CAPTURE
	# …
end
```

```nu
# config.nu
if ($env.TERN_ENV_CAPTURE? | is-empty) {
	# …
}
```

这样一个代码块导出的内容不会到达 Tern 从捕获启动的程序（你的会话已有的 `SSH_AUTH_SOCK` 可以：Tern 原样传递它）。过旧、不会设置 `TERN_ENV_CAPTURE` 的 Tern 可以用终端缺失来区分：`[ -t 0 ]` 在捕获中为假，在提示符处为真。

在 macOS 和 Linux 上，Tern 启动的每个程序（包括你的提示符）运行的都是启动它的那个 Tern 的 `tern`：其可执行文件所在文件夹（macOS 上为 `Tern.app/Contents/MacOS`）被放到 `PATH` 最前面，除非那个 `PATH` 已经运行同一个 `tern`（某个包的 `/usr/bin/tern`，即 Tern 创建的链接）。指向另一个 Tern 副本的 `tern` 链接，或者没有链接，都没有影响，而 shell 集成会在你的启动文件之后再次把该文件夹放到最前面。
