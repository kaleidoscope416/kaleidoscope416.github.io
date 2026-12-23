---
title: "Transport"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/transport"
published: true
---

TSP 以 APC 字符串的形式在面板的 pty 上带内传输。这样它能经 ssh 工作，与程序写入的每一个其他字节保持有序，并让 Tern 的会话守护进程能在没有第二条通道的情况下保存并回放 surface。

## 分帧

```text
ESC _ tsp ; <verb> [; <key>=<value>]* ; <body> ESC \
```

- `verb` 是一个字母（见下），区分大小写。
- 动词之后的分段只有在形如 `key=value`（key 为 `[A-Za-z0-9_-]+`，value 为除 `;` 之外的可打印 ASCII，不含空格）*且*其后还跟着另一个 `;` 时才是一个参数。第一个不是这种形式的分段开始正文，因此内含 `;` 或 `=` 的 JSON 正文保持完整，而没有参数的消息就是 `tsp;<verb>;<body>`。
- `body` 是 UTF-8 JSON，对 `b` 则是 base64。JSON 转义所有控制字符，所以正文永远不含 ESC 或 BEL；Tern 把字符串内的 8 位 `0x9C` 视为负载而非终止符，因此原始 UTF-8 是安全的。不是有效 JSON 的正文会得到一条 `error` 事件，`{"ev":"error","msg":"malformed f body: …"}`。
- 每条消息以 7 位 ST `ESC \` 结尾。Tern 的解析器也会像 kitty 那样在 BEL 处结束任何字符串，但 TSP 只定义了 ST：永远不要发送以 BEL 结尾的 TSP。
- 未知动词和未知 JSON 字段在两个方向上都被忽略（未知动词不会得到 `error`）。新字段永远可选；不兼容的变更会递增协议版本（见[握手](/notes/tern/protocol/handshake/)）。

Tern 读取的参数：

| 参数 | 用于 | 含义 |
| --- | --- | --- |
| `c`, `m` | 任意动词 | [分块](#chunking) |
| `mime` | `b` | blob 的 MIME 类型（[Blobs](#blobs)） |
| `key`, `buf`, `seeded` | `o` | 为 Tern 会话守护进程回放的快照保留，且只在其中读取：在程序的 `o` 上它们被忽略。 |

| 动词 | 方向 | 含义 |
| --- | --- | --- |
| `q` | 程序 → 终端 | 一次查询：`hello`、blob 是否已有（[握手](/notes/tern/protocol/handshake/)） |
| `o` | 程序 → 终端 | 打开一个 surface（[Surfaces](/notes/tern/protocol/surfaces/)） |
| `f` | 程序 → 终端 | 一帧：一批原子的文档 ops（[Documents and Frames](/notes/tern/protocol/documents/)） |
| `b` | 程序 → 终端 | 一个 blob（见下） |
| `t` | 程序 → 终端 | 已废弃；忽略（[Stylesheets and Icons](/notes/tern/protocol/theme/)） |
| `s` | 程序 → 终端 | 一张样式表（[Stylesheets and Icons](/notes/tern/protocol/theme/#stylesheets)） |
| `x` | 程序 → 终端 | 关闭一个 surface（[Surfaces](/notes/tern/protocol/surfaces/)） |
| `r` | 终端 → 程序 | 对 `q` 的应答 |
| `e` | 终端 → 程序 | 一条事件（[Input and Events](/notes/tern/protocol/input/)） |

终端 → 程序的消息走 pty 的*输入*侧，就像对 DA 或 OSC 11 的应答一样，每条都是一个不带参数的 `ESC _ tsp;<verb>;<json> ESC \` 字符串：Tern 从不对它们分块。用一个能接收任意长度完整 APC 字符串的转义序列缓冲区来读取你的输入（携带表单值的事件可能很长），并在按键处理之前把 `ESC _ tsp;` 字符串路由到你的 TSP 代码。永远不要回显或打印它们。

一帧追加了流式 Markdown 并把一张卡片标记为完成：

```text
ESC _ tsp;f;{"sf":"s1","s":812,"ops":[["text","a41","append"," and then the parser"],["set","t9",{"tone":"success","status":"done"}]]} ESC \
```

## 分块

超过协商的 `apc` 上限（除非 hello 应答说明其他值，否则为 65 536 字节）的正文会以相同动词拆分到多条消息中，每条携带 `c=<chunk-id>`（一个你自己选的记号），且除最后一块外每块都带 `m=1`。Tern 在解析前逐字节拼接正文，所以切分点可以落在一个 UTF-8 字符内部，但不能落在下一个块的正文会以参数形状的分段开头的地方（见下）。拼接后的消息保留第一块的其他参数（blob 的 `mime`）；后续块的参数被忽略：

```text
ESC _ tsp;f;c=k7;m=1;{"sf":"s1","s":9,"ops":[["text","log","append","…first 65 000 bytes… ESC \
ESC _ tsp;f;c=k7;…the rest…"]]} ESC \
```

Tern 一次只拼接一个序列，所以把一条消息的各块背靠背发送。当任何 TSP 消息（无 `c`、另一个 `c` 或另一个动词）而不是它的下一个块到达时，或者拼接后的正文将超过其上限时（帧为 400 000 000 字节，其他任何消息为 24 MiB，`over 25165824 bytes`），该序列会被丢弃并报 `error` 事件（`{"ev":"error","msg":"chunked f message c=k7 dropped: interrupted"}`）。因超限而丢弃的序列，其剩余部分会被跳过直到最后一个块。RIS 和程序结束（它退出，或 shell 提示符返回）会静默丢弃它。没有空闲超时：序列会等待它的下一个块，无论多久。打断一个序列的消息本身仍会被单独处理。

不要为了塞下内容而拆分一帧：其上限远超面板的保留预算，超出预算而被裁剪的文档见[保留](/notes/tern/protocol/operations/#retention)，因此恢复一段长转录的帧会整帧到达。

每个块都像任何消息一样解析参数，所以一块的正文不得自己以参数形状的分段开头：以 `x=1;y…` 开头的 JSON 块会把 `x=1` 悄悄当成参数丢掉。当切分点会留下这样的前缀时，移动它：紧贴 `;` 之前的切分，或在任何非 `A`–`Z`、`a`–`z`、`0`–`9`、`_` 和 `-` 的字节之前的切分，总是安全的。base64 不含 `;`，所以 blob 的块是安全的。Tern 自己的分块器（其会话守护进程回放的快照）遵循同一规则。

Tern 的解析器放弃超过 262 144 字节（`ESC _` 之后的全部内容，包括参数）的 APC 字符串而不报 `error`，字符串的剩余部分随后会作为文本显示在屏幕上。Tern 接受单个不超过该大小的字符串，但请把每块保持在 `apc` 之内。

## Blobs

`b` 发送二进制数据，即一个 `image` 节点要显示的一张图片，只发一次：

```text
ESC _ tsp;b;mime=image/png;<base64> ESC \
```

- 正文是标准 base64（`+/`、`=` 填充、无换行）。Tern 对错误的 base64 报 `error` 事件。
- blob 的 id 是其解码字节的十六进制小写 SHA-256（64 位数字）。它不用发送：Tern 对收到的内容做哈希，而你自己对字节做哈希，以便在 `image` 节点或 `blobs` 查询中点名这个 blob。Tern 忽略 `id` 参数。
- `mime` 可选。
- 一个 blob 解码后最多 16 MiB，并且像任何消息一样分块（`mime` 在第一块上）。
- blob 按内容寻址，由该面板的所有 surface 共享，并由 Tern 保存在磁盘上，因此恢复的屏幕无需重发即可显示其图片，而且一个点名本面板从未收到过的 blob 的 `image` 节点，当别的面板发过它时，会从磁盘副本绘制。用 `blobs` 查询（[握手](/notes/tern/protocol/handshake/#other-queries)）询问你还需要发送哪些。

### 经 Tern 的 blob 缓存

与 Tern 的 blob 缓存同机的程序会在 `TERN_BLOB_DIR` 中找到缓存文件夹：Tern 为它启动的每个面板设置它，而 ssh 不会传递它。与其把 blob 字节经 pty 发送：

1. 把它们写到 `$TERN_BLOB_DIR/<id>`，id 为该 blob 的十六进制小写 SHA-256：先在该文件夹中写 `<id>.tmp<pid>`，再重命名，这样 Tern 永远不会读到半个文件。当 `<id>` 已存在时跳过。
2. 用 `blobs` 查询询问该 id。Tern 读取文件，检查其字节的哈希确实等于文件名，并把该 id 列入 `have`；它从字节判断图片类型。
3. 用 `b` 照常发送 `have` 中缺失的每个 id。

你可以在应答到达之前发送展示该图片的帧。

## Windows

在 Windows 上，pty 是一个 ConPTY，其宿主（`OpenConsole.exe` 或 conhost）在两个方向上都位于 Tern 和程序之间。

**终端 → 程序。** ConPTY 的输入解析器会丢弃 APC 字符串，所以 `ESC _ tsp;…` 输入永远到不了程序。它会原样透传 OSC 字符串，因此 Tern 把终端 → 程序的消息写进 ConPTY 时用

```text
ESC ] 877 ; tsp ; <verb> [; <key>=<value>]* ; <body> ESC \
```

正文逐字节相同，除了 U+0080–U+009F：解析器会截走字符串内的 C1 控制字符，而 U+009C 会结束它，所以这些码点（只会出现在 JSON 字符串内）以它们的 JSON 转义 `\u0080`…`\u009f` 传输。请同时接受两种分帧方式，并接受以 BEL 结尾的 OSC 877，将它们同等对待。OSC 877 只用于终端 → 程序方向；macOS 和 Linux 上的终端保持 APC。

**程序 → 终端。** 消息仍是 APC。Windows 的收件箱 conhost 会重新渲染程序的输出并丢弃 APC，所以 TSP 需要 Tern 自带的 ConPTY（`conpty.dll` 和 `OpenConsole.exe`，装在 `tern.exe` 旁边）。该宿主把程序的输出原样写到终端，并把诸如 DA1 的查询留给终端，因此 hello 及其 DA1 哨兵按顺序到达 Tern 并按顺序得到应答。
