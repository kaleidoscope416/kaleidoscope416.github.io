---
title: "账户、更新与云端启动"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/status"
published: true
---

这些命令在不登录、不下载构建、不准备机器的情况下，把账户的登录卡片、更新 UI 与云端启动进度置入已知状态。可以用它们在脚本中或通过 `tern ctl` 截取账户界面、更新偏好与进度药丸。

## 账户

| 命令 | 作用 |
| --- | --- |
| `account welcome` | 显示首次启动的登录卡片，并清除账户句柄与头像。 |
| `account signed-out` | 关闭卡片，清除账户句柄与头像，并显示登录提议。 |
| `account waiting` | 显示卡片等待浏览器的状态。 |
| `account failed <message>` | 以提供的消息显示卡片的登录失败。 |
| `account signed-in [<username>] [picture <file>]` | 关闭卡片，显示账户头像，并显示退出登录提议。 |

每种形式都会让窗口像桌面窗口那样进入登录流程，无头也不例外。它会取消任何待定的登录等待，但不会真正认证账户，也不会等待浏览器或网络应答。每条命令等待 450 毫秒再稳定。

用户名和失败消息可以是加引号的字符串，也可以是多个单词；这些单词用空格连接。句柄会带一个前导 `@`。不带名称登录时使用 `@ada`。`failed` 需要非空白的消息。`picture` 后面必须恰好跟一个文件实参，且必须位于可选名称之后。它使用本地图片：绝对路径或当前存在的相对路径直接使用；否则在 Tern 的 fixture 根目录下解析该路径。fixture 根目录解析可能失败。`account welcome`、`account signed-out` 和 `account waiting` 忽略尾部单词。

`tern ctl state` 在 `account` 中反映这些命令：`applies`、`phase`、`signed_in`、`handle` 和 `error`。登录会把 `phase` 设为 `off`；失败会把 `error` 设为其消息。等待与失败不会清除先前的句柄或头像。图片本身不包含在状态中。

```text
ready
account welcome
shot account-welcome
account waiting
shot account-waiting
account failed "The sign-in server answered 500 (server_error)"
shot account-failed
account signed-in "ada" picture "goldens/fixtures/account-picture.png"
wait 300
shot account-picture
```

## 更新

| 命令 | 作用 |
| --- | --- |
| `update idle` | 显示"已是最新"的状态，刚刚检查过。 |
| `update checking` | 显示一次正在进行的检查。 |
| `update downloading <percent>[%]` | 显示 0 到 100 百分比的下载进度。 |
| `update preparing <percent>[%]` | 显示下载的构建正在就绪，进度 0 到 100 百分比。 |
| `update waiting` | 显示较新的构建正在等待来自构建服务的补丁。 |
| `update ready` | 显示已下载、可安装的构建。 |
| `update installed` | 显示已由另一个窗口安装的构建。 |
| `update failed <message>` | 显示一次更新失败。 |
| `update unsupported <message>` | 显示更新不可用的原因。 |
| `update back` | 显示"已是最新"的状态，并带有一个可以回退的较早构建。 |
| `update skipped` | 显示"已是最新"的状态，且跳过你回退离开的那个构建。 |

这些命令在 iOS 上不可用。它们直接替换显示的状态，不检查网络，也不下载或安装任何东西。每条命令等待 450 毫秒再稳定，而不是等待真实更新。`checking`、`downloading` 和 `preparing` 会保持在该状态，直到提供另一种状态。

示例版本是 `0.2.0 (abcdef0)`，下载大小为 48,000,000 字节。下载与就绪进度接受 0 到 100 的整数，可后跟 `%`；缺失、非数字或超出范围的进度会失败。`failed` 和 `unsupported` 需要非空白的消息，并用空格连接其余单词。`idle`、`checking`、`waiting`、`ready` 和 `installed` 忽略尾部单词。

新出现的待定版本会宣布一条 "Update ready" toast，并显示 "Restart to update" 药丸和面板操作。账户门显示时该药丸被隐藏。`ready` 或 `installed` 之后的 `checking`、`downloading` 或 `preparing` 会保持该版本待定（包括药丸），直到另一种状态稳定下来。除非是在回答一次用户请求的检查，否则重复同一示例版本不会再次宣布。在没有真实更新器的无头窗口中，点击 Restart 只报告更新已关闭；它不会重启，也不会安装示例构建。

`tern ctl state` 暴露 `update.status`、`release`、`received`、`total` 和 `message`。`asked` 记录一次待处理的用户请求检查；`announced` 记录已宣布的版本 ID。下载与就绪会填充字节数（`received` 保存到目前为止已下载或已写入的字节）；失败与不支持状态填充 `message`。在任何状态或更新器出现之前，`status` 为 `off`。

```text
ready
update idle
prefs general
prefs search "update"
shot update-prefs-idle
update failed "Could not reach https://build.stencil.so: connection refused"
shot update-prefs-failed
update waiting
shot update-prefs-waiting
update downloading 42
shot update-prefs-downloading
update ready
wait 7000
shot update-prefs-ready
```

## 云端启动（Kickoff）

| 命令 | 作用 |
| --- | --- |
| `kickoff packing` | 显示 "Packing stencil…"。 |
| `kickoff starting` | 显示 "Starting a cloud machine…"。 |
| `kickoff installing` | 显示 "Installing Tern…"。 |
| `kickoff connecting` | 显示 "Connecting…"。 |
| `kickoff uploading <sent> <total>` | 显示已上传与总的兆字节数。 |
| `kickoff setting-up <line>` | 显示 "Setting up stencil ·" 加上提供的行。 |
| `kickoff off` | 结束模拟的任务并隐藏其进度药丸。 |

Kickoff 命令仅限桌面端。它们为一个名为 `stencil` 的模拟检出版显示进度，不需要 `TERN_KICKOFF` 功能标志、已登录的账户、检出版本或云端连接。它们不启动机器、不上传文件、也不打开远程会话。每条命令等待 450 毫秒再稳定；没有任何步骤等待真实工作或自动推进。账户门显示时该药丸被隐藏。

`uploading` 要求恰好两个以十进制 MB 表示的无符号整数大小（1 MB = 1,000,000 字节），而不是百分比或字节数。它不要求 `sent` 小于或等于 `total`。`setting-up` 要求恰好一个实参：包含空格的行要加引号。其他步骤不接受实参；缺失、多余实参和未知步骤都会失败。

`tern ctl state` 没有 kickoff 字段。用 `tree` 检查可见的进度药丸，或用 `shot` 截取它；用 `kickoff off` 清除模拟的进度。

## 另请参阅

- [脚本](/notes/tern/scripts/)：运行命令、语法与 fixture 路径。
- [偏好设置](/notes/tern/scripts/prefs/)：打开 Updates 设置区。
- [Harness 命令](/notes/tern/scripts/harness/)：截图与动画时序。
- [控制命令](/notes/tern/scripts/control/)：检查状态与可见树。
- [远程主机](/notes/tern/scripts/remote/)：驱动真实的远程连接。
- [调试](/notes/tern/guides/debugging/#driving-a-window-from-a-script)：驱动正在运行的窗口。
