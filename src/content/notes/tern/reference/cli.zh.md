---
title: "命令行"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/cli"
published: true
---

`tern plugin` 管理本机插件文件夹中的包，并请求会话守护进程重新加载它们。它只作用于文件和运行中的守护进程，从不亲自运行插件的 Lua。iOS 没有命令行：请改用把包拷入 Files 应用中 Tern › Plugins 文件夹的方式。

`tern docs` 从命令行直接打印这本书，不需要网络或浏览器：见下文的 [`tern docs`](#tern-docs)。

## 概要

```sh
tern plugin list [--json]
tern plugin reload [ID] [--json]
tern plugin dir [--json]
tern plugin install SRC [--force] [--json]
tern plugin remove ID [--json]
tern plugin link DIR [--json]
tern plugin unlink ID [--json]
tern plugin types DIR [--json]
tern plugin --help
tern report issue|feature|performance [--message TEXT] [--screenshot PATH] [--no-log] [--json]
```

## 公共行为

| 标志 | 含义 |
| --- | --- |
| `--json` | 以美化排版的 JSON 打印结果，而非文本 |
| `--window KEY` | 每个 `tern` 命令都接受（使用哪个窗口的守护进程连接：`--window`，否则是命令所在面板所属的窗口，否则是第一个窗口）。每个用户只有一个守护进程，所以它不会改变动词能看到的插件 |
| `--help`, `-h` | 打印下方的用法并以 0 退出 |

标志可以放在词之前或之后，`--name=value` 的形式对 `--window` 也有效。其他任何标志都是用法错误。插件文件夹属于这台机器，而不属于某个窗口，这也是为什么 `tern plugin --help` 没有窗口相关说明。

"守护进程"指本机套接字上的会话守护进程（`$TERN_DAEMON_SOCKET`，否则是运行时或设置目录中的 `daemon.sock`）。`tern plugin` 从不启动守护进程。

### 退出码

| 退出码 | 何时 |
| --- | --- |
| `0` | 成功，包括那些后续重载报告了问题的修改型动词 |
| `1` | 动词失败（消息输出到标准错误）；当新目录清单中出现 Failed 插件或有问题时，`reload` 也以 1 退出 |
| `2` | 用法错误：未知标志、缺少或多出的词。消息之后会跟着用法文本 |
| `124` | 守护进程在 60 秒内没有应答 `reload` |

错误以 `tern plugin: <message>` 的形式打印到标准错误。

### 变更后的重载

`install`、`remove`、`link` 和 `unlink` 修改插件文件夹，然后请求守护进程重载每一个插件，最多等待 60 秒来获得新目录清单。它们在打印完自己那一行之后：

| 结果 | 文本模式（标准输出） | `--json`（标准错误） |
| --- | --- | --- |
| 没有守护进程在运行 | `no daemon running; changes apply at next start` | 同左 |
| 重载成功且全部加载 | 无 | 无 |
| 插件失败或文件夹有问题 | 每个 Failed 插件一行 `list` 格式的行，然后是若干 `problem …` 行 | 同左 |
| 重载请求失败 | `the daemon did not reload its plugins: <error>` | 同左 |

以上都不会改变退出码。窗口看到文件夹变化时自行重载它们自己的窗口半边；参见 [生命周期与重载](/notes/tern/concepts/lifecycle/#watching)。

## `tern plugin list`

打印命令连接时运行中的守护进程的目录清单：每个已安装插件及其状态，然后是文件夹的问题。没有守护进程时，它直接读取插件文件夹和设置而不运行任何 Lua：设置允许的每个有效包都是 `ready`。某个加载失败的 window 入口在这里绝不会显示为失败，因为 host 的目录清单不知道它。

文本输出，每个插件一行，然后每个问题一行：

```text
hello 0.1.0 Hello — 2 blocks, 1 lenses, window  ready
k8s 0.3.0 Kubernetes — 2 blocks, 1 lenses  disabled
jsonx 1.0.0 JSON Explorer — 0 blocks, 1 lenses  failed: lens tree is declared in plugin.toml but not defined with tern.lens.define
problem /Users/me/Library/Application Support/Tern/plugins/broken: no plugin.toml
```

| 部分 | 含义 |
| --- | --- |
| `ID VERSION NAME` | 来自清单 |
| `— N blocks, M lenses` | `[[blocks]]` 和 `[[lenses]]` 的数量 |
| `, window` | 清单含有 `window` 条目时出现 |
| 状态（隔两个空格） | `ready`、`disabled`，或 `failed: ` 加错误的第一行；一个因超出预算而暂停了 host 半边钩子的 ready 插件会附加 `, paused over budget: ` 及其名字（`ready, paused over budget: timer`） |
| `problem DIR: ERROR` | 一个不是可用插件的文件夹条目 |

空文件夹打印 `no plugins`。退出码 0。

`--json` 打印目录清单：

```json
{
  "plugins": [
    {
      "id": "hello",
      "name": "Hello",
      "version": "0.1.0",
      "description": "The plugin fixture: a greeting lens, a counter block and a few hooks.",
      "icon": "sparkle",
      "css": "…",
      "blocks": [
        { "id": "counter", "title": "Counter", "icon": "sparkle", "files": ["*.json"], "palette": true }
      ],
      "lenses": [{ "id": "greet", "patterns": ["tern-hello *"] }],
      "host": true,
      "window": true,
      "status": "ready"
    }
  ],
  "problems": [{ "dir": "/…/plugins/broken", "error": "no plugin.toml" }],
  "jit": false
}
```

| 字段 | 含义 |
| --- | --- |
| `plugins[]` | 已安装的插件，按 id 排序 |
| `.icon`, `.blocks[].icon` | 解析后的图标名（未知时为 `puzzle`） |
| `.css` | 清单的 `styles` 拼接而成 |
| `.lenses[].patterns` | 清单的 `match` 通配符 |
| `.host`, `.window` | 各条目是否存在 |
| `.status` | `"ready"`、`"disabled"`，或 `{"failed": "<full error>"}` |
| `.paused` | 当前因超出预算而暂停的 host 半边钩子；没有时省略 |
| `problems[]` | 每个不可用文件夹条目的 `{dir, error}` |
| `jit` | 守护进程是否以原生代码生成方式运行 Luau；没有守护进程时始终为 `false` |

## `tern plugin reload`

让守护进程重新读取 `settings.json` 和插件文件夹并重载每一个插件，或给了 `ID` 时只重载该插件，然后像 `list` 一样打印新目录清单。这台机器上的窗口也做同样的重载：全部窗口半边，或只有 `ID` 的。被重载插件正在运行的 block 从其最后保存的状态重新开始；其他插件保持运行不受影响。比此版本更旧的守护进程即使给了 `ID` 也会重载每个插件。参见 [生命周期与重载](/notes/tern/concepts/lifecycle/#reloading)。

当有插件是 Failed 或文件夹有问题时，在打印完目录清单后以 1 退出，便于脚本和 CI 校验一个包：

```sh
tern plugin link . && tern plugin reload
tern plugin reload hello   # only the plugin you're working on
```

| 错误 | 退出码 |
| --- | --- |
| `no daemon running` | 1 |
| `the session daemon did not answer`（已过 60 秒） | 124 |

## `tern plugin dir`

打印插件文件夹：`<config>/plugins`，设置了 `$TERN_CONFIG_DIR` 时是 `$TERN_CONFIG_DIR/plugins`。`--json` 打印 `{"dir": "<path>"}`。文件夹可能尚不存在；`install` 和 `link` 会创建它。机器没有配置目录时以 `no config directory for plugins` 失败。

## `tern plugin install`

```sh
tern plugin install ./my-plugin
tern plugin install github.com/me/tern-k8s
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/jsonx
tern plugin install https://example.com/me/tern-k8s.git --force
```

把一个包拷入插件文件夹，命名为 `<plugins>/<id>`（取自清单 id），然后重载。

`SRC` 以 `https://`、`http://`、`git@` 或 `ssh://` 开头，或者是 `github.com/OWNER/REPO[/PATH]` 时是 git 来源（会克隆 `https://github.com/OWNER/REPO`，包是其中的 `PATH` 目录）。`http://` 的 URL 安装时会有警告：插件带着你的访问权限运行，而网络上任何人都能篡改明文 HTTP 抓取的内容。
git 来源用 `git clone --depth 1 --quiet` 克隆到临时目录，并设置 `GIT_TERMINAL_PROMPT=0`，这样私有仓库会直接失败而不是要求输入密码。给了 `PATH` 时，克隆会追加 `--filter=blob:none --sparse`，并且 `git sparse-checkout set PATH` 只检出那个目录（以及仓库根目录的文件），这样大型仓库里的插件几乎只下载它自己。其余都是本地目录，相对于当前目录；开头的 `~` 或 `~/` 表示主目录（这样带引号的 `~/src/plugin`，或在偏好设置中输入的路径也能工作）。包必须位于来源的根目录，或 `PATH` 的根目录。

在复制任何东西之前先做来源检查，用的是加载器自己的检查：清单通过每一条[文本规则](/notes/tern/reference/manifest/#how-the-manifest-is-read)，清单点名的入口存在，清单点名的样式表可读且不超大小限制。拷贝会跟随符号链接，跳过 `.git` 和 `.tern-origin.json`，先放入一个加载器会跳过的点号开头的同级暂存目录，然后重命名到位；替换已存在的拷贝时先把旧拷贝移开，重命名失败再放回去。来自 git 的拷贝会得到一个记录来源的 `.tern-origin.json`：`url`（仓库地址，去掉 `https://` URL 携带的任何用户名或令牌）、`path`（包在其中的目录，如果有的话）和 `commit`（安装的提交的完整 id）。

| 标志 | 含义 |
| --- | --- |
| `--force` | 替换一个 id 相同的已安装包。如果那个包位于插件文件夹内一个名字不同的文件夹中，新拷贝就位后旧文件夹被删除 |

输出：`installed ID VERSION → DIR`；来自 git 时是 `installed ID VERSION (COMMIT) → DIR`，提交 id 是缩短后的。`--json` 打印 `{"id", "version", "dir"}`，来自 git 时带 `"commit"`，即完整的提交 id。通过 `http://` 的克隆还会在标准错误上打印
`tern plugin: warning: URL is plain http, which anyone on the network can alter; prefer https://`，并且 `--json` 把这段文字作为 `"warning"` 附加。

| 错误 | 原因 |
| --- | --- |
| `ID is already installed (DIR); --force replaces it` | 已存在同 id 的包，或名为 `<id>` 的文件或文件夹 |
| `ID is linked (DIR); use unlink first` | 该 id 是链接的包；`--force` 永远不替换链接 |
| `no directory SRC: <io error>` | 本地来源不存在 |
| `SRC is not a directory` | 本地来源是一个文件 |
| `DIR is not a plugin: no plugin.toml` | 来源根目录没有清单 |
| `DIR is not a plugin: <manifest message>` | 某条[清单规则](/notes/tern/reference/manifest/)失败，或 `plugin.toml is larger than 64 KiB` |
| `DIR is not a plugin: missing entry FILE` | 清单点名的入口缺失 |
| `DIR is not a plugin: cannot read style FILE: <io error>` | 清单点名的样式表缺失或不可读 |
| `DIR is not a plugin: styles are larger than 256 KiB` | 样式表加在一起太大 |
| `installing from git needs git` | `git` 不在 `PATH` 上 |
| `git clone URL failed: <git's stderr>` | 克隆失败 |
| `git sparse-checkout set PATH in URL failed: <git's stderr>` | git 拒绝了 `PATH`：它是一个文件、符号链接、模式，或越出了仓库 |
| `no directory PATH in URL` | 克隆结果中没有 `PATH` |
| `PATH is not a directory in URL` | `PATH` 是一个文件，或越出了克隆（经由 `..` 或符号链接） |

## `tern plugin remove`

删除清单 id 为 `ID` 的已安装包（它在插件文件夹内的文件夹，无论那个文件夹叫什么；符号链接本身被移除，而不是它的目标），然后重载。当没有有效包有该 id 时，改为删除插件文件夹内恰好名为 `ID` 的文件或文件夹，以此清掉一个损坏的包。

输出：`removed ID (DIR)`。`--json` 打印 `{"removed": "<path>"}`。

| 错误 | 原因 |
| --- | --- |
| `ID is linked; use unlink` | 该 id 属于一个链接的包 |
| `no plugin ID in DIR` | 没有该 id 或该名字的东西 |
| `no plugin id ID` | `ID` 为空、以 `.` 开头，或含 `/` 或 `\` |

## `tern plugin link`

```sh
tern plugin link ~/src/tern-k8s
```

就地使用一个包：写入 `<plugins>/<id>.path`，其内容是包的绝对规范化路径加一个换行，然后重载。Tern 从那个目录加载包并监视它，因此编辑即可触发重载，无需复制。这是开发环境的做法；参见 [Getting Started](/notes/tern/guides/getting-started/)。

目录的检查方式与 `install` 相同。链接一个已链接的 id 会重新指向。

输出：`linked ID VERSION → DIR`。`--json` 打印 `{"id", "version", "dir"}`。

| 错误 | 原因 |
| --- | --- |
| `ID is already installed (DIR)` | 一个已安装的拷贝（非链接）已占用该 id；先 `remove` 它 |
| `DIR is not UTF-8` | 包路径无法写入 `.path` 文件 |
| `no directory …`, `… is not a directory`, `… is not a plugin: …` | 与 `install` 相同 |

## `tern plugin unlink`

删除链接 `ID` 的 `.path` 文件（通常是 `<id>.path`，或任何一个点名该包目录的 `.path` 文件），然后重载。包目录本身不受影响。

输出：`unlinked ID (FILE)`。`--json` 打印 `{"removed": "<path>"}`。

| 错误 | 原因 |
| --- | --- |
| `ID is installed, not linked; use remove` | 该 id 属于插件文件夹里的一份拷贝 |
| `no plugin ID in DIR` | 没有该 id 的东西 |
| `no plugin id ID` | `ID` 为空、以 `.` 开头，或含 `/` 或 `\` |

## `tern plugin types`

```sh
tern plugin types .
```

写出 `DIR/tern.d.luau`，即本版 Tern 附带的 `tern` 模块的 Luau 定义文件，需要时创建 `DIR`（相对于当前目录）。它会覆盖已存在的文件。输出：`wrote FILE`；`--json` 打印 `{"file": "<path>"}`。它不碰插件文件夹和守护进程。luau-lsp 设置参见 [API 参考](/notes/tern/reference/api/#types-for-luau-lsp)。

## 错误

用法错误以 2 退出，打印消息然后打印用法：

| 消息 | 原因 |
| --- | --- |
| `tern plugin: plugin takes other arguments` | 没有动词、动词未知，或词数不对（比如没有 `SRC` 的 `tern plugin install`） |
| `tern plugin: unknown flag --NAME` | 该动词不接受的标志（`--force` 只是 `install` 的标志） |
| `tern plugin: --window takes a value` | `--window` 出现在命令行末尾 |

其他任何失败以 1 退出（超时则 124），并输出 `tern plugin: <message>`；消息见上文各动词的表格以及 [Errors](/notes/tern/reference/errors/#command-line)。

## `tern report`

无需打开窗口即可发送反馈。用 `--message` 提供文字，或通过管道送入标准输入（最多 16 KiB 的 UTF-8）。

```sh
tern report issue|feature|performance [--message TEXT] [--screenshot PATH] [--no-log] [--json]

tern report issue --message "Tabs disappear after wake" --screenshot ./tabs.png
printf '%s\n' 'Please add a shortcut for this' | tern report feature --no-log --json
```

可用时 Tern 会以你已登录的账号发送报告。它包含构建信息和系统详情，并且除非你传 `--no-log`，还会包含 Tern 日志的末尾（如可用）。`performance` 发送的是你描述的内容，而不是一段录制；要录制性能剖析，请使用面板中的 **Report performance issue**。

只有 `--screenshot` 会附加图片。CLI 发送它时不经提示。要审阅或遮盖截图，请改用面板中的 **Report issue or feature request**。用 **Screenshot** 截取窗口，或用 **Choose image…** 选择一个文件，后者也会替换已有的附件。在预览上拖动以涂黑隐私区域，**Undo** 撤销上一个矩形，或用 × 移除图片。原始文件保持不变。

成功打印报告 id，或 `--json` 时打印 `{"id":"…"}`。非零退出意味着没有返回回执 id。如果 Tern 说报告已排队，它会在下次启动时重试；不要重复提交。开发构建默认保存到本地。

## `tern docs`

```sh
tern docs [--json]
tern docs PAGE [--json]
tern docs search WORD... [--limit N] [--json]
tern docs --pane [PAGE | search WORD...]
tern docs --help
```

每个构建都带着这本书，所以 `tern docs` 读取的是它所属的这版 Tern 的页面，并写出每个示例所包含的文件。

| 命令 | 打印 |
| --- | --- |
| `tern docs` | 每一页的路径和标题，按它在书中所属的部分分组 |
| `tern docs PAGE` | 该页的 Markdown。`PAGE` 是它的路径（`guide/remote`、`guide/remote.md`、`docs/src/guide/remote.md`；一个文件夹名指它的 `index` 页）或它的标题（`"Remote Hosts and Phones"`），大小写不限 |
| `tern docs search WORD...` | 同时含有每个词的章节，最匹配者在前，每行一个：`PAGE:LINE  HEADING — EXCERPT`。词可在词内的任意位置匹配且忽略大小写；只在不同章节间分散含有这些词的页面排在那些章节之后。除非 `--limit N` 另有说明，最多 20 条命中 |
| `tern docs --pane [PAGE \| search WORD...]` | 不打印：它在运行中的 Tern 的一个文件 block 里打开书的目录、该页，或最匹配命中的页面并定位到其行（没有 Tern 在运行时启动一个），就在它运行所在的面板旁，与 `tern open` 相同 |

加 `--json` 时，列表是 `{"path", "title", "part"}` 组成的数组，一页是 `{"path", "title", "part", "text"}`，命中是 `{"path", "title", "line", "heading", "excerpt"}` 组成的数组（`heading` 在该页第一个标题之前为 `null`）。

没有命中的搜索在标准错误上打印 `tern docs: nothing matches …`（`--json` 时为 `[]`）并以 0 退出。未知页面打印 `tern docs: no page PAGE` 附最接近的页面并以 2 退出，用法错误（未知标志、`search` 后没有词、不是 1 以上的计数的 `--limit`、`--pane` 搭配 `--json`）同样如此。

在面板中，书的页面以 Markdown 渲染、只读，每页末尾以链接连到上一页、目录和下一页；点开的链接在同一 block 中显示其页面。面板的 **Open Tern manual** 以同样的方式打开目录，**Search Tern manual…** 列出各页并在你输入时列出同时含有每个词的章节，每条都打开其页面并定位到该行。页面在每个构建时一次性写入 Tern 的缓存文件夹（`manual/`）。

## 相关页面

- [Distribution](/notes/tern/guides/distribution/) 介绍如何发布包。
- [Packages and Manifests](/notes/tern/concepts/packages/#the-plugins-folder) 介绍文件夹布局和 `.path` 链接。
- [Manifest Reference](/notes/tern/reference/manifest/) 介绍 `install` 和 `link` 检查的规则。
