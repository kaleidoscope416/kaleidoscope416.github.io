---
title: "信任与安全"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/concepts/security"
published: true
---

安装插件意味着信任它的 service 和 window 入口。它们以你的身份运行，对你能访问的文件、程序和 shell 拥有与你相同的权限。插件 UI 包是独立且受限的。本页解释 Luau 沙箱为什么而设、为什么不是为别的而设、插件能触达什么、远程主机如何改变局面，以及带着这些认知去安装和编写插件的方法。

## 信任模型

Tern 对待插件的方式，如同 Neovim 对待其 Lua 插件、WezTerm 对待其 Lua 配置：它们是你选择运行的代码。没有审查、没有签名、`plugin.toml` 里没有权限列表，插件做事之前也不会有提示。一个包一旦进入 plugins 文件夹就开始运行：`tern plugin install`、`link` 以及拷贝进文件夹都会引发重载（经由 CLI 或文件夹监视），从而运行它的入口。

| 问题 | 回答 |
| --- | --- |
| 谁决定什么运行？ | 任何能写 `<config>/plugins/`、或能写某个 `.path` 文件或符号链接所指向的包目录的人 |
| 以谁的权利运行？ | 运行进程的用户：host 半是会话守护进程，window 半是窗口 |
| 运行前会问什么？ | 什么都不问 |
| 什么能关掉它？ | `settings.json` 中的 `plugins_disabled`（或 `plugins: false`）、移除该包，或 `tern plugin unlink`；Disabled 状态插件的入口从不运行 |

这个模型是有意为之。终端插件有用，正是因为它能运行 `kubectl`、读取你的项目文件、向你的 shell 里输入；一个允许这些事的权限系统几乎拦不住什么，而不允许这些事的系统会让插件干不了活。

## 沙箱为什么而设

每个插件半都运行在沙箱化的 Luau VM 中（[运行时、预算与 JIT](/notes/tern/concepts/runtime/#the-vm)）。沙箱防止有缺陷的插件伤害 Tern；它挡不住恶意插件伤害你。

| 沙箱特性 | 防范 | 挡不住 |
| --- | --- | --- |
| 没有 `io`，没有 `os.execute`、`os.getenv` 或 `os.remove` | 代码意外地绕开 `tern` 的错误处理触达系统 | 做同样事情的 `tern.fs`、`tern.process` 和 `tern.getenv` |
| `require` 限定在包目录内 | 模块路径悄悄加载他人的代码 | 对任意文件的 `tern.fs.read` |
| 只读的内置库 | 一个模块破坏 `string` 或 `table` 连累其他模块 | VM 之外的任何东西 |
| 时间预算（4 毫秒、50 毫秒、2 秒） | 无限循环冻住窗口或工作线程 | 被挪进进程或分散到定时器的长活儿 |
| 256 MiB 内存上限 | 失控的表耗尽进程 | 插件启动的进程 |
| 每插件、每半一个 VM | 一个插件的全局或错误影响另一个 | 一个插件通过 `tern.fs` 写另一个的包目录或数据目录 |

VM 的每一条出路都经过 `tern`，因此 `tern` API 就是插件能直接做什么的完整清单。这不是一份窄清单。

## 插件能触达什么

| 能力 | Host 半 | Window 半 |
| --- | --- | --- |
| 文件 | `tern.fs` 读写并删除守护进程用户能访问的任何路径，在 host 上 | 同样，在窗口运行的机器上 |
| 程序 | `tern.process.run` 和 `tern.process.spawn` 以任意参数启动任意程序，继承守护进程的环境外加 `TERN_PLUGIN_DATA` | 同样，从窗口进程，外加 `TERN_WINDOW_KEY`；在 iOS 上抛错 |
| 网络 | `tern.fetch` 从守护进程的机器发送任意 HTTP(S) 请求，任意方法、头和体 | 同样，从窗口运行的机器，iOS 也包括 |
| 环境变量 | `tern.getenv` 读取守护进程的环境 | `tern.getenv` 读取窗口的环境 |
| 钥匙串 | 无 | `tern.secrets` 在系统钥匙串中读写本插件自己的密钥；无法指名另一个插件的 |
| Shell 输入 | `tern.pane.write` 向 host 上任何面板输入 | `cx:run` 向窗口中任何面板输入，远程主机的面板也包括 |
| 新 shell | `spawn` 过滤器可以改变 host 启动的每个 shell 的程序、参数、目录和环境 | `cx.layout` 打开运行命令的标签页和分栏 |
| 你运行的东西 | `command_started` 和 `command_finished` 携带每条命令行；`tern.pane.list` 给出每个面板的目录、程序和标题 | 同样的事件，以及 `cx.session`，对窗口中每个面板 |
| 命令输出 | 透镜收到其 `match` glob 认领的命令的每一行 | 不能直接获得 |
| 你的窗口 | 显示该面板的窗口中的效果：提示条、剪贴板（`cx:copy`），以及打开路径或 URL（`cx:open`），遵循与点击链接相同的规则 | 对内置命令的覆盖、键绑定、先于一切看到每次打开和链接点击的路由、chrome 文本，以及覆盖 Tern 全部 UI 的样式表 |

`tern.process.run` 接受参数向量并直接启动程序，不经过 shell。`tern.fetch` 能到达机器可达的任何 HTTP(S) 服务器，包括 `localhost` 和本地网络，因此它是数据离开机器的又一条途径。任何其他程序，比如 `curl` 或 `ssh`，离你也只差一次 `tern.process.run`。

插件数据同样不私密。`<state>/plugin-data/<id>/` 和 `kv.json` 是普通文件，任何以你身份运行的插件和程序都能读写。`tern.secrets` 把每个插件的密钥存进系统的安全存储（失败时退化为仅属主可读的文件），账户按插件命名（`plugin.<id>.<name>`），因此一个插件的 `tern.secrets` 永远拿不到另一个的。参见[文件、进程与存储](/notes/tern/guides/io/)。

## 远程主机

当你的窗口附加到另一台机器时，两套插件同时在场上，而且它们在不同地方以不同权利运行：

| 插件 | 运行于 | 身份 | 触达 |
| --- | --- | --- | --- |
| 远程主机的 host 半 | 远程机器，其守护进程中 | 守护进程运行身份的用户 | 那台机器的文件、程序和面板 |
| 你的 window 半 | 你的机器，你的窗口中 | 你 | 你的机器，以及你窗口中每个面板，远程的也包括 |

远程主机的 service 和 window 入口不在你的机器上运行。它的目录携带标题、图标、透镜认领和可能的受限 UI 包。原生客户端可以只在包自己的模型和带键 UI 操作下本地运行该包，而不给特权 `tern` API。web 客户端则接收已渲染的操作。host 还能发送表面或透镜视图、效果（提示条、剪贴板文本、打开动作）和清单样式。远程主机运行哪些插件，是那台主机所有者的决定。

另一方面，你的 window 半是跨主机工作的：`cx:run` 接受窗口中的任何面板，因此窗口插件输入远程 shell 的文本会在那台主机上以那个 shell 的权利运行。安装窗口插件时，请把它当作能向所有已打开 shell 输入来对待，因为它确实可以。

## 包信任

Tern 不签名也不校验插件包。数据集（dataset）声明只经由该 API 把关访问；它们不沙箱化特权的 service 或 window 入口。安装层面的控制是粗粒度的：

- `settings.json` 中的 `plugins: false` 让该机器不加载任何插件。
- `plugins_disabled` 让列出的插件不加载；Preferences › Plugins 为每个插件提供开关。
- 受限 UI 入口（`[ui.<name>]`）和 window 入口的 `cx.cap`，只能通过它们声明且你批准的能力触达原生数据（`plugin_grants`，Preferences › Plugins 中每个名字一个开关）。批准归属于该插件所在的机器；关闭一个会立即撤销它，每个租约随其实例、一次重载或一次重连而终结。
- 每台机器读取自己的设置和 plugins 文件夹：在你的 Mac 上禁用一个插件，不会在远程主机上禁用它，反之亦然。在那台主机上的标签页里，Preferences › Plugins 也能切换它的插件（At host）。

参见 [Packages 与清单](/notes/tern/concepts/packages/#settings)。

## 建议

**安装。**

- 安装前先读插件：`plugin.toml`、它的入口、它们 `require` 的每个模块，以及每处 `tern.process.run`、`tern.fetch`、`tern.fs.write`、`tern.fs.remove`、`tern.pane.write` 和 `cx:run` 调用。
- 安装你读过的那份代码。`tern plugin install` 加 git URL 会对默认分支在当时的样子做浅克隆，因此你装到的可能不是你先前审查的版本。要固定某个 commit，自己克隆仓库、检出你审查过的 commit，再从该目录安装：

  ```sh
  git clone https://github.com/example/tern-k8s
  git -C tern-k8s checkout 3f2a9c1
  tern plugin install ./tern-k8s
  ```

  安装出的副本不带 `.git`，也从不自我更新；后来的 `tern plugin install --force` 会替换它。
- 保持 plugins 文件夹以及链接进来的每个目录只对你可写：写进去的任何东西都会在下一次重载时运行。
- `tern plugin list` 和 Preferences › Plugins 显示已加载的内容。对拿不准的插件，宁可禁用也不要让它继续运行。

**开发。**

- 用 `tern plugin link DIR` 开发插件：Tern 从你的检出加载它，并在每次保存时重载；`tern plugin unlink ID` 可再次移除。参见[分发](/notes/tern/guides/distribution/)。
- 把面板输出、命令行、文件名和透镜输入当作不可信文本。绝不要未经引号转义就用它们拼 `cx:run` 或 `tern.pane.write` 字符串，因为那段文本会在用户的 shell 里运行；优先使用带参数向量的 `tern.process.run`。
- 把密钥放在 `tern.kv` 和数据目录之外，它们是普通文件：用 `tern.secrets` 存储（window 半），它把每个插件的密钥保存在系统钥匙串中属于自己的账户下。参见 [`tern.secrets`](/notes/tern/reference/api-window/#ternsecrets)。
- 在 README 里说明插件运行哪些程序、联系哪些服务器、写哪些文件，方便用户快速审查。

## 相关页面

- [架构](/notes/tern/concepts/architecture/)：每半各运行在哪里。
- [运行时、预算与 JIT](/notes/tern/concepts/runtime/)：沙箱的细节。
- [分发](/notes/tern/guides/distribution/)：安装、链接与发布。
