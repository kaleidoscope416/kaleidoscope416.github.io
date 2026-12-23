---
title: "Window API"
pubDate: 2026-12-22
lang: 'en'
published: true
---

The window context runs `window.luau` in every Tern window on the machine,
each window with its own VM per plugin, on that window's UI thread. It owns
palette commands, key binds, overrides of built-in commands, routing of file
opens and link clicks, chrome formatters, global CSS, window events and
layout scripting. Because it shares the UI thread, its budgets are short:
50 ms per call (including running the entry at load), 4 ms for chrome
formatters and `available` checks. See
[Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/).

The web client runs no Lua, so window halves don't exist there. iOS runs
them interpreted.

## Carly's Lua tool

On desktop Carly uses a separate, conversation-local Luau VM with the same
window `cx`. `lua` calls retain globals until `/new` or daily rollover;
plugin reloads do not reset them. Window registration APIs and `tern.secrets`
are absent; `loadstring` and ordinary environment/filesystem/process/network/
window APIs are available.
Use `help("cx.session")` or `help("tern.process")` to discover shared declarations.

```lua
local pane = cx.session:focused()
cx:run(pane, "pwd\r")
return await(cx.session:settle(pane, 30000))
```

`cx.session:settle(pane, ms?) -> Awaitable<string>` waits for shell completion
(OSC 133) or its deadline and returns the last output lines. It defaults to
30000 ms, capped at 120000; closing the pane fails it. Plugins consume the
same awaitable with `:next(function(text, err, cx) … end)`, which gets a fresh
context. Carly uses `await` or `await_all({a, b})`. Her `cx` and its session,
layout, canvas and browser objects remain valid across preemption and awaits;
stored references resolve against the current live call. Using them outside a
live call raises an error. Plugin contexts still expire when their handler returns.

Prints and returned values become Carly's tool answer; `_` and `_out` retain
the full first return and print text. `see(path)` adds the image at `path`
(absolute or `~/`; a PNG, JPEG, GIF or WebP by its bytes, at most 5 MiB) to that
answer for the model to look at, with an `[image N: path]` line; at most 8 per
call, and anything else raises `see: <path>: <why>`. Saved workspace `snippets/*.luau`
modules are loaded explicitly with `require("name")`, never automatically.
Headless `carly lua "<code>"` stores the raw answer in `state.carly.last_tool`;
its card displays it as a fenced code block to preserve prints and traceback
line breaks. The model-facing tool answer remains plain text.
Carly has ordinary window-plugin API capabilities: environment reads, filesystem
reads and writes, processes, network requests, typing into any specified pane and
window manipulation. Relative file paths use her VM's working directory, not a
write boundary. Argument validation, operation errors, deadlines and resource
budgets still apply. 

## Carly exports and request context

`tern.carly` is installed in desktop window plugin VMs (not host, web or iOS).
See [Extending Carly](/notes/tern/guides/carly/) for capabilities and examples.

| Registration | Contract |
| --- | --- |
| `tern.carly.export(name, {sig, doc}, fn)` | Registers/replaces a documented export; name `[a-z][a-z0-9_]{0,23}`, max 16, sig/doc each 1–1024 bytes |
| `tern.carly.context(fn)` | Replaces the request provider; `fn(cx) -> string?`, 4 ms, 400 characters per plugin and 1600 total |

Every loaded local window plugin's registered exports and context are available to
Carly by default. `help()` lists the exports and `help("plugins.<id>")` shows their
signatures and docs.

Carly invokes `await(plugins[id][name](...))`. Arguments cross through JSON values;
the function receives those positional arguments followed by a fresh ordinary
window-plugin `cx` and an `ExportCall`. It has the normal 50 ms plugin budget.
A synchronous return resolves an awaitable immediately; multiple returns become an
array. No return and no reply is an immediate error.

`ExportCall` survives in timer/process/fetch callbacks:

- `call:reply(value) -> boolean`: answer once with a JSON-safe value.
- `call:fail(message) -> boolean`: fail once.
- `return call:wait(ms?)`: wait for a callback, default 30000 ms, capped at 120000.
- `call.cancelled`: true after completion, cancellation, expiry or reload.

Late replies return false. Arguments and answers are capped at 1 MiB of encoded
JSON: a string answer (a reply or a single returned value) over the cap is cut
on a UTF-8 boundary to fit and ends with `[… N bytes cut]`, N being the bytes
left out; any other value over it fails. `call:fail` messages are capped at
16 KiB. Functions, userdata, threads, cycles and non-finite numbers fail with
the offending path. Reload fails pending calls with `plugin <id> reloaded
before answering`. Cached Carly-side export functions look up the new
implementation at call time.

Context appends a **Plugins** section and
advertises registered exports from every loaded local window plugin. Errors and
over-budget providers never block a question. Export handlers and later callbacks
have ordinary plugin API capabilities.

## Registration

Every registering member (`tern.command`, `tern.bind`, `tern.override`,
`tern.route.*`, `tern.chrome.*`, `tern.files.button`, `tern.css`, `tern.on`,
`tern.carly.export`, `tern.carly.context`) may be called while
the entry loads or later, from any handler. Registrations made during a call
take effect when the call returns: the palette rows, the keymap's plugin
layer, the Files pane's buttons and the formatters are read again, and new
sheets are installed. A
reload drops them all with the VM and runs the entry again.

Plugins are ordered by id. "Plugin order" below means that order, and within
one plugin, registration order.

## Pane and tab ids

Pane and tab ids are Lua numbers. This machine's ids are the ones `tern ls`
shows. A pane on a remote host carries a host tag that Tern packs, with the
id, below 2^53 for Lua, so the id stays exact in a double. Pass ids back
unchanged, as received from `cx.session`, payloads
and `cx.layout` results; don't compute with them or compare them across
windows.

## `tern.command`

```lua
tern.command: (def: CommandDef) -> ()

type CommandDef = {
	id: string,
	title: string,
	description: string?,
	icon: string?,
	group: string?,
	keys: { string }?,
	available: ((cx: WindowCx) -> boolean)?,
	run: (cx: WindowCx) -> (),
}
```

Adds a palette row and the action `plugin.<plugin>.<id>`, which key binds
(`tern.bind`, `settings.json` `keybinds`) and status segments can name.

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | ASCII letters, digits, `_` and `-`; not `bind` |
| `title` | yes | Label in the palette and Settings › Keyboard |
| `description` | no | Hint under the command in Settings › Keyboard |
| `icon` | no | A Tern icon name; unknown or absent shows `puzzle` |
| `group` | no | Group in the palette and Settings › Keyboard (default: the plugin's localized `name`) |
| `keys` | no | Default chords, each bound to the action as `tern.bind` would (`"cmd+shift+h"`, sequences `"ctrl+a>c"`) |
| `available` | no | Called each time the palette lists rows; a falsy result hides the row. 4 ms budget, hook `available plugin.<plugin>.<id>`; an error hides the row |
| `run` | yes | Runs the command, hook `command <id>`, 50 ms |

Raises ``tern.command: bad id `<id>` (letters, digits, `_` and `-`; not
`bind`)``, and a conversion error when `title` is not a string or `run` is
not a function.

Registering an `id` again replaces the row and its default `keys`: pass the
keys again when re-registering, for example to update a label on a locale
change.

```lua
tern.command({
	id = "scratch",
	title = "Open scratch file",
	icon = "file",
	keys = { "cmd+alt+j" },
	run = function(cx)
		cx:open(tern.plugin.data .. "/scratch.md", "beside")
	end,
})
```

## `tern.bind`

```lua
tern.bind: (chord: string, action: string | ((cx: WindowCx) -> ())) -> ()
```

| Parameter | Type | Meaning |
| --- | --- | --- |
| `chord` | `string` | Keys as `settings.json` `keybinds` spells them: `+`-joined modifiers (`ctrl`, `alt`/`opt`, `shift`, `cmd`/`super`) and a key, sequences `>`-joined |
| `action` | `string` or function | An action name ([Built-in Actions](/notes/tern/reference/actions/)), or a function |

A function gets the action name `plugin.<plugin>.bind.<n>`, where `n` counts
this plugin's function binds from 0 in registration order; it runs with a
fresh `cx` as hook `bind <n>`.

Raises `tern.bind: the action is a name or a function`. Nothing else is
checked at the call: the keymap reads the bind when it is rebuilt, and leaves
it out, logging `plugin bind left out`, when the chord or the action name
doesn't parse, or when Tern's defaults or the keyboard preset already bind
the chord, a sequence it starts, or a sequence that starts with it. A user's
`keybinds` entry for the same keys replaces the plugin's.

Keymap layers, lowest first: Tern's defaults and the keyboard preset, the
plugins' binds, the user's `keybinds`. See
[Commands, Keys, and Overrides](/notes/tern/guides/commands/#keymap-layering).

```lua
tern.bind("ctrl+alt+shift+h", "plugin.hello.say_hi")
tern.bind("ctrl+alt+shift+t", function(cx)
	local pane = cx.session:focused()
	if pane then
		cx:run(pane, "cargo test\r")
	end
end)
```

## `tern.override`

```lua
tern.override: (command_id: string, fn: (cx: WindowCx) -> boolean?) -> ()
```

Runs `fn` before built-in command `command_id` each time it runs, from the
palette, a key, a menu, or another part of Tern. Overrides run in plugin
order; the first that returns a truthy value stops the rest and skips the
built-in. A handler that raises counts as `false`. Hook name
`override <command_id>`.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `command_id` | `string` | A built-in command id ([Built-in Actions](/notes/tern/reference/actions/#commands)) |
| `fn` | function | Returns `true` to replace the built-in |

Raises ``tern.override: unknown command `<id>` ``. Only palette commands can
be overridden; other action names (`palette`, `goto_tab:N`, `edit.*`, …) are
not commands.

While any plugin handler runs, the window's plugins are out of reach: a
built-in reached from a handler (`cx:command`, `cx:open`, `cx.layout:new_tab`)
runs Tern's own behavior with no overrides and no routes. An override can
therefore call its own command without recursing:

```lua
tern.override("new_tab", function(cx)
	cx:toast("info", "New tab")
	cx:command("new_tab")
	return true
end)
```

## `tern.route.open`

```lua
tern.route.open: (fn: (req: OpenRequest, cx: WindowCx) -> RouteDecision?) -> ()

type OpenRequest = {
	path: string,
	line: number?,
	col: number?,
	host: string,
	how: How,
	origin: Origin,
}

type How = "default" | "beside" | "below" | "split" | "tab" | "replace" | "over" | "preview" | "glimpse"
type Origin = "palette" | "files" | "drop" | "link" | "system" | "cli" | "carly"
```

Registers a handler for file opens a person asks for. Handlers run in plugin
order until one returns a decision; with none, Tern opens the file itself.
Hook name `route.open`.

| Field | Meaning |
| --- | --- |
| `path` | Absolute path; canonical (symlinks and `..` resolved) when it exists |
| `line`, `col` | Position to reveal, 1-based, when the request names one |
| `host` | Name of the host the file lives on |
| `how` | Where it would open: `default`, `beside`, `below`, `split`, `tab`, `replace` (in place of the focused block), `over` (in the focused pane's slot until it closes), `preview`, `glimpse` (over the whole tab until a click outside it; a click on a file in the Files pane asks for it) |
| `origin` | What asked: `palette`, `files` (the Files pane), `drop`, `link` (a file link in a pane or file block), `system` (Finder's Open With, the Dock), `cli` (`tern open`), `carly` (Carly's window context) |

`tern open` in a daemon pane is relayed to a window that takes opens, where
this route runs. Opens Tern makes on its own (restoring state, git and board
views, Files previews) don't route.

```lua
tern.route.open(function(req, _cx)
	if req.path:sub(-5) == ".json" and req.how ~= "replace" then
		return { block = "jsonx.viewer", args = { req.path } }
	end
	return nil
end)
```

## `tern.route.link`

```lua
tern.route.link: (fn: (link: LinkRequest, cx: WindowCx) -> RouteDecision?) -> ()

type LinkRequest = {
	url: string,
	pane: number?,
	mods: { cmd: boolean, alt: boolean, shift: boolean, ctrl: boolean },
}
```

Registers a handler for link clicks in panes, the link menu's "Open link"
items, opens requested by host plugins and surfaces, and URLs the system
hands Tern. It runs before any built-in handling, so it can claim custom
schemes and paths that don't exist. Hook name `route.link`.

| Field | Meaning |
| --- | --- |
| `url` | The link as clicked (`https://…`, `file://…`, a path, a custom scheme) |
| `pane` | The pane the link is in; `nil` when there is none (the declaration says `number`) |
| `mods` | Modifiers held: `cmd` (⌘, Super on PCs), `alt`, `shift`, `ctrl` |

```lua
tern.route.link(function(link, cx)
	local ticket = link.url:match("^jira://(%u+%-%d+)$")
	if ticket then
		cx:open("https://example.atlassian.net/browse/" .. ticket)
		return { handled = true }
	end
	return nil
end)
```

## Route decisions

```lua
type RouteDecision = {
	block: string?,
	args: { string }?,
	url: string?,
	path: string?,
	how: How?,
	handled: boolean?,
}
```

A handler returns `nil` to pass, or a table. The first field present, in the
order below, decides; the others are ignored.

| Decision | From `route.open` | From `route.link` |
| --- | --- | --- |
| `nil` | Next handler, then the built-in open | Next handler, then the built-in handling |
| `{ block = "<plugin>.<id>", args = {…} }` | Opens that plugin block with `args` on the file's host (`req.host`), in the file's directory, placed by the request's `how` | Opens the block on the clicked pane's host, in the pane's directory, beside the pane when ⌥ was held |
| `{ url = "…" }` | Treats the URL as a clicked link: link routes see it once, then the built-in handling | The built-in link handling of that URL (routes don't run again) |
| `{ path = "…", how = … }` | Replaces the path (and the placement, when `how` is set), then the built-in open | Opens the path in a file block on the pane's host, placed by `how` (default: beside with ⌥, else default) |
| `{ handled = true }` | Nothing else runs; `tern open` succeeds without a block for that file | Nothing else runs |

A route whose `block` names a kind no Ready plugin on that host defines
opens nothing and toasts an error: "Could not open the block", with `No
plugin on <host> defines block type <kind>` beneath (also logged as `no
plugin block type for a route decision`). The decision still counts: the
built-in open doesn't run.

A bad result is reported as a failure of the route's hook and counts as
`nil`:

- `a route returns a decision table or nil`;
- ``a route decision has an unknown how `<how>` ``;
- `a route decision sets block, url, path or handled = true`.

## Chrome formatters

Pure functions over a small input table: no `cx`, 4 ms budget, hook names
`tab_title`, `window_title`, `status` and `widget <id>` (a widget's
`render`). Each plugin has one formatter of each kind and one `render` per
widget (a later call replaces it). Results are cached per distinct input
(up to 256 inputs per kind, then the cache starts over) and the cache is
cleared whenever a plugin's registrations change or a plugin calls
[`tern.chrome.refresh`](#ternchromerefresh), so otherwise a formatter runs
again only when its input changes. Failures are toasted at the window's
next poll; a formatter that runs past 4 ms pauses (5 s, longer if it keeps
tripping).

### `tern.chrome.tab_title`

```lua
tern.chrome.tab_title: (fn: (tab: TabInfo) -> string?) -> ()

type TabInfo = {
	id: number,
	name: string?,
	cwd: string?,
	program: string,
	title: string,
	panes: number,
	busy: boolean,
}
```

The tab's title from the first plugin whose formatter returns a non-empty
string; `nil` or `""` keeps Tern's.

| Field | Meaning |
| --- | --- |
| `id` | Tab id |
| `name` | The name the user gave the tab, if any |
| `cwd` | The focused pane's working directory (`""` when unknown) |
| `program` | The focused pane's program |
| `title` | The focused pane's title |
| `panes` | Number of panes in the tab |
| `busy` | Whether a command runs in any of them |

Returning anything other than a string or `nil` fails with `a title
formatter returns a string or nil`.

### `tern.chrome.window_title`

```lua
tern.chrome.window_title: (fn: (win: WindowInfo) -> string?) -> ()

type WindowInfo = { [string]: any }
```

The window's title from the first plugin whose formatter returns a non-empty
string. The runtime passes these fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `space` | `string` | The current session's name |
| `tab` | `string?` | The active tab's title |
| `pane` | `number?` | The focused pane |
| `cwd` | `string?` | The focused pane's working directory |
| `tabs` | `number` | Number of tabs in the current session |

### `tern.chrome.status`

```lua
tern.chrome.status: (fn: (pane: StatusPaneInfo) -> { StatusSegment }?) -> ()

type StatusPaneInfo = {
	pane: number,
	cwd: string?,
	program: string,
	title: string,
	busy: boolean,
}

type StatusSegment = {
	text: string,
	icon: string?,
	tone: string?,
	command: string?,
}
```

Segments for the focused pane, shown in the widget bar's **Plugin segments**
widget (`status`) when the user placed it. Every plugin's segments show, in
plugin order; `nil` adds none. The declaration types `cwd` as optional; the
window always sets it, to `""` when the directory is unknown.

`busy` is true while shell integration reports a running command and false
after it finishes or the pane's program exits. It is part of the formatter
cache key; it does not infer activity for programs without shell integration.

| Segment field | Meaning |
| --- | --- |
| `text` | Its text (required) |
| `icon` | A Tern icon name, shown before the text |
| `tone` | Sets `data-tone` (`"accent"`, `"muted"`, `"error"`, …) |
| `command` | Any action name ([Built-in Actions](/notes/tern/reference/actions/)), run on click |

Segments render as `.wg-seg[data-plugin="<id>"]` inside the `status` widget
of `#widgetbar`, with `data-tone` when set, and class `on` and
`role="button"` when clickable. A `command` that doesn't parse toasts "A status segment's
command is unknown" on click. A result that isn't a list or `nil` fails with
`a status formatter returns a list of segments or nil`.

```lua
tern.chrome.status(function(pane)
	if pane.program == "kubectl" then
		return { { text = "k8s", icon = "box", tone = "accent", command = "plugin.k8s.contexts" } }
	end
	return nil
end)
```

### `tern.chrome.widget`

```lua
tern.chrome.widget: (id: string, spec: WidgetSpec?) -> ()

type WidgetSpec = {
	name: string,
	description: string?,
	icon: string?,
	styles: { "text" | "bar" | "ring" | "graph" }?,
	render: (pane: StatusPaneInfo?) -> WidgetView?,
}

type WidgetView = {
	text: string,
	icon: string?,
	tone: string?,
	title: string?,
	command: string?,
	value: number?,
	series: { number }?,
	card: { WidgetCardRow }?,
}

type WidgetCardRow = {
	id: string?,
	label: string?,
	text: string?,
	href: string?,
	tone: string?,
	actions: { { id: string, label: string, selected: boolean? } }?,
	heading: boolean?,
	tabs: boolean?,
	meter: number?,
	chart: WidgetCardChart?,
	slider: WidgetCardSlider?,
}

type WidgetCardChart = {
	kind: ("bars" | "spark")?,
	series: { WidgetCardBar | number },
	marks: { WidgetCardBar | number }?,
	min: number?,
	max: number?,
}

type WidgetCardSlider = {
	value: number,
	min: number?,
	max: number?,
	step: number?,
	format: ("number" | "percent" | "duration")?,
	unit: string?,
}

type WidgetCardBar = { value: number, label: string?, title: string?, tone: string? }
```

Offers widget `id` to the widget bar along the window's foot, where it is
`<plugin>/<id>`; the user places it from the bar's editor (palette › **Edit
widgets…**). It is a registration, read when the call that made it returns;
offering the same `id` again replaces the widget in place, and `nil` as
`spec` takes it away. Widgets list by plugin id, then in the order they were
offered.

A window half's `render` runs in this window, on this machine: what it
reads (`tern.kv`, `tern.fs`, `tern.process`) is this machine's, even when
the focused pane runs on a remote host. A widget that shows state the host
keeps belongs in the host half
([Host API](/notes/tern/reference/api-host/#ternchromewidget)): it renders there and reaches
every window attached to that host. A window half's widget of the same id
wins in its window.

| Spec field | Meaning |
| --- | --- |
| `name` | The widget's name in the editor (required) |
| `description` | A line under the name in the editor |
| `icon` | A Tern icon name drawn before the widget |
| `styles` | The styles the user may pick, the default first; default `{ "text" }` |
| `render` | A formatter (required): the view for the focused pane, `nil` when none is focused |

| View field | Meaning |
| --- | --- |
| `text` | Its text (required; may be empty) |
| `icon` | A Tern icon name, in place of the declared one |
| `tone` | Sets `data-tone` (`"accent"`, `"muted"`, `"error"`, …) |
| `title` | Its tooltip |
| `command` | Any action name ([Built-in Actions](/notes/tern/reference/actions/)), run on click |
| `value` | 0–1 (clamped; NaN reads as none): how full `bar` and `ring` draw |
| `series` | 0–1 each (clamped), oldest first; `graph` draws the newest 120 |
| `card` | Rows its hover card shows in place of `title`'s lines ([Widget cards](#widget-cards)) |

Every style shows `text`; `bar` and `ring` draw `value` before it, `graph`
draws `series` as a sparkline. A widget renders as
`#widgetbar .wg[data-widget="<plugin>/<id>"][data-plugin="<plugin>"]` with
`data-style`, `data-tone` when set, and class `on` and `role="button"` when
clickable; see [Chrome and Styling](/notes/tern/guides/chrome/#widgets).

Raises ``tern.chrome.widget: bad id `<id>` `` for an id that isn't a
lowercase letter followed by up to 31 lowercase letters, digits and `-`, and
``tern.chrome.widget `<id>`: `` followed by `no name`, `no render function`,
``unknown icon `<name>` `` or ``unknown style `<word>` ``. A `render` result
that isn't a table or `nil` fails with `a widget's render returns a view
table or nil`; a field of the wrong type with ``a widget view's `<field>` is
<type>``. Failures toast as `Plugin <name>: widget <id> failed`.

```lua
tern.chrome.widget("context", {
	name = "Kube context",
	icon = "box",
	render = function(pane)
		if pane == nil or pane.program ~= "kubectl" then
			return nil
		end
		return { text = context, tone = "accent", command = "plugin.k8s.contexts" }
	end,
})
```

#### Widget cards

Resting the pointer on a widget (or clicking one without a `command`) shows
its card: the widget's icon and name, then each line of `title` as a row,
`Label: value` split in two. A view with `card` shows those rows instead,
as Tern's own widgets do: a label, a text that may link, buttons, section
headings, tabs, meters, bar charts and sliders.

| Row field | Meaning |
| --- | --- |
| `id` | The row's id, 1–64 characters: its buttons' and its slider's events carry it as `row`, and the row's element carries it as `data-id`. Required with `actions` or `slider` |
| `label` | Shown before the text, at most 200 characters; a heading row shows it quiet at its right |
| `text` | Its text, at most 200 characters. Required unless the row has a `chart`, `tabs` or a `slider` |
| `href` | A link the text opens as an `href` span in a plugin view does: ⌘-click (PC: Ctrl-click), or a plain click when Settings › General › Links › **Open links with** is **Click**. An `http`/`https` URL with a host (a browser block or the browser, per Settings › General › Links), a `file:` URL, or a `tern-<plugin>:` URL a [`tern.route.link`](#ternroutelink) handler claims |
| `tone` | Tints the text (`"accent"`, `"muted"`, `"ok"`, `"warn"`, `"error"`); the row's `data-tone` |
| `actions` | Up to 3 buttons after the text (6 with `tabs`), each `{ id, label, selected? }` (1–64 characters each). `selected = true` shows a button pressed (`aria-pressed`) |
| `heading` | `true` starts a new section of the card at this row: a hairline above it, its `text` as the section's heading. Group metrics under headings |
| `tabs` | `true` draws the row's `actions` as tabs across it, Tern's segmented control; the one with `selected = true` is current. A click delivers `widget_action` as a button's does, so the handler switches what the card shows and calls `tern.chrome.refresh` |
| `meter` | A meter on its own line under the label and text: how full, 0–1 (clamped). Tone `"warn"` tints it, `"error"` reds it |
| `chart` | A chart on its own line under the label and text ([below](#card-charts)) |
| `slider` | A slider at the row's end, beside its label; on its own line under the text when the row has one ([below](#card-sliders)) |

##### Card charts

A row's `chart` draws the [        element](/notes/tern/elements/motion/#chart)'s `bars` or `spark` from the same series:

| Chart field | Meaning |
| --- | --- |
| `kind` | `"bars"` (default): one bar per entry sharing the card's width, 2 lines tall, at most 24 px wide. `"spark"`: thin bars one line tall |
| `series` | One bar per entry, in order; the newest 120 are kept. Each is `{ value, label?, title?, tone? }` or a bare number. Heights are relative to the domain; a zero, negative or missing value draws a 1 px stub. Resting the pointer on a bar shows its `title`, else its `label` (at most 200 characters each). A `tone` (`"accent"`, `"muted"`, `"ok"`, `"warn"`, `"error"`) fills that bar in place of the card's ink |
| `marks` | Up to 4 dashed lines across the chart (a budget, a target), each `{ value, title?, tone? }` or a bare number, titled like bars |
| `min`, `max` | The domain: from `min` (default 0) to `max` (default the largest value or mark); finite numbers. A value past `max` draws full height |

##### Card sliders

A row's `slider` is Tern's slider over a track of steps, as a view's [         element](/notes/tern/elements/input/#slider) takes it, the value's text beside the track:

| Slider field | Meaning |
| --- | --- |
| `value` | The value it shows (required), put on the nearest step |
| `min`, `max` | The track, finite numbers: from `min` (default 0) to `max` (default 100, at least `min`) |
| `step` | How far one step moves it, above 0 (default a hundredth of the span's order of magnitude: 1 over 0–100, 0.01 over 0–1). At most 1001 steps from `min` to `max` |
| `format` | How the value reads: `"number"` (default, the step's decimals then `unit`), `"percent"` (`0.72` reads `72%`) or `"duration"` (milliseconds as `1.2 s`) |
| `unit` | Shown after a `"number"` value, at most 64 characters |

Letting the slider go after a click or a drag delivers
`widget_action` with `act = "change"` and `value`, the step it ended on;
the steps a drag passes on the way deliver nothing. The slider shows where
it was let go until the view says otherwise, so a handler that stores the
value and calls `tern.chrome.refresh` keeps them in step.

```lua
tern.chrome.widget("player", {
	name = "Player",
	render = function()
		return { text = track, card = {
			{ id = "volume", label = "Volume", slider = { value = volume, max = 1, step = 0.05, format = "percent" } },
		} }
	end,
})

tern.on("widget_action", function(ev, cx)
	if ev.widget == "player" and ev.row == "volume" and ev.act == "change" then
		volume = ev.value
		player:set_volume(volume)
		tern.chrome.refresh()
	end
end)
```

A card keeps its first 32 rows. A row that breaks these rules (no `text`
without a `chart`, `tabs` or a `slider`, a field of the wrong type or over
its length, an `href` of another scheme, more buttons than allowed, `tabs`
without `actions`, buttons or a slider without the row's `id`, a chart
without `series`, an unknown chart `kind`, more than 4 marks, a slider
without `value`, with `max` below `min`, a `step` not above 0, over 1001
steps or an unknown `format`) is left out and logged in Tern's log; the
rest of the view still shows. A `card` that isn't a list fails the render
like any other field of the wrong type. A window whose Tern predates
headings, tabs, meters, charts and sliders shows those rows' label and text
only.

The card is `.wgc[data-widget="<plugin>/<id>"]`; each row is
`.wgc-plugin-row[data-id="<id>"]` inside a `.wgc-plugin-rows` section, so a
[`tern.css`](#terncss) sheet can address a row by its id.

A click on a button delivers `widget_action` to the half that offers the
widget, as a canvas's buttons deliver `canvas_action` to its owner
([Events](/notes/tern/reference/events/#widget_action)): `{ widget, row, act }`, the widget's
id, the row's `id` and the button's `id`; a slider's release adds `value`
([Card sliders](#card-sliders)). In the window half, register
`tern.on("widget_action", function(ev, cx) ... end)`; the first truthy
return takes the click, and when none does the window toasts `Nothing
handles “<act>” here`. A host half's handlers get `(ev, cx: EffectCx)`
([Host API](/notes/tern/reference/api-host/#ternon)), with `ev.window` the clicking window's
key; a window attached to a host whose Tern predates widget actions shows
that host's buttons disabled, and one whose Tern predates card sliders its
sliders. The card stays open after a button's click,
so a handler that changes what the widget shows and calls
[`tern.chrome.refresh`](#ternchromerefresh) updates the card in place.

A "dev servers" widget, one row per server with its URL as a link and a
Stop button, in a host half (the servers run where the panes do):

```lua
-- name -> { port = number, child = Child }: each server the plugin
-- started with tern.process.spawn.
local servers = {}

tern.chrome.widget("servers", {
	name = "Dev servers",
	description = "Local dev servers and their URLs",
	icon = "globe",
	render = function()
		local rows = {}
		for name, server in servers do
			local url = `http://localhost:{server.port}`
			table.insert(rows, {
				id = name,
				label = name,
				text = url,
				href = url,
				tone = "ok",
				actions = { { id = "stop", label = "Stop" } },
			})
		end
		if #rows == 0 then
			return nil
		end
		table.sort(rows, function(a, b) return a.id < b.id end)
		return { text = `{#rows} up`, tone = "accent", card = rows }
	end,
})

tern.on("widget_action", function(ev, cx)
	local server = servers[ev.row]
	if ev.widget == "servers" and ev.act == "stop" and server then
		server.child:kill()
		servers[ev.row] = nil
		tern.chrome.refresh()
	end
end)
```

An AI spend widget whose card has Budget and Daily tabs: a meter for the
month's budget, and a bar per day with its date and cost on hover:

```lua
-- Filled by a poll: dollars spent this month, the budget, and per day.
local month, budget = 41.2, 100
local days: { { date: string, cost: number } } = {}
local tab = "budget"

tern.chrome.widget("spend", {
	name = "AI spend",
	icon = "gauge",
	styles = { "bar", "text" },
	render = function()
		local rows = {
			{ id = "tab", tabs = true, actions = {
				{ id = "budget", label = "Budget", selected = tab == "budget" },
				{ id = "daily", label = "Daily", selected = tab == "daily" },
			} },
		}
		if tab == "budget" then
			table.insert(rows, { text = "This month", heading = true })
			table.insert(rows, {
				label = "Spent",
				text = string.format("$%.2f of $%d", month, budget),
				meter = month / budget,
				tone = month > budget * 0.8 and "warn" or nil,
			})
		else
			local series = {}
			for _, day in days do
				table.insert(series, { value = day.cost, title = string.format("%s · $%.2f", day.date, day.cost) })
			end
			table.insert(rows, { text = "Last 30 days", heading = true })
			table.insert(rows, { id = "days", chart = { series = series, marks = { { value = budget / 30, title = "Daily budget" } } } })
		end
		return { text = string.format("$%.0f", month), value = month / budget, card = rows }
	end,
})

tern.on("widget_action", function(ev)
	if ev.widget == "spend" and ev.row == "tab" then
		tab = ev.act
		tern.chrome.refresh()
		return true
	end
end)
```

### `tern.chrome.program_icon`

```lua
tern.chrome.program_icon: (program: string, icon: string?) -> ()
```

Chooses the icon that tabs, the palette's pane rows, parked cards and the
other places that show a pane's program icon wear for `program`, in place
of Tern's own. It is a registration, not a formatter: it is read when the
call that made it returns, like a command or a bind.

| Argument | Meaning |
| --- | --- |
| `program` | A program key, as the icons' `data-program` attribute spells it (`codex`, `claude`, `vim` for Vim and Neovim, `node`, `shell`, `other`; [Chrome and Styling](/notes/tern/guides/chrome/#program-icons) lists them), or a command's name (`nvim`, `npm`, `aider`: what `TabInfo.program` gives). Matched ignoring case. |
| `icon` | A Tern icon name ([Icon names](/notes/tern/elements/data/#icon-names)): `provider-openai`, `provider:openai` (a model provider's logo), `sparkle`, an app tile such as `tile-omp`. `nil` takes this plugin's choice for `program` back. |

A pane's icon is, first to last: its session's own icon (the one omp's
sessions set), then the first plugin's choice (plugins in id order) for the
pane's command name, then for its program key, then the `program_icons`
setting's for the command name, then for the key, then Tern's. An app tile
(`tile-*`) replaces the tab's card as it is; any other icon is drawn on a
blank card. Text-only tabs draw it flat in the tab's text color.

Raises ``tern.chrome.program_icon: unknown icon `<name>` `` for a name no
icon has and `tern.chrome.program_icon: empty program` for a blank program.

```lua
-- Codex tabs wear OpenAI's mark instead of Codex's tile.
tern.chrome.program_icon("codex", "provider-openai")
```

### `tern.chrome.refresh`

```lua
tern.chrome.refresh: () -> ()
```

Drops this window's cached results of every formatter and wakes the window,
which redraws its tabs, widget bar and title on the next frame: every
formatter runs again with the current input. Call it after data a formatter
reads outside its input changes (an upvalue fed by a timer, a process, an
event). Other windows keep their caches; each runs its own window half.

Raises `tern.chrome.refresh: not from a formatter` when called from a
formatter. A ticking segment refreshes from a timer only while there is
something to count:

```lua
local started: { [number]: number } = {}
local tick: TimerHandle? = nil

local function schedule()
	if tick == nil and next(started) ~= nil then
		tick = tern.timer(1000, function()
			tick = nil
			tern.chrome.refresh()
			schedule()
		end)
	end
end

tern.on("command_started", function(ev, _cx)
	started[ev.pane] = tern.now()
	schedule()
end)
tern.on("command_finished", function(ev, _cx)
	started[ev.pane] = nil
	tern.chrome.refresh()
end)

tern.chrome.status(function(pane)
	local since = started[pane.pane]
	if since == nil then
		return nil
	end
	return { { text = string.format("%ds", (tern.now() - since) // 1000), icon = "clock" } }
end)
```

## `tern.files.button`

```lua
tern.files.button: (def: FilesButtonDef) -> ()

type FilesButtonDef = {
	id: string,
	title: string,
	icon: string?,
	run: (files: FilesInfo, cx: WindowCx) -> (),
}

type FilesInfo = {
	root: string?,
	host: string,
	selection: { string },
	tab: "files" | "changes" | "refs",
}
```

Adds a button to the Files pane's header, before More
([Chrome and Styling](/notes/tern/guides/chrome/#files-pane-buttons)).
Every plugin's buttons show, in plugin order. Like the header's own tools,
they fade in while the pointer is over the pane, and one shows while it has
keyboard focus. Unlike those tools, they stay on the Changes and Refs tabs
and in a narrow pane.

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | ASCII letters, digits, `_` and `-` |
| `title` | yes | Tooltip and accessible name |
| `icon` | no | A Tern icon name; unknown or absent shows `puzzle` |
| `run` | yes | Runs on click with the pane and a fresh `cx`, hook `files button <id>`, 50 ms |

| `files` field | Meaning |
| --- | --- |
| `root` | The folder the pane shows, absolute on its host; `nil` when it shows none |
| `host` | That folder's host name; `""` without a folder |
| `selection` | Absolute paths of the selected rows, where a selected folder stands for its selected descendants; without a selection, the cursor row's path; may be empty |
| `tab` | The tab the pane shows |

Raises ``tern.files.button: bad id `<id>` (letters, digits, `_` and `-`)``,
and a conversion error when `title` is not a string or `run` is not a
function. Registering an `id` again replaces that button in place. A
handler error is toasted like any other hook's.

Buttons render as `<button class="icon-btn ft-hb ft-rv ft-plugin"
data-plugin="<plugin>" data-id="<id>">` inside `.ft-plugins` in the header's
`.ft-tools`, so `tern.css` can style one.

```lua
tern.files.button({
	id = "butler",
	title = "Open in Butler",
	icon = "sparkle",
	run = function(files, cx)
		local target = files.selection[1] or files.root
		if target then
			cx:open(target, "beside")
		end
	end,
})
```

## `tern.css`

```lua
tern.css: (name: string, source: string) -> ()
```

Installs `source` as global style sheet `plugin:local:<plugin>:<name>`, after
Tern's own sheets, or replaces the sheet of that name. The manifest's
`styles` are sheet `plugin:local:<plugin>:styles`.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `name` | `string` | ASCII letters, digits, `_` and `-`; not `styles` |
| `source` | `string` | CSS |

Raises ``tern.css: bad name `<name>` (letters, digits, `_` and `-`; not
`styles`)``. CSS parse errors don't raise; they are logged as `plugin style
sheet has errors`. A reload removes every plugin sheet and installs them
again. (`tern.d.luau` names the sheet `plugin:<plugin>:<name>`; the runtime
uses the `local` segment shown here.) The web tab runs no window entry, so
`tern.css` sheets never reach it; it installs the manifest `styles` of its
daemon's Ready plugins from the catalog.

A plugin block's region elements (`.sf-main`, `.sf-dock`, `.sf-layer`) carry
`data-surface="plugin.<plugin>.<id>"`; lens blocks carry
`.sf-block[data-role="lens.plugin.<plugin>.<id>"]`. See
[Chrome and Styling](/notes/tern/guides/chrome/).

```lua
tern.css("status", [[
#widgetbar .wg-seg[data-plugin="k8s"] { color: var(--accent); }
]])
```

## `tern.on`

```lua
tern.on: (name: string, fn: (...any) -> ...any) -> ()
```

Subscribes `fn` to window event `name`. The handler receives the payload and
a fresh `cx`, except `window_start`, which receives only `cx`.

| Event | Handler |
| --- | --- |
| `window_start` | `(cx)` |
| `focus` | `({pane, tab}, cx)` |
| `pane_created`, `pane_closed` | `({pane}, cx)` |
| `tab_created`, `tab_closed` | `({tab}, cx)` |
| `command_started` | `({pane, line}, cx)` |
| `command_finished` | `({pane, line, status, took_ms}, cx)` |
| `cwd` | `({pane, path}, cx)` |
| `title` | `({pane, title}, cx)` |
| `agent_state` | `({pane, old, new}, cx)`: an agent's state, as `cx.agents:list()` gives it (`working`, `waiting_input`, `idle`, `exited`), changed; `old` is `nil` for an agent new since the last look |
| `agent_finished` | `({pane, result}, cx)`: an agent's turn ended (`result` is `done` or `failed` as it reported) or the agent did (`exited`, or `closed` with its block) |
| `float_moved` | `({pane, tab, over, corner?, stashed?, docked?}, cx)`: the user let go of a float they dragged or threw; it snapped to `corner` of `over`, slid off the `stashed` edge, or docked on the `docked` side of `over` |
| `session_ended` | `({session, name, shown}, cx)`: a session went away (closed here, elsewhere or by `tern kill session`, or ended by an `--end-on-success` block that exited 0); when it was the one shown (`shown`), the window already shows the session it showed before |
| `budget` | `({hook, state, ms?, paused_ms?}, cx)`: one of this plugin's own hooks paused for running over its budget (`state = "paused"`, its budget `ms`, the pause `paused_ms`) or resumed (`state = "resumed"`) |
| `canvas_action` | `(ev: CanvasAction, cx) -> boolean?`, only for canvases owned by this plugin |
| `canvas_resized` | `(ev: CanvasResized, cx)`: the user let go of a `split` they dragged (or reset) in a canvas this plugin owns; the canvas already keeps `ev.sizes` as the split's `sizes` ([Canvas cx](#canvas-cx)) |
| `widget_action` | `(ev: {widget, row, act}, cx) -> boolean?`: a click on a button of one of this plugin's widget cards ([Widget cards](#widget-cards)); the first truthy return takes it |
| `annotation` | `(ev: {pane, id, act}, cx) -> boolean?`: a click on one of this plugin's notes, or the pointer coming onto or leaving it ([Annotations](#annotations)); the first truthy return stops the rest |
| `notification_action` | `(ev: {id, pane?}, cx)`: a click on one of this plugin's notifications ([System notifications](#system-notifications)); Tern is already in front, on `pane` when the notification named one still open |
| `editor_hover` | `(ev: EditorHover, cx)`: the pointer rests on a word in a native file editor; `ev.word`, `ev.position` and `ev.range` (zero-based, UTF-16) say where, `ev:read()` gives the unsaved text and the first `ev:reply(markdown)` fills the hover card, now or later while the hover is current ([Events](/notes/tern/reference/events/#editor_hover)) |
| `process_exit` | `({pid, status, stdout, stderr, timed_out}, cx)`: a `tern.process.run` child a previous VM of this plugin in this window started ended after that VM was gone ([Events](/notes/tern/reference/events/#unload-and-process_exit)) |
| `unload` | `(cx)`: a reload is about to replace this plugin's VM in this window, or the plugin is being turned off |

Raises ``tern.on: unknown window event `<name>` ``. Hook names are the event
names. [Events](/notes/tern/reference/events/#window-events) covers when each fires and in what
order.

## `tern.secrets`

```lua
tern.secrets.get: (name: string) -> Awaitable<string?>
tern.secrets.set: (name: string, value: string?) -> Awaitable<nil>
```

Keeps a plugin's credentials (API keys, OAuth tokens) in the system's secure
storage instead of plain files: the login keychain on macOS, Credential
Manager on Windows, the Secret Service on Linux, falling back to owner-only
files under Tern's state directory when the system's store fails. A
development build keeps them in those files alone, and a headless session
(`tern shot`, `serve`, tests) in memory, fresh at every boot.

| Function | Behavior |
| --- | --- |
| `get(name)` | Resolves with the secret stored under `name` (any bytes), or `nil` |
| `set(name, value)` | Stores `value` (any bytes, at most 64 KiB) under `name`, replacing any, and resolves with `nil`; a `nil` value deletes it |

Each secret is stored under the account `plugin.<plugin id>.<name>`, so a
plugin reads and writes only its own. Names match `[a-z0-9][a-z0-9._-]{0,63}`.

The store can block while the system asks to unlock the keychain, so both
calls run off the UI thread and return awaitables: plugins use
`:next(function(value, err, cx) … end)`. A bad name, a value over 64 KiB
(checked before the store is touched) and a store failure fail the
awaitable with `tern.secrets.get: <reason>` or `tern.secrets.set: <reason>`;
nothing raises at the call except a non-string argument. A secret whose
keychain stays locked (the user dismissed the unlock prompt) fails `get`
rather than resolving `nil`: it is there, just out of reach.

Window plugin halves only: host halves and Carly's own Lua VM don't have
`tern.secrets`. Carly reaches a plugin's credentials only through the
plugin's exports.

```lua
tern.secrets.get("api.token"):next(function(token, err, cx)
	if err then
		cx:toast("error", "Keychain", err)
	elseif not token then
		cx:toast("info", "Sign in first")
	else
		tern.fetch("https://api.example.com/me", {
			headers = { Authorization = "Bearer " .. token },
		}, function(result, cx) … end)
	end
end)
```

## Window cx

Carly uses the same window methods and capabilities as a loaded window plugin:
typing into any specified pane, toast and clipboard effects, layout changes,
creation, focus, reveal, close and every command or action. Focus and reveal
use ordinary plugin defaults; pane closes use the raw session operation, not a
Carly-specific confirmation guard. Argument validation, unknown targets and
underlying operation failures still apply.

Plugin opens remain route-free. Carly's file opens use origin `carly`; her URL
opens consult link routes.

```lua
declare extern type WindowCx with
	session: SessionCx
	layout: LayoutCx
	canvas: CanvasCx
	docs: DocsCx
	board: BoardCx
	browser: BrowserCx
	db: DbCx
	settings: SettingsCx
	git: GitCx
	notebook: NotebookCx
	actions: ActionsCx
	agents: AgentsCx
	procs: ProcsCx
	screen: ScreenCx
	function run(self, pane: number, text: string): ()
	function open(self, target: string, how: How?, reveal: Reveal?): ()
	function new_block(self, kind: string, args: { string }?, how: How?, opts: BlockOpts?): number?
	function command(self, id: string): ()
	function action(self, name: string): ()
	function ask_carly(self, text: string): ()
	function pick(self, opts: PickOptions): Awaitable<PickItem?>
	function prompt(self, opts: PromptOptions?): Awaitable<string?>
	function toast(self, level: ToastLevel, text: string, sub: string?): ()
	function notify(self, opts: NotifyOptions): boolean
	function remove_notification(self, id: string?): ()
	function copy(self, text: string): ()
	function window_key(self): string
end

type ToastLevel = "success" | "info" | "warning" | "error"
type BlockOpts = { focus: boolean?, target: number?, dir: Dir?, ratio: number? }
type NotifyOptions = { title: string, body: string?, id: string?, sound: boolean?, pane: number? }
```

Window handlers that act get a `cx`: commands, binds, overrides, routes,
`available` checks, window events, and window timer, process and fetch
callbacks. A `cx` is valid only during the call that received it; using a
stored one later raises an error. Timer, process and fetch callbacks get a
fresh one. A call made through a `cx` while another of its calls is still
running raises `cx is already in use`.

| Member | Behavior | Raises |
| --- | --- | --- |
| `cx.session` | [Session cx](#session-cx) | |
| `cx.sessions` | Session list/current/create/switch/rename/close/lock/unlock | Unknown session or blank name |
| `cx.hosts` | Host list/current/add/switch/trust/disconnect/terminal | Unknown or disconnected host; fingerprint mismatch |
| `cx.board` | [Board cx](#board-cx) (desktop) | Unknown/stale card or lane; invalid metadata; disk errors |
| `cx.browser` | [Browser cx](#browser-cx) | |
| `cx.db` | [Database cx](#database-cx) (desktop) | |
| `cx.settings` | [Settings cx](#settings-cx) | Unknown key/type/enum or invalid keybind |
| `cx.git` | [Git cx](#git-cx) | Desktop |
| `cx.notebook` | [Notebook cx](#notebook-cx) | |
| `cx.actions` | [Actions cx](#actions-cx) | |
| `cx.agents` | [Agent cx](#agent-cx) | |
| `cx.procs` | [Processes cx](#processes-cx), local desktop only | |
| `cx.layout` | [Layout cx](#layout-cx) | |
| `cx.canvas` | [Canvas cx](#canvas-cx) | |
| `cx.whiteboard` | [Whiteboard cx](#whiteboard-cx) (desktop) | |
| `cx.docs` | [Documents cx](#documents-cx) (desktop) | |
| `cx:run(pane, text)` | Writes `text` to the pane's program as typed; end with `"\r"` to run a shell command | `no program runs in that pane` |
| `cx:open(target, how?)` | Tern's own open (routes don't run). With `how`, a path (absolute, `file://`, or relative to the focused pane's directory) opens in a file block placed by `how`. Without `how`, or for a non-path, `target` opens as a link clicked in the focused pane: files in a file block, folders in the Files pane, web links in a browser block or the browser, anything else through the system | ``unknown how `<how>` `` |
| `cx:new_block(kind, args?, how?, opts?)` | Opens a plugin block of `kind` (`"<plugin>.<id>"`) with `args` on the window's current host, placed by `how` (default `default`), and focuses it (`opts.focus = false` keeps the shown focus). `opts.target`, `opts.dir` and `opts.ratio` [place and size it](#opening-at-a-saved-size) as for `cx.canvas:open`. Returns its pane, or `nil` (no toast: the caller decides) when no Ready plugin there defines `kind` | ``unknown how `<how>` ``; a bad `target`, `dir` or `ratio` |
| `cx:command(id)` | Runs built-in command `id`; overrides don't run | ``unknown command `<id>` `` |
| `cx:action(name)` | Runs any keymap action, including `plugin.<id>.<command>`, with ordinary window-plugin capabilities for Carly too | Unknown action or plugin handler |
| `cx:ask_carly(text)` | Opens Carly and asks a shown question from any window-plugin context, including callbacks, exports and Carly itself | Empty question |
| `cx:pick(opts)` | [Asks the user](#asking-the-user) to choose one of `opts.items` in a picker over the focused pane; resolves with the chosen item, `nil` when dismissed | `cx:pick: items is missing`, `cx:pick: items is empty`, `cx:pick: item <n> is not a table`, `cx:pick: item <n> has no label` |
| `cx:prompt(opts?)` | [Asks the user](#asking-the-user) to type a line in a field over the focused pane; resolves with the text, `nil` when dismissed | |
| `cx:toast(level, text, sub?)` | Shows a toast in this window; `sub` is a second line | ``unknown toast level `<level>` (success, info, warning or error)`` |
| `cx:notify(opts)` | [Posts a system notification](#system-notifications) under Tern's name while Tern is not the active app; `true` when it posted, `false` while Tern is active (nothing posts: toast instead) | `cx:notify: title is missing`, `cx:notify: only plugins post notifications` (Carly) |
| `cx:remove_notification(id?)` | Takes back this plugin's notification `id` (default `""`), shown or not | `cx:notify: only plugins post notifications` (Carly) |
| `cx:copy(text)` | Puts `text` on the clipboard | |
| `cx:window_key()` | This window's key: what `tern … --window KEY` takes and `tern inspect` lists beside each client's `conn` (`""` for the first window, `"2"`, `"3"`, … for the others). Processes started with `tern.process.run` from the window context get it as `TERN_WINDOW_KEY`, so `tern …` commands they run reach this window without `--window` | |

`how` values: `default`, `beside`, `split` (same as `beside`), `below`,
`tab`, `replace` (in place of the focused block; `default` when nothing has
focus), `over` (see below), `preview`. `replace` and `preview` place files:
`cx:new_block` opens its plugin block beside the focused block for every
value but `below`, `tab` and `over`, and only `over` takes another block's
place.

`over` opens a new block, of any kind, in the focused pane's slot (in
`target`'s slot when `cx:new_block`'s `opts` or `cx.canvas:open`'s spec
gives one), as a program run in that pane would take it over. The pane
leaves sight, parked in its session's deck with its program still running.
When the new block closes, by any route (`cx:exit`, ⌘W,
`cx.layout:close`, `tern close`, its program exiting, in any window of the
session, before or after a restart), the pane goes back into that same
slot, under its own id and with its state, and takes focus. Closing the
tab puts the pane back too, and it closes with the tab: Reopen closed tab
brings the tab back as it was under the block. With nothing focused,
`over` is `default`; over a floating pane it opens beside the pane that one
floats over. A pane dealt out of the deck meanwhile stays where it was
dealt, and the block just closes; so does a block parked or floated since.

Layout and session changes replicate to the other windows of the session;
focus stays this window's own.

### System notifications

`cx:notify` reaches the user while Tern is in the background, where a toast
does not: a plugin keeping its own queue of agents that need the user posts
for its items, independent of Settings › Agents › Notifications.

| Field | Meaning |
| --- | --- |
| `title` | The bold first line (required) |
| `body` | The text below it |
| `id` | The plugin's own id for it (default `""`): a newer notification with the same id replaces it, `cx:remove_notification(id)` takes it back |
| `sound` | `false` posts it silently |
| `pane` | A block to bring forward on a click, usually one of the plugin's own |

A click brings Tern forward, this window in front, on `pane` when it is still
open (switching tab and session), then runs the plugin's
[                     ](/notes/tern/reference/events/#notification_action) handlers with
`{id, pane?}`. Posting nothing while Tern is active keeps one event from
notifying twice: the plugin's view in the window already shows it.

```lua
local function needs_you(cx, agent)
	if not cx:notify({ title = agent.name, body = agent.question, id = agent.id, pane = roster }) then
		cx:toast("info", agent.name, agent.question)
	end
end

tern.on("notification_action", function(ev, cx)
	-- ev.pane is the roster, already in front: show the agent's card.
	select_agent(ev.id)
end)
```

When the agent is handled in the roster, `cx:remove_notification(agent.id)`
takes its notification out of Notification Center.

### Asking the user

`cx:pick` and `cx:prompt` ask the person at the window a question in
Tern's own picker, drawn over the focused pane without dimming the rest of
the window (centered over the dimmed window when no pane shows). They
return at once with an [awaitable](/notes/tern/reference/api-shared/#awaitables-and-ternsleep); the answer arrives in
`:next(function(answer, err, cx) … end)` with a fresh `cx`, or through
`await` in Carly's Lua.

```lua
type PickItem = {
	label: string, detail: string?, group: string?, icon: string?, current: boolean?,
	[string]: any,
}
type PickOptions = { items: { PickItem }, placeholder: string?, icon: string?, action: string? }
type PromptOptions = { value: string?, placeholder: string?, icon: string?, action: string? }
```

| Option | Meaning |
| --- | --- |
| `items` | `cx:pick` only, required: the rows, in this order. Typing filters them on `label`; the first 200 matches show |
| `value` | `cx:prompt` only: the text the field starts with, selected so typing replaces it |
| `placeholder` | The empty field's hint, also the picker's accessible name |
| `icon` | The field's Tern icon; unknown or absent shows `puzzle` |
| `action` | What ↵ does, shown in the key legend: `select` (pick) or `confirm` (prompt) unless given |

| Item field | Meaning |
| --- | --- |
| `label` | What the row says |
| `detail` | Dim text after the label |
| `group` | A heading over a run of consecutive items with the same group |
| `icon` | The row's Tern icon (default: the field's) |
| `current` | Shows a check, marking the current choice |

↑/↓ move, ↵ answers, Esc or a press outside the picker dismisses it.
`cx:pick` resolves with the chosen item: the very table passed in, so
any other fields it carries (a path, an id) come back with it.
`cx:prompt` resolves with the text as typed, which may be empty. Both
resolve with `nil` when the user dismissed the picker, or when another
picker, the palette or another plugin's question took its place: one
question shows at a time. The awaitable never fails.

```lua
local function quote(s: string): string
	return "'" .. s:gsub("'", "'\\''") .. "'"
end

tern.command({
	id = "branch",
	title = "New branch…",
	icon = "branch",
	run = function(cx)
		local pane = cx.session:focused()
		cx:prompt({ placeholder = "Branch name", icon = "branch", action = "create branch" })
			:next(function(name, _err, cx)
				if name and name ~= "" and pane and cx then
					cx:run(pane, "git switch -c " .. quote(name) .. "\r")
				end
			end)
	end,
})

tern.command({
	id = "deploy",
	title = "Deploy to…",
	run = function(cx)
		cx:pick({
			placeholder = "Deploy to…",
			action = "deploy",
			items = {
				{ label = "staging", detail = "eu-west-1", group = "Pre-production", url = "https://staging.example.com" },
				{ label = "production", detail = "eu-west-1", group = "Live", url = "https://example.com" },
			},
		}):next(function(target, _err, cx)
			if target and cx then
				cx:toast("info", "Deploying to " .. target.label, target.url)
			end
		end)
	end,
})
```

### Documents cx

Desktop `cx.docs` works at document level, not editor-widget level. `open(path,
{how?, line?})` returns a pane; `new_note(title, markdown)` creates a session-owned
note through Tern's seeded-note path, with `# title` followed by the Markdown body.

All other methods return awaitables, consumed with `await` in Carly or `:next`
in plugins:

| Method | Result |
| --- | --- |
| `read(path, {from?, lines?})` | Exact text, including unsaved buffer edits; defaults to the whole document |
| `outline(path)` | Parsed Markdown headings `{title, level, line}` (not headings inside code fences) |
| `search(path, query)` | Case-sensitive literal matches `{line, column, text}` |
| `write(path, text)` | Whole replacement; creates a missing file when its parent exists |
| `edit(path, {find, replace, all?})` | Replaces first match, or all nonoverlapping matches |
| `edit(path, {line, insert})` | Inserts exact text before a one-based line; EOF accepts the next line |
| `edit(path, {heading, append})` | Appends at the named section's end, after its subsections |
| `append(path, text)` | Appends exact text at EOF |
| `save(path)` | True once a buffer save is confirmed; closed existing files need no save |

Edits return `{from, to}`, an inclusive one-based changed line span. Heading
titles are rendered/plain titles; absent or duplicate titles fail without edits.
An absent find string also fails. Line numbers and Unicode character columns
start at one. Relative paths resolve against the focused pane's directory.

Open documents use their shared buffer, undo, dirty state and autosave. Closed
files use atomic same-directory writes preserving encoding and permissions.
An edit prepared against a buffer that changed meanwhile fails safely; retry it
against the new text. Operations time out after 30 seconds.

```lua
local pane = cx.docs:open("/tmp/plan.md", {how = "beside"})
await(cx.docs:edit("/tmp/plan.md", {heading = "Next", append = "- Ship\n"}))
return await(cx.docs:outline("/tmp/plan.md"))
```

### Canvas cx

A canvas is the native block kind `tern.canvas`: persistent, replicated
content supplied from window Lua, without a host entry. The package id
`tern` is reserved. Its surface role is `plugin.tern.canvas`. It shows UI
nodes and has no shapes: whiteboards (canvas blocks, kind `canvas`) are
[`cx.whiteboard`](#whiteboard-cx)'s, and `set` on one raises saying so.

```lua
declare extern type CanvasCx with
	function open(self, spec: CanvasSpec): (number?, string?)
	function set(self, pane: number, change: CanvasChange): ()
	function get(self, pane: number): CanvasInfo?
	function list(self): { CanvasInfo }
	function reveal(self, pane: number, target: CanvasReveal): (boolean, string?)
end

type CanvasReveal = { heading: string?, anchor: string? }
type CanvasSpec = {
	title: string, about: string?, view: Node?, md: string?, dock: Node?,
	how: How?, focus: boolean?, target: number?, dir: Dir?, ratio: number?,
}
type CanvasChange = {
	title: string?, about: string?, view: Node?, md: string?, dock: Node?,
	set: { [string]: Node | false }?,
}
type CanvasInfo = {
	pane: number, owner: string, title: string, about: string,
	view: Node?, dock: Node?,
}
type CanvasAction = {
	pane: number, owner: string, act: string, node: string,
	value: string?, mods: { string }?,
	text: string?, title: string?, about: string?,
}
type CanvasResized = { pane: number, owner: string, node: string, sizes: { number } }
```

`open` accepts either a `view` tree built with `tern.ui`, or Markdown `md`,
not both. It defaults to `"beside"`, focusing the new pane for plugins and Carly;
`target`, `dir` and `ratio` [open it at a saved size](#opening-at-a-saved-size).
A host without canvas support returns
`nil, err`. The view's root is drawn; `dock` is pinned at the bottom.
The view root key `__canvas` is reserved for hidden metadata and raises
synchronously. Other keys are preserved, including a root key `"0"`.
`get` reads this window's replica, returning `nil` for a non-canvas or
one whose state has not arrived. `list` omits view/dock trees.

`set` replaces supplied fields. Its `set` map patches paths below the
view's root: keyed children use their keys, unkeyed children their
zero-based index (`"jobs.build"` or `"0"`). `false` removes a node. A new
key appends below an existing parent; unknown parents raise.
Plugin updates name their own id; Carly may update any canvas. The creator's
plugin id, or `"carly"`, remains stored. Any caller may read canvases.

`reveal` scrolls a canvas's pane to a heading of the Markdown it draws (`md`,
or `md` nodes in its view), named by its text (`{heading = "Setup guide"}`) or
by a link's fragment (`{anchor = "setup-guide"}`, `#` and GitHub's
`user-content-` prefix allowed). Headings are anchored as GitHub anchors them:
lowercased, punctuation dropped, spaces as `-`, a repeated heading numbered
`notes-1`, `notes-2`, … in each Markdown view. It returns `true` once
scrolled, or `false` and why when the pane draws no such heading (a view
`set` in the same handler draws on the next frame). Give exactly one of the
two fields; a pane that is no canvas raises. A plugin following its own
`[Setup](#setup-guide)` links calls it from its `canvas_action` or link
route handler; a `#fragment` link it leaves to Tern scrolls the same way.

Limits are 256 KiB per encoded change, 2000 nodes, depth 32, 80 characters
for title and 2000 for `about`. Invalid trees and paths raise before
sending, as do fields the table doesn't declare (`owner` included) and a
`set` with no fields. Input/editor nodes are rejected (canvases take no keys), as are
images (no blob transport). State survives daemon restarts; reloading a
plugin does not reset its canvases.

Clicks and drag releases that send `action` events reach the owner in that
window. Register [               ](/notes/tern/reference/events/#canvas_action) with
`tern.on("canvas_action", function(ev, cx) ... end)`. The first truthy return
consumes the action; no handler or all falsy returns toast
`Nothing handles “<act>” here`. Toggle and selection are local.
`cx.session:event(pane, {ev = "action", id = node, act = name})` delivers
the same action without a pointer, after the calling handler returns, for
example from a test command.

A [       ](/notes/tern/elements/layout/#split) in a canvas follows the user's
drag. When they let go of a handle that moved (or double-click one back to
`sizes`), the canvas keeps the new shares as that split's `sizes`, in every
window: `get` reads them, and the split keeps them when the canvas is
recreated or Tern restarts. Then the owner's
`tern.on("canvas_resized", function(ev, cx) ... end)` handlers all run in
that window with `{pane, owner, node, sizes}`: `node` is the split's id as
a click reports it (`main.regions` for a root split keyed `regions`) and
`sizes` one share per pane, summing to 1. Store `sizes` to carry the
layout to another canvas, or pass it as the split's `sizes` when you build
the view anew. Carly's canvases keep the shares without an event.

```lua
tern.on("canvas_resized", function(ev, cx)
	if ev.node == "main.regions" then
		state.regions = ev.sizes -- the next view passes `sizes = state.regions`
	end
end)
```

Carly registers `tern.carly.on_canvas(fn)` in her conversation VM, with
the same payload, a fresh ordinary-capability context and a 50 ms budget.
Use async `:next` continuations, not root-only `await`, inside handlers.
Handlers disappear on conversation reset. An unhandled click becomes a
shown agent turn, quoting the action, node text, title
and persisted `about` as JSON data describing the button's purpose.
Her reply uses normal chips/card behavior and a toast
when the card is closed. iOS has no Carly fallback; web has no window Lua.

```lua
tern.on("canvas_action", function(ev, cx)
	if ev.act ~= "refresh" then return false end
	cx.canvas:set(ev.pane, { md = "Refreshed" })
	return true
end)
```

The complete window-only Canvas Dashboard package in
[the SDK](/notes/tern/#the-sdk) has a palette command that finds an existing
owned canvas after reload and a keyed status update handler. Install it
with:

```sh
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/canvas
```

For headless inspection, `carly last` displays the last tool result or
queued canvas Action prompt; `carly last "<contains>"` also asserts that
the answer includes the given text. The same text is
`state.carly.last_tool.text`.

#### Layout transitions

A `set` path names a child within its parent, and a node's id is its
parent's id, a dot and its key, so moving a card from one section to
another removes it from one and adds it to the other: without more, it
vanishes there and appears here while everything around it jumps. Opt a
container in with `transition = "layout"` (the view's root, or any
container below it) and give whatever should travel a `motionKey`, unique
within that container. On each update a node keeps its `motionKey` across
parents and glides from where it showed to its new place and size in
200 ms (`transitionMs` sets another, up to 1000; 0 snaps), and so do the
siblings and section heads it pushes when they carry one. New keys fade in
where they land; a key that leaves fades out where it was. Counts, state
and actions are the new view's at once: only the drawing catches up. With
reduced motion everything snaps. Two nodes sharing a `motionKey` in one
container animate neither, and Tern logs it once. Without `transition`
nothing moves.

```lua
local ui = tern.ui

-- Cards move between Attention and Working; the sections, whose heads
-- show the counts, glide with them.
local function board(items: { { id: string, title: string, blocked: boolean } })
	local attention, working = {}, {}
	for _, item in items do
		local card = ui.node("card", { key = item.id, motionKey = item.id, head = item.title })
		table.insert(if item.blocked then attention else working, card)
	end
	return ui.node("col", { transition = "layout" }, {
		ui.node("section", { key = "attention", motionKey = "attention",
			head = "Attention · " .. #attention }, attention),
		ui.node("section", { key = "working", motionKey = "working",
			head = "Working · " .. #working }, working),
	})
end

cx.canvas:set(pane, { view = board(items) })
```

#### Opening at a saved size

`target`, `dir` and `ratio` (on a `CanvasSpec`, or in `cx:new_block`'s
`opts`) place a new block and size it in the same call, so its first frame
already has its final width: no frame at the default half, then a resize.

- `target` is the pane to split (default: the focused pane) and `dir` the
  side of it the block takes: `right` (the default), `down`, `left` or
  `up`. Either one makes the placement a split of that pane, so they go
  with `how` `default`, `beside` or `split`; with `tab` or `below` they
  raise, as does a `target` in no tab.
- `ratio` is the new block's share of the split it opens in, between 0 and
  1 (exclusive), kept above the minimum pane size as a dragged divider is.
  Without `target` or `dir` it sizes the split `how` made; it is ignored
  when the block opens in a tab of its own.

To reopen a sidebar at the width the user left it, read its share before
closing it from `cx.session:layout(tab)`: a `TabTree` split's `ratio` is
its first child's share, so a left sidebar's share is its split's `ratio`
and a right one's `1 - ratio`. The pane beside still gives way with the
usual split motion, which `reduce_motion` turns off.

```lua
local pane, err = cx.canvas:open({
	title = "Outline", md = outline, focus = false,
	target = terminal, dir = "left", ratio = saved_share or 0.25,
})
```

### Whiteboard cx

Whiteboards are canvas blocks (kind `canvas`): shapes, arrows, text and ink
on an endless page that the user draws on too. `cx.whiteboard` reads and
edits them as Carly's `canvas_read` and `canvas_edit` tools do, in page
units (one view px at 100%), with shapes named by their 16-hex-digit ids.
Desktop only.

```lua
declare extern type WhiteboardCx with
	function open(self, opts: { how: How?, focus: boolean? }?): Awaitable<number>
	function read(self, pane: (number | string)?, query: WhiteboardQuery?): WhiteboardState
	function edit(self, pane: (number | string)?, edits: { WhiteboardEdit }): WhiteboardResult
end
```

`open` places an empty whiteboard (`how` defaults to `"beside"`) and
resolves to its pane once it can be read and edited; it fails after 10
seconds if the block never shows. A nil `pane` is the focused whiteboard,
else the only one open; naming a `cx.canvas` panel or another block kind
raises.

`read` lists shapes back to front, each group before what is inside it,
with `id`, `type`, the page box of its frame (`x`, `y`, `w`, `h`), text and
style (defaults left out), plus `view`: the page area the user sees now
and its `zoom`. Filter with `ids` (with what is inside them), `area`
(`{x, y, w, h}`) and `max_shapes` (default 200, at most 2000).

`edit` applies its edits in order as one undo step that the user can undo.
Each edit has an `op`, and only the fields that op takes: any other field
raises, naming the edit, and nothing lands. `add` makes a `type` (`rect`,
`ellipse`, `diamond`, `triangle`, `hexagon`, `parallelogram`, `star`,
`cylinder`, `pill`, `bracket`, `brace`, `text`, `arrow`, `line`, `polygon`,
`curve`, `ink`, `highlight`, `image`) in the canvas's current style, and a
`ref` names it for later edits of the same call. A `bracket` (`[`) or
`brace` (`{`) opens to the right, takes no text and no arrows; `rotate` and
`flip` turn it. The other ops are `move`,
`resize`, `rotate`, `text`, `style`, `delete`, `lock`, `unlock`, `group`,
`ungroup`, `duplicate`, `order`, `align`, `distribute`, `layout`, `flip`,
`look`, `paper` and `show`; `help('WhiteboardEdit')` in Carly's VM lists
their fields.

`layout` places shapes without arithmetic: `ids` (each alone) or `groups`
(lists of ids, each moved as one), `gap` apart (default 40), from the
top-left `x`, `y` (default: where they start). `axis` makes a row or column
lined up across it at `edge` (default the middle); `cols` fills a grid row
by row, each shape centered in its cell. `distribute` with a `gap` keeps
the first shape along the axis and puts the others exactly `gap` apart.
The answer has the refs, the shapes touched, those removed and `notes`,
which flag arrows whose two shapes touch (they draw short or not at all).

```lua
local pane = await(cx.whiteboard:open())
local edits = {}
local function box(name)
	table.insert(edits, {op = 'add', type = 'rect', x = 0, y = 0, w = 160, h = 60, text = name, ref = name})
end
local services = {'Auth', 'Orders', 'Search'}
box('CDN')
for _, name in services do box(name) end
-- The services in a row, then the CDN centered 100 above it.
table.insert(edits, {op = 'layout', ids = services, axis = 'horizontal', gap = 60})
table.insert(edits, {op = 'layout', groups = {{'CDN'}, services}, axis = 'vertical', gap = 100})
for _, name in services do
	table.insert(edits, {op = 'add', type = 'arrow', from_shape = 'CDN', to_shape = name})
end
cx.whiteboard:edit(pane, edits)
return cx.whiteboard:read(pane).view
```

### Session cx

```lua
declare extern type SessionCx with
	function sessions(self): { SessionInfo }
	function layout(self, tab: number): TabLayout?
	function find_tab(self, spec: string, session: number?): number?
	function find_session(self, spec: string): number?
	function tab_of(self, pane: number): number?
	function pane(self, pane: number | string): PaneInfo?
	function read(self, pane: number | string, opts: ReadOpts?): (BlockRead | string)?
	function selection(self, pane: (number | string)?, opts: { max_chars: number? }?): BlockSelection?
	function surface(self, pane: number | string, opts: SurfaceOpts?): (SurfaceTree | string)?
	function view(self, pane: number | string, opts: SurfaceOpts?): (ViewNode | string)?
	function event(self, pane: number | string, ev: { [string]: any }): ()
	function panes(self): { PaneInfo }
	function tabs(self): { TabInfo }
	function focused(self): number?
	function resolve(self, spec: string): number?
	function clear_alert(self, pane: number | string): boolean
	function annotate(self, pane: number | string, note: NoteSpec): boolean
	function unannotate(self, pane: number | string, id: string?): boolean
	function annotations(self, pane: number | string): { NoteSpec }
	function block_types(self): { BlockTypeInfo }
end
```

| Method | Returns |
| --- | --- |
| `panes()` | Every pane of the window, in a tab or parked, as [`PaneInfo`](#ternchromestatus) (`cwd` is always a string here) |
| `tabs()` | Every tab of the window, in every session, as [`TabInfo`](#ternchrometab_title) |
| `focused()` | The focused pane's id, or `nil` |
| `resolve(spec)` | The pane `spec` names, or `nil`: `"@focused"`, a pane id, an exact title, a title in any case, then a program name, parked panes included; among several matches, one in the active tab first, then one in any tab before a parked one |
| `clear_alert(pane)` | Clears the pane's alert, by id or `resolve` spec, where it stands: its inbox entries and its tab's mark go and the focus stays, as when the user has dealt with it in the plugin's own view. `true` when it had an alert, `false` for none or an unknown pane |
| `block_types()` | The block types this window can open on its current host, as `{kind, title, icon, palette, fullscreen}`: the native canvas, then every block of each Ready plugin there (`kind` is `"<plugin>.<block>"`; `palette` is whether the palette offers it, `fullscreen` whether the block has its tab to itself; `icon` is a Tern icon name, `puzzle` for a package's own icon) |

```lua
local pane = cx.session:resolve("nvim")
if pane then
	cx.layout:focus(pane)
end
```

#### Sessions and split trees

`sessions()` returns `{id, name, current, locked, tabs}` for every session.
`find_session` matches an id, then an exact name, then the name ignoring case.
`find_tab` matches a one-based position or title words within the given
session (default current); `tab_of` includes floating blocks. Unknown matches
return `nil`. `TabInfo` additionally includes `session`, `color`, one-based
`position` and focused `pane`; all four participate in chrome cache invalidation.

`layout(tab)` returns `{tab, root, floats, zoomed, focus}` or `nil`.
A `TabTree` leaf is `{pane}`; a split is
`{split = "right"|"down", ratio, [1] = left_or_top, [2] = right_or_bottom}`.
Each float is `{pane, over, corner = "tl"|"tr"|"bl"|"br"}`. These are split
trees, not the TSP trees returned by `surface`.

#### Pane reads and trees

`pane` and `panes` include window-only kind/tab/focused/floating/parked/busy/at_prompt,
current `running = {line, ms}`, `last = {line, status, took_ms}`, exited/error/alert,
browser URL, native path and plugin block kind. Host `tern.pane.list` stays unchanged.
Inspection supplies `program`, `busy`, `at_prompt`, `running`, `last` and `exited`
only for `kind = "terminal" | "agent"`; they are absent for every other kind,
including native and plugin blocks. `tern.chrome.status` keeps its existing
`StatusPaneInfo` payload, including the backing `program` and `busy` for all kinds.

`read` returns `{kind, info, ...}` using each block's actual model: terminal lines
(including TSP surfaces), plugin text, browser URL/title/loading/history, file text
and unsaved edits, git status/commits, SQLite schema/rows/SQL, notebook cells/outputs,
board lanes/cards, processes, profile functions or screen facts. It never runs
browser JavaScript or takes focus. Unloaded states are reported honestly.

`ReadOpts` accepts `as = "table" | "text"` (default table), `lines` (60, max 2000),
`rows` (25, max 500), `max_chars` (8000, max 64000), terminal `scrollback` (true),
and one-based file `from` (default follows the view).

| `kind` | Table fields besides `kind` and `info` |
| --- | --- |
| `terminal`, `agent` | `lines`, `more`, `surface` |
| `plugin` | `title`, `text` (main, dock and layer) |
| `browser` | `url`, `title`, `loading`, `progress`, `error`, `back`, `forward`, `driven` |
| `file` | `path`, `host`, `file_kind`, `mode`, `dirty`, `load`, `first`, `total`, `lines`, `caret`, `selection`; media/hex: `size`, `image`, `hex` |
| `git` | `root`, `ready`, `provisional`, `head`, `upstream`, `operation`, `staged`, `unstaged`, `conflicts`, `selection`, `open`, `commits`, `stashes`, `running` |
| `database` | `path`, `memory`, `phase`, `read_only`, `dirty`, `area`, `schema`, `browse`, `execute`; cached query rows retain SQL NULL and mark unloaded rows |
| `notebook` | `path`, `phase`, `kernel`, `dirty`, `active`, `cells` with source, outputs, tags, index, kind, execution count and state |
| `board` | `path`, `phase`, `view`, `filter`, `hide_done`, `lanes` with title, complete/folded and cards containing text, done, tags, due, subtasks and cursor |
| `canvas` | `canvas`, `phase`, `shapes`, `selected`, `tool`, `look`, `paper`; `error` when it failed |
| `procs` | `sampled`, `totals`, `sort`, `descending`, `tree`, `filter`, `rows`, `selected` |
| `profile` | `process`, `pid`, `take` (a recording has `hosted = true` while the host's session daemon samples it), `show`, `samples`, `functions` with name/self/total, `focus`, `thread`, `query` |
| `screen` | `host`, `display`, `phase`, `failure`, `control`, `frame = {w, h}`; pixels are not text |
| `chooser` | `title`, `choices` (the block types the filter keeps, in order), `selected`, `query` (a new tab or split asking which block to open) |
| `workplane` | `title`, `sheets` (each `pane`, its place `x`, `y` on the plane and the `tiles` hanging off it), `camera = {x, y, zoom}` once its view is mounted |

Row-shaped lists carry `more` (or `<list>_more`) when capped; where supported,
`first`/`total` describe the selected window. `as = "text"` names the limit in
omission markers. Per-kind fields that are unavailable on this build are absent.
SQL NULL cells and uncached whole-row slots are `tern.json.null`; a loaded row is
always a table, even if all its cells are NULL. Empty arrays stay array-tagged.


`selection(pane?, {max_chars?})` returns the text the user has selected in a
block as `{pane, kind, text, chars_clipped?, source?}`, or `nil` when nothing
there is selected (`source`: [Selection sources](#selection-sources)). The text is what copying takes: a terminal's selected cells, else
the window's selection when it starts inside the block (a TSP surface such as
omp's transcript, Carly, block UI), with Markdown list markers and paragraph
breaks kept. `kind` is the block's `read` kind. Without `pane` it reads the
focused pane, then the first other pane holding a selection. `max_chars`
defaults to 8000 (maximum 64000); `chars_clipped = true` marks a cut. File
blocks report their selections as `read` ranges instead. It never focuses or
scrolls anything.

```lua
local sel = cx.session:selection()
if sel then
	return ("%s %d:\n> %s"):format(sel.kind, sel.pane, (sel.text:gsub("\n", "\n> ")))
end
```

#### Selection sources

A selection in a TSP surface (omp's transcript, any program's chat or
blocks, a plugin block) also says where it lies, so a plugin can find the
passage again however often the same words occur: `sel.source` is
`{surface, chat, ranges, more?}`, absent for a terminal's cells.

```lua
type SelectionSource = {
	surface: string, -- the program's surface id (omp's "s:1")
	chat: boolean, -- the surface is a chat transcript
	ranges: { SourceRange }, -- in document order, the first 256 (`more` counts the rest)
	more: number?,
}

type SourceRange = {
	node: string, -- the node's id
	kind: string, -- its kind: "md", "text", "code", …
	from: number, to: number, -- bytes from 0, `to` excluded: text:sub(from + 1, to)
	of: "source" | "drawn", -- which text they count
	text: string, chars_clipped: boolean?, -- what the range covers, cut at max_chars
	message: string?, -- the chat message the node is in
	role: ("user" | "assistant")?, -- whose message
	thought: boolean?, -- inside the reply's thinking
}
```

There is a range per node whose own text the selection covers; a selection
over two messages, or over a paragraph and the code block after it, has
several. Offsets are UTF-8 bytes, so Luau's string functions take them
as they are:

| `of` | `from`/`to` count bytes of | `text` |
| --- | --- | --- |
| `"source"` | An `md` node's Markdown source (its `text` prop): the selection's ends where the rendered text was drawn from, so `**bold**` selected in part maps into the Markdown | The Markdown between them, as written |
| `"drawn"` | The text the node draws itself (a `text` node's spans, a `code` node's lines), as find counts it | That text |

`node` and `message` are the program's node ids. They stay while the
program keeps the node: through redraws, resizes and reflows, folding and
unfolding, scrolling it out of reach and back, and a window reattaching to
the session. A program restarted in the pane (a resumed omp session) names
its nodes afresh, so a plugin that keeps notes across restarts also keeps
each range's `text` and finds it again in that message when its node is
gone. `message` is the node itself or its nearest ancestor with `chatPart`
`"prompt"` (`role = "user"`) or `"reply"` (`role = "assistant"`) — omp's
`omp.user`/`omp.assistant` roles count as those parts
([Documents](/notes/tern/protocol/documents/#chat-capabilities)).

#### Annotations

`annotate(pane, note)` marks ranges of a pane's TSP surface text with a
note: a highlight or an underline over each range's lines and an optional
badge beside them, drawn over the text and never into it. The transcript,
its Markdown and links, selecting, copying and what the program reads stay
as they are. Notes follow the text as it wraps, reflows and redraws, and
show again when a node scrolled out of reach comes back.

```lua
type NoteSpec = {
	id: string, -- 1–64 characters; the plugin's note of the same id is replaced
	ranges: { { node: string, from: number, to: number, of: ("source" | "drawn")? } }, -- 1–16
	surface: string?, -- only on this surface (default: any of the pane's with the node)
	look: ("highlight" | "underline")?, -- default "highlight"
	tone: string?, -- a tone: "accent" (default), "info", "success", "warning", "error", "pending", "neutral", "muted", "user"
	muted: boolean?, -- the tone's quiet variant
	badge: string?, -- 1–32 characters: a small label beside the ranges
	title: string?, -- the badge's accessible description, at most 200 characters
}
```

| Method | Does |
| --- | --- |
| `annotate(pane, note)` | Sets `note` on the pane (an id or `resolve` spec); `false` for an unknown pane. Raises `cx.session:annotate: <why>` for a bad note: an unknown field, no `id`, 0 or more than 16 ranges, a range without `node`, `from` or `to`, offsets that aren't whole numbers from 0 or `to` before `from`, an unknown `of`, `look` or `tone`, a `badge` or `title` too long |
| `unannotate(pane, id?)` | Removes the plugin's note `id`, or all of its notes on the pane without one; `true` when any went |
| `annotations(pane)` | The plugin's notes on the pane, in the order set, as `annotate` takes them |

A selection's ranges are note ranges as they are (their other fields are
ignored), so marking what the user selected is one call. Ranges past the
end of their node's text are cut to it; a range whose node isn't drawn
shows nothing until it is. Overlapping notes all draw, the last set on top.
Each tone wears its own tint in light and dark themes; `muted` takes the
softer one. The badge sits in the margin right of the message when there is
room, else after the range's last line. Notes belong to this window and the
plugin that set them: they go when the pane closes or the plugin reloads or
turns off, so a plugin that keeps them sets them again from its own store
in `window_start` ([         ](/notes/tern/reference/api-shared/#ternkv)). Carly can't set
notes.

A plain click on a note's text (one that selected nothing) or on its badge,
and the pointer coming onto it or leaving it, deliver
[            ](/notes/tern/reference/events/#annotation) to the plugin's window half:
`{pane, id, act}`, `act` being `"click"`, `"enter"` or `"leave"`.

```lua
-- Comment on what the user selected: a quiet highlight with a badge that
-- opens the comment.
tern.command({
	id = "comment",
	title = "Comment on Selection",
	run = function(cx)
		local sel = cx.session:selection()
		if not sel or not sel.source then
			return
		end
		local id = "c" .. tostring(tern.now())
		cx.session:annotate(sel.pane, {
			id = id,
			ranges = sel.source.ranges,
			tone = "warning",
			muted = true,
			badge = "Comment",
		})
	end,
})

tern.on("annotation", function(ev, cx)
	if ev.act == "click" then
		cx:toast("info", "Comment " .. ev.id)
		return true
	end
end)
```

`surface` returns `{surface = {id, title?, role?, mode}, main?, dock?, layer?, more?}`.
It chooses the live surface, else the newest retained inline one. Whole omitted
regions contribute to the top-level `more` count.
Nodes use TSP wire form `{id, k, p?, c?, more?}`; `more` counts omitted descendants.
`SurfaceOpts` accepts `as`, `root` (node id), `nodes` (500, max 5000), `depth`
(default all, max 64), and `max_chars`. `view` takes the same caps and returns
Tern's accessibility subtree `{role, name?, value?, states?, children?, more?}`
without ids or bounds; hidden or unmounted blocks return `nil`.
`event` sends a TSP event to the pane's program for plugins and Carly. A
canvas has no program: there it takes only `action` events (anything else
raises) and delivers each as a click on node `id`, after the calling handler
returns ([Canvas cx](#canvas-cx)).

```lua
return cx.session:read("@focused", {as = "text", rows = 10})
```

### Screen cx

`cx.screen:displays()` returns an awaitable list of local displays with `id`,
`name`, `width`, `height`, `scale` and `primary`. Share one with
`cx.screen:share(id, {how = "view"})`; `"control"` forwards keyboard/pointer
input, and nil or `"main"` selects the primary display. The returned pane id
works with `status(pane)` (phase, host, display, control, frame, failure) and
`stop(pane)` (closes sharing). Both accept session resolve specs too.

### Processes cx

`cx.procs` always addresses the local desktop machine, not the focused remote
host. `list(options?)`, `find(name_or_pid)` and `children(pid)` return awaitables
over the same background sampler as Carly's `processes`/`inspect processes`.
Carly uses `await(...)`; plugins use `:next(function(result, err, cx) ... end)`.

`list` returns `{local, sample, total, more, processes}`. Options are `sort`
(`name`, `pid`, `user`, `cpu`, `memory`, `gpu`, `threads`, `disk`), `descending`,
`name`, `user`, `cwd`, `limit` (default 100, 1–5000), and `tree` (default false).
Text filters combine with AND and match case-insensitive substrings. Names,
PIDs and users default ascending; usage columns descend. Tree output is a
preorder list with `depth` and `context` (a nonmatching ancestor kept for context).
Details include command, executable, parent, cwd, user, state and usage; cwd and
other unknown OS details are nil. `find` returns the busiest name match or exact
PID, nil if absent. `children` returns immediate children, at most 5000.
Ports and port filtering are omitted: the sampler does not collect sockets,
and mapping sockets to owners requires a separate machine-wide OS scan.

`signal(pid, signal)` accepts `terminate`, `kill`, `interrupt`, `hangup`, `stop`
and `continue`; success returns `{pid, signal, signaled=true}`. It signals one
positive local PID directly; errors raise the shared machine-readable
`{kind, message, pid, signal}` envelope.

`open()` returns the pane id of a focused Processes block beside the current
pane (or a new tab when empty). `profile(pid, {seconds=20})` opens a profile block
and returns an awaitable of `{pane, pid, process, samples, functions, ...}` once
sampling and symbolication finish. Duration is 1–3600 seconds. The top 25
functions include `name`, `self` and `total` sample counts; OS profiler failures
reject the awaitable. A closed profile block also rejects it.

```lua
local rows = await(cx.procs:list({name = "rust", sort = "memory", tree = true}))
local p = await(cx.procs:find("rustc"))
if p then
	local report = await(cx.procs:profile(p.pid, {seconds = 2}))
	print(report.pane, report.functions)
end
```

## Actions cx

`cx.actions:list(query?)` returns builtin and plugin palette actions with `id`,
`label`, `group`, `keys` (effective spelled chords), `available`, and optional
`plugin` id. Unavailable commands remain discoverable. Query words match the id,
label and group. `describe(id)` returns one exact id or errors. `keys()` maps
effective chords to action-id arrays, preserving focus-resolution priority.

`cx.actions:run(id_or_exact_label, args?)` returns the same success message as
Carly's `actions` tool; unknown and ambiguous labels error. `cx:action(name, args?)`
is the shortcut to the same dispatch. Closing is noninteractive, like Carly's tool.

On desktop, `report_issue` accepts an optional table with `text`, `kind`
(`"issue"` by default, `"feature"` or `"performance"`), and `submit`. Omit
`submit` to let the user review the draft, choose a screenshot and decide
whether to include logs. A new draft won't overwrite an open one.

```lua
cx.actions:run("report_issue", {kind = "feature", text = "Support this shortcut"})
```

Only with the user's permission, pass `submit = true` and nonblank `text`
to file it directly. This includes version and system details but no log,
screenshot or performance recording. The action starts filing asynchronously;
the window reports the outcome. Use `tern report` for a receipt id. Carly's
`actions` and `run_command` tools take the same fields under `args`.

### Notebook cx

`cx.notebook` uses the same loaded cells, undo history and Python kernel as the
notebook block. Notebook ids are pane ids. Cell ids are stable numeric keys from
`cells`, not row indices; reloading a notebook replaces those keys.

| Method | Result |
| --- | --- |
| `open(path)` | Opens beside the focused pane and returns its notebook pane id |
| `cells(nb)` | All cells in document order, including full source and outputs |
| `run(nb, {cell = id})` or `run(nb, {all = true})` | `Awaitable<{NotebookCell}>`, output snapshots in run order |
| `add(nb, {kind, source, after?})` | New cell id; undoable; default append, `after = 0` prepends |
| `edit(nb, cell, source)` | Undoable source replacement, preserving outputs |
| `kernel_status(nb)` | `NotebookKernel`, current interpreter and execution/input/failure details |
| `kernel_restart(nb)` | `Awaitable<NotebookKernel>`, new kernel idle after an unconfirmed restart |

Cell kinds are `"code"`, `"markdown"` and `"raw"`. Each `NotebookCell` contains
`id`, `nbformat_id`, `kind`, `source`, `count`, `state` (`idle`, `queued`, `running`)
and `outputs`. Outputs retain stream text, MIME-keyed `data` and `metadata`,
execution result `count`, display ids and complete error tracebacks. Python
exceptions are ordinary error outputs, not await failures. Nullable returned
values use `tern.json.null`.

Kernel status includes `status` (`not_started`, `starting`, `idle`, `busy`,
`dead`), `label`, `python`, `version`, `implementation`, `env`, `pid`, `waiting`,
`running`, `input = {prompt, password}` and `dead` (failure message).
Execution and interpreter startup run off the UI thread. Awaits have no
execution timeout; interactive input uses the notebook UI. Already queued or
running target cells cannot be run or replaced through this API. Kernel loss,
notebook closure or replacement/removal of awaited cells fails the await;
resetting the Lua VM cancels the await without stopping the user's kernel.

```lua
local nb = cx.notebook:open("/tmp/analysis.ipynb")
local id = cx.notebook:add(nb, {kind = "code", source = "print(6 * 7)"})
cx.notebook:run(nb, {cell = id}):next(function(cells, err, cx)
	if err then error(err) end
	cx:toast("success", cells[1].outputs[1].text)
end)
```

Carly uses `await(cx.notebook:run(nb, {all = true}))` instead of `:next`.
Operations on a loading or failed notebook raise the real loading/file error.

### Agent cx

`cx.agents:list()` returns agents across every session: agent blocks, and shells
running omp (typed at the prompt; their `command` is `tern.json.null`), both of
`kind = "agent"`: `{pane, command, model, cwd, state, last_message}`. Unknown
metadata is `tern.json.null`. Targets accept pane ids or resolve specs such as
`"@focused"` and an agent title.

- `start({prompt, cwd, command?, how?}) -> pane`: opens like New agent block;
  omitted command and placement use settings. `how` is `"split"`, `"tab"` or
  `"replace_if_alone"`. The window submits the prompt once input is ready, even
  after the launching VM resets.
- `ask(agent, text)`: pastes one prompt and presses Enter; requires ready input.
- Desktop `wait(agent, {timeout?}) -> Awaitable<string?>`: waits until idle, returning
  the last assistant text. Timeout is milliseconds (default 30000). Gone/exited
  agents and timeout reject. Queued/submitted input is not prematurely idle.
- `transcript(agent, {last?})`: chronological `{role, text, tools}` from the omp
  TSP chat. Roles are `"user"`/`"assistant"`; thinking/chrome are excluded, tool
  call metadata/output is retained. Default last=50, max=1000; zero is empty.
  Non-omp agents have no structured transcript.
- `interrupt(agent)`: Ctrl-C, preserving the block.
- `stop(agent)`: closes the block and ends its program without a confirmation.

Working/idle comes from progress OSC 9;4; paused progress or an ask overlay is
`waiting_input`. Plugins use `:next(function(message, err, cx) ... end)` for waits;
Carly uses `await(...)`:

```lua
local pane = cx.agents:start({prompt = "Explain the failing tests", cwd = "/work/app"})
local answer = await(cx.agents:wait(pane, {timeout = 120000}))
return {answer = answer, messages = cx.agents:transcript(pane, {last = 4})}
```

### Git cx

`cx.git` operates on local repositories through the same configured engine as
git blocks. A target is a descriptor returned by `repo`, a path, a local pane id,
or a `cx.session:resolve`-style spec such as `"@focused"`. All methods return
Awaitables: Carly uses `await(...)`; plugins use `:next(function(result, err, cx)
... end)`. Failures reject with git's error; resetting a VM drops late answers.

| Method | Result / meaning |
| --- | --- |
| `repo(target)` | Root, branch, HEAD, upstream, ahead/behind and in-progress operation |
| `status(repo)` | Staged, unstaged and conflict file lists, with rename sources and line counts |
| `log(repo, {limit?, path?})` | Git graph history across refs; default 50, maximum 100000; path follows HEAD file renames |
| `diff(repo, {path?, staged?, rev?})` | Unified text; default unstaged, staged index, or one revision's commit patch |
| `stage(repo, paths)` / `unstage(repo, paths)` | Change only the index; literal repo-relative paths, empty list changes nothing |
| `commit(repo, message, {amend?})` | Commit the index with a full message, optionally amending HEAD |
| `branches(repo)` | Local and remote branch targets, tracking and current state |
| `checkout(repo, name, {detached?})` | Switch branch, create local tracking branch, or detach at a revision |
| `create_branch(repo, name, {at?})` | Create and check out a branch at HEAD or the specified revision |
| `stash_push(repo, {message?})` | Stash tracked and untracked changes |
| `stash_pop(repo, {index?})` | Apply and drop a stash, newest first with zero-based index (default 0) |
| `open(repo, {how?})` | Git pane id; native placement vocabulary, default reuses a block in the tab |

`diff` cannot combine `staged = true` and `rev`. Mutations share the git block's
serialized worker, undo journal and refresh of every open block on the root.

```lua
local repo = await(cx.git:repo("@focused"))
local changes = await(cx.git:status(repo))
await(cx.git:stage(repo, {"src/main.rs"}))
local patch = await(cx.git:diff(repo, {staged = true}))
local pane = await(cx.git:open(repo, {how = "tab"}))
```

### Settings cx

Every preference `settings.json` can hold is available through `cx.settings`,
defaults included (the file keeps only the changed ones).
Root field names are canonical; `terminal.font_size` aliases `font_size`.
Dotted paths name nested fields (`carly.model`, `sqlite.drop.quoted`);
`get` can also read entire subtrees.

| Method | Result |
| --- | --- |
| `get(key)` | Current value or subtree |
| `set(key, value)` | Effective value after the normal clamp and save |
| `set_many(table)` | Atomically applies dotted-key or nested patches; returns all leaf values |
| `list(prefix?)` | Dotted leaf keys mapped to current values |
| `describe(key)` | `{type, enum, range, default, nullable, doc}` derived from Settings |
| `themes()` | Installed theme ids, the values `theme_dark` and `theme_light` take |
| `keybinds()` | User keybind overrides, not the effective keymap |
| `bind(chord, action_or_actions)` | Binds an action or priority-ordered action array |
| `unbind(chord)` | Writes an empty override, leaving the keys to the program |
| `reset(chord)` | Drops the chord's override, however spelled, restoring its default bindings |

Unknown keys, invalid types/enums and overlapping paths fail without changing
preferences. Nested object patches merge; `keybinds` replaces the entire override
map. Numeric values within their storage type clamp through the existing settings
clamp. Null/nil clears optional preferences; `get` returns nil for them.
`list` retains unset keys as `tern.json.null`. Headless sessions remain ephemeral.
`cx.actions:keys()` shows the effective bindings.

```lua
cx.settings:set_many({["carly.model"] = "@smol", notebook = {start_on_open = true}})
cx.settings:bind("cmd+shift+h", "new_tab")
cx.settings:reset("cmd+shift+h")
local font = cx.settings:describe("terminal.font_size")
```

## Sessions and hosts cx

`cx.sessions:list()` returns every named session (`id`, `name`, `host`,
`current`, `locked`, `note`, tab count). `:current()` returns the shown one.
`:create({name?, cwd?})` creates and shows a session on the current host,
starting its first tab in `cwd`. `:switch(spec?)`, `:rename(spec, name)`,
`:close(spec?)`, `:lock(spec?)` and `:unlock(spec?)` accept an exact name or id;
nil and `"@current"` select the shown session. Blank names error.
Close ends programs without interactive confirmation or lock guards; closing
the final session leaves it open and empty.

`cx.hosts:list()` and `:current()` return machines with identity chains,
connection state and detail, measured `rtt_ms` (null when unavailable), and
session/pane ids. Ids pass unchanged to the session and layout namespaces.
Host specs accept a slot, case-insensitive name, address, `"local"` or `"@current"`.

Desktop `:add(address)` returns `Awaitable<ManagedHost>`; Carly uses `await`,
plugins `:next(function(host, err, cx) ... end)`. It resolves when connected
and fails if the connection fails or the host disconnects. First contact
still uses Tern's ordinary key verification: inspect `detail.fingerprint`,
independently verify it, then call `:trust(host, fingerprint)` or use the
host dialog. A mismatching fingerprint errors rather than accepting a key.

`:switch(host)` shows the connected host's last session. `:terminal(host,
{cwd?, command?})` opens and focuses a shell tab there, returning its pane id.
`:disconnect(host)` disconnects and forgets a remote machine; its programs
keep running there. The local host cannot be disconnected.

```lua
local session = cx.sessions:create({name = "Build", cwd = "/tmp"})
local pane = cx.hosts:terminal("local", {cwd = "/tmp", command = "printf hello"})
cx.sessions:switch(session.id)
```

#### Sending to a host's host half

`:send(host, data, {timeout_ms?})` sends `data` (anything JSON holds) to
this plugin's host half on `host` (nil: the current host), whose
[          hooks](/notes/tern/reference/api-host/#messages-from-the-window-half) answer it,
and returns an `Awaitable` of that answer. So a window plugin runs commands
on, or asks anything of, every host it is attached to through its own host
half there, which runs where that host's panes and processes do; no block
needs to stay open on each host to carry them. The plugin must be installed
and turned on on that host.

It fails with why when the host isn't connected, its Tern predates plugin
messages, the plugin isn't running there or has no `message` hook, the
answer isn't JSON, or no answer comes within `timeout_ms` (default 30000,
at most 600000). Only a plugin's window half sends (Carly can't).

```lua
cx.hosts:send("build-box", { op = "run", argv = { "git", "pull" } }):next(function(answer, err, cx)
	if err then
		cx:toast("error", "build-box", err)
	else
		cx:toast("info", "build-box", answer.stdout)
	end
end)
```

### Board cx

Desktop `cx.board` edits Markdown task boards at the card/lane level.
`open(path, {how = "beside"})` returns a board pane; all other methods return
awaitables (Carly: `await(...)`; plugins: `:next(function(result, err, cx) ... end)`).
Board arguments accept a local path or board pane id; relative paths use the
focused local pane's cwd. `how` also accepts `default`, `below`, `tab`, `pip`,
and `preview`.

| Method | Behavior |
| --- | --- |
| `boards()` | Open boards and task/Kanban Markdown files in local pane cwds and checkout roots |
| `read(board, {rows?, from?, max_chars?})` | Common block-reader lanes/cards; default 25 rows, maximum 500; `from` is the first one-based lane; `more` reports omitted data |
| `add(board, {lane, text, tags?, due?, subtasks?})` | Adds a card; returns its opaque id; subtasks are strings or `{text, done?}` |
| `move(card, lane, {position?})` | Moves by card id to lane title/id; one-based position excluding the card, default append |
| `check(card, done)` | Checks/reopens using the board engine's done-lane movement |
| `edit(card, {text?, tags?, due?})` | Replaces only supplied fields; `tags={}`/`due=false` clear those fields; keeps notes/subtasks |
| `remove(card)` | Removes the card with its notes and subtasks |
| `add_lane(board, {title, position?})` | Inserts a lane, default append; returns its opaque id |
| `rename_lane(board, lane, title)` | Renames a lane by exact title or id |
| `remove_lane(board, lane)` | Removes the lane and all its cards |

Tags omit `#`; dates use `YYYY-MM-DD`. Cards/lanes use the `id` from `read`
(or insertion), not row positions. Their ids stay stable across model edits
and Undo, but external file reloads and reopening invalidate them; re-read
afterward. Duplicate lane titles require ids. Moving into Done checks a card;
moving out reopens it. Open boards share the live model, Undo, rendering and
autosave. Closed-file operations retain model identity while disk is unchanged
and use the same engine plus atomic writes off the window thread. Autosave
failures reject while retaining the open board's in-memory edit and Undo.

```lua
local pane = cx.board:open("/repo/TODO.md")
local card = await(cx.board:add(pane, {lane = "Doing", text = "Write docs",
	tags = {"docs"}, subtasks = {"Draft", "Review"}}))
await(cx.board:check(card, true))
local board = await(cx.board:read(pane, {rows = 500}))
```

### Database cx

Desktop `cx.db` opens existing local SQLite databases without creating panes.
Every operation runs on the engine's ordered worker and returns an awaitable;
plugins use `:next(function(result, err, cx) ... end)`, Carly uses `await`.

| Method | Awaited result |
| --- | --- |
| `open(path, {read_only = true}?)` | Opaque numeric connection id, owned by this Lua VM |
| `tables(db)` | Main database's user table and view names, sorted |
| `schema(db, table)` | Stored CREATE SQL; unknown names fail |
| `query(db, sql, {limit = 1000}?)` | `{columns = {string}, rows = {{DbCell}}}` |
| `exec(db, sql)` | `tern.json.null` on success |

Relative paths resolve against the focused pane's cwd, or home without a pane.
Connections live until their Lua VM is dropped. The default uses SQLite's
actual read-only open flags. Only `open(path, {read_only = false})` permits
`exec`; writes autocommit unless the SQL explicitly starts a transaction.
`query` requires one row-producing read-only statement even on writable handles.
It does not rewrite the SQL. `limit` caps returned rows; zero returns only columns.

Rows preserve positions: SQL NULL is `tern.json.null`; text and finite numeric
values are ordinary strings/numbers. Blobs are `{blob = {byte, ...}}`, integers
outside Luau's exact numeric range are `{integer = decimal_string}`, and
nonfinite reals are `{real = "inf" | "-inf"}`. Empty arrays stay arrays.
SQLite failures fail the awaitable; no permission gate separates plugins and Carly.

```lua
cx.db:open("/tmp/catalog.sqlite"):next(function(db, err, cx)
	if err then error(err) end
	cx.db:query(db, "SELECT * FROM products", {limit = 20}):next(function(result, err, cx)
		if err then error(err) end
		cx:toast("success", tostring(#result.rows) .. " rows")
	end)
end)
```

### Browser cx

`cx.browser:call(op) -> Awaitable<BrowserResult>` runs the `tern browser` op
vocabulary. Plugins use `:next(function(result, err, cx) ... end)`; Carly uses
`await`. Answers are `{ok = answer}` or `{error = {kind, message}}`.
Resetting the conversation drops outstanding Carly answers. Browser blocks can
be driven on macOS, Linux and Windows.

`blocks` lists every browser block of the window, the user's included, as
`{block, url, title, owner, shown, driven}`: `owner` is the block a picture
in picture floats over (`nil` when docked), `shown` whether it is on screen,
`driven` whether scripts drive it. Every op that takes `block` takes any of
them. A driven page stays live at its page size while it is out of sight;
`release` hands a block back to the user (the settings scripts gave its page
reset, the block stays).

`open` takes `owner` (the block to float over), optional `url`
(`about:blank`), `corner = "tl" | "tr" | "bl" | "br"` (`"br"`), `width` and
`height` (the page size in CSS px, 1280 × 800 by default), `profile` (a
website data store name, such as a profile the user made; by default the
store Settings › General › Browser › Website data for agents' pages picks,
the agents' own `"agent"` unless changed; `tern.json.null` for the shared
store)
and `show` (`true`), or `how = "beside" | "below" | "over"` to dock the block by
`owner` instead of floating it: a split to its right or below it, or `over` in
its place (the owner parked, its program running) until the page closes. A
docked block takes the focus and lays its page out at its own size; `how` with
`corner` or `show = false` answers `invalid`.
It answers `{block, url}` once the page takes calls. With `show = false` the
block opens parked, in the session's deck, instead of floating: it never
appears on screen or takes the focus, its page runs at `width` × `height`
and every op works on it as on a shown one (`state` reports that size,
`viewport` changes it, `shown` stays `false`). Dealing its card shows it.

`snapshot` takes `block`, optional `root` (ref or CSS selector), `depth`, `nodes`
(400, max 3000), `mode = "outline" | "text"`, and `format = "tree" | "text"`.
It returns URL/title, tree or text, omitted nodes and iframe metadata. Interactive
elements get stable isolated-world refs; password values are masked and hidden
nodes omitted. It never arms Tern's driven-page/dialog policy, but evaluating a
native page installs the platform's driver delegate.

`act` takes `block`, `ref`, `action = "click" | "fill" | "press" | "select" |
"check" | "uncheck" | "hover" | "scroll"`, optional `text`, `keys` (chord string or
array), `dx` and `dy`. It uses trusted input where possible; stale refs fail with
`not_found`. Carly can use every browser operation with ordinary window-plugin
capabilities.

`pick` takes `block` and puts its page in element-picker mode: the element
under the pointer is outlined, a click picks it (the page doesn't see the
click) and Escape cancels. It answers `{picked, url, title}`, `picked` being
`{ref, selector, tag, role, name?, text?, value?, box = {x, y, width, height}}`
(`box` in viewport CSS px, password values masked), or `{cancelled = true,
url, title}`. `ref` is a snapshot ref, so `act` takes it. A newer `pick` on
the page cancels a waiting one; navigating ends it with `failed`. Like
`snapshot`, it never makes the block driven.
Headless snapshots fail with `failed: a headless session shows no pages`; sync
`session:read` still supplies URL/title.

```lua
local page = await(cx.browser:call({op = "snapshot", block = pane}))
if page.error then error(page.error.message) end
return page.ok
```

### Layout cx

```lua
declare extern type LayoutCx with
	function new_tab(self, launch: Launch?, reveal: Reveal?): number?
	function split(self, target: number, dir: Dir, launch: Launch?, reveal: Reveal?): number?
	function focus(self, pane: number): ()
	function close(self, pane: number): ()
	function move(self, pane: number, target: number, dir: Dir | "swap", reveal: Reveal?): boolean
	function resize(self, pane: number, dir: Dir, cells: number): boolean
	function tab(self, spec: TabSpec, reveal: Reveal?): (number?, string?)
	function move_to_tab(self, pane: number, tab: number, reveal: Reveal?): (boolean, string?)
	function move_to_new_tab(self, pane: number, session: number?, reveal: Reveal?): (number?, string?)
	function float(self, pane: number, over: number?, corner: Corner?, opts: FloatOpts?): (boolean, string?)
	function dock(self, pane: number, target: number?, dir: Dir?, reveal: Reveal?): (boolean, string?)
	function park(self, pane: number): (boolean, string?)
	function unpark(self, pane: number, reveal: Reveal?): (boolean, string?)
	function even(self, tab: number): ()
	function name_tab(self, tab: number, name: string?): ()
	function color_tab(self, tab: number, color: TabColor?): ()
	function order_tab(self, tab: number, position: number): ()
	function rename_session(self, session: number, name: string): (boolean, string?)
	function snapshot(self): LayoutSnapshot
	function restore(self, snap: LayoutSnapshot): (boolean, string?)
	function arrange(self, spec: Arrange): ({ TabArrangement }?, string?)
end

type Dir = "right" | "down" | "left" | "up"
type Corner = "tl" | "tr" | "bl" | "br"
type TabColor = "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink"
type Reveal = { focus: boolean? }
type FloatOpts = { focus: boolean?, size: { number }? }
```

| Method | Behavior | Returns |
| --- | --- | --- |
| `new_tab(launch?)` | Opens a tab in the current session running `launch`, makes it active | The new pane, or `nil` when `launch.block` names a type the host lacks |
| `split(target, dir, launch?)` | Splits pane `target` with a new pane on its `dir` side, on `target`'s host, in `target`'s directory unless `launch.cwd` is set; the new pane takes its tab's focus | The new pane, or `nil` when `target` is in no tab or the block type is missing |
| `focus(pane)` | Focuses the pane (in this window) and clears its alert at once, as the user seeing it does; focusing back in the same callback leaves it cleared | nothing |
| `close(pane)` | Raw session close for plugins and Carly | nothing |
| `move(pane, target, dir, reveal?)` | Moves pane to target's edge, or swaps for `"swap"`; reveals by default for plugins and Carly | `true` when it moved, `false` when it was refused |
| `resize(pane, dir, cells)` | Moves the pane's nearest divider toward dir by about cells; negative moves it the other way | `true` when a divider moved, `false` when none did |
| `tab(spec)` | Builds a workspace tab and names it | The tab id (`nil` when its first pane can't start), then an error string when any pane couldn't start ([Workspaces](#workspaces)) |

`split`, `move` and `resize` raise ``unknown direction `<dir>` (right, down,
left or up)``. `move` refuses (returns `false`) to move a pane to another
host.

`Reveal` is `{focus = boolean}`. Plugins and Carly share the same defaults:
creation reveals as before, `move` focuses the moved block, and a default
`split` hands its target tab's focus to the new block without switching tabs.
Explicit true reveals the result; false preserves shown focus.

`move_to_tab` puts a block beside the destination tab's focused leaf;
`move_to_new_tab` makes a final tab in the block's own or specified session.
Cross-host moves refuse. `float` defaults to the leaf taking over the old
area and its nearest corner; an existing float may be re-placed. `dock`
defaults to the original split when still valid, else beside the owner.

`float`'s options are `Reveal` plus `size = {w, h}`, the float's size while it
glances (focusing it still grows it, as for any float). Each value up to 1 is
that share of the frame it floats over (`{0.4, 0.3}`); above 1 it is about
that many terminal cells (`{80, 24}`: columns wide, rows tall under the
float's head strip). The two may mix. The size is worked out against the
window as it is at the call, kept like a size the user dragged, and clamped
by the layout: at least 240 × 150 px, at most a share of the frame. Floats
still snap to a corner; there is no free position. A size that isn't two
positive numbers raises ``size must be {w, h}: …``. When the float lands but
its size can't be worked out yet (the window has not laid out, or no terminal
has measured its cell), `float` returns `true` and why the size was not
applied. Calling `float(pane, nil, nil, {size = …})` on a float resizes it in
place. The [             ](/notes/tern/reference/events/#float_moved) event says where the user
drops a float they drag.

`park` takes a block out of its tab into its session's deck of parked panes,
as **Park pane** (⌃⇧↓) does, with its program still running: its split
collapses, or its tab closes when it was the tab's only block. It returns
`false, why` for an unknown or already parked block. `unpark` deals a parked
block into the current tab beside its focused block, as **Parked panes** does,
and returns `false, why` for a block that isn't parked. To place a parked
block elsewhere, `move`, `move_to_tab`, `move_to_new_tab`, `float` with `over`,
`arrange` and `focus` all take it straight from the deck. A parked block has
`parked = true` and no `tab`.

`even` equalizes splits by tab id. `name_tab` clears the explicit title for
nil/blank; `color_tab` clears for nil; both raise for a tab that does not
exist, naming the session's tabs. `order_tab` uses a one-based session
position. `rename_session` refuses a blank name or unknown session.
`snapshot` captures trees, floats, names, colors, order and parked panes, not
programs.
`restore` returns `false, why` if blocks opened/closed or a saved session
disappeared; otherwise restores without stealing shown focus.

Carly's first mutation in a turn captures one snapshot. A changed arrangement
offers one **Carly rearranged your workspace** toast with **Undo** at the
turn boundary. Undo refuses safely if its blocks no longer match. Restored tab
titles and the selected fill appear immediately, without new-tab entrance motion.

#### One-call grouping

`arrange` regroups a session atomically:

```lua
local tabs, err = cx.layout:arrange({
	tabs = {
		{name = "Build", color = "teal", blocks = {"cargo"}, split = "rows"},
		{tab = "2", name = "Logs", blocks = {}}, -- rename-only
	},
	rest = "keep",
})
```

`session` may be an id or name (default current). `tab` may be an id or a
`find_tab` spec; `blocks` accept ids or `resolve` specs such as `"@focused"`.
An absent tab reuses the tab holding most of the group's blocks (ties:
first), else creates one. Empty blocks move nothing into the tab, allowing
rename-only calls. The groups' existing tabs trade their places in the supplied
order and new tabs follow the last of them; untouched tabs keep their places,
so a rename moves no tab. Omitted `split` preserves the target tree,
appending incoming blocks; `columns`, `rows` or balanced `grid` rebuild it.
Unmentioned blocks stay put (`rest = "keep"`) or collect in one trailing
**Other** tab (`"last"`); a parked block named in a group leaves its deck for
the group's tab. Empty tabs close without ending programs.
Validation rejects unknown, duplicate or cross-host blocks before changing
anything. The result contains `{id, position, name, blocks}` for every
resulting session tab. Focus stays on the same block and follows its tab.

The direct Carly `arrange` tool takes the equivalent JSON, except that a
numeric `tab` text is a tab id (never a position), and answers with
the same capped window outline as each request's context, including split
trees. Carly uses that outline for orientation and the shared Lua APIs for
focus, tab switching, file/URL opening and terminal creation.

### `Launch`

```lua
type Launch = {
	cwd: string?,
	command: string?,
	block: string?,
	args: { string }?,
}
```

| Field | Meaning |
| --- | --- |
| `cwd` | Working directory (default: where a new tab or split starts) |
| `command` | A command line the pane's login shell runs instead of an interactive shell |
| `block` | A plugin block kind `"<plugin>.<id>"`; the pane runs that block instead (and `command` is unused) |
| `args` | The block's launch arguments |

No `launch` (or an empty one) runs a shell.

Carly's `new_tab`, `split` and workspace `tab` launches use the anchor block's
machine and directory, ignoring the new-tab Home preference; `split` anchors to
its target. `~` and `~/…` expand on that machine. An SSH-hop directory reported
by OSC 7 must belong to an attached host, otherwise the launch fails before
changing the window. When the directory's host differs from the split target's,
Carly opens a tab on that host instead of reusing the remote path locally.
Ordinary plugin launch defaults are unchanged.

### Workspaces

```lua
type TabSpec = {
	cwd: string?,
	name: string?,
	split: Dir?,
	ratio: number?,
	launch: Launch?,
	[number]: TabSpec,
}
```

`cx.layout:tab(spec)` builds a tab from a tree. A node with `[1]` and `[2]`
is a split between them along `split` (default `"right"`), with `ratio`
setting the first side's share (default half); a node without
them is a leaf that runs its `launch`. `cwd` is inherited downward until a
node names its own, and a leaf's `launch.cwd` wins over both. `name` on the
root names the tab, whether or not it is the active one when the build
ends. A `launch` on a node that has children is ignored.

The leftmost leaf opens the tab; the tree is then filled by splitting, `[1]`
before `[2]` at each level. `tab` returns two values: the tab's id, and an
error string when a pane couldn't start (`nil` when all did).

- When the leftmost leaf can't start (its `launch.block` names a kind no
  Ready plugin on the host defines), no tab opens: ``nil, "could not start
  block `<kind>`"``.
- When a split's new side can't start, that side and everything under it
  are left out, the rest of the tree is still built and the tab is named:
  ``<id>, "could not start block `<kind>`"``. Several are listed,
  comma-separated; a `command` leaf shows as `` `<command>` ``.

Nothing is toasted for you; report the error the way your plugin should:

```lua
local tab, err = cx.layout:tab(spec)
if err then
	cx:toast("error", if tab then "Workspace opened incomplete" else "Workspace not opened", err)
end
```

```lua
tern.on("window_start", function(cx)
	cx.layout:tab({
		name = "stencil",
		cwd = (tern.getenv("HOME") or "") .. "/work/stencil",
		split = "right",
		{ launch = { command = "nvim" } },
		{
			split = "down",
			{ launch = { command = "cargo watch -x check" } },
			{},
		},
	})
end)
```

## Related pages

- [Commands, Keys, and Overrides](/notes/tern/guides/commands/),
  [Routing Opens and Links](/notes/tern/guides/routing/),
  [Chrome and Styling](/notes/tern/guides/chrome/), [Layout and Workspaces](/notes/tern/guides/layout/).
- [Built-in Actions](/notes/tern/reference/actions/) for command ids and action names.
- [Events](/notes/tern/reference/events/) for window event payloads and ordering.
