---
title: "上限"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/limits"
published: true
---

插件运行时施加的每一个固定上限、超时和默认值，连同其数值以及到达边界时会发生什么。它们都不可配置。概念页解释每一项为何存在；本页是速查表。

## 包与清单

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| `plugin.toml` 大小 | 64 KiB | Problem `plugin.toml is larger than 64 KiB` |
| 清单 schema | `1` | Problem `unsupported schema N` |
| 插件、block 和 lens 的 id | `^[a-z][a-z0-9-]{0,31}$`（1–32 字节） | Problem `invalid id …`、`invalid block id …`、`invalid lens id …` |
| 插件 `name` | 1–64 个 Unicode 字符 | Problem `name must be 1-64 characters` |
| lens 的 `match` 模式 | 每个 lens 至少 1 个 | Problem `lens "x" needs at least one match pattern` |
| `styles` 总大小 | 256 KiB，拼接之后，含每一条 `[ui.<name>] styles` | Problem `styles are larger than 256 KiB` |
| `[ui.<name>]` 的入口、模块和消息 | 原始源码 1 MiB，含注释；模块名也计入 | Problem `ui.<name>: its entry, modules and messages are over the 1048576-byte UI source limit (comments count)` |
| `[ui.<name>]` 模块 | 32 | Problem `ui.<name>: more than 32 modules` |
| 每 host 的插件数 | 64 个有效包，按 id 计 | 第 64 个之后的每个都报 Problem `too many plugins` |
| `tern.command` id、`tern.css` 名称 | ASCII 字母、数字、`_`、`-`；非空；不得为 `bind` / `styles` | 在调用处抛出 |
| 默认图标 | `puzzle` | 用于未知或缺失的图标 |

参见[清单参考](/notes/tern/reference/manifest/)。

## VM 与预算

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| 每个 VM 的内存 | 256 MiB | 发生分配的那个调用抛出 Luau 内存错误 |
| Host 调用预算 | 每次调用 2 s 的 Lua 时间，含运行 `host.luau` | 抛出 `tern: <hook> exceeded 2000 ms`；该 hook 在那个 VM 内暂停 |
| 窗口调用预算 | 每次调用 50 ms 的 Lua 时间，含运行 `window.luau` | 抛出 `tern: <hook> exceeded 50 ms`；hook 暂停 |
| Chrome 格式化器与 `available` | 每次调用 4 ms 的 Lua 时间 | 抛出 `tern: <hook> exceeded 4 ms`；hook 暂停 |
| 每次调用的线程 CPU 时间，含原生调用 | 10 个预算（20 s、500 ms、40 ms） | 抛出 `tern: <hook> exceeded <n> ms of CPU time, native calls included`；hook 暂停 |
| 每次调用的墙上时间，含阻塞的原生调用 | 100 个预算（200 s、5 s、400 ms） | 抛出 `tern: <hook> exceeded <n> ms of wall time, blocked native calls included`；hook 暂停 |
| 嵌套调用 | 以外层调用的截止时间为准（若更早） | |
| 已暂停的 hook | 首次触发后 5 s；在距上次暂停结束 10 分钟内再次触发则翻倍，最长 5 分钟；连续 10 分钟未触发则回到 5 s。一次重载会结束暂停 | 调用被跳过：`tern: <hook> is paused for <n> s after exceeding its budget`，以 debug 级别记录；到期的 timer、process、fetch 和 await 回调会在暂停结束后运行 |

Lua 时间不计原生调用（Tern 的 API、`tern.fs`、`tern.kv`、启动进程、编译模块、耗时的内置函数）以及等待 CPU 的时间。预算在 Luau 的中断点检查（函数调用、返回和循环迭代）：一次原生调用在该检查之前完成，而一个永不返回的原生调用（对 FIFO 的无界 `tern.fs.read`）会挂起其线程。参见[运行时、预算与 JIT](/notes/tern/concepts/runtime/#budgets)。

## Host worker

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| `spawn` 过滤器等待 | 每个插件 50 ms | 该插件的回答被丢弃；记录 `plugin spawn filter took over 50 ms; skipped` |
| 重载时退役的 worker | 3 s 用来释放它的 block | 记录 `plugin worker didn't retire in time`；重载继续进行 |
| 一次调用后的 `cx` 请求轮数 | 8 | 仍在排队的请求（比如调用了 `cx:render` 的 `view`）被丢弃；记录 `plugin keeps re-rendering; requests dropped` |
| 每插件的 lens 捕获状态 | 256 | 已完成的捕获最先被丢弃，最久未用的优先；被丢弃的捕获在该 block 的下一个事件时从其输出重建 |
| host 记住其插件的 lens block 数 | 4096 | 最旧的被遗忘；它们的事件通过重新认领该 block 的命令来路由 |
| `tern plugin reload` 等待 | 60 s | `the session daemon did not answer`，退出码 124 |

## Lens

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| 命令运行期间的视图节拍 | 每个 block 每 250 ms 一次 `view`，且仅在有新行之后 | 行先累积，等下一次节拍；`finish` 总会触发最后一次 `view` |
| 每条命令捕获的输出 | 16 MiB | 捕获被放弃；输出保持为普通终端文本 |
| 等待其 block 的 lens 视图 | 5 s | 一个先于窗口显示其 lens block 到达窗口的视图会被重试，直到 block 出现，之后在 5 s 后或窗格消失时丢弃 |
| `tern.parse.json_tree` 节点 | 5000 | 其余部分由一条溢出行概述 |

Tern 内置的 lens 也会在 5000 行处停止并加上 `tern.ui.overflow(n)` 的那一行；像 `tern.ui.table` 这样的插件构建器不会截断，所以长视图请自行设上限。

## Block

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| Frame 消息大小 | 64 KiB | 更大的 frame 会被拆成块，由 surface 协议重新组装 |
| 窗格待处理的输入 | 16 MiB | 超过这个大小的不完整序列被丢弃 |
| CSI 或 SS3 按键序列 | 64 字节 | 更长的序列被丢弃 |

## 窗口半

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| 窗口事件与就绪回调 | 每轮最多 64 个事件和 64 个回调，每组 4 ms | 完成当前事件或回调，然后调度下一轮 |
| 待处理的窗口事件 | 512 个有监听者的事件 | [焦点与生命周期变化](/notes/tern/reference/events/#delivery-and-ordering)优先于 shell 命令、标题和工作目录 |
| Chrome 格式化器缓存 | 每个格式化器 256 个输入 | 缓存被清空并重新填充 |
| Lua 中的窗格与标签页 id | 本 host 自己的 id 在 2^44 以下；远程 host 的标记在其之上 | id 在 Lua 数字中保持精确 |
| Carly 导出的参数与回答 | 编码后的 JSON 1 MiB | 过长的字符串回答会被截断并以 `[… N bytes cut]` 结尾；其他任何内容都会失败 |
| `call:fail` 消息 | 16 KiB | 其余部分被丢弃 |
| `tern.secrets` 值 | 64 KiB | 该 awaitable 失败 |
| `tern.secrets` 名称 | `[a-z0-9][a-z0-9._-]{0,63}` | 该 awaitable 失败 |
| Widget 卡片的行 | 32；每行 3 个按钮（`tabs` 为 6 个）；图表最新的 120 根柱和 4 个标记 | 超过 32 的行和图表最旧的柱被丢弃；超出其余上限的一行被略去并记录日志 |
| 选区 source 范围 | 每个 `cx.session:selection` 256 个 | 其余计入 `source.more` |
| 笔记（`cx.session:annotate`） | 1–16 个范围；`id` 1–64，`badge` 1–32，`title` 200 个字符 | 抛出 `cx.session:annotate: <why>` |
| `cx.hosts:send` 回答等待 | 默认 30 s，`timeout_ms` 最高 600 s | 该 awaitable 以超时失败 |

## 共享 API

| 上限 | 数值 | 到达上限时 |
| --- | --- | --- |
| `tern.process.run` 输出 | 每个流 16 MiB | 其余被读取后丢弃 |
| `tern.process.run` 超时 | 未给 `timeout_ms` 则无 | 进程被杀掉，`timed_out = true`，`status = -1` |
| `tern.process.spawn` 等待其回调的输出 | 每个子进程 16 MiB，每行或每块额外计入 64 字节 | Tern 停止读取：子进程在下一次写入时阻塞，直到回调跟上来 |
| `tern.process.spawn` 行（`split = "lines"`） | 16 MiB | 该行以每段 16 MiB 的形式到来 |
| `tern.process.spawn` 的 `exit` 结果中的 `stderr` | 最后 64 KiB，仅在没有 `stderr` 回调时 | 更早的字节被丢弃 |
| `process_exit` 的 `stdout` 和 `stderr`（比其 VM 活得更久的 `run` 或 `spawn` 子进程） | 各取最后 64 KiB | 更早的字节被丢弃 |
| `process_exit` 在没有 VM 接收时保留的结束记录 | 每个插件 64 个 | 最旧的被丢弃，并在日志中给出警告 |
| 在 Carly 的 VM 中使用 `tern.process.spawn` | 不可用 | 抛出 `tern.process.spawn is not available to Carly` |
| `tern.fetch` 响应体 | 16 MiB，带 `stream` 时无限制 | 请求以 `error` 失败（不做任何截断） |
| `tern.fetch` 等待 `stream` 的响应体 | 每个请求 16 MiB，每块额外计入 64 字节 | 请求停止读取，直到 `stream` 调用跟上来 |
| `tern.fetch` `stream` 块 | 64 KiB（一次读取） | 下一次读取得到下一块 |
| 在 Carly 的 VM 中使用 `tern.fetch` `stream` | 不可用 | 抛出 `tern.fetch: stream is not available to Carly` |
| `tern.fetch` 超时 | 未给 `timeout_ms` 则为 30 s | 请求以 `timed_out = true` 失败 |
| `tern.fetch` 重定向 | 10 次 | 请求以 `error` 失败 |
| `tern.json.encode` 嵌套 | 128 层 | 抛出 `cannot encode tables nested this deep (or cyclic) as JSON` |
| JSON 中的整数 | 精确到 2^53 | 更大的整数值编码为浮点数 |
| iOS 上的 `tern.process` | 不可用 | 抛出 `tern.process is not available on iOS` |

定时器、进行中的进程和请求、`tern.kv` 的键和 `tern.fs` 的读取自身没有数量或大小上限；由 VM 的内存限制和调用预算来约束它们。

## 监视与重载

| 上限 | 数值 | 含义 |
| --- | --- | --- |
| 变更批处理 | 300 ms | 这个窗口内的变更只会引发一次重载 |
| 兜底轮询间隔 | 2 s | 在没有原生 watch 可用的地方（iOS、网络卷、inotify 耗尽） |
| 轮询指纹深度 | 8 层目录 | 更深处的变更轮询注意不到 |
| 轮询指纹大小 | 10,000 个条目 | 超过这个数量的条目轮询注意不到 |

参见[生命周期与重载](/notes/tern/concepts/lifecycle/#watching)。

## 日志

| 上限 | 数值 | 含义 |
| --- | --- | --- |
| 默认过滤器 | `warn,stencil=info` | 除非 `STENCIL_LOG` 启用了 `tern::plugin`，否则 `tern.log.info`、`debug` 和 `print` 被丢弃 |
| 日志文件轮转 | 每个文件 16 MiB，保留两个旧文件 | 适用于插件写入的整个 Tern 日志 |

参见[运行时、预算与 JIT](/notes/tern/concepts/runtime/#logs)。

## 相关页面

- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)
- [错误](/notes/tern/reference/errors/) —— 这些上限产生的消息。
