---
title: "错误"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/reference/errors"
published: true
---

插件作者或用户能遇到的每一条消息，按它出现的位置分组，附原因和修复办法。引号内的文本是精确的；`<…>` 标记可变部分。大多数消息通过以下五个渠道之一到达你：

| 渠道 | 什么东西会落在那里 | 去哪里看 |
| --- | --- | --- |
| 抛出的错误 | 对 `tern` 的某次调用拒绝了它的参数 | 调用者的处理器失败；`pcall` 可捕获 |
| 处理器 toast | 某处理器抛出、触发预算，或返回了坏值 | "Plugin *name*: *hook* failed"，其下是错误的第一行 |
| 问题（Problem） | 某个文件夹条目不是可用的插件 | `tern plugin list`、偏好设置 › Plugins、"plugins have problems" toast |
| Failed 状态 | 某插件的入口没有加载 | `tern plugin list`（host）、偏好设置、"Plugin *name* failed to load"（window） |
| 日志 | 运行时报告，带完整错误文本和回溯 | `tern-daemon.log` 或窗口的 `tern.log`；参见 [Debugging](/notes/tern/guides/debugging/) |

## 处理器失败

处理器抛出错误时，只有这次调用失败，别无其他：插件继续运行，其状态就是处理器抛出前的状态。Tern 记录 `plugin handler failed`（warn 级别），含插件、钩子和带回溯的完整错误，并显示一个 toast：

```text
Plugin Kubernetes: pods.view failed
/Users/me/src/tern-k8s/host.luau:42: attempt to index nil with 'items'
```

第一行点名插件（其清单 `name`）和**钩子**；第二行是错误的第一行。钩子名列在 [Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/#a-tripped-budget) 中。host 失败在显示相关面板的窗口中弹出 toast；定时器、进程和 fetch 回调以及 `spawn` 的失败则在 host 的每个窗口弹出。window 失败在该窗口弹出。

| 消息 | 原因 | 修复 |
| --- | --- | --- |
| `tern: <hook> exceeded <n> ms` | 调用超出了预算：2000（host）、50（window）或 4（格式化器、`available`）。同一次调用中之后的每个中断都会再次抛出，因此 `pcall` 无法恢复 | 把工作移到 `tern.process.run`，用 `tern.timer` 回调拆分，或限制输入规模。该钩子在该虚拟机中暂停，首次 5 秒，反复触发则更久 |
| `tern: <hook> is paused for <n> s after exceeding its budget` | 调用了一个早先触发过预算、仍在暂停中的钩子；不运行直接跳过，以 debug 记录，从不弹 toast | 修复慢的钩子；暂停结束后它会再次运行，或 `tern plugin reload <id>` 后立即运行 |
| Luau 内存错误 | 虚拟机达到 256 MiB | 少保存一些状态；丢弃对大字符串和大表的引用 |
| `cx is already in use` | 在同一个 `cx` 的另一次调用仍在运行时又发起调用（比如来自嵌套处理器） | 只使用处理器收到的那个 `cx`，一次一个调用 |
| `the plugin is gone` | 在其虚拟机已被丢弃之后调用了 `tern.timer`（来自比重载活得更久的回调） | 无需处理；旧虚拟机已经没了 |

block 的 `init` 抛出错误还会终结该 block：错误和回溯打印在面板里，面板以状态 1 退出。

## 加载失败

入口失败的插件是 **Failed**；其他插件正常加载。

| 消息 | 位置 | 原因 | 修复 |
| --- | --- | --- | --- |
| toast "Plugin *name* failed to load"，其下是错误第一行 | Window | `window.luau` 抛出、触发 50 ms 预算，或无法读取 | 修复入口；toast 只在失败情形变化时重复出现 |
| `tern plugin list` 中的 `failed: <first line>`，偏好设置中状态为 Failed | Host | `host.luau` 抛出或触发 2 秒预算 | 修复入口；重载 |
| `block <id> is declared in plugin.toml but not defined with tern.block.define` | Host | 清单声明了一个入口从未定义的 block | 在 `host.luau` 中调用 `tern.block.define("<id>", …)`，或删除 `[[blocks]]` 表 |
| `lens <id> is declared in plugin.toml but not defined with tern.lens.define` | Host | lens 同理 | 调用 `tern.lens.define`，或删除 `[[lenses]]` 表 |
| `cannot read <path>: <io error>` | 两边 | 入口文件消失或不可读 | 恢复文件 |
| `the plugin's worker stopped` | Host | 工作线程在报告之前就结束了 | 查日志找崩溃 |
| `cannot start the plugin's worker: <error>` | Host | 操作系统拒绝新线程 | 释放资源；重载 |
| toast "1 plugin has problems" 或 "*N* plugins have problems"，其下是第一条错误 | Window | host 的目录清单发生变化，含有问题或 Failed 插件 | 运行 `tern plugin list` 看全部 |

同时记录到日志的：`plugin failed to load`（host）、`plugin window entry failed to load`（window）、`not a usable plugin`（每个问题）。

## 插件文件夹的问题

无法成为插件的文件夹条目会以问题列出并附其目录，且不加载任何东西。修复办法见 [Manifest Reference](/notes/tern/reference/manifest/)。

| 消息 | 原因 |
| --- | --- |
| `no plugin.toml` | 顶层没有清单的目录 |
| `cannot read plugin.toml: <io error>` | 清单不可读或不是 UTF-8 |
| `plugin.toml is larger than 64 KiB` | |
| `missing schema`, `unsupported schema <n>`, `schema must be an integer` | `schema` 缺失、不是 `1`，或不是整数 |
| `invalid id "<id>" (lowercase letters, digits and -, 1-32 long)` | |
| `name must be 1-64 characters` | |
| `needs one of: host, window, ui, syntaxes` | 既没有入口也没有 `syntaxes` |
| `<host\|window\|ui\|style\|syntax> "<path>" must be a relative path inside the plugin` | 绝对路径、`..`，或空路径 |
| `<host\|window\|ui> "<path>" must be a .luau or .lua file` | |
| `blocks need a host or ui entry` | 有 `[[blocks]]` 却没有 `host` 或 `ui` |
| `lenses need a host entry` | 有 `[[lenses]]` 却没有 `host` |
| `invalid block id "<id>"`, `duplicate block id "<id>"` | |
| `invalid lens id "<id>"`, `duplicate lens id "<id>"`, `lens "<id>" needs at least one match pattern` | |
| ``unknown field `<key>`, expected one of …``, ``missing field `<key>` ``, `invalid type: …` | TOML 的键和类型（解析器的文本） |
| `missing entry <path>` | `host` 或 `window` 的文件不存在 |
| `missing syntax <path>` | 某个 `syntaxes` 文件或文件夹不存在 |
| `cannot read style <path>: <io error>`, `styles are larger than 256 KiB` | |
| `duplicate id <id>` | 按名字排序更早的一个条目已占用该 id；删除或重命名其一 |
| `too many plugins` | 有效包超过 64 个；按 id 排序在第 64 个之后的被略去 |
| `cannot read link: <io error>` | 某个 `<name>.path` 文件不可读 |
| `link target "<text>" is not an absolute path` | `.path` 文件的内容是相对路径；用 `tern plugin link` 重新链接 |
| `link target <dir> is not a directory` | 被链接的包移动或删除了；执行 `tern plugin unlink` 或重新链接 |

## 注册错误

由发起注册的调用抛出，通常发生在入口加载期间（导致插件失败）或某个处理器内。

| 消息 | 原因 |
| --- | --- |
| `tern.block.define: block "<id>" is not declared in plugin.toml` | 先在一个 `[[blocks]]` 表中声明该 block |
| ``tern.block.define: <id>: `<init\|view>` must be a function`` | 必需的处理器缺失或不是函数 |
| `tern.block.define: <id>: unknown font "<x>" (mono, sans)` | `font` 既不是 `"sans"` 也不是 `"mono"` |
| `tern.lens.define: lens "<id>" is not declared in plugin.toml` | 先在一个 `[[lenses]]` 表中声明该 lens |
| ``tern.lens.define: <id>: `<open\|line\|finish\|view>` must be a function`` | 必需的处理器缺失或不是函数 |
| `tern.on: unknown host event "<name>" (spawn, reopen, command_started, command_finished, cwd, title, pane_exited, process_exit, widget_action, unload)` | host 上下文不会投递的名字（[Events](/notes/tern/reference/events/#host-events)） |
| ``tern.on: unknown window event `<name>` `` | window 上下文不会投递的名字（[Events](/notes/tern/reference/events/#window-events)） |
| ``tern.command: bad id `<id>` (letters, digits, `_` and `-`; not `bind`)`` | |
| `tern.bind: the action is a name or a function` | 第二个参数两者皆非 |
| ``tern.override: unknown command `<id>` `` | 不是内置命令 id（[Built-in Actions](/notes/tern/reference/actions/#commands)） |
| ``tern.css: bad name `<name>` (letters, digits, `_` and `-`; not `styles`)`` | |
| ``tern.files.button: bad id `<id>` (letters, digits, `_` and `-`)`` | |
| ``attempt to index nil with 'define'``, `attempt to call a nil value` | 另一上下文的成员：`window.luau` 中的 `tern.block.define`，`host.luau` 中的 `tern.command`（[Contexts](/notes/tern/reference/api/#contexts)） |

`tern.bind` 在调用时不再检查其他东西。键位映射重建时，和弦（chord）或动作无法解析的绑定会被略去，并记录为 `plugin bind left out` 附原因（``unknown action `<name>` ``、``unknown modifier `<m>` ``）；其按键已被预设占用的则记录为 `plugin bind left out: the preset binds these keys`。

## 返回值

返回错误形状的处理器会像抛出错误一样失败，计入其钩子名下。

| 消息 | 钩子 | 原因 |
| --- | --- | --- |
| `view: expected {main?, dock?, layer?}, got <value>` 以及 [View model](/notes/tern/reference/api-host/#view-model) 下列出的节点错误 | `<block>.view` | block 视图格式错误；保留最后一个好的视图 |
| `spawn must return a spec table or nil, got <type>` | `spawn` | 过滤器返回了字符串、数字或布尔值；其结果被忽略 |
| `reopen must return a command line or nil, got <type>` | `reopen` | 过滤器返回了表、数字或布尔值；保留 Tern 的命令 |
| `reopen must return a non-blank command line without control characters` | `reopen` | 过滤器返回了空字符串，或含换行的字符串；保留 Tern 的命令 |
| `a route returns a decision table or nil` | `route.open`, `route.link` | |
| `a route decision sets block, url, path or handled = true` | `route.open`, `route.link` | 一个不含任何决策键的表 |
| ``a route decision has an unknown how `<how>` `` | `route.open`, `route.link` | `how` 不是 `default`、`beside`、`below`、`split`、`tab`、`replace`、`over`、`preview` 或 `glimpse` |
| `a title formatter returns a string or nil` | `tab_title`, `window_title` | |
| `a status formatter returns a list of segments or nil` | `status` | |
| `a widget's render returns a view table or nil` | `widget <id>` | |
| ``a widget view's `<field>` is <type>`` | `widget <id>` | `text` 缺失，或某字段类型错误（[Widgets](/notes/tern/guides/chrome/#widgets)） |

失败的路由处理器算作弃权；接下来运行下一个处理器，或 Tern 自己的打开逻辑。

## API 错误

由 `tern` 成员抛出；各成员页在其上下文中给出每个错误。

| 消息 | 抛出来源 | 原因 |
| --- | --- | --- |
| `cannot encode a <type> as JSON`, `cannot encode a <type> key as JSON`, `cannot encode <n> as JSON`, `cannot encode tables nested this deep (or cyclic) as JSON` | `tern.json.encode`, `tern.kv.set`，以及一切发送 Lua 值的东西（视图、`save`、`spawn`） | 函数、userdata、非字符串键、NaN 或无穷、循环，或超过 128 层 |
| `tern.json.decode: <parser message>` | `tern.json.decode` | 无效的 JSON |
| `tern.base64.decode: <reason>` | `tern.base64.decode` | 不是 base64：``invalid character `<c>` ``（包括与文本开头所用字母表不同的另一套字母表的字符）、`invalid byte 0x<hh>`、`misplaced padding`、`truncated input` 或 `nonzero trailing bits` |
| ``tern.secrets.get: bad name `<name>` …``, ``tern.secrets.set: bad name `<name>` …`` | `tern.secrets.get`, `set`（可等待调用失败） | 名字不匹配 `[a-z0-9][a-z0-9._-]{0,63}` |
| `tern.secrets.set: the value is <n> bytes, more than 65536` | `tern.secrets.set`（可等待调用失败） | 值超过 64 KiB |
| `tern.secrets.get: <store error>`, `tern.secrets.set: <store error>` | `tern.secrets.get`, `set`（可等待调用失败） | 系统钥匙串不可用或被锁定，且用户拒绝解锁 |
| `tern.kv.set: <io error>` | `tern.kv.set` | `kv.json` 无法写入 |
| `tern.fs.<verb> <path>: <io error>` | `tern.fs.read`, `write`, `list`, `mkdir`, `remove` | 操作失败 |
| `tern.process.run: argv is empty` | `tern.process.run` | |
| `tern.process.run <program>: <io error>` | `tern.process.run` | 程序无法启动（未找到、不可执行） |
| `tern.process.run(argv, opts?, cb): bad arguments` | `tern.process.run` | `argv` 之后的参数既不是 `cb` 也不是 `opts, cb` |
| `tern.process is not available on iOS` | `tern.process.run` | iOS 禁止启动进程；用 `tern.runtime.os` 分支处理 |
| `tern.fetch(url, opts?, cb): bad arguments` | `tern.fetch` | 参数不是 `(url, cb)`、`(url, opts, cb)` 或 `(url, nil, cb)` |
| `tern.fetch <url>: not an absolute http or https URL` | `tern.fetch` | 其他协议、相对 URL，或没有主机 |
| `tern.fetch <url>: <reason>` | `tern.fetch` | URL、方法、某个头部名或头部值格式错误；`<reason>` 来自 HTTP 库（`invalid uri character`、`invalid HTTP method`、`invalid HTTP header name`、`failed to parse header value`）。网络故障从不抛出；它们到达 `result.error` |
| `tern.ui.<builder>: <argument>: <problem>` | `tern.ui.*` | 见 [Argument conversion](/notes/tern/reference/ui/#argument-conversion) |
| `tern.parse.<f>: lines…: expected …` | `tern.parse.*` | 见 [Parsers](/notes/tern/reference/ui/#parsers) |
| `cx:frame: ops must be a list` | block 的 `cx:frame` | |
| `no program runs in that pane` | window 的 `cx:run` | 该面板没有正在运行的终端 |
| ``unknown command `<id>` `` | window 的 `cx:command` | 不是内置命令 id |
| ``unknown toast level `<level>` (success, info, warning or error)`` | window 的 `cx:toast` | host 的 `cx:toast` 反而接受任何级别 |
| `cx:notify: title is missing` | window 的 `cx:notify` | `opts.title` 缺失或为空 |
| `cx:notify: only plugins post notifications` | window 的 `cx:notify`，以及来自 Carly 的 `cx:remove_notification` | Carly 自己的警报自行通知 |
| ``unknown how `<how>` `` | window 的 `cx:open`, `cx:new_block` | |
| ``unknown direction `<dir>` (right, down, left or up)`` | `cx.layout` 的方法 | |
| `tern.chrome.refresh: not from a formatter` | `tern.chrome.refresh` | 在 chrome 格式化器或某个小部件的 `render` 运行期间调用（任一半边）；请从定时器、事件、回调或命令中调用 |
| ``tern.chrome.program_icon: unknown icon `<name>` `` | `tern.chrome.program_icon` | 没有叫这个名字的 Tern 图标；见 [Icon names](/notes/tern/elements/data/#icon-names) |
| `tern.chrome.program_icon: empty program` | `tern.chrome.program_icon` | 程序名是空白 |
| ``tern.chrome.widget: bad id `<id>` (…)`` | `tern.chrome.widget` | id 不是一个后接至多 31 个小写字母、数字和 `-` 的小写字母 |
| ``tern.chrome.widget `<id>`: no name`` / `no render function` | `tern.chrome.widget` | 规格缺少 `name` 或 `render` |
| ``tern.chrome.widget `<id>`: unknown icon `<name>` `` / ``unknown style `<word>` (…)`` | `tern.chrome.widget` | 没有叫这个名字的 Tern 图标，或样式不是 `text`、`bar`、`ring` 或 `graph` |

## 无法启动的 block

| 消息 | 原因 | 修复 |
| --- | --- | --- |
| toast "Could not start the block" / `no block type <kind> on this host` | block 面板的 host 上没有定义其类型的 Ready 插件：会话守护进程（或没有守护进程时，窗口）被请求启动它。面板显示同样的 "Could not start the block" 卡片，带 Retry | 在运行该面板的 host 上安装或启用插件；检查其状态 |
| toast "Could not open the block" / `No plugin on <host> defines block type <kind>` | 某个 `tern.route.open` 或 `tern.route.link` 决策点名了一个文件所在 host（或链接面板所在 host）上没有 Ready 插件定义的类型；什么也没打开 | 在那个 host 上安装插件，或只对拥有该插件的 host（`req.host`）返回决策 |
| `no block type <kind> on this host` 打印在面板中，退出状态 1 | 重载之后，该 block 的插件或类型没有了 | 恢复插件，然后重新启动该 block |
| ``could not start block `<kind>` ``，`cx.layout:tab` 返回的第二个值（不抛出、不弹 toast） | 工作区的某个叶子点名了 host 上没有 Ready 插件定义的类型。第一个叶子：不打开任何标签页（id 为 `nil`）。后面的叶子：它和它的子树被略去，其余部分被构建并命名。多个时逗号分隔 | 在那个 host 上安装插件，或修正类型 |

block 类型住在运行面板的 host 上：远程 host 需要在那里安装插件。iOS 不运行 host 半边，所以插件 block 只在 iOS 设备连接的 host 上运行。

## 仅记录到日志的消息

这些以 warn 级别写入日志，从不弹 toast：

| 消息 | 含义 |
| --- | --- |
| `plugin spawn filter took over 50 ms; skipped` | 某插件的 `spawn` 回答来得太迟，被丢弃 |
| `plugin reopen filter took over 50 ms; skipped` | 某插件的 `reopen` 回答来得太迟，被丢弃 |
| `plugin keeps re-rendering; requests dropped` | 8 轮之后 `cx` 请求仍在排队（一个调用 `cx:render` 的 `view`） |
| `plugin hook exceeded its budget; paused` | 一次预算触发（也会弹 toast，一次），附 `paused_ms` |
| `plugin hook resumed after its pause` | 某个已触发钩子的暂停结束 |
| `plugin style sheet has errors` | `styles` 或 `tern.css` 中的 CSS 没有干净解析；有效的规则仍然生效 |
| `plugin worker didn't retire in time` | 某次重载为一个旧工作线程等了 3 秒 |
| `cannot create the plugin data directory` | `<state>/plugin-data/<id>` 无法创建；`tern.kv` 写入将失败 |
| `cannot hand a process result to Lua` | 某个已结束进程的输出无法变成 Lua 表 |

## 命令行

`tern plugin` 以 `tern plugin: <message>` 在标准错误上打印错误。用法错误以 2 退出并打印用法；其余以 1 退出，守护进程超时未应答时为 124。

| 消息 | 动词 | 原因 |
| --- | --- | --- |
| `plugin takes other arguments` | 任意 | 缺少动词、动词未知，或词数不对 |
| `unknown flag --<name>` | 任意 | |
| `--window takes a value` | 任意 | |
| `no daemon running` | `reload` | 启动 Tern，或改用 `list` |
| `the session daemon did not answer` | `reload` | 60 秒后以 124 退出；某个 host 入口可能加载很慢 |
| `no config directory for plugins` | `dir`, `install`, `remove`, `link`, `unlink` | 机器没有配置目录 |
| `<id> is already installed (<dir>); --force replaces it` | `install` | |
| `<id> is linked (<dir>); use unlink first` | `install` | 无论有没有 `--force` |
| `<id> is already installed (<dir>)` | `link` | 一个已安装的拷贝占用了该 id |
| `<id> is linked; use unlink` | `remove` | |
| `<id> is installed, not linked; use remove` | `unlink` | |
| `no plugin <id> in <dir>` | `remove`, `unlink` | |
| `no plugin id <id>` | `remove`, `unlink` | 为空、以 `.` 开头，或含路径分隔符 |
| `no directory <path>: <io error>`, `<path> is not a directory` | `install`, `link` | |
| `<dir> is not a plugin: <why>` | `install`, `link` | `no plugin.toml` 或加载器报告的任何[文件夹问题](#plugins-folder-problems)（`missing entry <path>`、`cannot read style <path>: <io error>` 等） |
| `<dir> is not UTF-8` | `link` | |
| `installing from git needs git` | `install` | |
| `git clone <url> failed: <git's message>` | `install` | |

成功的一次变更之后，输出上（`--json` 时在标准错误）可能跟着这些，且不改变退出码：`no daemon running; changes apply at next start`、`the daemon did not reload its plugins: <error>`，以及 Failed 插件和问题的 `list` 行。参见 [Command Line](/notes/tern/reference/cli/)。

## 相关页面

- [Debugging](/notes/tern/guides/debugging/)：如何读日志、如何复现失败。
- [Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/#failures-and-toasts)。
- [Limits](/notes/tern/reference/limits/)。
