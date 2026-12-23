---
title: "生命周期与重载"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/lifecycle"
published: true
---

插件在运行它们的进程启动时加载，并在其文件夹变化或有人要求时整体重载。重载会替换该上下文中的每个 VM；运行中的块经由其保存的状态延续，运行中的透镜捕获在开始它们的地方结束。本页描述事情发生的顺序、重载的触发条件，以及什么能在重载或守护进程重启后幸存。

## 加载

两半都从对 plugins 文件夹的同一次扫描出发（[Packages 与清单](/notes/tern/concepts/packages/#directories)）：包按 id 排序，问题被放到一边，被设置关闭的 id 标记为 Disabled。

**Host 半**在会话守护进程启动时加载，早于恢复已保存的面板，这样恢复出的块才能找到自己的块类型。不用守护进程运行自己面板的窗口，在其创建第一个面板时加载它们。每个带 `host` 入口且被允许的包获得一个工作线程，由它创建 VM 并在 2 秒 host 预算下运行入口；所有工作线程同时启动，host 等待每一个报告。入口抛错、或留下已声明但未定义的块或透镜的插件是 Failed；其余正常加载。

**Window 半**在窗口创建时加载，晚于 Tern 自己的样式表、早于键位映射首次应用。在窗口的 UI 线程上，按 id 顺序，每个被允许的包先安装其清单样式，再在 50 毫秒窗口预算下运行其 `window` 入口。失败的入口会弹出提示条 "Plugin *name* failed to load"，附错误的第一行，并把该插件在此窗口中标记为 Failed。所有入口运行完毕后，窗口读取它们注册的内容：palette 行、键位映射的插件层、chrome 格式化器和 `tern.css` 样式表。

**`window_start`** 每个窗口、每个插件运行一次，在窗口的会话稳定下来（恢复完成或新启动）之后，这样工作区脚本才能看到它要添加的标签页。参见[布局与工作区](/notes/tern/guides/layout/)。

凡插件轮流上岗之处（覆盖、路由、chrome 格式化器、`spawn` 过滤器、透镜认领），顺序都是插件 id 顺序。

## 目录与状态

每半为每个插件维护自己的状态：

| 来源 | 报告的状态 |
| --- | --- |
| Host 目录 | host 入口的 Ready、Disabled 或 Failed。没有 host 入口的插件，只要设置允许，在这里也算 Ready。 |
| Window | window 入口的 Ready、Disabled 或 Failed，仅限该窗口。 |

host 的目录既是它发给窗口的东西（见[架构](/notes/tern/concepts/architecture/#the-catalog)），也是 `tern plugin list` 打印的内容：运行中守护进程的目录，或在无守护进程时未运行任何插件就读取的文件夹（每个被允许的包都是 Ready）。因此一个 window 入口失败不会在 `tern plugin list` 中显示为 Failed。Preferences › Plugins 对每个本地插件显示 host 状态与 window 状态中较差的那个，并在各主机名下列出所连远程主机的插件（只读）。

每当某 host 的目录变化（窗口附加时，以及改变它的重载之后）且其中含有问题或 Failed 插件时，窗口显示一条提示条："1 plugin has problems" 或 "*N* plugins have problems"，下方附第一个错误。

## 监视

plugins 文件夹及其中每个包目录（`.path` 链接和符号链接的目标）之外的所有包目录都被监视变化：

| 平台 | 机制 |
| --- | --- |
| macOS | FSEvents，递归 |
| Linux | inotify，每目录一个监视（包目录最深 8 层） |
| Windows | `ReadDirectoryChangesW`，递归 |
| iOS，以及一切监视不可用之处 | 每 2 秒轮询一次树指纹（路径、大小、修改时间；8 层，10,000 个条目） |

不可用的监视（网络卷、Linux 的 inotify 监视数耗尽）会退回到轮询。变化以 300 毫秒为窗口合并。任何变化都会重载监视上下文中的每个插件，而不只是变化的那个包。

守护进程和每个窗口各自独立监视：守护进程重载 host 半，窗口重载其 window 半。

## 重载

| 触发 | Host 半 | Window 半 |
| --- | --- | --- |
| 被监视文件夹中的变化 | 守护进程（或不依赖守护进程运行面板的窗口）重载；若目录变化，守护进程把它发给每个窗口 | 本机的每个窗口从自己的监视重载 |
| `tern plugin reload` | 守护进程重载并以其目录应答，同时发给每个窗口 | 本机各窗口在其守护进程的目录到达时重载 |
| `tern plugin reload ID` | 同 `tern plugin reload`，但只针对插件 `ID`；其他插件继续运行 | 本机各窗口只重载插件 `ID` |
| `tern plugin install`、`remove`、`link`、`unlink` | 同 `tern plugin reload`，在改动之后 | 同 `tern plugin reload` |
| Palette：Reload plugins | 窗口所连的每个 host 都重载，包括远程的；无守护进程的窗口重载自己的运行时 | 本窗口重载 |
| Preferences › Plugins：开关、Reload、Install… | 同 palette 命令 | 本窗口重载 |

`tern plugin reload` 需要运行中的守护进程（否则报 `no daemon running`）。改动类动词没有守护进程也能工作，并打印 `no daemon running; changes apply at next start`。参见[命令行](/notes/tern/reference/cli/)。

一次编辑通常会让一个窗口重载两次：一次来自它自己的监视，一次在其守护进程的新目录到达时。若某次窗口重载的加载失败与上一次完全相同，就不会再次弹出提示条；且目录提示条只在目录变化时出现，所以一个有问题的插件每次变化报告一次，而不是每次重载报告一次。

在窗口处理器运行期间请求的重载（来自定时器，或一条会编辑插件文件夹的命令）在该处理器返回之后运行。

## 重载后什么幸存

**Host 半。** 每个旧工作线程先运行其插件的 `tern.on("unload")` 处理器，然后退役；新工作线程从当前文件夹和设置出发。

| 事物 | host 重载之后 |
| --- | --- |
| 运行中的块 | 移交给新工作线程并重启：以 `save` 最后返回的状态运行 `init(cx, args, saved)`（块类型没有 `save` 时为 `nil`）。面板保留；其视图重建。 |
| 类型已消失的块 | 插件被移除、禁用或失败，或该块从清单中删除：该块以 `no block type KIND on this host` 结束，退出状态 1。 |
| 运行中的透镜捕获 | 在旧工作线程上、按旧代码结束；旧线程在其最后一次捕获结束后退出。新命令交给新线程。 |
| 已结束的透镜捕获 | 其 Lua 状态随旧 VM 消失；此类块的下一个事件会在新线程上重建它（见[下文](#lens-rehydration)）。 |
| 钩子、`spawn` 过滤器、定时器、挂起的进程和 fetch 回调 | 随旧 VM 结束；新入口注册自己的。 |
| 运行中的 `tern.process.run` 和 `tern.process.spawn` 子进程 | 继续运行，包括 `timeout_ms`。旧 VM 消失后结束的那个，会作为 [`process_exit` 事件](/notes/tern/reference/events/#unload-and-process_exit)到达新 VM，而不是调用回调。 |
| 因预算触发而暂停的钩子 | 立即重新运行：VM 是新的。 |
| `tern.kv`、data 文件夹中的文件 | 不变。 |

**Window 半。** 窗口先运行每个插件的 `tern.on("unload")` 处理器，然后丢弃所有插件 VM 并重建它们。

| 事物 | window 重载之后 |
| --- | --- |
| Lua 状态、注册 | 消失；入口重新运行并重新注册。 |
| 插件样式表 | `plugin:local:*` 样式表被移除并重新安装。 |
| 键位映射、palette 行、格式化器 | 从新的注册重建。 |
| `window_start` | 只为在本窗口尚未运行过它的插件运行：新添加或新启用的插件会运行，已运行过的不重复。 |
| 运行中的 `tern.process.run` 和 `tern.process.spawn` 子进程 | 同 host：继续运行，该窗口中的新 VM 以 `process_exit` 听到每次结束。 |
| 因预算触发而暂停的钩子 | 立即重新运行。 |

window 半需要跨重载保留的任何东西应放入 `tern.kv` 或文件；块需要的任何东西应放入其 `save` 结果。

## 守护进程重启与升级

**重启。** 守护进程启动并发现另一个已停止实例（退出、崩溃或机器重启）的状态文件时，先加载插件，再恢复已保存的面板。shell 以登录 shell 回归；之前运行代理 CLI（`claude`、`codex`、`omp` 等）、终端编辑器、监视器或分页器的那个，会在其首个提示符处重新运行同样的命令行，且报告过 id 的代理会话恢复。其他一切（构建、服务器、脚本）不再运行。插件块以相同块类型回归，从其 `save` 最后返回的状态出发，保持上次大小，在空白屏幕上。块视图之外的东西一概不保留，块也绝不会被恢复成 shell。若 host 上已没有 Ready 插件定义该块类型，该面板不被恢复（守护进程记录 `cannot restore plugin block`）。恢复时因内部错误（panic）而失败的面板同样被排除，其余照常恢复；窗口无法从其保存的布局恢复某个块时，会把它排除出其分栏并在通知中点名。

**就地升级（Unix）。** 升级会把守护进程交给新构建，而无需结束任何程序：shell 保留其伪终端、屏幕和回滚缓冲。插件块没有伪终端：插件在交接前停止，其最后保存的状态被保留，新守护进程从那里重新启动每个块，如同一次恢复。工作线程上的透镜状态无法幸存。host 半的 `tern.process.run` 子进程继续运行：新守护进程接管它们，读取其输出、回收它们，仍按其 `timeout_ms` 杀掉，并把每次结束交给其插件的 `process_exit` 处理器（它们的回调已随旧守护进程而去）。升级时 `unload` 不运行。

请把 `save` 写成其结果足以重建块的形式。参见[块](/notes/tern/guides/blocks/)。

## 透镜复水（rehydration）

透镜状态只存在于工作线程的 VM 中，每个插件至多保留最近的 256 次捕获。透镜块比它活得久：重载、守护进程重启或升级之后，或捕获被逐出之后，块仍持有其命令行、工作目录、原始输出、宽度和退出状态。

当这样的块发出事件（点击带动作的节点、选择、切换）时，host 把该记录连同事件一起传给工作线程。工作线程对照其插件的 `match` glob 再次认领该命令；若仍然认领，则运行 `open`，然后按块宽度逐行回放保存的输出并运行 `line`，命令若已结束再运行 `finish`，最后运行事件本身的处理器，并送出新视图。若 glob 不再认领该命令，则什么都不运行。

复水会重新运行各处理器，包括它们可能有的副作用（提示条、进程、文件写入）。请让 `open`、`line` 和 `finish` 避开那些只应发生一次的效果。参见[命令透镜](/notes/tern/guides/lenses/)。

## 相关页面

- [架构](/notes/tern/concepts/architecture/)：每半各运行在哪里。
- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)：预算以及失败时会发生什么。
- [调试](/notes/tern/guides/debugging/)：阅读加载错误和日志。
