---
title: "文档与帧"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/documents"
published: true
---

surface 的内容是一个文档：程序用一批批 ops 的帧来构建和修改的一棵节点树。

## 文档

节点是 `{"id": string, "k": kind, "p": props, "c": [children]}`。`p` 和 `c` 可选。

- id 归你：非空字符串，在 surface 内唯一，且要短（omp 用一个 36 进制计数器）。组件存续期间保持其 id 稳定，这样 Tern 跨更新保留它的元素、高亮和折叠状态。
- `k` 必须是 `hello` 应答所列词汇表中的一个 kind。
- props 是该 kind 自有的，加上每个节点都接受的那些。kind 及其 props 见 [Elements](/notes/tern/elements/)。`null` 的 prop 被丢弃，如同缺失。
- 文本放在 props 里（`text`、`spans`）。文本 kind（`text`、`md`、`code`、`ansi`、`math`、`editor`、`input`、`shimmer`、`el`）把主要文本保存在 `text` 中，`text` 和 `splice` ops 就作用于它。没有任何东西从程序继承字体度量。

根是 surface 本身：一个 id 为 surface `id` 的 `col`，你不能移动或删除它。它的子节点是[区域](/notes/tern/protocol/surfaces/#regions)：你在根下添加的 id 为 `main`、`dock` 和 `layer` 的节点（通常是 `col`）。surface 以只有根的状态开始，所以它的第一帧添加它要用的区域。

## Composer 能力

dock composer 可以在不使用应用角色的情况下选择加入共享布局。在其容器上设置 `composerPart: "composer"`，在其 bar 上设置 `composerPart: "bar"`。编辑器或其祖先上的 `markdown` 启用 Markdown 绘制（受用户设置约束）；容器上的 `foldUnfocused` 在宿主启用时控制折叠。两者都接受布尔值。bar 的布尔值 `responsive` 控制它的响应式折叠。后两者对 composer 默认为 true。容器上的布尔值 `folded` 在其设置时把 composer 折叠成紧凑行，不管面板焦点在哪：当按键在你的文档别处时设置它，例如 composer 上方的一个问题上。

把 composer 的直接子节点标记为 `composerPart: "fold-row"` 或 `"attachments"` 以在失焦时折叠它们；附件行还提供空草稿标题计数。bar 的子节点可以用 `"model"`、`"rate"`、`"effort"`、`"usage"` 或 `"extras"` 参与响应式折叠。直接放在 `"model"` 部件里的一个 `"effort"` 节点是模型芯片自带的 effort 字形。插入符补全 overlay 使用已有的 `anchor: {"caret": editorId}` 属性。

Tern 在 bar 上添加自己的芯片：工作目录（`"place"`）、检出（`"git"`）和它的 pull request（`"pull"`）。bar 的 `hostChips`，一个由这些名字组成的数组，只保留它列出的那些，所以 `hostChips: []` 一个都不显示。没有它时每个芯片都显示。

当 composer 写向一个子代理时，它的 dock 指明回去的路。带点击操作的一个 `"exit"` 部件是回到主会话的路，并提供鼠标的 Back 操作；带点击操作的每个 `"crumb"` 部件按顺序是主会话与所显示代理之间的一级。Tern 把它们读作该代理的祖先。

用一个提问代替草稿的 composer 在其容器上设置布尔值 `ask`。于是它接收答案而不是提示：Tern 从不向它发送提示。把它的答案操作行标记为 `composerPart: "actions"`；问题显示期间，Tern 把 bar 的 model 和 effort 芯片保存在那里。

composer 里一次普通的 Return 会把视图带回活端，如同聊天那样。发送内容在别处被应答的 composer——例如对 `main` 中旁问笔记的追问——在其容器上设置布尔值 `stay`：视图于是原地不动。

外部的 omp 角色词汇表在 `composerPart`（或 `ask`，或 `stay`）缺失时提供这些相同的部件。显式的部件会覆盖该角色映射，即使是 Tern 不认识的。

模态 overlay 可以设置布尔值 `lightDismiss` 来请求（或禁用）外部输入关闭，它会向程序发送 Escape。

## 聊天能力

`main` 中的转录可以用同样的方式选择加入 Tern 的聊天行为。在其 block 上设置 `chatPart`：

| `chatPart` | 用于 | 解锁 |
| --- | --- | --- |
| `"prompt"` | `main` 的一个 block | 用户发出的一条提示。每条在 block 的滚动条上是一个标记，在手机上长按会提供该回合的菜单。`cx.agents` 把它读作用户的消息。 |
| `"reply"` | `main` 的一个 `col`（或 `message`） | 一条回复；其子节点是程序所答的内容。在手机上长按会提供该回合的菜单。`cx.agents` 把它的文本——不含完结的思考——读作助手消息，把其中的 `tool` 节点读作它的工具。 |
| `"thought"` | 回复内的一个 `section` | 推理。连续的已完结思考串成一条披露：同一条回复内的兄弟，或一条结束一条回复、下一条开启下一条回复的。当用户的*折叠思考*开关关闭（默认）时，Tern 让它们保持展开并与答案齐平。悬停时，一条思考显示一个 Copy 按钮，复制其子节点但不含 `head` 子节点（一个作为其 Markdown 源的 `md`）。只装思考的回复是工作折叠的工作。其中的 `md` 不读数学公式。 |
| `"note"` | `main` 的一个 block | 其前面工作 block 上的一条备注：它折入那个 block 的一段而不计数。 |
| `"working"` | 一个 dock 行 | 表明一个回合正在运行的行。直接在其中的一个 `starburst` spinner 会画出 Spindle 标记。 |
| `"hud"`、`"queue"` | dock 的子节点 | 状态胶囊和排队的提示，画在各自的填充上：dock 之下转录的模糊从第一个没有这种填充的 dock 子节点之上开始。 |
| `"welcome"` | `main` 的一个 `card` | 空转录打开时的内容。当 `main` 只装着它、间距器、toast、无角色的 `text` 和通知时，悬浮聊天样式的 composer 就座在卡片之上。 |
| `"notice"` | `main` 的一个 block | 一条通知，不是一个回合：它保住空转录的 composer 座位。 |

回复上的布尔值 `interrupted` 表示它中途停止了，例如被用户打断：它什么也没回答，所以工作折叠会保持它之前的工作展开（见 [`tool`](/notes/tern/elements/work/#tool)）。

思考上的布尔值 `live` 表示它仍在流入。活的思考不加入任何链条，直到 `live` 消失，且*折叠思考*关闭时它的头（一个 spinner 和一个计时器之类）留在原地。收到 `collapsed` 的活的思考在*折叠思考*关闭时保持折叠：在思考流入时隐藏它们是程序的选择。

在 Tern 的*折叠工作*开关开启时（默认开启），工作折叠把 `tool` 节点和只有思考的回复分组（见 [`tool`](/notes/tern/elements/work/#tool)）。Tern 在元素上添加 `data-chat-part`（活的思考上还有 `data-live`），所以你的样式表可以给这些部件设样式。

用户选择的聊天样式会为以 `chat: true` 打开的 surface 绘制（[Surfaces](/notes/tern/protocol/surfaces/)）。没有它这些部件也能工作；它们只是保持你的 kind 和样式表给它们的外观。

omp 的角色词汇表（`omp.user`、`omp.assistant`、`omp.thinking…`、`omp.thinking.live`、`omp.tool.spotlight`、`omp.working`、`omp.hud`、`omp.queue`、`omp.welcome`、`omp.notice.*`、`omp.status-block`）在 `chatPart`（或 `live`）缺失时提供相同的部件。你设置的 `chatPart` 独自决定：Tern 不认识的一个会把该节点变成无部件，无论其角色是什么。

## 帧

帧是 `{"sf": surface, "s": seq, "ops": [op…]}`，原子地应用：Tern 只在帧之间绘制文档，所以对 surface 而言帧取代了同步输出。`s` 随一个 surface 的每帧递增，Tern 用 `ack` 事件确认它绘制了的（[流控](/notes/tern/protocol/operations/#flow-control)）。Tern 不检查 `s` 的顺序；它在 `ack` 和 `error` 中原样回显。

## 帧 ops

| Op | 形状 | 效果 |
| --- | --- | --- |
| `add` | `["add", id, parent, before\|null, node]` | 把 `node`（一整棵子树）插到 `parent` 之下、兄弟 `before` 之前，`null` 时在最后。`id` 必须等于 `node.id`，`before` 必填。如果子树中任何节点失败（未知 kind、重复 id、一个限制），整个都不添加。 |
| `set` | `["set", id, props]` | 浅合并 props：每个键整体替换那个 prop。`null` 的值删除一个 prop。 |
| `text` | `["text", id, "append"\|"replace", string]` | 更新一个文本 kind（`text`、`md`、`code`、`ansi`、`math`、`editor`、`input`、`shimmer`、`el`）的主要文本。对没有文本的节点 `append` 会设置它。`append` 是流式路径：一个 `md` 节点从其最后一个未闭合块起重新渲染。 |
| `splice` | `["splice", id, at, del, string]` | 替换主要文本中 `at` 处的 `del` 个 UTF-16 代码单元（编辑器编辑、大粘贴）。`at` 和 `del` 是整数，且 `at + del` 在文本之内，两端都不得切开代理对。 |
| `move` | `["move", id, parent, before\|null]` | 重新挂父或重排一个子树。`before` 必须是 `parent` 的子节点（`null` 为最后），且不是该节点本身。节点不能移进自己的子树。 |
| `del` | `["del", id]` | 移除一个子树。其中的焦点随之消失。 |
| `settle` | `["settle", id]` | 一个提示：该子树短期内不太会变。Tern 可以把它摊平并释放其视图状态。此后任何深度上对它的任何 op 都会把它唤回。`settle` 不限制任何 op，但在其[保留预算](/notes/tern/protocol/operations/#retention)之下，Tern 在 `main` 的子节点处于已稳定状态时丢弃最老的。 |
| `focus` | `["focus", id\|null]` | 拥有插入符和 IME 的 `editor` 或 `input`，或无（[Input and Events](/notes/tern/protocol/input/#keys)）。焦点移进 `dock` 或 `layer` 的滚动容器内某个节点时，该节点滚入视野，如 `reveal` 到 `nearest`。每一个不留下被聚焦字段的 op（`null`，或另一个 kind 的节点），即使焦点未变，都会结束用户在面板里的输入：触摸键盘落下（[在触摸屏上结束输入](/notes/tern/protocol/input/#ending-typing-on-a-touch-screen)）。 |
| `reveal` | `["reveal", id, "start"\|"end"\|"nearest"]` | 把一个节点滚入视野（选中的列表项、一个搜索命中）。节点所在的 `list` 滚到它。`main` 中的节点滚动面板（screen surface 自己的 `main`），工作折叠先露出它所在的步骤（[`tool`](/notes/tern/elements/work/#tool)）；`dock` 或 `layer` 中的只滚动它所在的那些容器。`start` 遵循滚动器的 `scroll-padding`；任何其他位置都按 `nearest` 读。只有最新的 `reveal` 生效。 |
| `scroll` | `["scroll", id, "line-up"\|"line-down"\|"page-up"\|"page-down"\|"start"\|"end"]` | 你转发来的键盘滚动（PgUp、PgDn 和 End 会到程序那里）：把该节点之上或其本身的最近滚动容器（带 `max.h` 的 `ansi` 块、一个 `list`、一个 picker 面板、screen surface 的 `main`）滚动一行、少一行的视口或滚到某端。把一个跟随尾部的 `ansi` 滚离其尾部会停止跟随；`end` 恢复它。inline surface 的 `main` 随面板滚动并忽略它。特性 `scroll`。 |
| `suspend`、`resume` | `["suspend"]`、`["resume"]` | 把面板交还给网格并重新接管（[Surfaces](/notes/tern/protocol/surfaces/#open-and-close)）。 |

Ops 仅凭 id 寻址节点，所以改变深埋回滚缓冲中的节点与改变屏幕上的一个代价相同：`["set","t9",{"collapsed":false}]` 在任何位置展开一张卡片。

Tern 逐个 op 应用一帧。指名未知 id、添加词汇表之外的 kind、破坏一个限制或参数畸形的 op 单独被拒绝，并有一条指出其 0 基索引的事件；帧的其余部分生效，所以后面的 ops 看到的文档中没有它：

```text
← ESC _ tsp;e;{"ev":"error","sf":"s1","s":2,"op":1,"msg":"unknown id t7"} ESC \
```

Tern 完全无法接受的帧（没有 `sf`、未知或已关闭的 surface、`ops` 不是数组、正文不是 JSON）被整体丢弃，`error` 不带 `op`。

### 示例

发给一个 flow surface 的两帧。第一帧添加 `main`，内有一行 Markdown、一张折叠的卡片和一个 shimmer：

```text
→ ESC _ tsp;f;{"sf":"s1","s":1,"ops":[["add","main","s1",null,{"id":"main","k":"col","c":[
    {"id":"m1","k":"md","p":{"text":"Checking the build"}},
    {"id":"t9","k":"card","p":{"head":"cargo check","status":"running","collapsible":true,"collapsed":true},"c":[
      {"id":"o9","k":"code","p":{"lang":"text","text":"Checking stencil-term v0.1.0\n    Finished dev profile in 4.2s"}}]},
    {"id":"w1","k":"shimmer","p":{"text":"Working"}}]}]]} ESC \
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-documents-before.light.png" srcset="../figures/protocol-documents-before.light.png 2x" alt="A line reading Checking the build, a folded card cargo check with a Running chip, and a Working label">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-documents-before.dark.png" srcset="../figures/protocol-documents-before.dark.png 2x" alt="A line reading Checking the build, a folded card cargo check with a Running chip, and a Working label">
<figcaption>第 1 帧之后。</figcaption>
</figure>

第二帧向 Markdown 追加、把卡片标记为完成并展开它、移除 shimmer，并添加一行收尾：

```text
→ ESC _ tsp;f;{"sf":"s1","s":2,"ops":[
    ["text","m1","append",", then the tests."],
    ["set","t9",{"status":"done","collapsed":false}],
    ["del","w1"],
    ["add","m2","main",null,{"id":"m2","k":"md","p":{"text":"All **42** tests pass."}}]]} ESC \
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-documents-after.light.png" srcset="../figures/protocol-documents-after.light.png 2x" alt="The line now reads Checking the build, then the tests; the card shows Done and its output; the Working label is gone and All 42 tests pass follows">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-documents-after.dark.png" srcset="../figures/protocol-documents-after.dark.png 2x" alt="The line now reads Checking the build, then the tests; the card shows Done and its output; the Working label is gone and All 42 tests pass follows">
<figcaption>第 2 帧之后：一次绘制，没有中间状态。</figcaption>
</figure>

## Tern 决定什么

- **间距。** `main` 中 block 之间的间隙以及一个 block 内部件之间的间隙是 Tern 的节奏。不要为此发送空白的 `text` 或 `spacer` 节点。
- **用户设置。** 有些外观是用户的，不是 props：Markdown 标题看起来如何（以正文字号加注，或按级别定字号）、`mode` 缺失或为 `auto` 的 diff 如何排布（内联或分栏）、连续的工具调用是否折到一个头之下、转录的聊天样式（Reader、Spine 或 Console）。它们全部实时切换。
- **回退。** 终端未在其 `hello` 应答中列出的 kind 可以按 `rows` 发送：以所宣布的 `cols` 预渲染的 ANSI 行（[Text and Code](/notes/tern/elements/text/#rows)）。它的存在是为了逐组件迁移一个渲染器。

## 时间与动画

- 你从不发送逐帧更新。运动 kind（`spinner`、`shimmer`、`elapsed`、`rate`）和 span 效果（`fx`）由 Tern 按显示器的刷新率计时，并在面板隐藏时暂停。
- **年龄，而非时间。** 时长以年龄传输：`elapsed.age`（以及 `tool` 的 `age`、`agent` 的 `stats.age`、`tool.age` 和 `retry.age`）是你写帧时已经流逝的毫秒数，倒计时为负，而 Tern 存储 `start = 接收时间 − age`。没有需要同步的时钟，补丁式地改其他 props 不会打断计数，且回放快照仍然正确，因为 Tern 在取快照时改写了年龄。
- **Reduce Motion**（系统的设置或 Tern 的）把运动变成静止的等价物：一个带标签的静止 spinner、没有 shimmer、仍在走动的计时器。`hello` 应答的 `reduceMotion` 和 `motion` 事件会告诉你，你可以去掉仅做动画的节点。每个 kind 的细节见[进度与运动](/notes/tern/elements/motion/)。
