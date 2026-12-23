---
title: "iPhone、iPad 与 Android 上的 Tern"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/mobile"
published: true
---

手机或平板上的 Tern 是通往你计算机上会话的一扇窗口：终端、agent 聊天和标签页都运行在计算机上，应用通过 Tern 的远程连接显示并驱动它们。本页涵盖如何获取应用、与计算机配对，以及手动添加 host。

## 获取应用

Tern 随每个发布版本面向移动端发布（见发布说明），与桌面构建来自同一个地方：
[build.stencil.so/tern](https://build.stencil.so/tern)。

| 平台 | 你会得到 |
| --- | --- |
| iPhone 和 iPad | 一个 TestFlight 测试版。产品页面在 iOS 下有它的链接；在 iPhone 或 iPad 上，页面的下载按钮会打开它。邀请链接是 [testflight.apple.com/join/YsjtxpR9](https://testflight.apple.com/join/YsjtxpR9)。请先安装 Apple 的 TestFlight 应用。 |
| Android（arm64） | 产品页面上的一个 APK。当你允许从浏览器安装应用后，Android 会安装它。应用不会自我更新：在它上面安装下一个发布版本的 APK。 |

## 与计算机配对

配对只需要计算机上有 Tern、手机上有应用，其他什么都不需要。

1. 在计算机上，打开命令面板，选择 **Connect from mobile…**。
2. 如果远程访问是关闭的，面板会说明：选择 **Allow connections from your devices**。这会安装并启动你自己的远程服务，就像 `tern remote install --user` 那样。
3. 面板显示一个二维码，带着计算机的名称和一个倒计时。一个码只可用一次，有效期 10 分钟；**New code** 会替换它。
4. 在手机上，打开 Tern 并点击 **Scan the code**，或者用"相机"应用对准该码并在 Tern 中打开链接。
5. 面板变为 **Connected** 并关闭。你的会话出现在手机上。

在没有窗口的计算机（你通过 SSH 访问的服务器）上，改为在其 shell 中运行 `tern remote pair`：它把码打印在终端里，链接在下方，规则相同。你自己的远程服务必须在那里运行（`tern remote serve --user`，或 `tern remote install --user`）。

码携带计算机的 host 密钥，因此手机无需询问就信任那台计算机，码里还有它在所在的每个专用网络上的地址；手机以先应答的那个连接。配对把手机的密钥加入你的 `authorized_keys`，因此之后的连接不再需要码。

## 按地址添加 host

在手机的首屏，**Add a host by address** 连接到你指名的 host，而不是扫描码。

## 通知与实时活动

配对的计算机在手机上 Tern 已关闭时也能到达手机：

- 一个开始等你（一项审批、一个问题）的 agent 会发送一条通知。点它可打开其面板。
- 在 agent 工作期间，锁屏显示一个实时活动（Live Activity），展示它们正在做什么，每台计算机一个；当某个 agent 请求审批时还有 **Allow** 和 **Deny**。在 iPhone（iOS 17.2 或更高）上，它也出现在灵动岛；在 Android 上，它是一条常驻通知，在 Android 16 上是一次 Live Update。

手机上的 **Settings › Agents › Notifications** 选择手机接收什么：**Needs attention**（开）、**Turn finished**（关）和 **Live Activity**（开）。前两个都关闭时，没有计算机能到达手机。

只有在没有更近的东西时，手机才会被告知：

| 你在哪里 | 手机会怎样 |
| --- | --- |
| Tern 在手机上正对着你 | Tern 自己显示一切，不运行实时活动。一个你 30 秒未回应的等待仍会作为通知发送。 |
| 在计算机旁：过去一分钟内你碰过它的键盘或指针，且 Tern 在那里开着窗口（macOS 和 Windows） | 什么都不做。Tern 在计算机上告诉你。无论你待多久，都不发送通知，也不启动实时活动。 |
| 两者都不在 | agent 一等待就有通知，agent 工作期间有实时活动。 |

在你停止使用计算机一分钟后，手机会获知仍在等待的一切，如果 agent 还在工作，实时活动也会启动。回来之后，手机再次安静；已经在显示的实时活动会保留并无声地保持更新。

实时活动在你打开手机上的 Tern 时结束，或在最后一个 agent 停止三分钟后结束。在 Linux 上，Tern 无法判断你是否在计算机旁：它改为把通知延迟 30 秒再发送。
