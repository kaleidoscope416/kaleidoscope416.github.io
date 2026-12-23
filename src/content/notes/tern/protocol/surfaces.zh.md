---
title: "Surface"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/surfaces"
published: true
---

**Surface** 是程序在其面板中显示的一个文档。活着的 surface 里的所有内容随时可编辑，包括已经滚上历史的那部分：回滚缓冲是文档的一部分，而不是过去各行的封存记录。一个面板在其回滚缓冲中可容纳任意多个已关闭的 surface，但每个屏幕缓冲每种模式最多一个活着的 surface。

## 模式

| 模式 | 用途 | 停在何处 | 程序之后 |
| --- | --- | --- | --- |
| `inline`（默认） | 在面板中运行一个会话的程序（omp） | 主屏幕的光标行上，活着时拥有整个面板 | 在下一个 shell 提示符处丢弃 |
| `screen` | 全屏视图（一个应用、一个全屏覆盖层） | 盖住整个面板，如同备用屏幕 | 关闭时丢弃 |
| `flow` | 非全屏的程序：打印表格、提问或显示进度然后退出的 CLI（特性 `flow`） | 主屏幕的光标行上，与周围输出并列 | 保留在回滚缓冲里，如同输出 |

## 打开与关闭

```json
// tsp;o
{"id":"s1","mode":"inline","title":"omp","role":"omp.session"}
```

| 字段 | 含义 |
| --- | --- |
| `id` | 你给 surface 起的名字：帧和事件以 `sf` 携带它。必填；没有它的 `o` 是一个错误。给每个打开的 surface 分配不同的 id：`f` 和 `x` 会发给第一个以该 id 打开的 surface，即活动屏幕缓冲的第一个。 |
| `mode` | `inline`、`screen` 或 `flow`。未知模式是一个错误。 |
| `title` | 在你的程序设置自己的标题（OSC 0/2）之前为面板命名。 |
| `role` | 为样式表命名这个 surface：它是该 surface 三个区域元素上的 `data-surface`（`omp.session`、`omp.rewind`）。不是 `data-role`，那属于区域节点。 |
| `adopt` | `true` 重新打开一个已关闭的 inline surface（见下）。 |
| `listen` | `false` 表示程序从不读它的输入（见下）。默认 `true`。 |
| `closable` | `true` 表示关闭面板不会丢失任何东西，所以 Tern 不询问就关闭（见下）。默认 `false`。 |
| `chat` | `true` 表示该 surface 是一个聊天会话（见下）。默认 `false`；角色 `omp.session` 隐含它。 |
| `inline` | 在 `screen` surface 上为 `true` 时，绘制它以代替你活着的 inline surface（见下；特性 `inline`）。默认 `false`。 |
| `font` | `"sans"` 用 UI 字形绘制该 surface，`"mono"` 用终端的（见下）。默认 `"mono"`；任何其他值都按 `"mono"`。 |

- **Inline。** 锚定在主屏幕的光标行上；它随回滚缓冲流动。活着时它像备用屏幕一样拥有面板（**干净的面板**）：shell 的行、启动程序的命令、回滚缓冲和更早的已关闭 surface 都不绘制，且任何内容都不会滚动到 surface 第一行之上。surface 关闭或挂起时它们回来。在备用屏幕上打开一个是错误。
- **Screen。** 像备用屏幕一样填满面板，包括覆盖层。无论 `keep` 说什么，关闭时都被丢弃。
- **Flow。** 像 `inline` 一样锚定在主屏幕的光标行上（在备用屏幕上是错误），但它从不拥有面板：其上方的 shell 行和其下方的输出都保留，并且它像那些行一样横跨面板，没有转录的聊天样式。它是命令输出：关闭它（`x` 带 `keep:true`，或程序退出）把它留在原地，下一个 shell 提示符也一样——如果程序留下了它，提示符会先关闭它。它停留到其锚行离开回滚缓冲。打开时它是一个像 inline 一样活的 surface，有帧、事件、`dock` 和 `layer`。
- **代替 inline surface**（特性 `inline`）。在你的 inline surface 活着时以 `inline:true` 打开的 `screen` surface 会顶替它：Tern 按绘制 inline surface 的方式绘制它（`main` 在面板里，随之滚动，在聊天样式的列中；`dock` 和 `layer` 如同面板的），并把 inline surface 的文档原封不动地保存起来，直到 screen surface 关闭。一旦它的文档持有了一个节点，它就接过 inline surface 的位置。对以空 `dock` 区域打开的 `omp.session`，Tern 会等待其内容，在帧到达时予以确认。在那之前面板继续显示 inline surface，不过输入已经进入 screen surface。用这种方式展示另一个聊天（omp 展示子代理的），并无需再描述一次就能回到你的会话。在它打开和关闭时，面板跳到它随后显示的那个聊天的末尾。
  在其下方没有活的 inline surface 时，它像任何 screen surface 一样覆盖面板。没有该特性时，Tern 把它画成一页：改为替换你 inline surface 的 `main`。
- **Chat。** 带 `chat:true` 的 `o` 打开一个聊天会话：`main` 是它的转录，`dock` 是它的 composer。Tern 以用户的聊天样式绘制它，把它的面板当作一个代理对待（标签页、收件箱、Agents 小部件），并通过 composer 的 `send` 事件向它发提示。omp 的角色 `omp.session` 隐含它。`adopt` 应用新 `o` 所说的内容。
- **可安全关闭。** 在**运行中的程序**上开启**关闭前确认**（`confirm_close`，默认）时，Tern 会在关闭一个程序仍在运行的面板前询问。一个不保留任何会被关闭丢失的东西的程序（查看器、仪表盘）以 `closable:true` 打开它的 surface：该 surface 开着时，面板不经提示即关闭。它只适用于这一个 surface；一旦它关闭，或者一次不重复它的 `adopt` 之后，程序再次守卫关闭。一个时而有未保存工作的程序改为用程序状态序列 `ESC ] 7501 ; state=idle ESC \`（或以 `BEL` 代替 `ESC \`）上报其状态：程序上报过之后，Tern 只在最后一条报告是 `state=working` 或 `state=blocked` 时才询问，所以在有未保存内容时写 `state=working`，安全了就写 `state=idle`。
- **不监听。** `listen:false`（任何模式）表示程序从不读它的输入。此时 Tern 不发送任何与该 surface 有关的内容：没有确认（发帧时不必等信用）、没有事件、没有错误，直到你的下一个 `q` 或监听的 `o` 之前没有任何应答。它的控件也不翻转。以这种方式打印静态视图的程序不需要 raw 模式，也不会在输入队列里给 shell 留下任何东西：

  ```text
  ESC _ tsp;o;{"id":"ls","mode":"flow","listen":false} ESC \
  ESC _ tsp;s;{"sf":"ls","name":"main","css":".size{text-align:right}"} ESC \
  ESC _ tsp;f;{"sf":"ls","s":1,"ops":[["add","main","ls",null,{"id":"main","k":"col","c":[
    {"id":"t","k":"el","p":{"tag":"table"},"c":[
      {"id":"a","k":"el","p":{"tag":"tr"},"c":[
        {"id":"a.n","k":"el","p":{"tag":"td","text":"Cargo.toml"}},
        {"id":"a.s","k":"el","p":{"tag":"td","class":"size","text":"2.1K"}}]},
      {"id":"b","k":"el","p":{"tag":"tr"},"c":[
        {"id":"b.n","k":"el","p":{"tag":"td","text":"README.md"}},
        {"id":"b.s","k":"el","p":{"tag":"td","class":"size","text":"14K"}}]},
      {"id":"c","k":"el","p":{"tag":"tr"},"c":[
        {"id":"c.n","k":"el","p":{"tag":"td","text":"build.rs"}},
        {"id":"c.s","k":"el","p":{"tag":"td","class":"size","text":"312"}}]}]}]}]]} ESC \
  ESC _ tsp;x;{"id":"ls","keep":true} ESC \
  ```

  <figure class="tn-figure">
  <img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-surfaces-ls.light.png" srcset="../figures/protocol-surfaces-ls.light.png 2x" alt="A three-row table of file names with their sizes right-aligned, kept in the pane as command output">
  <img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-surfaces-ls.dark.png" srcset="../figures/protocol-surfaces-ls.dark.png 2x" alt="A three-row table of file names with their sizes right-aligned, kept in the pane as command output">
  <figcaption>关闭后的 flow surface：表格像周围的行一样横跨面板。</figcaption>
  </figure>

- **字形。** surface 默认以终端的 mono 字形绘制，这适合夹在 shell 输出之间的输出。`font:"sans"`（特性 `font`）改为以 UI 字形绘制它，就像 Tern 自己的应用那样，也是应用（仪表盘、表单、会话）应当使用的打开方式（[设计视图](/notes/tern/guides/design/#typography)）。它的三个区域元素会得到类 `sf-sans`：文本是 `13px/18px` 的 Geist（`--sans`），随界面一起缩放，且该区域的行（`--sf-lh`、`"lines"` 尺寸、列表行、表格行）是 18px 而非终端的。只有代码保持 mono：`code` span 记号和 Markdown 行内代码以终端字形按 12.5px 绘制，而显示代码或输出的 kind（`code`、`diff`、`ansi`、`rows`、`editor`、`input`、`json`、`math`，以及 `md` 中的围栏代码）保持终端字形、字号和行高。标识符（`mono`、`num` 和 `path` span 记号、`mono` 的表格列）保持文本的字形并使用等宽数字，按键绘制成 sans 键帽。其余一切（`text`、`md` 散文、card 和 section 标题、`kv`、列表、tabs、徽章、表格、树）都跟随区域。`adopt` 的 `o` 采用它携带的 `font`。

  ```text
  ESC _ tsp;o;{"id":"app","mode":"screen","title":"Deploys","font":"sans"} ESC \
  ```

- **Screen 盖在 inline 上。** 不使用备用屏幕的程序以在 inline surface 活着时打开一个 screen surface 的方式显示全屏视图。该 screen surface 盖住面板：网格行和 inline surface 的 `main`、`dock` 和覆盖层被隐藏，指针输入、插入符和视图事件（`resize`、`visible`）进入该 screen surface。它从不关闭或改动 inline surface：后者的文档、`dock`、`layer`、焦点和帧序号保持原样，发给它的帧仍然生效。screen surface 关闭时，inline surface 原样重新出现。什么都不必重发。
- **替换。** 新的 `o` 替换缓冲中同模式的活 surface：inline 或 flow 的按 `keep:true` 关闭，screen 的被丢弃。新的 inline `o`（一个开始其会话的程序）还会丢弃任何仍盖着缓冲的 screen surface。screen 的 `o` 从不触碰 inline surface，两者也都不触碰 flow surface。
- **关闭。** `x` 带 `{"id":"s1","keep":true}` 关闭 surface：其仅活着的区域（`dock`、覆盖层、焦点）离去，其 `main` 留在回滚缓冲里，inline surface 到 shell 的下一个提示符为止，flow surface 则永久保留。`keep:false` 移除它，并且 inline surface 的锚行立即被撤销，如同在 shell 提示符处（见下），所以程序此后写的内容从程序发现光标的位置开始。`keep` 默认 `true`。
- **认领。** `o` 带 `{"id":"s1","adopt":true}` 重新打开本面板回滚缓冲里仍存在的、以该 id 最近关闭的 inline surface：同一份文档，完全可编辑，没有 `dock` 或 `layer`（关闭时丢掉了它们；重新添加）。`mode` 被忽略；给出 `title` 和 `role` 时替换旧的，`listen` 的应用与任何 `o` 相同。像新的 inline `o` 一样，它关闭缓冲中活着的 inline surface（如同 `keep:true`）并丢弃 screen surface；认领已经活着的 id 什么都不做。程序在停止/启动循环之后（一个外部编辑器）认领，使它的转录原地继续而不是打印第二份。如果该 id 不在面板里，Tern 应答 `{"ev":"gone","ids":["s1"]}`（除非该 `o` 说 `listen:false`），你便打开一个新 surface。
- **挂起。** `["suspend"]` 和 `["resume"]` 帧 ops 把面板暂时交还给网格（一个交互式 shell 命令、一个外部 `$EDITOR`）。挂起的 surface 保住自己的位置，不取指针焦点；网格输出出现在它下方。
- **崩溃安全。** 面板进程退出时，每个活 surface 关闭：inline 和 flow 的如同 `keep:true`（死面板留下来供阅读），screen 的被丢弃。RIS（`ESC c`）清屏并连同其 surface 一起清除。此后程序被认定已离开，Tern 不再发送任何东西，直到有什么来询问（`q`）或打开 surface（`o`）。
- **回到提示符。** 一个 shell 提示符（OSC 133;A）意味着程序已离开。Tern 丢弃该面板的每一个 inline 和 screen surface，包括以 `keep:true` 关闭的那些，所以退出一个会话程序会把它的转录从面板上拿走，shell 的行恢复原样。如果程序在其 inline surface 的锚下方什么都没写到网格里，锚行被撤销，shell 的光标回到程序发现它的位置。Flow surface 和 Tern 自己的命令 lens block 保留：它们是命令输出。
  因此 inline surface 上的 `keep:true` 只在程序拥有面板且中间没有提示符时有效。在一次作业控制挂起（`^Z`、`fg`）之后，`adopt` 会听到 `gone`。
- **离开。** 在你停止读输入*之前*关闭你的 surface（`x`），然后短暂排空输入，这样在途的应答和事件永远到不了 pty 的下一个读取者。那个读取者通常是 shell，它把它们当作打进的文字：zsh 把 `ESC _` 读成 insert-last-word。永远不要打印或回显 TSP 输入。不读输入的程序改以 `listen:false` 打开。
- **标题。** 当一条命令打开其第一个监听 surface（不是 `listen:false`）时，Tern 会丢掉 shell 给面板的标题（zsh 的 preexec 标题是命令行），于是 `o` 的 `title` 为面板命名，直到程序设置自己的；请在 `o` 之后设置你的。同一条命令的后续 surface 不动程序的标题。
- **杂散输出。** surface 活着时不是 TSP 的字节（库的日志、stderr）照常进入网格。inline surface 拥有面板时，它们与其余网格一起保持隐藏，直到它关闭或挂起。
- **备用屏幕。** 切到备用屏幕的程序（你的程序启动的一个 `vim`）照常盖住面板。Inline 和 flow surface 属于主屏幕，在其结束时回来。screen surface 属于它打开时活动的缓冲：在备用屏幕上打开的会在程序离开（或清空）备用屏幕时消失，而监听的程序会听到 `{"ev":"gone","sf":"s1","ids":["s1"]}`。

## 在网格中的锚定

inline 或 flow surface 恰好占据一个网格行，即它的**锚**。在 `o` 时，若光标所在行有内容（光标越过第 0 列、文本、另一个锚），Tern 先结束这一行，把光标行变成锚，并把光标移到下一行的行首。锚是 surface 在网格算术里占据的唯一一行，所以深埋回滚缓冲中的节点可以增长、收缩、出现或消失，而不移动、插入或重排任何网格行。锚在 resize 时从不并入被换行的行，不会被当作空白裁掉，并像任何行一样滚进历史。快照把锚连同其文档一起携带。

surface 与其锚行存活时间完全一致。当该行滚出回滚缓冲末尾、被擦除（`ESC [2J`、`clear`）、或在滚动区域内被滚走，或回滚缓冲被清空时，surface 随之消失，而开着且程序在监听的一个会听到 `{"ev":"gone","sf":"s1","ids":["s1"]}`。

Tern 把面板绘制成固定高度的网格行段，由处于其自然高度的 surface 块隔开。选择、鼠标上报、链接、查找和光标全部穿过这个布局。

**滚动锚定。** 当用户正在看的内容上方的高度变化（回滚缓冲里一张折叠的卡片展开、过去的一条被替换）时，视图停在视口下的内容上；什么都不跳。在 surface 内，滚动位置是 `main` 的一个子项以及进入它的距离，所以它上方子项的高度变化会带着它走。视图跟随活端时，尾部则保持钉住。作用于视野外节点的 ops 立即作用于文档；它们的布局等到进入视野才做，中间用一个估算值。

## 区域

surface 的根（其 id 就是 surface 的 `id`）最多有三个固定 id 的子节点：

| Id | 装着 |
| --- | --- |
| `main` | 流动的文档（一份转录）。它随面板滚动。 |
| `dock` | surface 活着时吸附在面板底部：一个编辑器、一条状态行、一个工作指示器。关闭时移除。面板把 `main` 排布在它上方，并在用户向上滚动之前让尾部保持可见。 |
| `layer` | 浮在一切之上的覆盖层（[Overlays](/notes/tern/elements/chrome/#overlay)）。关闭时移除。 |

```text
ESC _ tsp;f;{"sf":"s1","s":1,"ops":[
  ["add","main","s1",null,{"id":"main","k":"col","c":[
    {"id":"m1","k":"text","p":{"text":"Checked 214 crates."}},
    {"id":"m2","k":"text","p":{"text":"Cargo.lock pins serde 1.0.219."}},
    {"id":"m3","k":"text","p":{"text":"serde 1.0.228 is out."}},
    {"id":"m4","k":"text","p":{"text":"Run cargo update -p serde?"}}]}],
  ["add","dock","s1",null,{"id":"dock","k":"col","c":[
    {"id":"ed","k":"editor","p":{"placeholder":"Ask anything"}},
    {"id":"bar","k":"status","c":[
      {"id":"br","k":"seg","p":{"icon":"branch","text":"main"}},
      {"id":"st","k":"seg","p":{"side":"right","text":"ready"}}]}]}],
  ["add","layer","s1",null,{"id":"layer","k":"col","c":[
    {"id":"ask","k":"overlay","p":{"anchor":"top","size":"sm","head":[{"t":"Update serde"}]},"c":[
      {"id":"ask.t","k":"text","p":{"text":"1.0.219 → 1.0.228"}}]}]}],
  ["focus","ed"]]} ESC \
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-surfaces-regions.light.png" srcset="../figures/protocol-surfaces-regions.light.png 2x" alt="An inline surface: four transcript lines in main, an editor and a status strip docked at the bottom, and an overlay card floating over the transcript">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-surfaces-regions.dark.png" srcset="../figures/protocol-surfaces-regions.dark.png 2x" alt="An inline surface: four transcript lines in main, an editor and a status strip docked at the bottom, and an overlay card floating over the transcript">
<figcaption>一个 inline surface：上方是 <code>main</code>，底部是 <code>dock</code>，<code>layer</code> 的 overlay 悬浮在两者之上。</figcaption>
</figure>

每个区域绘制进一个属于自己的元素，而不是一个自己 kind 的节点：区域节点的 kind 和 `role` 以外的 props 被忽略（一个 `col` 不绘制 `.sf-col`，它的 `gap` 或 `class` 不起作用），它的子节点直接进入区域元素。通过这些来给区域设置样式：

```html
<div class="sf-region sf-main" data-scope="sf1" data-surface="omp.session" data-role="…">…</div>
<div class="sf-region sf-dock" data-scope="sf1" data-surface="omp.session">…</div>
<div class="sf-region sf-layer" data-scope="sf1" data-surface="omp.session">…</div>
```

| 目标 | 选择器 |
| --- | --- |
| 任意区域 | `.sf-region` |
| 单个区域 | `.sf-main`、`.sf-dock`、`.sf-layer` |
| 按 `o` 的 `role` | `[data-surface='omp.session']`（全部三个区域） |
| 按程序的 `hello` 的 `app` | `[data-app='hermes']`（全部三个区域） |
| 按区域节点的 `role` prop | `.sf-main[data-role='…']` |
| 在模态或全屏 overlay 之下，或一个 `picker` 下 | `.sf-main.sf-covered`、`.sf-dock.sf-covered` |

screen surface 的区域共享它的盖面：`main` 取得高度并自己滚动（一个 `reveal` 滚它，而不是滚面板），`dock` 在 `main` 之下。以 `inline:true` 打开、盖在你活着的 inline surface 上的那个，改为按那个 surface 的区域绘制（见上）。

**Aside**（特性 `aside`）。inline surface 的 `layer` 中的 `prefs` 节点，按 Tern 自己的 Settings 的样子打开为一个居中盖在面板上方、衬着暗背景的窗口：点击背景会发送它的 `close` 操作，surface 的其余部分在它之下保持完整。当 Settings › Appearance › Programs › omp settings 设为"在聊天旁边"时，它改为停靠在面板右缘的一张 sheet，而非覆盖层：面板为它预留 440 px，或 `settings.json` 里的 `prefs_width`（至多面板的 60%），网格行、`main` 和 `dock` 在它旁边结束，你在 `resize` 中得到更窄的 `cols`。surface 的其余部分在 sheet 旁边保持活着；按键去往你的 `focus` 所指之处，点击则以一条 `focus` 事件移动它们。关闭该节点或 surface 会归还这个宽度。

## Tray

具备 `tray` 特性时，`dock` 中 `role:"omp.tray"` 的 `col` 是一排与 composer 顶部相连的卡片，每一件对应一项正在运行的工作（omp 的子代理和后台作业）。你发送数据和文字；如何显示由 Tern 决定：卡片的宽度和分页、滚动、选择和键盘移动都归 Tern；卡片按你发送的顺序显示。在 dock 的状态行（`role:"omp.hud.activity"`）之后紧跟发送它——该状态行像没有 tray 时一样悬浮在 tray 之上——并在没有卡片时给它 `hidden:true`。你在 tray 和 composer 之间停靠的任何东西（一条待发消息的队列）会显示在状态行和 tray 之间，所以 tray 总是连着 composer。tray 显示卡片时，composer 的上下文行贴在 tray 的顶缘。

只要任何东西活着（tray 不是 `quiet`），tray 就显示其卡片，不管你的主代理做什么：`main` 不再被读取。Tern 把每张卡片的 `status` 画成一个形状和一个词（▲ failed、○ queued、● running、✓ done、■ stopped），颜色附加含义，并保持你的顺序（按最紧急的先发：`failed`、`running` 和 `queued`、`done`、`stopped`）。你的子代理和作业从不等待用户：没有这样的状态。卡片下方一条泳道装着分段条（每张卡片一段，取其状态的颜色）、各状态的计数和一个 Tape 按钮。tray 有卡片时随时发送状态行，无话可说时发空的：折叠 tray 的圆点就在其中。Tern 在切换之前让 tray 稳定下来（卡片进来前约四分之一秒，折叠前近一秒），用户可随时用 ←←（见下）、速览键（Mac 上 ⌘.，其他平台 Ctrl+Alt+.）、你的 `focus` 突增或点击圆点把卡片唤进来；用户身处其中时它们保持。在矮面板里卡片缩成一行、紧急条（被选中的卡片——静止时是第一张——带它的形状、名字、词、行和第一个操作，然后是各状态的计数），再到圆点，于是转录保有 200 px。在手机上，tray 是一枚打开代理中枢（`agents.open`）的芯片，按住时列出可跳转的代理。

工作全部结束之后仍继续发送已完成的卡片（以及 done 卡片），并在没有排队、运行或失败的项目时给 tray 加 `quiet:true`。安静的 tray 只是它的圆点，直到用户用 ←←、你的 `focus` 突增或点击一个圆点索要其卡片：卡片随之带着键盘进来（即使矮面板也至少一行），并在用户离开时折回圆点。在卡片显示中转为安静的 tray 会在稳定之后折叠一次，绝不在用户眼前折叠。

当你的 composer 显示其浏览头（`omp.composer.focus`，在 `omp.composer.agent` 中命名该代理）时，tray 把卡片举着如同用户身在 tray 中，浏览开始时就打开它们。被浏览代理的卡片（其 `ref` 是那个名字的卡片）被选中并标记，而当它以卡片形式显示时 Tern 会隐藏该头，除非头命名了该代理之上的层级（`omp.composer.crumb`）。卡片左端的 MAIN 条此时是回去的路：点击它从那个节点发送该头的 `omp.composer.exit` 点击操作，如同头自己做的。在主会话上，条只是说出用户在哪里。

键盘要么在 composer 要么在 tray 中，绝不同时，且只有在 tray 持有它时，tray 的选择才显示其圆环。Tern 自己检测 ←←：在 composer 草稿为空或空白、tray 有卡片时，间隔不到半秒的两个 ←（不是自动重复）把键盘带进 tray，落在被浏览代理的卡片上，否则落在第一张上，主会话和代理视图皆然；第一个 ← 到你这里，第二个不会。在 tray 中 ←/→/Home/End 选择（用户浏览子代理时 MAIN 条是第一站，其上的 ⏎ 返回），↑ 无事，↓、Tab 和 ⇧Tab 把键盘还给 composer，Space 对有可看内容的卡片细看，⏎ 打开选中的卡片。代理（或 MAIN 条的返回）打开时键盘留在 tray 中落在其上，所以 ←/→ 和 ⏎ 在代理与主会话之间切换；作业则把键盘还给 composer，交给你打开并聚焦的那张 sheet。这些键没有一个到你这里；字母照常进入 composer。打开细看或代理的点击会把键盘带进 tray。细看显示时，无论键盘在哪里，单独的 Escape 都会关闭它，而距 tray 已接走的一次不到 350 ms 的 Escape 被丢弃：两个都不到你这里。文字、退格和组合键照常进入 composer 再到你。

| 节点 | Kind | Props 与子节点 |
| --- | --- | --- |
| `omp.tray` | `col` | `main`（`working`、`waiting`、`idle`：你的主代理在做什么；Tern 不再读取它）、`quiet`（没有排队、运行或失败的项目时为 `true`）、`focus`（一个数字：增加它把键盘焦点移入卡片，如 ←← 那样；第一个值不算请求，且 tray 持有键盘时增加它不起作用）、`peek`（`omp.tray.peek` 子节点所属卡片的 `ref`）。子节点：各卡片，然后至多一个 `omp.tray.peek`。 |
| `omp.tray.card` | `col` | `item`（`agent`、`job` 或 `done`）、`ref`（事件携带的 id）、`status`（`failed`、`queued`、`running`、`done`、`stopped`）、`tone`、`acted`（代理：上次操作距纪元的毫秒数；Tern 不使用它）、`look`（当它的细看不会给它增添内容时为 `false`：不为它展开任何东西，点击打开它）、`count`（done 卡片：它代表多少个已完成的代理，各状态计数和它的圆点以它代替 1）、`aria`（卡片的口述标签）。子节点：`omp.tray.head`（`omp.tray.dot`、`omp.tray.name`、`omp.tray.unread`、`omp.tray.id`、`omp.tray.time`，代理有进度后还有它的 `omp.tray.tools`：一个 `row`，含一个 `text`（暗淡的 `/` 和工具计数）和一个名为 `gear` 的 `icon`，对着时间绘制），然后是代理的 `omp.tray.doing` 和 `omp.tray.meta`（`omp.tray.model`，以及已知时含其上下文占比或 token 计数的 `omp.tray.stats`），作业的 `omp.tray.glance` 行（`omp.hud.glance`、`omp.hud.spark`、`omp.tray.stage`）或 `omp.tray.out`，done 卡片的 `omp.tray.doing`；然后是 `omp.tray.why`（一个 `text`：一张 `failed` 卡片为何失败，显示在它的行的位置）和 `omp.tray.acts`（一个 `button` 的 `row`，其 `actions.click` 为 `<act>=<ref>`：`tray.retry`、`tray.thread`；它占据模型的行，其第一个按钮取状态的颜色；这行滚到屏幕外时点击它无效）。`omp.tray.dot` 不被绘制：形状替身。 |
| `omp.tray.peek` | `col` | `ref`。某张卡片的细看，在 `tray.peek` 请求之后发送：`omp.tray.peek.head`（圆点、名字、`omp.tray.peek.meta`、时间，然后是若干 `button`）、`omp.tray.peek.task`、代理的 `omp.tray.ev` 行的 `omp.tray.tail`（`state`：`ok`、`err`、`run`）、作业的小部件和 `omp.tray.out`，或 done 卡片的 `omp.tray.done` 列表：每个完成的代理一行 `omp.tray.done.item`（`ref`、`status`：`done`、`failed` 或 `stopped`，给它的圆点着色；可打开时带 `actions.click`；子节点为一个圆点、`omp.tray.name`、`omp.tray.line`、`omp.tray.meta`），然后是一个可选的 `omp.tray.done.more` 文本。↑/↓ 和 ⏎ 走过并打开它的行。 |

在 `omp.tray` 上设置 `batch:true` 以启用 Ctrl/⌘ 点击切换和 Shift 点击范围选择，针对运行中或排队的代理。所有组操作都作用于同一批被选中的代理。在可以打开仅限本会话的模型选择器的代理卡片上设置 `switchModel:true`；组菜单只有当每个被选代理都支持它时才提供该项。打开一个聊天或移除一张卡片仍是单卡片操作。

用户的动作以作用于 `omp.tray` 节点的操作到达（`{"ev":"action","id":…,"act":…,"value":…}`）：

| `act` | `value` | 何时 |
| --- | --- | --- |
| `tray.peek` | 一张卡片的 `ref`，或空 | 点击卡片、对选择按 Space、细看打开时的 ←/→；空：Esc（它显示期间从任何地方）、再次 Space、它的关闭按钮，或选择移到 `look:false` 的卡片或 MAIN 条上。 |
| `tray.open` | 一张卡片的 `ref` | 双击、⏎（在 done 卡片上 ⏎ 改为索要它的细看）、点击 `look:false` 的卡片或面板没有空间放细看时、点击单行层、或没有空间放卡片时点击圆点：代理自己的视图、作业的 sheet。 |
| `tray.thread` | 一张卡片的 `ref` | 卡片上表明如此的自有按钮（Log、Output、Result）。 |
| `tray.stop` | 一张卡片的 `ref` | 排队或运行中卡片的菜单里的停止回合（代理）或取消（作业）。 |
| `tray.kill` | 一张卡片的 `ref` | 在运行中代理的菜单里按住 Stop；或在已结束代理的菜单里按 Kill，3 秒内第二次：第一次在卡片上画出"Kill? Press again"，它也算第二次按压。 |
| `tray.model` | 一张卡片的 `ref` | 在合资格的代理卡片上切换模型。 |
| `tray.batch.stop`、`tray.batch.kill`、`tray.batch.model` | 一个编码为字符串的 JSON 数组，含被选中的活代理的 `ref` | 组菜单里的相同操作。切换模型打开一个选择器。 |
| `tray.dismiss` | 一张卡片的 `ref` | 已结束卡片的菜单里的 Dismiss。 |
| `fleet.tape` | `on` | Tape 按钮。 |
| `agents.open` | | 手机芯片上的点按。tray 中没有别的东西会打开中枢。 |

`omp.tray.peek` 里面的按钮像任何按钮一样发送自己的 `actions`。

当你能显示转录但不能控制代理时，在 `omp.tray` 上设置 `readonly:true`。卡片菜单只提供 Open，Tape 保持隐藏，浏览头保持可见，代替可编辑的 composer。

## Tape

具备 `tray` 特性时，工作 Tape（Work Tape）按时间展示 tray 的项目。在 `fleet.tape=on`（tray 的 Tape 按钮，tray 内的 T）之后，把它作为一个 `role:"omp.overlay.tape"` 的全尺寸模态 overlay 的唯一子节点发送，并在 `fleet.tape=off` 时拿走。Tern 绘制泳道、时间轴、一个时间光标和它们旁边的一个时刻检查器；它的子节点是数据，没有一个是挂载的。

| 节点 | Kind | Props 与子节点 |
| --- | --- | --- |
| `omp.tape` | `col` | `start` 和 `now`（距纪元的毫秒数：轴从 `start` 跑到 `now` 处的活端）、`follow`（光标骑在活端上时为 `true`）。子节点：每个项目一条 `omp.tape.lane`，按 tray 的顺序。 |
| `omp.tape.lane` | `col` | `ref`（卡片的）、`name`、`kind`（`agent` 或 `job`）、`status`（tray 的）、`meta`（名字下的一行短句；没有它则用泳道自身的时长）。子节点：它的各 `omp.tape.span`。 |
| `omp.tape.span` | `row` | `t0`、`t1`（距纪元的毫秒数；开着时省略 `t1`，它就跑到 `now`）、`state`（`run`、`ok`、`err`）、`label`（一句短话："Edit dialog.css"）、`target`（可选：`{"kind": "file" \| "agent" \| "job" \| "url", "value": …, "line": …}`，检查器提供的门）。子节点：这次 span 运行所启动的 shell 调用或作业的各 `omp.tape.cmd`，最老的在前；从两个起，Tern 在该步骤下方列出它们并沿它的块打勾。 |
| `omp.tape.cmd` | `row` | 一次 span 运行启动的程序：`t0`、`t1`（距纪元的毫秒数；运行中省略 `t1`）、`state`（`run`、`ok`、`err`：它的退出）、`label`（它的来源一行：`rg -n 'fn main' src`）、`runs`（它运行了多少次，当多于一次时：这样的命令横跨它们时间的总和，止于其最后一次运行）。 |

光标跟随活端，直到用户移动它：在轨道或滑块上按下或拖动、←/→ 每次 30 秒、Home 到起点、End 或 Follow live 回到边缘。↑/↓ 选择泳道。检查器显示选中泳道在光标之下的 span，否则显示最后一条在它之前结束的。文件门打开该文件（`line` 作为 `#L<line>`，按面板目录解析），链接门打开其 URL，Tape 保持打开；这些都不到你这里。用户其余的动作到达 `omp.tape` 节点：

| `act` | `value` | 何时 |
| --- | --- | --- |
| `tray.thread` | 一条泳道的 `ref`，或代理或作业门的 `value` | 泳道上的 ⏎、双击、Open thread、代理或作业的门；随后跟着 `fleet.tape=off`。 |
| `fleet.tape` | `off` | Esc 或 Back to Glance。 |
| `tray.retry` | 一条泳道的 `ref` | 失败泳道检查器里的 Retry。 |

## Fleet 行

omp 的转录和 composer 还携带三个由 Tern 设定样式的角色：

- `omp.fleet.receipt`（一个 `col`，`ref`、`status` 按 tray 的语法）：一个后台代理或作业完成、失败或停止后留下的东西：它的字形、名字和动词、一条元信息行（`+a −b`、时间、`exit N`、成本）、一段摘要，然后是它的若干 `button`（Show：`tray.open`、代理的聊天，或 `tray.thread`、作业的工具卡；Retry 或 Re-run）。一批已完成作业的送达是装着它们的回执和备注的一个 `omp.status-block`。
- `omp.fleet.sent`（一个 `row`，`ref`）：用户发给一个代理的消息，"You → name: text"。
- `omp.composer.to`（composer 中的一个 `row`，`ref`、`status`）：草稿所发往的代理：`omp.composer.to.name`，然后 `omp.composer.to.doing`，然后一个清除该地址的 `button`。
