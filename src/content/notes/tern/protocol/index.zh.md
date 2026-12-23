---
title: "Surface 协议"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol"
published: true
---

Tern Surface 协议（TSP）让终端面板里的程序把自己的 UI 描述成一棵语义组件树。Tern 负责对这棵树做布局、原生地绘制它并为它加上动画。会说 TSP 的程序不再逐格绘制：不需要制表符号，不需要填满背景色的填充，不需要换行或截断计算，不需要 spinner 定时器，也不需要在窗口尺寸变化时重绘。它发送的是屏幕上*有什么*——例如"一张卡片，pending 状态，正文是这些 ANSI 字节，折叠到 10 行"——而 Tern 决定它*看起来*如何。

**在构建 UI 之前，先阅读[设计视图](/notes/tern/guides/design/)。** 它把一个应用布局成页面（一个头行、一条 `stats` 条、视图之间的 `tabs`，以及紧挨着所选项 `card` 的全宽可 `selectable` `table`），把每项工作映射到做这件事的 kind，让应用以 sans 字形打开，并列出让视图看起来像网页的那些错误。遵循它的视图无需任何样式表就会看起来像 Tern 自己的界面。

插件不需要本篇：Tern 会替插件的 block 和 lens 说 TSP，插件只需返回[视图](/notes/tern/guides/views/)。这些页面是给在面板中运行、写入其 pty 的程序用的：打印表格或提问的 CLI、全屏 TUI、以及像 omp 这样的编码代理。TSP 可以经 ssh 也可经 Tern 的会话守护进程工作，因为它与程序的其他输出一起在带内传输。

## 谁拥有什么

| | 拥有方 | 方式 |
| --- | --- | --- |
| 显示什么 | 程序 | 一份由[元素词汇表](/notes/tern/elements/)的节点组成的文档，由帧中的 ops 改变。 |
| 布局 | Tern | 程序从不测量文本。它只需要以格为单位的宽度（hello 应答中的 `cols` 和 `resize` 事件），且仅用于 `rows` 回退和 ANSI 输出宽度。 |
| 动画 | Tern | 运动类型（`spinner`、`shimmer`、`elapsed` 等）由 Tern 计时，并遵循 Reduce Motion。程序不发送逐帧更新。 |
| 状态与输入 | 程序 | 按键以 pty 输入到达程序。它的编辑器、选择列表和模式仍是它自己的状态机，由它发送的状态绘制。指针操作以事件返回。 |
| 仅视图状态 | Tern | 悬停和滚动位置只属于 Tern，仅由带 `report` 的 `scroll` 节点上报。折叠以及对 `el` 复选框或单选钮的点击会在窗口中立即生效并被上报（`toggle`、`change`），程序可以随之镜像。 |
| 主题 | Tern | Tern 的主题为 surface 着色；程序可以添加自己的样式表。 |
| 历史 | 程序 | 只要它的 surface 还开着，无论在视口内还是深埋在回滚缓冲里，每个节点都保持可通过 id 寻址，除非 Tern 在其保留预算之下将其丢弃（一条 `gone` 事件）。没有"最终"行：滚出视野的卡片仍可变化。关闭的 surface 以 `keep` 留在屏幕上，但不再接收帧。 |

不说 TSP 的终端从不应答[握手](/notes/tern/protocol/handshake/)，程序就保留自己的 ANSI 渲染器。

## 一个完整的会话

一个 CLI 在自己的输出下方提一个问题，从提交它的点击中读取答案，然后退出，把它的表单留在回滚缓冲里（`→` 表示程序经 pty 输出发往终端，`←` 表示终端发往程序输入）：

```text
→ ESC _ tsp;q;{"q":"hello","v":[1],"app":"create-app"} ESC \  ESC [ c
← ESC _ tsp;r;{"r":"hello","v":1,…,"features":[…,"flow","font"],…} ESC \
← ESC [ ?62;52;c
→ ESC _ tsp;o;{"id":"pick","mode":"flow","font":"sans"} ESC \
→ ESC _ tsp;f;{"sf":"pick","s":1,"ops":[["add","main","pick",null,{"id":"main","k":"col","c":[…form…]}]]} ESC \
← ESC _ tsp;e;{"ev":"ack","sf":"pick","s":1} ESC \
← ESC _ tsp;e;{"ev":"change","sf":"pick","id":"l.r","value":"l","checked":true,"name":"size","values":{"size":"l"}} ESC \
← ESC _ tsp;e;{"ev":"action","sf":"pick","id":"go","act":"submit","values":{"size":"l"}} ESC \
→ ESC _ tsp;x;{"id":"pick","keep":true} ESC \
```

hello 应答先于 DA1 应答到达，于是 CLI 知道该说 TSP。它打开一个 [`flow` surface](/notes/tern/protocol/surfaces/)，后者停在自己输出之间的光标行上，使用 UI 字形（`font`），然后添加 `main` 区域的根节点，其父节点就是 surface 的 id。问题是一个 `el` `form` 中的 `card`：一个 `row` 里带标签的单选钮，以及一个主 [`button`](/notes/tern/elements/input/#button)。没有样式表：这些 kind 自带 Tern 的外观（该节点在传输线上只有一行）：

```json
{"id":"main","k":"col","c":[
 {"id":"ask","k":"el","p":{"tag":"form"},"c":[
  {"id":"q","k":"card","p":{"head":"Which size?","max":{"w":"48ch"}},"c":[
   {"id":"sizes","k":"row","p":{"gap":"lg"},"c":[
    {"id":"s","k":"el","p":{"tag":"label"},"c":[
     {"id":"s.r","k":"el","p":{"tag":"input","type":"radio","name":"size","value":"s"}},
     {"id":"s.t","k":"el","p":{"tag":"span","text":"Small"}}]},
    {"id":"m","k":"el","p":{"tag":"label"},"c":[
     {"id":"m.r","k":"el","p":{"tag":"input","type":"radio","name":"size","value":"m"}},
     {"id":"m.t","k":"el","p":{"tag":"span","text":"Medium"}}]},
    {"id":"l","k":"el","p":{"tag":"label"},"c":[
     {"id":"l.r","k":"el","p":{"tag":"input","type":"radio","name":"size","value":"l"}},
     {"id":"l.t","k":"el","p":{"tag":"span","text":"Large"}}]}]},
   {"id":"go","k":"button","p":{"text":"Create","variant":"primary","actions":{"click":"submit"}}}]}]}]}
```

Tern 在第 1 帧绘制完成后予以确认。点击 Large 会立即选中它的单选钮，并从单选节点 `l.r` 上报 `change`，连同 `values`——该表单的具名控件。点击 Create 发送 `action`，以按钮的 `click` 名字作为 `act`，并带上同样的 `values`。CLI 以 `keep` 关闭，这把表单按最后绘制的样子留在回滚缓冲里：

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-index-session.light.png" srcset="../figures/protocol-index-session.light.png 2x" alt="A card titled Which size? in sans text, with radios Small, Medium and Large, Large checked, and a gradient Create button">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-index-session.dark.png" srcset="../figures/protocol-index-session.dark.png 2x" alt="A card titled Which size? in sans text, with radios Small, Medium and Large, Large checked, and a gradient Create button">
<figcaption>会话留下的表单，Large 被点击选中。</figcaption>
</figure>

更完整的表单见 [HTML Elements](/notes/tern/elements/el/#recipe-a-styled-form)。

## 各页

| 页面 | 内容 |
| --- | --- |
| [Transport](/notes/tern/protocol/transport/) | 分帧、动词、分块、Windows |
| [Handshake](/notes/tern/protocol/handshake/) | 检测 Tern、`hello` 查询与应答、特性 |
| [Surfaces](/notes/tern/protocol/surfaces/) | 打开与关闭 surface、inline、screen 和 flow 三种模式、锚定、区域 |
| [Documents and Frames](/notes/tern/protocol/documents/) | 文档模型、帧 ops、时间 |
| [Input and Events](/notes/tern/protocol/input/) | 按键、原生编辑、指针操作、Tern 发送的所有事件 |
| [Stylesheets and Icons](/notes/tern/protocol/theme/) | 程序样式表、图标字形 |
| [Flow Control, Persistence and Security](/notes/tern/protocol/operations/) | 信用额度、保留、快照、调试、限制 |
| [SDKs](/notes/tern/protocol/sdks/) | Rust、Python、Go 和 TypeScript 的库，覆盖上述全部内容 |

节点词汇表——每个 kind 及其 props——见 [Elements](/notes/tern/elements/)，样式见[为视图设置样式](/notes/tern/styles/)。
