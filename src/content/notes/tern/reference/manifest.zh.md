---
title: "清单参考"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/manifest"
published: true
---

`plugin.toml` 声明一个包：它的身份、它的入口、它的样式表，以及它的 host 半定义的 block 类型和命令 lens。host 的每个副本从 catalog 学习这些声明，而不运行任何 Lua，因此清单决定了插件认领哪些命令、面板提供哪些 block 类型。

本页列出每个键及其类型、默认值和校验规则，以及每条规则失败时的确切文本。关于它们背后的概念，参见[包与清单](/notes/tern/concepts/packages/)。

## 示例

```toml
schema = 1
id = "k8s"
name = "Kubernetes"
version = "0.1.0"
description = "Pods as a block, kubectl get as a table."
icon = "box"
host = "host.luau"
window = "window.luau"
styles = ["k8s.css"]

[[blocks]]
id = "pods"
title = "Pods"
files = ["*.yaml"]

[[blocks]]
id = "logs"
title = "Logs"
icon = "file"
palette = false

[[lenses]]
id = "get"
match = ["kubectl get *", "k get *"]
```

## 清单如何被读取

清单按两步检查：

1. **文本规则**，只需文件本身：大小、TOML 语法、schema、键名和类型、id、name 长度、入口、样式、语法和图标路径，以及 `[[blocks]]`/`[[lenses]]` 规则。`tern plugin install` 和 `tern plugin link` 在触碰插件文件夹之前先应用它们。
2. **包规则**，需要包目录：被指名的入口文件和语法文件存在，且样式表可读并符合大小上限。加载器每次扫描插件文件夹时都应用它们。

最先违反的那条规则是唯一被报告的。违反某条规则的包是一个 **problem**，在 `tern plugin list`、Preferences › Plugins 和"plugins have problems" toast 中连同消息一起列出；它不加载任何内容。下面的消息按加载器报告的原样引用；`tern plugin install` 和 `link` 会在前面加上 `<dir> is not a plugin: `（参见[命令行](/notes/tern/reference/cli/#errors)）。

未知键是错误，在顶层以及每个 `[[blocks]]` 和 `[[lenses]]` 表里都是。拼错的键会让包失败，而不是被忽略。

## 顶层键

| 键 | 类型 | 必需 | 默认 | 规则 |
| --- | --- | --- | --- | --- |
| `schema` | integer | yes | | 必须为 `1` |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`；在已安装的包之间唯一 |
| `name` | string | yes | | 1–64 个字符 |
| `version` | string | yes | | 自由格式 |
| `description` | string | no | `""` | 自由格式，一行 |
| `icon` | string | no | `"puzzle"` | 包自己的 `icons` 之一，否则取 Tern 图标名；未知名字变成 `puzzle` |
| `icons` | 字符串表 | no | `{}` | 至多 8 个；名字须匹配 `^[a-z][a-z0-9-]{0,31}$`；每个值是包内一个相对 `.svg` 路径，至多 32 KiB；参见 [`[icons]`](#icons) |
| `service`（别名 `host`） | string | `host`、`window`、`ui`、`syntaxes` 四选一 | 缺省 | 包内的相对路径，以 `.luau` 或 `.lua` 结尾 |
| `window` | string | `host`、`window`、`ui`、`syntaxes` 四选一 | 缺省 | 包内的相对路径，以 `.luau` 或 `.lua` 结尾 |
| `ui` | 表的表（`[ui.<name>]`） | `host`、`window`、`ui`、`syntaxes` 四选一 | `{}` | 受限的具名 UI 入口；参见 [`[ui.<name>]`](#uiname) |
| `capabilities` | 字符串数组 | no | `[]` | 窗口入口申请的能力（`cx.cap`）：能力名和 `terminal.embed`/`web.embed`；仅在用户批准后授予 |
| `styles` | 字符串数组 | no | `[]` | 每项为包内一个相对路径；总共 256 KiB |
| `syntaxes` | 字符串数组 | `host`、`window`、`ui`、`syntaxes` 四选一 | `[]` | 每项为包内一个相对路径：一个 `.sublime-syntax` 文件或这样一个文件夹 |
| `locales` | string | no | 该目录存在时为 `"locales"` | 包内的相对 catalog 目录 |
| `default_locale` | string | no | `"en"` | 合法的语言标签；插件消息的兜底 |
| `l10n` | table | no | `{}` | 按语言标签本地化的插件和 block 元数据 |
| `blocks` | 表数组（`[[blocks]]`） | no | `[]` | 需要 `host` 或 `ui` |
| `lenses` | 表数组（`[[lenses]]`） | no | `[]` | 需要 `host` |

### `schema`

清单格式版本。只有 `1` 存在。这条检查在任何其他键被读取之前运行，因此未来的 schema 会以一条清晰的消息失败，而不是一串未知键。

| 清单 | 消息 |
| --- | --- |
| 没有 `schema` 键 | `missing schema` |
| `schema = 2` | `unsupported schema 2` |
| `schema = "1"` | `schema must be an integer` |

### `id`

插件在这台机器上的身份。它命名插件贡献的一切：block kind `<id>.<block>`、lens id `plugin.<id>.<lens>`、动作 `plugin.<id>.<command>`、样式表 `plugin:local:<id>:…`，以及数据文件夹 `<state>/plugin-data/<id>`。参见[包与清单](/notes/tern/concepts/packages/#ids-and-names)。

id 必须是 1–32 字节：一个小写 ASCII 字母开头，然后是小写字母、数字或 `-`。

| 清单 | 消息 |
| --- | --- |
| `id = "K8s"`、`id = "1x"`、一个 33 字符的 id | `invalid id "K8s" (lowercase letters, digits and -, 1-32 long)` |
| 按名字顺序更早的另一个包有相同 id | `duplicate id k8s`（对靠后的目录报告） |

目录名不必与 id 一致；`tern plugin install` 会以 id 为其副本命名。

### `name`

显示名称：插件命令的面板分组、其 toast 的第一行（"Plugin *name*: *hook* failed"）、Preferences 以及 `tern plugin list`。它按 Unicode 字符计数，而不是字节。

| 清单 | 消息 |
| --- | --- |
| `name = ""`，或超过 64 个字符 | `name must be 1-64 characters` |

### `version`、`description`

自由格式的字符串，显示在 `tern plugin list`（仅 version）和 Preferences 中。Tern 从不比较版本。

### `icon`

先查包自己的图标（[`[icons]`](#icons)），否则取 Tern 图标集（[图标名](/notes/tern/elements/data/#icon-names)：`box`、`sparkle`、`terminal`、`chev-r`，……），或 Tern 为 omp 接受的别名之一（`success`、`git-branch`）。对 Tern 的名字，最后一个 `.` 之前的部分被忽略，所以 `icon.folder` 就是 `folder`。未知或缺失的名字变成 `puzzle`；这不是错误。catalog 携带解析后的名字。

### `[icons]`

包自己的图标：包内每个 SVG 文件对应一个名字。顶层和 `[[blocks]]` 里的 `icon`、本包内 `tern.command` 的 `icon` 和 `tern.chrome.widget` 的 `icon` 在此查找名字，先于 Tern 的图标集，因此一个与 Tern 图标同名的包图标只在本包内替代它。其他插件不能引用这些图标。

```toml
icon = "mark"   # before [icons]: keys after a table header belong to that table

[icons]
mark = "icons/mark.svg"
```

每个文件按 Tern 绘制自家图标的方式绘制：

- 根 `<svg>` 需要一个宽高为正的 `viewBox`。
- 根上的 `stroke` 属性使其成为描边图标，按主题的 ink 绘制，如同 Tern 的线形图标。
- `fill="currentColor"` 的部分跟随主题的文本颜色。
- 其他任何颜色保持原样绘制。

| 清单 | 消息 |
| --- | --- |
| 超过 8 个图标 | `more than 8 icons` |
| `[icons]` 里的 `Mark = "m.svg"` | `invalid icon name "Mark"` |
| `mark = "../m.svg"` | `icon "../m.svg" must be a relative path inside the plugin` |
| `mark = "m.png"` | `icon "mark": "m.png" is not an .svg file` |

一个无法绘制的图标文件（缺失、在包外、超过 32 KiB、不是 UTF-8、根上没有 `viewBox`，或 SVG 无法解析）不是清单错误：Tern 的日志点名它（`unusable plugin icon`），引用它的地方绘制 `puzzle`，插件其余部分照常加载。

### `host`、`window`

至少要有一个入口，除非插件只提供 `syntaxes`。`service` 和 `host` 是同一入口的两种写法；只指定一个。每个都是相对包目录的路径，只由普通组件和 `.` 组成（无 `..`、无根、无盘符），以 `.luau` 或 `.lua` 结尾。

| 清单 | 消息 |
| --- | --- |
| 无入口且无 `syntaxes` | `needs one of: host, window, ui, syntaxes` |
| `host = "../h.luau"`、`host = "/abs/h.luau"`、`host = ""` | `host "../h.luau" must be a relative path inside the plugin` |
| `window = "w.js"` | `window "w.js" must be a .luau or .lua file` |
| 文件不存在 | `missing entry host.luau` |

`host` 在 host context 中运行：拥有 block、lens、host 事件和 `spawn` 过滤器的那个 worker。`window` 在每个 Tern 窗口中运行。参见[架构](/notes/tern/concepts/architecture/#the-two-halves)。

### `[ui.<name>]`

每个受限 UI 入口是一个以其入口名命名的表（`^[a-z][a-z0-9-]{0,31}$`）。每个入口都有自己的身份：它的源码、模块、消息、样式、图片、slot 和能力范围被一起哈希，因此改动其中任何一项都是一个新 bundle，其实例要重新租借能力。

```toml
[ui.main]
entry = "ui.luau"
styles = ["pane.css"]
modules = ["rows.luau"]
capabilities = ["git", "files", "terminal.embed"]

[ui.side]
entry = "side.luau"
locales = "side-locales"
images = ["logo.png"]
capabilities = ["board", "board.write"]
```

| 键 | 类型 | 必需 | 默认 | 规则 |
| --- | --- | --- | --- | --- |
| `entry` | string | yes | | 包内的相对路径，以 `.luau` 或 `.lua` 结尾 |
| `slot` | string | no | `"pane.body"` | `"pane.body"` 或 `"pane.header.actions"`：block 的窗格把它挂载到哪里 |
| `styles` | 字符串数组 | no | `[]` | 限定在该入口的挂载点（`.plugin-mount[data-plugin=<id>][data-ui=<name>]`）之内的相对 CSS 路径 |
| `modules` | 字符串数组 | no | `[]` | 该入口可以按文件词干 `require` 的相对 Luau 文件 |
| `locales` | string | no | 包的 `ui.*` 消息 | 该入口自己的 catalog 目录 |
| `images` | 字符串数组 | no | `[]` | 它可以绘制的相对 PNG 文件，按文件词干；至多 32 张，每张 256 KiB，总计 1 MiB |
| `capabilities` | 字符串数组 | no | `[]` | `board`、`clipboard`、`db`、`files`、`git`、`procs`、`session`、`settings`，写入能力 `board.write`、`files.write`、`git.write`、`settings.write`，以及 `terminal.embed`/`web.embed` |

早期清单的顶层 `ui = "…"`、`slot`、`ui_styles` 和 `ui_modules` 不再加载（`ui = "ui.luau"` 以 `invalid type` 失败）：把它们移入 `[ui.main]` 作为 `entry`、`slot`、`styles` 和 `modules`，并把 `terminal.embed`/`web.embed` 列入该入口的 `capabilities`。改动之前的 host 和窗口不交换具名入口：来自较旧 host 的插件 UI，或显示在较旧窗口中的插件 UI，以该原因失败，而不是在缺少 UI 的情况下打开。

一个入口、它的模块（每个文件及其词干）和它的消息（键与文本）加起来保持在 1,048,576 字节（1 MiB）的原始源码之内：注释和空行都算。一个入口至多打包 32 个模块，每个模块的名字是字母、数字、`_`、`-` 和 `.` 组成的词干。入口的 `styles` 不计入其中；它与顶层的样式表共享整个包 256 KiB 的 `styles`。早于 Tern 0.9.61 的窗口运行的入口上限是 256 KiB（含样式）：它们把入口更大的插件显示为失败，并要求更新 Tern。参见[客户端 UI bundle](/notes/tern/guides/blocks/#client-side-ui-bundles)。一个 block 类型把它 `[[blocks]] ui` 指名的入口（缺省为 `main`）挂载到它自己窗格的 `pane.body` 或 `pane.header.actions`，绝不挂载到别的窗格。窗口的 slot（`sidebar.panel`、`statusbar.widget`、`statusbar.popover`、`overlay.modal`、`context.menu`）和命令 lens block（`inline.lens`）不占窗格：窗口入口可以用 `tern.ui.mount(id, { ui = "<name>", slot = … })` 把任意入口挂载到那里（[窗口挂载](/notes/tern/guides/blocks/#window-mounts)）。

声明一个能力并不授予它。Preferences › Plugins 列出每个入口声明了什么，只有你在那里打开的名字（该机器 `settings.json` 里的 `plugin_grants`，按 `<plugin>/<entry>` 计，窗口入口写作 `window`）才会被租借给它的实例：只在实例为其渲染的那条连接上，绝不在别的连接上；并在实例卸载、其 bundle 重载、其连接变化或你关闭该名字时被撤销。读操作是类型化且有界的；`<name>.write` 和 `clipboard` 只在该实例内的一次点击、按键或提交中生效。原生窗口和浏览器标签页遵循同样的规则：浏览器的实例在运行它们的守护进程上租借。

| 清单 | 消息 |
| --- | --- |
| `[ui.side]` 带有 `slot = "sidebar.panel"` | `slot "sidebar.panel" is not a pane's: a window entry mounts it with tern.ui.mount` |
| `[[blocks]]` 带有 `ui = "x"` 但没有 `[ui.x]` | `block "b" names no UI entry "x"` |
| `capabilities = ["shell"]` | `unknown capability "shell"` |
| 一个入口的模块和消息超过 1 MiB | `ui.main: its entry, modules and messages are over the 1048576-byte UI source limit (comments count)` |
| `[ui.main]` 带 33 个 `modules` | `ui.main: more than 32 modules` |
| 顶层与入口的 `styles` 加起来超过 256 KiB | `styles are larger than 256 KiB` |

一个收到它无法运行的入口的窗口只让那一个插件失败，原因记录在 `tern plugin list`，并保留所有其他插件的 block。

### `styles`

CSS 文件，每个是包内的相对路径（与入口同样的规则，任意扩展名）。它们按顺序读取，文件之间以换行拼接，作为一个全局样式表 `plugin:local:<id>:styles` 安装到每个允许该插件的窗口中，先于其窗口入口运行，无论它有没有窗口入口。参见[Chrome 与样式](/notes/tern/guides/chrome/)。

| 清单 | 消息 |
| --- | --- |
| `styles = ["../x.css"]` | `style "../x.css" must be a relative path inside the plugin` |
| 文件无法读取 | `cannot read style k8s.css: <io error>` |
| 拼接后的文本超过 256 KiB | `styles are larger than 256 KiB` |

CSS 解析错误不是清单错误：样式表照常安装，窗口记录 `plugin style sheet has errors`。

### `syntaxes`

[Sublime syntax](https://www.sublimetext.com/docs/syntax.html) 格式的语法高亮语法，每个是包内的相对路径（与入口同样的规则，任意扩展名）：一个 `.sublime-syntax` 文件，或一个其 `*.sublime-syntax` 文件按文件名顺序加载的文件夹。提供语法的插件不需要入口。只要设置允许该插件，Tern 就用它们高亮代码、diff 和 Markdown 代码块，并在它们变化时重载。插件按 id 顺序加载，每个插件的语法按清单顺序加载，后一个语法会赢走前一个或某个内置语法已有的名字或扩展名；用户自己的 syntaxes 文件夹排在所有插件之后。参见[插件内的自定义语法高亮](/notes/tern/guides/syntaxes/#shipping-syntaxes-in-a-plugin)。

| 清单 | 消息 |
| --- | --- |
| `syntaxes = ["../x.sublime-syntax"]` | `syntax "../x.sublime-syntax" must be a relative path inside the plugin` |
| 文件或文件夹不存在 | `missing syntax syntaxes/zed.sublime-syntax` |

一个加载不了的语法（无效 YAML、无法编译的正则）不是清单错误：它被跳过并在 Tern 的日志中点名，插件的其他语法仍会加载。

### 本地化

翻译文件名为 `<locale>.toml` 或 `<locale>.json`（例如 `ja.toml` 或 `fr-CA.json`）。VM 把它们加载进 [           ](/notes/tern/reference/api-shared/#localization)。`locales` 相对包根，并在该目录存在时默认为 `locales/`。`default_locale` 是一个语言标签，用作 `tern.i18n` 中消息的兜底。

把本地化元数据直接放在 `plugin.toml` 里：

```toml
locales = "translations"
default_locale = "en"

[l10n.ja]
name = "クラスター"
description = "クラスターの管理"

[l10n.ja.blocks.pods]
title = "ポッド"
```

或放在翻译文件的 `manifest.name`、`manifest.description` 和 `manifest.blocks.<id>.title` 下。若两个来源对同一字段和语言标签都有指定，`plugin.toml` 胜出。缺失的元数据字段独立地沿激活的 locale 及其父级兜底，然后是英语，最后是基础的 `name`、`description` 或 `title`。catalog 包含这些翻译，所以副本不需要插件的文件或 Lua VM 就能查到它们。

## `[[blocks]]`

每个表声明一种 block 类型，kind 为 `<plugin>.<id>`。host 入口必须用 [                   ](/notes/tern/reference/api-host/#ternblockdefine) 定义它；声明则是面板、"打开方式"菜单和路由决策在每个副本上看到的东西。

| 键 | 类型 | 必需 | 默认 | 规则与含义 |
| --- | --- | --- | --- | --- |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`，在本插件的 block 之间唯一 |
| `title` | string | yes | | 面板行的 "New *title* block"、"Open with *title*"，以及在 block 的 `title` 处理器返回之前的窗格标题 |
| `icon` | string | no | 插件的图标 | 图标名，同顶层 `icon`（包自己的优先）；未知的变成 `puzzle`（而不是插件的图标） |
| `files` | 字符串数组 | no | `[]` | 文件名 glob；匹配的文件会提供"Open With › *title*" |
| `palette` | boolean | no | `true` | 面板是否提供"New *title* block" |
| `fullscreen` | boolean | no | `false` | block 是否独占其标签页 |
| `ui` | string | no | 含 UI 入口的包中为 `"main"` | 其窗格挂载的 [`[ui.<name>]`](#uiname) 入口；必须指名其中一个 |

`files` glob 只对文件名匹配（不含其目录），忽略 ASCII 大小写：`*.yaml` 匹配 `Deploy.YAML`。"Open with *title*" 会在焦点窗格旁边启动该 block，工作目录是该文件的文件夹，参数是该文件的路径。菜单只列出当前会话所在 host 上 Ready 插件的 block 类型。

`fullscreen` block 是其标签页中唯一的 block。无论被要求在哪里打开，它都开在自己的标签页里，并且绝不拆分、浮动、停靠或与其他 block 同处：拆分、画中画或在它旁边或上面打开的 block 都会改为得到自己的标签页。它的标签页和其他标签页一样（可命名、重排、移到其他会话、关闭）。

| 清单 | 消息 |
| --- | --- |
| 没有 `host` 或 `ui` 的 `[[blocks]]` | `blocks need a host or ui entry` |
| `id = "Pods"` | `invalid block id "Pods"` |
| 两个表有相同 `id` | `duplicate block id "pods"` |
| 缺少 `title` | ``missing field `title` `` |
| 未知键 | ``unknown field `shape`, expected one of `id`, `title`, `icon`, `files`, `palette`, `fullscreen` `` |

插件的入口必须与声明一致；不一致时让插件失败（状态 Failed）而不是让包失败：

| 入口 | 错误 |
| --- | --- |
| 对未声明的 id 调用 `tern.block.define("x", …)` | `tern.block.define: block "x" is not declared in plugin.toml`（在入口中抛出） |
| 已声明的 id 从未被定义 | `block x is declared in plugin.toml but not defined with tern.block.define` |

## `[[lenses]]`

每个表声明一个命令 lens，id 为 `plugin.<plugin>.<id>`，以及它认领的、针对命令行的 glob。host 入口必须用 [                  ](/notes/tern/reference/api-host/#ternlensdefine) 定义它。

| 键 | 类型 | 必需 | 默认 | 规则与含义 |
| --- | --- | --- | --- | --- |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`，在本插件的 lens 之间唯一 |
| `match` | 字符串数组 | yes | | 至少一个针对 `program args…` 的 glob |

### 匹配模式

shell 报告的命令（OSC 133）先被读作一条简单命令：

- 开头的 `VAR=value` 赋值被跳过；
- 包装程序连同其选项被跳过：`sudo`、`doas`、`exec`、`time`、`nice`、`nohup`、`env`、`command`、`builtin`、`caffeinate`、`npx`、`bunx`、`pnpx`、`uvx`、`pipx`；
- 程序名去掉目录（`/usr/bin/git` 是 `git`）；
- 引号和转义被移除，重定向被丢弃；
- 输出不是单个程序的行永远不会被认领：管道、列表（`;`、`&&`、`||`）、stdout 重定向、子 shell、heredoc，以及程序词中的命令替换。

程序与其参数用单个空格连接，每条模式必须匹配整段文本。`*` 匹配任意一段字符（包括没有），`?` 恰好一个，其他每个字符匹配它自己。匹配区分大小写。

| 模式 | 命令行 | 认领 |
| --- | --- | --- |
| `kubectl get *` | `kubectl get pods` | yes |
| `kubectl get *` | `FOO=1 sudo kubectl get pods -A` | yes |
| `kubectl get *` | `kubectl get` | no（那个空格必须存在） |
| `kubectl get *` | `kubectl get pods \| grep x` | no（管道） |
| `kubectl get *` | `Kubectl get pods` | no（大小写） |
| `kubectl *` | `kubectl logs x` | yes |

指名 shell 别名的模式看不到别名背后：行按 shell 报告的样子匹配。把别名形式列为额外的模式（`"k get *"`）。

### 认领顺序

多个 lens 匹配时，按 id 取第一个 Ready 的插件胜出，在其内部取清单顺序中第一条模式匹配的 lens。Disabled 和 Failed 的插件不认领任何东西。插件的认领优先于 Tern 的内置 lens。把 lens 按从最具体到最不具体的顺序排列。

| 清单 | 消息 |
| --- | --- |
| 没有 `host` 的 `[[lenses]]` | `lenses need a host entry` |
| `id = "Get"` | `invalid lens id "Get"` |
| 两个表有相同 `id` | `duplicate lens id "get"` |
| `match = []` | `lens "get" needs at least one match pattern` |
| 缺少 `match` | ``missing field `match` `` |

| 入口 | 错误 |
| --- | --- |
| 对未声明的 id 调用 `tern.lens.define("x", …)` | `tern.lens.define: lens "x" is not declared in plugin.toml`（在入口中抛出） |
| 已声明的 id 从未被定义 | `lens x is declared in plugin.toml but not defined with tern.lens.define` |

## TOML 与类型错误

语法与类型错误携带 TOML 解析器的消息，不带位置：

| 清单 | 消息 |
| --- | --- |
| `name =`（无值） | `string values must be quoted, expected literal string` |
| 一行 `not toml =` | ``key with no value, expected `=` `` |
| `id = 5` | ``invalid type: integer `5`, expected a string`` |
| `palette = "no"` | `invalid type: string "no", expected a boolean` |
| `version` 缺失 | ``missing field `version` `` |
| `color = "red"` | ``unknown field `color`, expected one of `schema`, `id`, `name`, `version`, `description`, `icon`, `icons`, `host`, `window`, `styles`, `blocks`, `lenses`, `locales`, `default_locale`, `l10n` `` |

## 文件与文件夹规则

| 规则 | 消息 |
| --- | --- |
| `plugin.toml` 大于 64 KiB | `plugin.toml is larger than 64 KiB` |
| 没有 `plugin.toml` 的目录 | `no plugin.toml` |
| `plugin.toml` 不可读（权限、非 UTF-8） | `cannot read plugin.toml: <io error>` |
| 多于 64 个有效包 | 第 64 个之后按 id 计的每个包报 `too many plugins` |

插件文件夹中的 `<name>.path` 文件链接一个保存在别处的包；它们自己的消息（`cannot read link: …`、`link target "x" is not an absolute path`、`link target /x is not a directory`）列在[错误](/notes/tern/reference/errors/#plugins-folder-problems)中。

## 相关页面

- [包与清单](/notes/tern/concepts/packages/) —— 布局、文件夹和设置。
- [上限](/notes/tern/reference/limits/) —— 所有的大小与数量。
- [命令行](/notes/tern/reference/cli/) —— 安装和链接包。
