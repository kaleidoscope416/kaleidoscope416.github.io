---
title: "分发"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/distribution"
published: true
---

插件以根目录含 `plugin.toml` 的目录形式发布，通常是一个 git 仓库。用户通过 `tern plugin install` 安装，它会把插件复制到他们的插件文件夹中；开发时可以用 `tern plugin link` 从原位置加载。本页涵盖仓库的布局、每一个会改变文件夹的 `tern plugin` 动词、插件的启用与停用、版本管理、iOS 和远程 host 的安装位置，以及如何查找和分享插件。

```sh
tern plugin install github.com/you/tern-k8s
```

## 打包仓库

`install` 从源码根部获取包：仓库根（或给定的目录）必须含 `plugin.toml`。git URL 总是从其根部安装；要从一个 GitHub 仓库发布多个插件，请给每个插件一个独立的目录，并以 `github.com/OWNER/REPO/PATH` 的形式安装（见 [安装](#installing)）。

```text
tern-k8s/
  plugin.toml
  host.luau
  window.luau
  lib/
    pods.luau
  k8s.css
  README.md
  LICENSE
```

除 `.git` 目录外，源码中的一切都会被复制，因此安装后的包也带着你的 README、测试和截图。加载器只读取 `plugin.toml`、各个入口、它们 `require` 的模块、`styles` 文件，以及各处理器用 `tern.fs` 读取的内容；其余的只占用空间。不要把大型资源和构建产物放进仓库：包目录会被监视变化，而在 Linux 和 iOS 上，庞大的目录树会消耗 watch 和轮询（见 [生命周期与重载](/notes/tern/concepts/lifecycle/#watching)）。

插件在运行时写入的文件属于 `tern.plugin.data`，绝不要放在包里：一次安装会替换包目录，而包目录内的任何变化都会重载插件。

如果你把 `tern plugin types` 写出的 `tern.d.luau` 提交进仓库，它也会随其余内容一起复制；但运行时没有任何东西会读取它。许多作者忽略它，让每位贡献者针对自己的 Tern 版本自行生成。

## 安装

```sh
tern plugin install SRC [--force]
```

`SRC` 是 git URL 或本地目录：

| SRC | 被视为 |
| --- | --- |
| 以 `https://`、`git@` 或 `ssh://` 开头 | git URL，按原样克隆。 |
| 以 `http://` 开头 | git URL，按原样克隆，并给出警告：插件以你的权限运行，而网络上任何人都能篡改明文 HTTP 抓取的内容。请优先使用 `https://`。 |
| 以 `github.com/` 开头 | `github.com/OWNER/REPO`，从 `https://github.com/OWNER/REPO` 克隆；`REPO` 之后的部分是包在仓库中的目录（`github.com/stencil-hq/tern/sdk/plugins/examples/jsonx`）。 |
| 其他任何内容 | 目录，相对于当前目录。 |

git 源会以浅克隆（`--depth 1`）从默认分支克隆到临时目录，之后该目录会被删除。带包目录（`github.com/OWNER/REPO/PATH`）时，克隆还会是部分的和稀疏的，因此只有 `PATH` 和仓库根部的文件会被下载。安装需要 `PATH` 上有 `git`（否则显示 `installing from git needs git`）。git 运行时关闭终端提示，因此需要密码的仓库会直接失败而不是询问；私有仓库请使用已加载密钥的 SSH URL 或凭证助手。克隆失败会报告 `git clone URL failed:` 以及 git 的消息。要安装非默认分支或标签，请自行克隆后安装目录。

`install` 会在版本旁边打印它从 git 安装的短提交号（`--json` 以 `commit` 给出完整 id），并把仓库、包在其中的目录以及完整提交 id 记录到副本内的 `.tern-origin.json`：

```json
{
  "url": "https://github.com/stencil-hq/tern",
  "path": "sdk/plugins/examples/jsonx",
  "commit": "<full commit id>"
}
```

从本地目录安装或以链接方式接入的包没有这个文件。

在复制之前，`install` 会在不运行任何 Lua 的情况下检查包：`plugin.toml` 必须按 schema 1 解析，且 `host` 和 `window` 入口以及每个 `styles` 文件必须存在。不通过的包会报告 `DIR is not a plugin: WHY`。Lua 错误只有在插件加载时才出现，所以请读一下命令在复制之后打印的内容。

包安装为 `<plugins>/<id>`，无论源目录叫什么名字，都以清单中的 `id` 命名：

1. 源码被复制到目标旁边的一个以点开头的暂存目录（跟随符号链接，排除 `.git` 和 `.tern-origin.json`；加载器跳过点开头的名字，因此半途而废的副本永远不会被加载）。git 安装会把它的 `.tern-origin.json` 写在那里。
2. 已有副本被移到另一个点开头的目录，新副本改名到位，旧副本被删除。如果改名失败，旧副本会被移回。

安装一个已安装的 id 会以 `ID is already installed (DIR); --force replaces it` 失败。带 `--force` 时，新副本替换旧副本；如果旧副本住在一个不同名字的目录里，那个目录会被删除。已链接的包永远不会被替换：无论有没有 `--force`，`install` 都会以 `ID is linked (DIR); use unlink first` 失败。

```text
$ tern plugin install ~/src/tern-k8s
installed k8s 0.3.0 → /Users/me/Library/Application Support/Tern/plugins/k8s
```

变化之后，命令会让会话守护进程重载其插件，并打印任何失败的插件和文件夹中的任何问题。没有守护进程运行时，它打印 `no daemon running; changes apply at next start`。本机上的窗口会根据自己对文件夹的监视重载其窗口半。参见 [生命周期与重载](/notes/tern/concepts/lifecycle/#reloading)。

Preferences › Plugins 以 **Install…** 提供同样的安装：输入一个目录或 git URL，复制到插件文件夹。它从不替换已安装的副本（没有 `--force`）。目录开头的 `~` 表示主目录，在那里和命令行上都是如此。

## 为开发而链接

```sh
tern plugin link ~/src/tern-k8s
```

`link DIR` 像 `install` 一样校验包，然后写入 `<plugins>/<id>.path`，内容为该目录的绝对路径。Tern 从那里加载包并监视那个目录，因此保存文件会重载插件。用另一个目录再次链接会移动链接。当另一个同 id 的包已安装时，链接会失败（`ID is already installed (DIR)`）。

`tern plugin unlink ID` 删除 `.path` 文件，并且不碰你的目录。对已安装的副本它会失败（`ID is installed, not linked; use remove`）。

## 移除

`tern plugin remove ID` 删除已安装的副本并重载，与 `install` 一样。它会拒绝已链接的包（`ID is linked; use unlink`）。插件的数据文件夹 `<state>/plugin-data/<id>/`（含其 `kv.json`）会被保留，因此重新安装后仍能找回其状态；想从零开始就手动删除它。

被移除插件的 block 会在 host 重载时结束，并显示 `no block type KIND on this host`。

## 文件夹在哪里

`tern plugin dir` 打印插件文件夹（`<config>/plugins`；见 [包与清单](/notes/tern/concepts/packages/#directories)）。每个 `tern plugin` 动词都接受 `--json` 和 `--window KEY`。

| 动词 | 打印 |
| --- | --- |
| `dir` | 文件夹。 |
| `install SRC [--force]` | `installed ID VERSION → DIR` |
| `link DIR` | `linked ID VERSION → DIR` |
| `unlink ID` | `unlinked ID (FILE)` |
| `remove ID` | `removed ID (DIR)` |

每个动词及其输出的完整内容见 [命令行](/notes/tern/reference/cli/)。

## 启用与停用插件

两个设置决定一台机器上加载什么：

```json
{
	"plugins": true,
	"plugins_disabled": ["k8s"]
}
```

`plugins = false` 不加载任何插件。出现在 `plugins_disabled` 中的 id 保持安装但未加载：在 `tern plugin list` 中状态为 `disabled`，在 Preferences 中为 Off。被停用的插件不运行任何 Lua，不安装任何样式，其 block 类型也从该 host 上消失。

Preferences › Plugins 为总开关提供一个开关，为每个插件各提供一个；翻动任意一个都会保存设置并重载窗口及其守护进程的插件。手动编辑 `settings.json` 之后，从面板先运行 **Reload settings** 再运行 **Reload plugins**：守护进程在每次重载时都会读取该文件，但窗口在被要求重新读取之前一直使用它持有的设置。

设置是按机器的。在你的笔记本上停用一个插件，不会在远程 host 上停用它。

## 版本管理

清单中的 `version` 是自由格式的文本。Tern 在 `tern plugin list`、Preferences 和安装输出中显示它，但从不比较它：没有更新命令，也没有依赖解析。用户通过 `--force` 重新安装来更新，或在已链接的检出中用 `git pull`。

实用规则：

- 每次发布都递增 `version`，让用户和 bug 报告能说明自己运行的是哪个版本。
- 保持默认分支始终可安装：`install` 克隆的是它的最新提交。为想要固定版本的用户打发布标签。
- `schema = 1` 是清单格式，不是你的版本号；保持原样。
- 插件 API 没有版本号。某个 Tern 版本新增的成员在旧版本中不存在，因此当你依赖新东西时，用 `if tern.chrome then … end` 风格的检查来测试。
- 保持保存的状态跨版本可读。一次安装会重载 host，正在运行的 block 会在新代码下以旧代码 `save` 返回的状态重新启动。`tern.kv` 和数据文件夹中的数据也会延续；当其形状可能变化时，在旁边存储一个格式编号。

## iOS

iPhone 和 iPad 上的 Tern 没有命令行，也没有 `git`。它的插件文件夹是应用的 `Documents/Plugins`，"文件"（Files）应用将其显示为 On My iPhone（或 iPad）› Tern › Plugins；Preferences › Plugins 会说明位置。用"文件"应用（从 iCloud 云盘、共享或隔空投送）把包文件夹复制到那里，然后使用页面的 Reload 按钮或面板的 **Reload plugins**；该文件夹也会每两秒轮询一次变化。

iOS 只运行窗口半，并且以解释方式运行（无 JIT）。host 入口会被跳过：block 和 lens 来自应用连接的 host，只要那些 host 安装了该插件，它们就会出现。`tern.process.run` 在 iOS 上会抛出错误，因此同时面向两者编写的窗口半应先检查：

```lua
if tern.runtime.os ~= "ios" then
	tern.process.run({ "git", "status", "--short" }, nil, function(result, _cx)
		tern.log.warn("git status", result.status)
	end)
end
```

参见 [支持矩阵](/notes/tern/concepts/support-matrix/)。

## 远程 host

每一半都运行在其上下文所在的机器上，因此把每一半分别安装到运行它的机器上：

| 半 | 安装在 |
| --- | --- |
| host 半（block、lens、钩子、`spawn` 过滤器） | 为其面板服务的机器。对远程 host 来说就是那台 host。 |
| 窗口半（命令、按键、路由、chrome、布局） | 显示窗口的机器。它适用于其中每个面板，包括远程面板。 |
| 清单 `styles` | 两者皆可。远程 host 上 Ready 的插件会把它们的清单样式安装进你的窗口。 |

要安装到远程 host，请在该 host 的面板中运行 `tern plugin install`：那里的 `tern` 会安装到那台机器的插件文件夹，并重载那台 host 的守护进程。你想要用于远程面板的双半插件需要在两台机器上都安装。远程 host 的插件在你的 Preferences › Plugins 中以其名称只读显示，面板的 **Reload plugins** 会重载每台已连接的 host。

远程 host 的窗口半不会在你的窗口中运行，它的 `tern.css` 样式表也到不了你的窗口；只有它的清单样式可以。参见 [架构](/notes/tern/concepts/architecture/#where-each-half-runs) 与 [Chrome 与样式](/notes/tern/guides/chrome/#global-css)。

## 查找与分享插件

Tern 没有官方插件注册表，应用内也没有画廊：Preferences › Plugins 只安装你提供的源。其他人编写的插件列在 [Awesome Tern](https://github.com/theblazehen/awesome-tern) 中，这是一个 Tern 插件、Surface Protocol 应用和工具的社区目录；kind 为 `plugin` 的条目是 Luau 插件。Stencil 不运行也不审核该目录。许多作者还会给仓库打上 [`tern-plugin`](https://github.com/topics/tern-plugin) GitHub 主题标签。

从 GitHub 仓库按路径安装插件，当包不在仓库根部时加上文件夹：

```sh
tern plugin install github.com/OWNER/REPO
tern plugin install github.com/OWNER/REPO/PATH
```

文件夹必须含 `plugin.toml`；在一个子文件夹里存放多个插件的仓库需要给出那个子文件夹。GitHub 网页视图中指向子文件夹的链接 `https://github.com/OWNER/REPO/tree/BRANCH/PATH` 安装为 `github.com/OWNER/REPO/PATH`：去掉 `https://` 和 `tree/BRANCH`，因为安装总是采用默认分支（见 [安装](#installing)）。同样的源在 Preferences › Plugins › **Install…** 中也可用。对其他 git host，请给出完整的 git URL；那样会从仓库根部安装。

分享一个插件：

1. 将它发布为一个公开的 git 仓库，可用 `tern plugin install` 安装，`plugin.toml` 放在其根部或它自己的文件夹中（[打包仓库](#packaging-a-repository)）。
2. 把确切的安装命令写进它的 README，连同它在 `PATH` 上需要的东西以及它包含的半（[远程 host](#remote-hosts)）。
3. 给仓库添加 `tern-plugin` 主题。
4. 按该目录的[贡献指南](https://github.com/theblazehen/awesome-tern/blob/main/CONTRIBUTING.md)所述，通过一个向目录的 `list.yml` 添加条目的拉取请求，把它推荐给该目录。

## 信任

安装插件就是以你账号的权限运行它的代码：`tern.fs` 和 `tern.process` 能到达你能到达的一切。安装之前请先阅读插件，并且优先选择你能在所安装的提交上审查的来源。参见 [信任与安全](/notes/tern/concepts/security/)。

## 另见

- [包与清单](/notes/tern/concepts/packages/)：包布局和清单。
- [命令行](/notes/tern/reference/cli/)：完整的 `tern plugin`。
- [调试](/notes/tern/guides/debugging/)：读懂安装打印的内容。
- [Awesome Tern](https://github.com/theblazehen/awesome-tern)：社区插件目录。
