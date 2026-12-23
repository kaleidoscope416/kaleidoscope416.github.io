---
title: "目录变量"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/examples/dirvars"
published: true
---

`dirvars` 为每个新 shell 提供其所在目录与主目录之间各 `.tern-env` 文件的
变量，前提是每个文件的精确内容都得到明确批准。与 `direnv` 一样，它不会
自动信任由 checkout 控制的任意环境文件。它是宿主 `spawn` 过滤器的示例：
守护进程 spawn 路径上的一个同步钩子，有硬性时间限制，且它所见到的环境
比你想象的要少。

## 它演示了什么

| 接口 | 用途 |
| --- | --- |
| `tern.on("spawn", fn(spec) -> spec?)` | 在 shell 启动之前为它添加变量 |
| `tern.on("cwd")`、`EffectCx:toast` | 告诉一个正在运行的 shell：它当前所在目录的文件发生了变化 |
| `tern.on("pane_exited")` | 忘记一个面板的基线 |
| `tern.fs.exists`、`tern.fs.read(path, max_bytes)` | 向上遍历目录树，并安全地限定普通文件的读取 |
| `tern.block.define`、`tern.kv` | 在宿主上审阅并批准文件的精确内容 |
| `tern.getenv` | 守护进程自己的环境，作为 `${NAME}` 的回退 |
| `tern.log.warn` | 报告格式错误的行而不打断任何人 |
| `require("./envfile")` | 与钩子代码分开存放的解析器模块 |

这个插件只有宿主半部分：清单没有命名 window 入口。

## 安装

```sh
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/dirvars
```

在修改它的过程中，改为克隆 SDK 并链接该文件夹，这样 Tern 会在每次保存时
重新加载它：

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/stencil-hq/tern
git -C tern sparse-checkout set sdk
tern plugin link tern/sdk/plugins/examples/dirvars
```

把 `sample.tern-env` 复制到一个项目里作为 `.tern-env`。在该项目中从块
面板打开 **Directory Variables**，审阅完整的转义内容，并对每个文件点击
**Approve these exact bytes**。只有这样之后才打开一个新的 shell 面板并
运行 `echo $TERN_DIRVARS`。可选的块参数用于选择一个绝对的项目目录。

### 批准是针对内容的

每次 spawn 都会用原生的 64 KiB 上限重新读取每个文件，然后把它的字节与
该路径在插件现有 KV 中已批准的字节进行比较。未知、已变化、不可读和非
普通文件的内容默认被拒绝。即使只是注释的变化也会使批准失效；观察到变化
就会移除已存储的批准。块会显示每一个字节（非 ASCII/控制字节被转义），
没有截断的预览。点击批准会重新读取文件并拒绝显示之后发生的变化；它无法
批准没有见过的内容。**Refresh files** 审阅编辑，**Revoke approval**
拒绝未来的导入。批准为每个路径最多存储 64 KiB，位于守护进程所在的机器
上；清单列出的宿主块也会出现在远程宿主的面板中。

要审阅整个文件，而不只是熟悉的变量名：像 `ZDOTDIR` 这样的变量可以让
shell 执行 checkout 控制的启动代码。信任这个已安装的插件不等于信任每个
项目。没有任何变量拒绝清单可以替代这个明确的批准步骤。

## 文件格式

```sh
# A sample .tern-env: copy it to a project as `.tern-env`.
# Review and explicitly approve its bytes in the Directory Variables block.
# One KEY=VALUE per line; lines starting with # are comments.

# Bare values end at a ` #` comment and expand ${NAME}.
APP_ENV=development   # read by the app's config loader
DATABASE_URL=postgres://localhost:5432/${APP_ENV}

# Double quotes keep spaces and # and understand \n \t \" \\ \$.
GREETING="hello # not a comment"
PRICE="costs \${5}"

# Single quotes are literal: nothing expands.
PATTERN='${not expanded}'

# `export` is accepted, so the file also works with `source`.
export RUST_LOG=info

# A name no file set falls back to the daemon's own environment (${HOME});
# an undefined name expands to nothing.
TOOLS=${HOME}/src/app/bin

# PATH is accepted, but ${PATH} is the daemon's, and a login shell's
# profile runs after the filter and rebuilds PATH (on macOS, path_helper
# puts the system's entries first). Prefer project variables like TOOLS
# and prepend them in your shell's rc file when the order matters.
PATH=${TOOLS}:${PATH}
```

| 形式 | 含义 |
| --- | --- |
| `KEY=VALUE` | `KEY` 匹配 `[A-Za-z_][A-Za-z0-9_]*`；`=` 两边允许空白 |
| `# …` | 注释行；在裸值中，` #`（一个空白后跟 `#`）开始一段注释 |
| `export KEY=VALUE` | 与不带 `export` 相同，因此该文件也能配合 `source` 使用 |
| 裸值 | 在 ` #` 注释处结束；展开 `${NAME}` |
| `"double"` | 保留空格和 `#`；理解 `\n \t \" \\ \$`；展开 `${NAME}` |
| `'single'` | 字面量：不转义，不展开 |

不带花括号的 `$NAME` 保持原样：只有 `${NAME}` 会展开。无法解析的行会被
跳过，并连同其文件和行号一起记入日志。

## 设计

### 过滤器看到了什么

守护进程在即将启动的每个 shell 面板上，按插件 id 顺序运行每个插件的
`spawn` 过滤器。`SpawnSpec` 持有 `program`、`args`、`cwd`（总是有值）
和 `env`，而 `env` 只是守护进程自己在面板基础环境之上设置的内容：

| 在 `spec.env` 中 | 不在 `spec.env` 中 |
| --- | --- |
| `TERN_PANE`、`TERN_IDENTITY`、`TERN_PANE_SOCKET`、`TERN_WINDOW_KEY`、`TERN_WINDOW_SOCKET`、`TERN_EXE`、`TERN_LENSES`、`TERN_COMPLETE`、`TERN_BLOB_DIR` | `HOME`、`PATH`、`USER`、`SHELL`、来自你 profile 的任何东西 |

本地面板从一次全新登录的环境出发（你的账户的 `HOME`、`USER`、`SHELL`，
以及登录 shell 构建的一个 `PATH`；Windows 上则是面板启动时的系统和用户
变量），而不是从守护进程的环境出发，守护进程把 `spec.env` 叠加在其上。
所以 `dirvars` 可以添加和覆盖变量，但读不到面板的基础环境。当 `${NAME}`
指向没有文件设置且 `spec.env` 中也没有的名字时，它回退到
`tern.getenv(NAME)`：守护进程进程的环境。`${HOME}` 两种情况下相同；
`${PATH}` 是守护进程的 `PATH`，可能与 shell 的不同。

过滤器把变量直接加到 `spec.env` 并返回 `spec`；返回 `nil`（没有文件适用）
则让 spec 原样通过。以 `TERN_` 开头的键会被跳过并给出警告，因为守护进程
自己的变量是面板与 Tern 通信的途径。

### 越近的文件越优先

`chain(cwd)` 从面板的目录向上走到 `$HOME`（Windows 上是 `USERPROFILE`），
对于主目录之外的目录则走到文件系统根，并收集每个存在的 `.tern-env`，
最远的在前。只有已批准的内容才适用。`apply` 然后按该顺序设置这些文件的
键，所以 `~/src/webapp/api/.tern-env` 中的一个键会替换
`~/src/webapp/.tern-env` 中的同名键。展开发生在应用时，所以较近的文件
能看到较远的文件设置了什么：

```sh
# ~/src/webapp/.tern-env
APP_ENV=development

# ~/src/webapp/api/.tern-env
APP_ENV=test
DATABASE_URL=postgres://localhost:5432/app_${APP_ENV}   # app_test
```

`TERN_DIRVARS` 列出适用的文件，最远的在前，用 `:` 连接，因此 shell 提示符
或脚本可以显示它的变量来自哪里。

### 保持 50 ms 以内

守护进程为每个插件的过滤器最多等待 50 ms，从它把 spec 交给插件那一刻算起。
运行超过这个时间的过滤器在这一次 spawn 中被跳过（日志说
`plugin spawn filter took over 50 ms; skipped`），shell 就在没有这些变量的
情况下启动。等待包括任何排队：一个宿主 worker 一次只处理一条消息，所以
同一个插件里慢速的钩子或块渲染会拖慢过滤器。批准块只读取和渲染有上限的
文件；它和过滤器共享那个队列。

每次 spawn 的工作量是每个祖先目录一次 `exists`（通常四到八个）加上每个
找到的文件一次 `read`。`tern.fs` 没有 `stat`，所以插件无法询问文件自上次
spawn 以来是否变化。它改为按内容缓存：

| 缓存键 | 每次 spawn 的成本 | 失效情况 |
| --- | --- | --- |
| 只有路径 | 无读取 | 编辑过的文件只在插件重载后生效 |
| 路径加存活时间 | TTL 内无读取 | 编辑要等 TTL 过去 |
| 路径加内容（本插件） | 读取每个文件，只解析变化过的 | 无 |

当操作系统已把它们缓存时，读取几个小文件是微秒级的；值得跳过的是解析，
而把文本与缓存的副本比较即可跳过它。超过 64 KiB 的文件被拒绝，这同时
限定了缓冲读取和解析的开销。该上限在原生 IO 中于分配/读取超大内容之前
强制执行，而不是在创建 Lua 字符串之后。只接受普通、非符号链接的文件：
FIFO、设备、目录以及竞态出现的非普通目标在 Unix 和 Windows 上都会被拒绝。
单字节探测可以检测超出上限的增长。缓慢的普通文件（例如在网络文件系统上）
仍可能超出过滤器的时间限制；这个上限不是截止期限。

### 正在运行的 shell

进程的环境在它启动时就固定了：任何插件都无法改变一个已在运行的 shell 的
变量。`dirvars` 改为把这一点说出来。在 spawn 时它按 `TERN_PANE` 记住哪些
文件适用及其内容。在每个 `cwd` 事件上，它计算在新目录中适用的文件，并保留
shell 启动时没有的、或自那之后内容已变化的那些。如果还有剩余，它对该面板、
目录和文件集合 toast 一次：

> ~/src/webapp/.tern-env applies here
> This shell didn't load it; new panes pick it up.

离开一个项目不会报告：toast 关注的是你缺少的变量，而不是你仍拥有的那些。
`pane_exited` 丢弃该面板的记录。

## 限制

- **仅限新 shell。** 在插件加载之前（或插件重载之前）启动的 shell 没有
  记录的基线，所以它们既得不到变量也得不到 toast。
- **启动文件在过滤器之后运行。** shell 的 profile 和 rc 文件可以覆盖任何
  变量，登录 shell 会重建 `PATH`（macOS 上 `path_helper` 把系统的条目放在
  最前面）。顺序重要时，在 rc 文件里前置 `PATH`。
- **守护进程所在的机器。** 文件在守护进程运行处读取；远程宿主需要在
  那里安装插件。
- **仅限 shell。** 插件块不经过 `spawn` 过滤器。
- **无法取消设置。** 文件可以把变量设为空字符串，但不能移除它。

## 代码

`plugin.toml`：

```toml
schema = 1
id = "dirvars"
name = "Directory Variables"
version = "0.1.0"
description = "New shells get explicitly approved .tern-env variables above their directory."
icon = "key"
host = "host.luau"

[[blocks]]
id = "approve"
title = "Directory Variables"
palette = true
```

`envfile.luau`：

```lua
--!strict
-- Reads `.tern-env` files: one `KEY=VALUE` per line, `#` comments, an
-- optional `export ` prefix, and values that are bare, 'single-quoted'
-- (literal) or "double-quoted" (escapes `\n \t \" \\ \$`). Bare and
-- double-quoted values expand `${NAME}`; single-quoted ones never do.
--
-- Parsing keeps a value as parts (literal text and variable names), so
-- expanding it later, against whatever came before, is a concatenation.

local envfile = {}

-- Literal `text`, or the name (`var`) of a variable to substitute.
export type Part = { text: string?, var: string? }

export type Entry = {
	key: string,
	parts: { Part },
	line: number,
}

local ESCAPES: { [string]: string } = { n = "\n", t = "\t", ['"'] = '"', ["\\"] = "\\", ["$"] = "$" }

-- Appends `text` to `parts`, splitting out `${NAME}` references.
local function expanding(parts: { Part }, text: string)
	local at = 1
	while true do
		local from, to, name = string.find(text, "%${([%a_][%w_]*)}", at)
		if from == nil then
			break
		end
		if from > at then
			table.insert(parts, { text = string.sub(text, at, from - 1) })
		end
		table.insert(parts, { var = name :: string })
		at = (to :: number) + 1
	end
	if at <= #text then
		table.insert(parts, { text = string.sub(text, at) })
	end
end

-- The parts of a double-quoted value starting after its opening quote, and
-- what follows the closing quote; nil when the quote never closes.
local function quoted(value: string): ({ Part }?, string)
	local parts: { Part } = {}
	local run = {} -- characters since the last escape, still to be expanded
	local i = 1
	while i <= #value do
		local c = string.sub(value, i, i)
		if c == '"' then
			expanding(parts, table.concat(run))
			return parts, string.sub(value, i + 1)
		elseif c == "\\" and i < #value then
			local escaped = ESCAPES[string.sub(value, i + 1, i + 1)]
			if escaped then
				expanding(parts, table.concat(run))
				table.clear(run)
				-- An escaped character is literal: `\$` never starts `${`.
				table.insert(parts, { text = escaped })
				i += 2
				continue
			end
		end
		table.insert(run, c)
		i += 1
	end
	return nil, ""
end

-- Whether what follows a closing quote is only blanks and a comment.
local function trailing_ok(rest: string): boolean
	return string.match(rest, "^%s*$") ~= nil or string.match(rest, "^%s+#") ~= nil
end

-- The entries of `text` in file order, and a message for each line that
-- doesn't read (`"line 4: …"`); those lines are skipped.
function envfile.parse(text: string): ({ Entry }, { string })
	local entries: { Entry } = {}
	local problems: { string } = {}
	local number = 0
	for raw in string.gmatch(text .. "\n", "([^\n]*)\n") do
		number += 1
		local line = string.match(raw, "^%s*(.-)%s*$") :: string
		line = string.gsub(line, "^export%s+", "")
		if line == "" or string.sub(line, 1, 1) == "#" then
			continue
		end
		local key, value = string.match(line, "^([%a_][%w_]*)%s*=%s*(.*)$")
		if key == nil or value == nil then
			table.insert(problems, string.format("line %d: expected KEY=VALUE", number))
			continue
		end
		local parts: { Part } = {}
		local first = string.sub(value, 1, 1)
		if first == "'" then
			local body, rest = string.match(value, "^'([^']*)'(.*)$")
			if body == nil or not trailing_ok(rest :: string) then
				table.insert(problems, string.format("line %d: unterminated single quote", number))
				continue
			end
			table.insert(parts, { text = body })
		elseif first == '"' then
			local got, rest = quoted(string.sub(value, 2))
			if got == nil or not trailing_ok(rest) then
				table.insert(problems, string.format("line %d: unterminated double quote", number))
				continue
			end
			parts = got
		else
			-- A bare value ends at a ` #` comment.
			local bare = string.gsub(value, "%s+#.*$", "")
			expanding(parts, bare)
		end
		table.insert(entries, { key = key, parts = parts, line = number })
	end
	return entries, problems
end

-- `parts` with each variable replaced by `lookup(name)` (empty when nil).
function envfile.expand(parts: { Part }, lookup: (string) -> string?): string
	local out = table.create(#parts)
	for _, part in parts do
		if part.var then
			table.insert(out, lookup(part.var) or "")
		else
			table.insert(out, part.text or "")
		end
	end
	return table.concat(out)
end

return envfile
```

`host.luau`：

```lua
--!strict
-- dirvars, host half: a `spawn` filter that gives each new shell the
-- variables of the `.tern-env` files between its directory and the home
-- directory, but only after the user approves each file's exact contents
-- in the Directory Variables block. A `cwd` hook reports approved changes.

local envfile = require("./envfile")

local FILE = ".tern-env"
-- Larger files are skipped: an env file this big is a mistake.
local MAX_BYTES = 64 * 1024
local function normalize(path: string): string
	local clean = string.gsub(string.gsub(path, "\\", "/"), "/+$", "")
	if clean == "" then
		return "/"
	end
	return if string.match(clean, "^%a:$") then clean .. "/" else clean
end

local home = tern.getenv("HOME") or tern.getenv("USERPROFILE")
local HOME = if home then normalize(home) else nil
local ui = tern.ui
local APPROVAL = "approved:"

-- A file read this far, with what it parsed to. `text` is the cache key:
-- `tern.fs` has no mtime, so every lookup reads the file and parsing runs
-- only when its content changed.
type Parsed = {
	text: string,
	entries: { envfile.Entry },
}

-- The files that applied, farthest first, and their contents.
type Applied = {
	paths: { string },
	texts: { [string]: string },
}

local parsed: { [string]: Parsed } = {}
local invalidated: { [string]: boolean } = {}
-- What each pane started with, by pane id (from the spec's `TERN_PANE`).
local started: { [number]: Applied } = {}
-- Directories each pane was already told about.
local told: { [number]: { [string]: boolean } } = {}

local function parent(dir: string): string?
	if dir == "/" or string.match(dir, "^%a:/$") or string.match(dir, "^//[^/]+/[^/]+$") then
		return nil
	end
	local up = string.match(dir, "^(.*)/[^/]*$")
	return if up == nil or up == "" then "/" else normalize(up)
end

local function join(dir: string, name: string): string
	return if string.sub(dir, -1) == "/" then dir .. name else dir .. "/" .. name
end

local function tilde(path: string): string
	if HOME and string.sub(path, 1, #HOME + 1) == HOME .. "/" then
		return "~" .. string.sub(path, #HOME + 1)
	end
	return path
end

-- The `.tern-env` paths from `cwd` up to the home directory (or the root,
-- for a directory outside home), farthest first.
local function chain(cwd: string): { string }
	local found: { string } = {}
	local dir: string? = normalize(cwd)
	while dir do
		local path = join(dir, FILE)
		if tern.fs.exists(path) then
			table.insert(found, 1, path)
		end
		if dir == HOME then
			break
		end
		dir = parent(dir)
	end
	return found
end

-- The entries of `path`, parsing only when its content changed; nil when it
-- can't be read (gone since `exists`, a directory, no permission) or is too
-- large.
local function load(path: string): Parsed?
	local ok, text = pcall(tern.fs.read, path, MAX_BYTES)
	if not ok then
		return nil
	end
	local hit = parsed[path]
	if hit and hit.text == text then
		return hit
	end
	local entries, problems = envfile.parse(text)
	for _, problem in problems do
		tern.log.warn(string.format("%s %s", path, problem))
	end
	local fresh = { text = text, entries = entries }
	parsed[path] = fresh
	return fresh
end

-- Persist the bounded bytes, not a path-only trust flag. KV failures deny.
-- Forget approval as soon as different or unreadable content is observed.
local function approved(path: string, file: Parsed?): boolean
	local ok, text = pcall(tern.kv.get, APPROVAL .. path)
	if not ok then
		invalidated[path] = true
		return false
	end
	if not invalidated[path] and file and type(text) == "string" and #text <= MAX_BYTES and text == file.text then
		return true
	end
	if text ~= nil then
		invalidated[path] = true
		pcall(tern.kv.set, APPROVAL .. path, nil)
	end
	return false
end

-- The files that apply in `cwd` and their contents.
local function applied(cwd: string): Applied
	local result: Applied = { paths = {}, texts = {} }
	for _, path in chain(cwd) do
		local file = load(path)
		local allowed = approved(path, file)
		if file and allowed then
			table.insert(result.paths, path)
			result.texts[path] = file.text
		end
	end
	return result
end

-- Applies `files` over `env` in place, farthest first, so nearer files win.
-- `${NAME}` sees the keys set so far, then `env`, then the daemon's own
-- environment (`HOME`, `PATH`, …).
local function apply(files: Applied, env: { [string]: string })
	for _, path in files.paths do
		for _, entry in parsed[path].entries do
			if string.sub(entry.key, 1, 5) == "TERN_" then
				-- The daemon's own variables (TERN_PANE, …) aren't ours to change.
				tern.log.warn(string.format("%s line %d: %s is reserved; skipped", path, entry.line, entry.key))
				continue
			end
			env[entry.key] = envfile.expand(entry.parts, function(name: string): string?
				return env[name] or tern.getenv(name)
			end)
		end
	end
	env.TERN_DIRVARS = table.concat(files.paths, ":")
end

tern.on("spawn", function(spec: SpawnSpec): SpawnSpec?
	if spec.cwd == nil then
		return nil
	end
	local files = applied(spec.cwd)
	local pane = tonumber(spec.env.TERN_PANE)
	if pane then
		started[pane] = files
	end
	if #files.paths == 0 then
		return nil
	end
	apply(files, spec.env)
	return spec
end)

-- Files that apply in `now` but that `before` didn't have or had with other
-- content.
local function news(before: Applied, now: Applied): { string }
	local out = {}
	for _, path in now.paths do
		if before.texts[path] ~= now.texts[path] then
			table.insert(out, path)
		end
	end
	return out
end

tern.on("cwd", function(ev: CwdEvent, cx: EffectCx)
	local before = started[ev.pane]
	if before == nil then
		return -- started before this plugin loaded: unknown baseline
	end
	local changed = news(before, applied(ev.path))
	if #changed == 0 then
		return
	end
	local seen = told[ev.pane] or {}
	told[ev.pane] = seen
	local key = ev.path .. "\0" .. table.concat(changed, "\0")
	if seen[key] then
		return
	end
	seen[key] = true
	if #changed == 1 then
		cx:toast("info", tilde(changed[1]) .. " applies here", "This shell didn't load it; new panes pick it up.")
	else
		local text = string.format("%d .tern-env files apply here", #changed)
		cx:toast("info", text, "This shell didn't load them; new panes pick them up.")
	end
end)

tern.on("pane_exited", function(ev: PaneExitedEvent, _cx: EffectCx)
	started[ev.pane] = nil
	told[ev.pane] = nil
end)

-- An approval always refers to the bytes last displayed, never a fresh
-- unseen file. Re-read at click time to reject edits while the block is open.
type Review = { path: string, text: string, token: string }
type State = { cwd: string?, review: { Review } }

local function button(label: string, action: string): Node
	local node = ui.badge(label, "accent")
	local props: { [string]: any } = node.p or {}
	props.actions = { click = action }
	node.p = props
	return node
end

tern.block.define("approve", {
	init = function(cx: BlockCx, args: { string }, _saved: unknown): State
		return { cwd = args[1] or cx.cwd, review = {} }
	end,
	title = function(_state: State): string?
		return "Directory Variables"
	end,
	view = function(state: State, _cx: BlockCx): BlockView
		state.review = {}
		local parts: { Node } = {
			ui.text("Review every byte before approving. These variables can execute shell startup code. Approval is for this path and exact content only."),
		}
		if state.cwd == nil or state.cwd == "" then
			table.insert(parts, ui.text("No working directory. Open this block from a project pane, or pass an absolute directory as its argument."))
		else
			for _, path in chain(state.cwd) do
				local file = load(path)
				local allowed = approved(path, file)
				table.insert(parts, ui.text(path))
				if file then
					local token = tern.json.encode({ path = path, text = file.text })
					table.insert(state.review, { path = path, text = file.text, token = token })
					-- Quote each line so controls and escape sequences cannot hide bytes.
					-- Include comments and malformed lines too; no truncated preview.
					local lines: { Node } = {}
					for line in string.gmatch(file.text .. "\n", "(.-)\n") do
						local quoted = string.format("%q", line)
						quoted = string.gsub(quoted, "[^ -~]", function(byte: string): string
							return string.format("\\x%02X", string.byte(byte))
						end)
						table.insert(lines, ui.text(quoted))
					end
					table.insert(parts, ui.lines(lines))
					table.insert(parts, button(
						if allowed then "Revoke approval" else "Approve these exact bytes",
						(if allowed then "revoke=" else "approve=") .. token
					))
				else
					table.insert(parts, ui.text("Rejected: unreadable, nonregular, symlink, or larger than 64 KiB."))
				end
			end
			if #state.review == 0 then
				table.insert(parts, ui.text("No readable .tern-env files here. Nothing will be imported."))
			end
		end
		return {
			main = ui.col(parts),
			dock = ui.row({ button("Refresh files", "refresh") }),
		}
	end,
	event = function(state: State, ev: UiEvent, cx: BlockCx)
		if ev.ev ~= "action" then
			return
		end
		if ev.act == "refresh" then
			cx:render()
			return
		end
		-- A delayed click carries the bytes that its own frame displayed,
		-- even if another render or block restart has replaced state.review.
		local review: Review? = nil
		for _, candidate in state.review do
			if candidate.token == ev.value then
				review = candidate
				break
			end
		end
		if review == nil then
			return
		end
		if ev.act == "revoke" then
			invalidated[review.path] = true
			tern.kv.set(APPROVAL .. review.path, nil)
		elseif ev.act == "approve" then
			local current = load(review.path)
			if current == nil or current.text ~= review.text then
				approved(review.path, current)
				cx:toast("error", "File changed; not approved", "Refresh and review the new contents.")
			else
				tern.kv.set(APPROVAL .. review.path, review.text)
				invalidated[review.path] = nil
				cx:toast("info", "Exact contents approved", "Only new shells load these variables.")
			end
		end
		cx:render()
	end,
})
```
