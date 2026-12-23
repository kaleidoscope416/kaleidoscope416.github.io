---
title: "浏览器块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/browser"
published: true
---

浏览器命令在终端旁打开网页并聚焦其地址栏。配合 `webview` 报告，可以在无头脚本中
构造页面的标题、加载状态和导航控件，而不去抓取真实网站。

## 打开与输入地址

| 命令 | 作用 |
| --- | --- |
| `browser open [<地址或搜索词>...]` | 在焦点窗格旁打开一个浏览器块。无输入时，打开一个地址栏已聚焦的空白页。 |
| `browser address` | 聚焦焦点浏览器块的地址栏并选中文本，如同 ⌘L。 |

`open` 将其余所有词用空格连接。为清晰起见，给包含空格的地址或搜索词加引号。
首尾空白会被移除；空输入打开空白页。显式的协议保持不变，点分主机名加上
`https://`，`localhost` 或 IP 地址加上 `http://`。其他文本成为网页搜索。

浏览器块在焦点窗格所在的主机上打开。在远程主机上，其页面通过该主机加载：窗口一侧
的链路在这台机器的回环地址上运行一个代理，由主机连接每个页面的服务器，因此主机的
`localhost` 及其网络的名字和地址会按它在本地时的样子加载。工具栏会标注主机名
（`.kit-web-via`）。主机的 `access.toml` 通过 `forward` 决定它可以连接到哪里：
`"any"`（默认）、`"private"`（主机自身和私有网络）、`"local"`（仅主机自身）或
`"off"`——`off` 时页面像运行旧版 Tern 的主机那样从这台机器加载。在 macOS 14 及更高
版本和 Linux 上页面按此方式加载；Windows、iOS、Android 以及 macOS 上 ABKit 独立的
主机进程（ABHost）则从这台机器加载页面，并且只能通过链路到达主机的 `localhost`。

无论窗口运行在哪里（包括 iOS 和 Android），远程主机的 `file://` 地址，以及它的
`localhost`、`127.0.0.1` 和 `[::1]` 的 `http://` 地址都从该主机加载。文件按扩展名
得到媒体类型，页面按相对地址加载的旁置内容或其子文件夹中的内容（样式、脚本、ES
模块、图片、其他页面）同样来自主机；页面所在文件夹之外的内容不会被提供。一个
`localhost` 页面通过链路到达主机的端口，包括 WebSocket，前提是 `forward` 允许主机
连接它自己的回环地址。地址栏始终显示主机的地址。页面在自己的链接或脚本中写入的
`http://localhost:…` 形式地址，以及 `https://localhost`，仍然从这台机器加载。

设置 › 主机 › 浏览器块 › 远程窗格 localhost 的连接方式，可选择机器：**远程主机**
（默认，如上所述），或本机——后者中远程窗格的页面可以到达窗口所运行机器上的
`localhost`、其子域、`127.0.0.0/8` 和 `[::1]`，而它的其他地址以及 `file://` 地址
仍从主机加载。

当焦点窗格不是浏览器块时，`address` 不做任何事。它的解析器还会接受并忽略末尾的
额外词；这些词没有效果。两条命令都稳定 450 ms。这不是实时的页面加载等待：这一
命令族中没有浏览器就绪命令，也没有网络超时。它们不限于桌面构建，但在 Web 客户端
中不运行。

## 报告页面状态

无头运行显示的是页面卡片而非原生 web 视图。`webview` 发送原生页面会报告的事件；
它不加载网站，也不执行页面的 JavaScript。该命令在活动窗口中同样可用。

| 命令 | 作用 |
| --- | --- |
| `webview <selector> title <text>` | 报告页面标题。 |
| `webview <selector> url <text>` | 报告当前地址，例如重定向之后。 |
| `webview <selector> loading <progress>` | 报告 `0` 到 `1` 的加载进度；`1` 表示加载完成。 |
| `webview <selector> failed <message>` | 报告加载失败并结束加载。 |
| `webview <selector> history <true\|false> <true\|false>` | 设置后退和前进是否可用，按此顺序。 |
| `webview <selector> focus <on\|off>` | 报告页面是否拥有键盘焦点。 |
| `webview <selector> new-window <url>` | 报告一个打开另一个页面的请求；通常会在其旁打开一个浏览器块。 |
| `webview <selector> inspector-page <url>` | 报告页面的 Web 检查器（WPE WebKit 的检查器服务器）作为此地址上的页面；在其旁的浏览器块中打开它。 |
| `webview <selector> inspector-unavailable <message>` | 报告页面的 Web 检查器无法在 Tern 中打开；以 toast 显示该消息。 |
| `webview <selector> security-key` | 报告页面请求了安全密钥或通行密钥（WebAuthn）而引擎拒绝了它；在工具栏下方显示提供**在默认浏览器中打开**的提示。 |
| `webview <selector> media-blocked <hint>` | 报告页面试图播放引擎无法加载的音频或视频（Linux 上的 WebKitGTK）；在工具栏下方的提示中显示该说明，附**在默认浏览器中打开**。 |
| `webview <selector> icon <url>` | 报告页面的图标地址；加载完成后其标签页会显示它。`data:` 图片立即显示，无头会话不再加载其他内容。 |

选择器定位第一个含有 web 视图的匹配元素。对于获得焦点的浏览器块，使用
`".tn-pane.on .kit-web-page"`；对于浮动的浏览器，使用 `".tn-pane.pip .kit-web-page"`。
格式错误的选择器或没有匹配 web 视图的选择器会使命令失败。文本形式要求恰好一个
参数，因此包含空格的标题、消息和 URL 要加引号。超出 `0`–`1` 的进度、缺少参数和
无效的标志同样会失败。

报告立即生效，不等待真实页面加载。空 URL 或 `about:blank` 的报告不会更改已存储的
地址。低于 `1` 的进度报告会开始或继续加载；在加载已结束后再次开始加载会清除上一次
的错误。标题、URL、进度、失败和历史的报告会更新该会话的页面，会话的其他窗口也会
看到这些变化。对于由浏览器自动化驱动的浏览器，`new-window` 作为报告记录，而不是
打开一个块。

## 安全密钥与通行密钥

在 macOS 上，WebKit 只向 Apple 授予了浏览器公钥凭据 entitlement 的浏览器提供安全
密钥（YubiKey 及其他 FIDO 密钥）和通行密钥，Tern 没有该权限。当页面请求安全密钥或
通行密钥被拒绝时，浏览器块会在工具栏下方显示一条带**在默认浏览器中打开**按钮的
提示，点击后会在系统浏览器中打开该页面，你可以在那里用密钥登录。该提示可通过其
✕ 按钮关闭，页面重新加载时也会消失。静默的通行密钥自动填充请求
（`mediation: "conditional"`）以及页面自行中止的请求不显示它。Linux 和 Windows 的
浏览器块不显示该提示。

## 状态与示例

`tern ctl state` 通过 `focused.id`、`focused.label`、`panes` 和标签页的窗格数量
反映新块的情况。`focused_element` 显示地址栏焦点。`state` 中没有专门的浏览器页面
条目；用 `tern ctl stats` 及其 `webviews` 条目查看报告的地址、标题和原生页面焦点。
页面错误和导航控件在块本身可见。

下面的工具栏场景对应 Tern goldens 中的 `browser-toolbar.txt`：

```text
ready
browser open "example.com"
webview ".tn-pane.on .kit-web-page" url "https://example.com/"
webview ".tn-pane.on .kit-web-page" title "Example Domain"
webview ".tn-pane.on .kit-web-page" history true false
webview ".tn-pane.on .kit-web-page" loading 1
browser address
shot browser-toolbar
```

## 另请参阅

- [Harness Commands](/notes/tern/scripts/harness/)：页面报告、输入与截图。
- [Control Commands](/notes/tern/scripts/control/)：用 `stats` 检查 web 视图。
- [Pictures in Picture](/notes/tern/scripts/pip/)：浮动的浏览器块。
- [Debugging](/notes/tern/guides/debugging/)：从脚本驱动窗口。
