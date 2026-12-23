---
title: "流控、持久化与安全"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/operations"
published: true
---

## 流控

- **信用。** 最多保持 `credits` 帧（除非 `hello` 应答说明其他值，否则为 2）未获确认。一条 `ack` 携带窗口已绘制的最高帧 `s`，并覆盖到它为止的每一帧：Tern 每个绘制帧确认一次，所以它与下一帧一并应用并绘制的那一帧永远不会单独得到确认。等待 `ack` 时，继续把改动合并进一个待发 ops 列表，折叠同一 id 上的 `set`，合并 `text` 追加，等 `ack` 到达时发一帧。快的窗口看到每一帧；慢的、忙的守护进程或有 ssh 延迟的看到更少、更大的帧，而 pty 永远不会被淹没。信用取代了渲染定时器和更新合并。
- **谁来确认。** 绘制该 surface 的窗口发送 `ack`。拥有面板但不绘制其内容的窗口（面板在另一个标签页、窗口被盖住、最小化或在另一个 Space 上）在应用每一帧时确认它，所以你的信用仍在回来；一旦没有窗口显示该面板，一条 `visible` 事件会说明：暂停昂贵的工作直到下一条说它重新显示。没有任何窗口拥有面板时（一个脱离的会话），一条也不来：扣住你的待发 ops，附加进来的窗口绘制当前文档并确认它。
  以 `listen:false` 打开的 surface 收不到确认，所以它发帧不看信用。
- **流式。** 在一个 `md`、`ansi` 或其他文本节点上以 `text append` ops 流式发送文本：线路上的字节只有新增的，`md` 节点从其最后一个未闭合块起重新渲染。
- **稳定化。** 只要还可能想改一个节点，就保留它的 *id*，但不必保留它的完整描述。`settle` 之后，停止对该子树做 diff，丢弃其缓存的描述；之后的变化以按 id 的定向 ops 发送（`set`、`text replace`，或一次重建子树的 `del` 和 `add`）。你的内存于是正比于文档的活的部分，而不是它的历史。对已稳定子树的后来一个 op 会清除它所触及的节点及每个祖先上的提示，所以用完之后再次 `settle` 顶层 block，否则[保留](#retention)无法驱逐它。
- **年龄。** 时长以年龄传输，于是没有需要保持同步的时钟（[时间与动画](/notes/tern/protocol/documents/#time-and-animation)）。

## 保留

surface 的锚是一个网格行，所以回滚缓冲的长度本身无法约束它。Tern 给每个面板一份 surface 预算：默认 64 MiB 的文档状态，即每个节点的 id 和 props 的估算值加上一个固定逐节点开销，对该面板的每个 surface 和命令 block 求和。让面板超出预算的每一帧、每张样式表或每次关闭都按此顺序驱逐：

1. 已关闭的 surface 和已完结的命令 block，整个，最老的先走。
2. 开着的 surface 中 `main` 最老的顶层子节点，直到第一个未稳定的为止：Tern 只从转录的顶部裁剪，所以比你尚未稳定者更新的子节点会留下。只有你亲自稳定过的子节点才算，带已稳定后代的子孙不算。Tern 对每一个报一条 `gone` 事件（`{"ev":"gone","sf":…,"ids":[…]}`，当该 surface 在监听时），此后对被驱逐 id 的 op 被当作未知节点拒绝。

当留下的最老子节点未稳定时，面板保持超预算，直到你稳定它。已关闭的 surface 也在其锚行离开回滚缓冲时整体消失。

应用一帧耗费 Tern 的时间正比于其 ops，布局按改动的子树增量进行，而很长的 `main`、`list`、`code`、`ansi` 和 `md` 内容是虚拟化的：对回滚缓冲上方 10 000 个 block 之外的一个 block 的 op 直接生效，不排布它与视口之间的任何东西。

## 持久化

- 面板的屏幕拥有 surface 文档。在一个 Tern 会话中，会话守护进程的屏幕持有它们，每个附加上来的窗口收到相同的字节，于是文档像网格内容一样在窗口重启后存活。
- 附加到运行中面板的窗口得到一个快照，它经正常解析器回放：一个带你的程序的 `app` 和 `features` 的 `hello`，然后每个 surface（已关闭的在前）为一个合成的 `o`（带其 `mode`、`listen`、`closable`、`chat`、`inline`、`title`、`role` 和 `font`）、其样式表（`s`），以及一帧以你最后的 `s` 添加整个文档，随后是已稳定节点的各条 `settle`、焦点，以及挂起时的 `suspend`。已关闭的 surface 在其后得到它们的 `x`（`keep:true`）。Tern 计时的每个年龄（`elapsed`、`tool` 和 `agent` 计时器，倒计时也包括）都被改写到快照时间。对回放 Tern 的所有应答都到不了你的程序。
- 分离与重新附加时，活的 surface 继续：你的程序继续写进 pty（在其信用之内），新窗口绘制当前文档。
- 守护进程停止后（崩溃或重启）恢复的面板启动一个新 shell。它的 inline 和 flow surface 与命令 block 以关闭状态、只读地回到回滚缓冲中它们锚行所在的位置；`screen` surface 不回来。
- Blob 按其 SHA-256 保存在磁盘上（Tern 的缓存文件夹，`blobs/`），所以快照或恢复的面板无需你的程序重发就能显示其图片，`blobs` 查询也会在重启的程序里在那里找到它们。
- 仅视图状态（折叠、控件翻转、滚动位置）属于窗口，不在快照里。把要紧的东西镜像进你的 props。

## 调试

- **记录。** 为你写和读的每条 TSP 消息记录 JSONL 行 `{"t":ms,"dir":"out"|"in","verb":"f","params":{…},"body":{…}}`，带时间戳（`tools/tern/record-omp.ts` 从其终端输出记录 omp 的）。
- **回放。** Tern 的场景命令 `surface-play "<file.jsonl>" [from <frame>] [until <frame>] [paced [<times>]]` 把一次记录的 `out` 消息（`o`、`t`、`s`、`f`、`x`、`b`）喂给获得焦点的面板。`<frame>` 是一帧的 `s`，或某个 surface 的 `<sf>#<s>`；`until` 在它之后停止，`from` 在它之后开始，所以第二次播放可以接着第一次。不带 `paced` 时，整个范围落进一帧；带 `paced` 时按记录的节奏播放，`<times>` 倍速（默认 1）。手写的 `{"dir":"out","verb":"osc","body":"2;Title"}` 行作为一次普通 OSC 播放，`pty` 行的正文按原样打印，所以一次记录可以包含其 surface 周围的输出。第一次播放以一个读取并忽略 Tern 应答的替身程序重启该面板。运行场景和控制套接字见[调试](/notes/tern/guides/debugging/)。
- **检查。** 控制套接字的 `tree` 命令列出一个 surface 的元素，以各区域携带为 `data-surface` 的 `o` `role` 查找（`tree "[data-surface='omp.session']"`），`css` 列出已安装的样式表，你自己的以 `tsp:<scope>:<name>` 出现，`<scope>` 是视图的 `data-scope` 记号（`sf1`、`sf2`……）。

## 安全与限制

- 没有脚本，没有原始 HTML。`el` 从一个固定的 tag 列表加一个属性白名单构建元素（[HTML Elements](/notes/tern/elements/el/)）；Markdown 里的原始 HTML 画成字面文本。
- 程序 CSS 只到达其自己的 surface 之内，且它不能加载任何东西（`url()`）、逃出面板（`position: fixed`）或带入字体：Tern 丢弃 `url()` 和 `position: fixed` 声明并以 `error` 事件上报，并忽略 `@font-face` 规则（[样式表](/notes/tern/protocol/theme/#stylesheets)）。span 和 props 接受记号，从不接受原始颜色。
- 链接的行为如同 OSC 8 超链接：悬停时显示，只在明确的动作上打开。`file://` 链接限于路径；没有任何东西会运行命令。
- 事件只携带程序创建的 id，加上用户选择的值。打进的文本作为 pty 输入到达你，从不作为事件，有两个可选择的例外：原生编辑的 `edit` 事件（`edit` 特性）和用户或 Carly 请求的一次 `send`（`send` 特性）（[Input and Events](/notes/tern/protocol/input/#native-editing)）。

| 限制 | 值 |
| --- | --- |
| 单个 blob | 解码后 16 MiB（更大的以 `error` 拒绝） |
| 每屏幕保留的 blob | 256 MiB；超过后，未被引用的 blob 按最近最少使用先走 |
| 磁盘上保留的 blob | 1 GiB；守护进程启动时最近最少显示的先走 |
| 每 surface 节点数 | 200 000，根包括在内（达到它的 `add` 以 `error` 拒绝） |
| 深度 | 64 层 |
| 每 surface 样式表 | 256 KiB 的 CSS，所有样式表合计（超限的样式表被整个拒绝） |
| 单条 APC 字符串 | 262 144 字节；更长的 Tern 静默放弃。在 `hello` 的 `apc`（65 536）处分块正文 |
| 单条分块消息 | 帧拼接后 400 000 000 字节，其他任何东西 24 MiB；被另一条 TSP 消息打断或超限的序列以 `error` 丢弃，被 RIS 或程序结束切断的静默丢弃；没有空闲超时 |
| 每面板 surface 状态 | 默认 64 MiB（[保留](#retention)） |
