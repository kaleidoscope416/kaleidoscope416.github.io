---
title: "实时音频"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/live-audio"
published: true
---

语音对话需要在说话者旁边有麦克风和扬声器。当你的程序运行在与用户借以观看的 Tern 不同的机器上（`tern remote`）时，那个 Tern 可以托管通话的媒体：WebRTC 对端、麦克风和扬声器都在那里运行，而你的程序保留信令和对话。omp 的 `/live` 就是这样工作的。

麦克风和扬声器总是一起移动。Tern 打开其用户在 Settings › Agents › Live voice 中挑选的设备（在那之前用系统默认值）。对端的 offer 携带一条 Opus 音频轨道和一个 `oai-events` 数据通道。Tern 忽略到达该通道的内容，因为你的程序以另一种方式读取对话事件。

## 特性

在你的 `hello` 的 `features` 里列出 `live-audio`。能够路由实时音频的 Tern 在其应答里列出 `live-audio`，只有在那时下面的消息才适用。没有它时，自己运行媒体。

```text
→ ESC _ tsp;q;{"q":"hello","v":[1],"app":"omp","features":["live-audio"]} ESC \
← ESC _ tsp;r;{"r":"hello",…,"features":[…,"live-audio"]} ESC \
← ESC _ tsp;e;{"ev":"audio-endpoints","endpoints":[{"id":"12","label":"can@macbook"}],"active":"12"} ESC \
```

与其他事件不同，实时音频事件无论你的某个 surface 是否开着都会到达你：`hello` 请求了它们。

## 端点

```json
{"ev":"audio-endpoints","endpoints":[{"id":"12","label":"can@macbook"}],"active":"12"}
```

`endpoints` 列出显示你的面板且能托管音频的其他机器上的 Tern：够新的桌面 Tern。与你的程序同机的 Tern 永不列出，因为它共享你程序的设备。

| 字段 | 含义 |
| --- | --- |
| `id` | 该端点，用于 `live-offer`。它命名那个 Tern 的连接：断开前一直有效，重连的 Tern 是一个新端点。 |
| `label` | 它是谁，用于在选择器中显示：在 Tern 面板中启动的连接 Tern 所运行的用户和机器（`can@macbook`），否则是连接所用的登录名或 SSH 密钥。 |
| `active` | 最后向你的面板打字的用户所在的端点，当那个用户在另一台机器上时；否则缺省。默认用它：很可能就是请求通话的人。 |

Tern 在你的 `hello` 的应答之后紧跟发送 `audio-endpoints`，且每当列表或 `active` 变化时再次发送。

## 通话

一次通话是一条媒体连接，由你自己的一个 `call` 记号命名，每条连接唯一。把通话移到另一个端点是一个新的 `call`。

```text
→ {"q":"live-offer","call":"c1","endpoint":"12"}   ← {"r":"live-offer","call":"c1","sdp":"v=0…"}
→ {"q":"live-answer","call":"c1","sdp":"v=0…"}     ← {"r":"live-answer","call":"c1"}
→ {"q":"live-mute","call":"c1","muted":true}       ← {"r":"live-mute","call":"c1"}
→ {"q":"live-close","call":"c1"}                   ← {"r":"live-close","call":"c1"}
```

| 查询 | 端点做什么 |
| --- | --- |
| `live-offer` | 打开麦克风和扬声器，启动它的对端，并以 `sdp` 中该对端的 SDP offer 应答。通话从此属于那个端点。 |
| `live-answer` | 应用远端 SDP answer `sdp`。 |
| `live-mute` | 停止（`muted:true`）或恢复发送麦克风。 |
| `live-close` | 停止麦克风，关闭对端和扬声器。 |

每条查询都以一个携带其 `call` 的同名 `r` 应答，失败时为 `error`（那时没有 `sdp`）。除 `live-offer` 外每条查询都发给接下该通话的端点；发给没有端点持有的通话（从未 offer，或已结束）的查询以错误失败，`live-close` 除外，它总是平静地应答。点名不是当前端点的 `live-offer`，或已被 offer 的 `call`，会失败。没有带其 `call` 的查询（或没有 `sdp` 的 `live-answer`、没有 `muted` 的 `live-mute`）会得到一条 `error` 事件。

## 电平与结束

```json
{"ev":"live-levels","call":"c1","input":0.12,"output":0.4}
{"ev":"live-ended","call":"c1","error":"the viewer hosting the call disconnected"}
```

`live-levels` 上报告话麦克风（`input`）和扬声器（`output`）的 RMS 电平，各在 `[0, 1]` 内，变化时每秒至多 20 次：用它们画一个电平表。

`live-ended` 说明一次通话自行结束了，原因在 `error`：它的对端失败，或端点断开。该通话仍在等待的查询会先以错误应答。你关闭的通话不带它结束。一旦你的程序离开（shell 的提示符）或其面板关闭，Tern 停掉它的通话。

通话留在其端点上，即使那个 Tern 的用户切换到另一个标签页或窗口：只有 `audio-endpoints` 跟随每个 Tern 所显示的内容，所以这样的端点不再被提供用于新通话。
