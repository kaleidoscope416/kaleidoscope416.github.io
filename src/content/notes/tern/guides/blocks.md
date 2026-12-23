---
title: "Blocks"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A plugin block is a pane whose program is your Lua. It lives in the session
daemon's pane table like a shell, so every window, the iOS app and the web
client show it, and it survives closed windows, plugin reloads and daemon
restarts. This page covers how a block is defined, rendered, driven by keys,
events and background work, saved and restored, and opened.

## What a block is

A block type is declared in the manifest. Each running block is one pane on
the host. A block with a service keeps:

- **state**, the value your `init` returns, kept on the plugin's worker;
- **a view**, either the surface tree your `view` returns or a separate UI
  bundle driven by the data your `model` returns;
- **a saved value**, what your `save` returns, stored with the pane by the
  daemon.

For a `view` block, replicas draw the host's surface tree and send back
events. With a UI bundle, the native window runs the UI locally. The web
client draws the same native primitives from updates supplied by the host.
The block's service state stays on the host in both cases.

## Declaring and defining

```toml
[[blocks]]
id = "list"
title = "Checklist"
```

The block's kind is `<plugin>.<id>`, here `checklist.list` for plugin
`checklist`. `title` labels the palette row "New Checklist block" and is the
pane title until your `title` handler gives one. The optional keys `icon`,
`files` and `palette` are in [Manifest Reference](/notes/tern/reference/manifest/).

The service entry implements it with `tern.block.define(id, def)`:

| Field | Required | Called |
| --- | --- | --- |
| `init(cx, args, saved) -> state` | yes | When the block starts, and when it restarts after a reload or a daemon restart |
| `view(state, cx) -> {main?, dock?, layer?}` | without `ui` | After a handler or `cx:render()` updates the view |
| `model(state, cx) -> any` | with `ui` | Instead of `view`; returns the bundle's serializable data |
| `title(state) -> string?` | no | After rendering |
| `unmount(state, cx)` | no | When the block closes, exits, or moves to a reloaded package |
| `key(state, key, cx) -> boolean?` | no | For each key press and paste while the pane has focus; return exactly `false` for a key that changed nothing |
| `event(state, ev, cx)` | no | When someone acts on the view's nodes |
| `resize(state, cols, rows, cx)` | no | When the pane's size in cells changes; without it the block re-renders on its own |
| `save(state) -> any` | no | After every handler (except a `key` that returned `false`), and on `cx:save()` |

For a `view` block, the definition also controls how its surface draws (`features`, for
native editing and Tern's prompts, is in
[Host API](/notes/tern/reference/api-host/#blockdef)):

| Field | Default | Meaning |
| --- | --- | --- |
| `mode` | `"screen"` | `"inline"` grows the block down the pane like a terminal transcript: `main` scrolls with the pane's scrollback while `dock` stays at its bottom, and once the block ends its `main` stays in the pane as a transcript. Any other value than `"screen"` or `"inline"` fails the plugin when the block is defined: `tern.block.define: <id>: unknown mode "<x>" (screen, inline)` |
| `chat` | `false` | `true` makes the block a chat: `main` holds the transcript and `dock` the composer, their nodes marked with `chatPart` and `composerPart` ([Documents](/notes/tern/protocol/documents/)). Tern draws it in the user's chat style and treats the pane as an agent (the Agent chip, the Agents widget, `cx.agents`, Carly), prompting it through `send` events when its `features` list `"send"`. A value that is not a boolean fails the plugin |
| `font` | `"mono"` | `"sans"` draws the block in the UI face, as Tern's own apps are, with ids, paths and numbers in tabular figures through span tokens and `mono` table columns, and only code in mono (see [Designing Views](/notes/tern/guides/design/#typography) and [Surfaces](/notes/tern/protocol/surfaces/#open-and-close)). Any other value than `"sans"` or `"mono"` fails the plugin when the block is defined: `tern.block.define: <id>: unknown font "<x>" (mono, sans)` |

A block declared but not defined when its service finishes loading fails the
plugin. Every service call has the host's 2 s budget.

## Client-side UI bundles

Set `service = "host.luau"` and add a `[ui.main]` table with
`entry = "ui.luau"` to the manifest (a block type with `ui = "<name>"` mounts
another entry). The service keeps `init`, `event` and `save`, and returns
serializable data from `model` instead of constructing a surface from `view`.
The entry's `styles` supplies optional CSS confined to its mounts.

`ui.luau` returns a `mount(ui, model)` function and optional
`update(ui, model)`, `event(ui, ev)` and `unmount(ui)` functions.
The `ui` API writes to a keyed tree. Updating a leaf keeps its node and
interaction state. A service-less bundle can omit `service`; its model
starts with `kind` and `args`.

```lua
return {
    mount = function(ui, model)
        ui.el("summary", "", "p")
        ui.text("summary", model.summary)
    end,
    update = function(ui, model)
        ui.text("summary", model.summary)
    end,
}
```

Use local fields, scrolling and other native primitives for interaction.
`ui.bind(key, name)` subscribes to an event: `click`, `dblclick`,
`contextmenu` (a secondary press, ⌃-click or touch long press),
`pointerdown`, `pointerup`, `pointermove`, `pointercancel`, `pointerenter`,
`pointerleave`, `wheel`, `scroll`, `focus`, `blur`, `focusin`, `focusout`,
`keydown`, `keyup`, `input`, `submit`, `drop` or `dismiss`. The handler's
`ev` carries `key`, `ev` (the name), `value` (a field's text or the DOM key
name), the innermost keyed `target`, the `shift`/`alt`/`primary`/`secondary`
modifiers (`primary` is ⌘ on a Mac, Ctrl elsewhere), `button`, `clicks`,
`x`/`y` from the node's corner, `clientX`/`clientY`, wheel `dx`/`dy`, a
field's `anchor`/`caret`, for `scroll` the offset (`scrollLeft`/`scrollTop`,
also `dx`/`dy`) with the visible box (`clientWidth`/`clientHeight`) and the
content (`scrollWidth`/`scrollHeight`), and for pointer events `pointerId`,
`pointerType` (`"mouse"`, `"pen"` or `"touch"`), `isPrimary`, `pressure`
and `time`. `pointermove` arrives at most once a frame per pointer with the
latest position (`coalesced` counts the moves folded into it) and never while
the node is hidden; a release delivers the pending move first, so a slider
or scrubber settles where the pointer let go, and a `pointercancel` drops
it. Key events never fire while an input method composes, and `keydown`
only observes: to take a key, claim a chord with
`ui.shortcut(key, "shift+down", "extend")`. It counts only while focus is
inside that node and arrives as `ev.ev == "shortcut"` with the action as
`value`; a text field keeps its editing keys and Tab always moves focus.
Give it a label, `ui.shortcut(key, "cmd+k", "clear", { label = "Clear", category = "Log" })`,
and the command palette and Settings › Keyboard list it with its keys while
focus is inside that node; choosing it there sends the same event. Nothing
is claimed outside that scope.
`ui.follow(key)` keeps a scrolling log at its end as it grows until the user
scrolls back, and resumes once they return to the end (`ev.ev == "follow"`,
`value` `"1"` or `"0"`, reports each change); `ui.scroll_into_view(key,
"nearest")` brings any of the bundle's elements into sight.
`ui.canvas(key, items)` draws rectangles, paths, text and images inside
`clip` and `transform` groups, in CSS px of the node's box. An image is one
the UI entry declares (`[ui.<name>] images = ["logo.png"]`, PNG), named by
its file stem; nothing is fetched. A click on a named
region sends `hit`, the region under the pointer sends `hover` as it
changes, and pointer and wheel events over the canvas carry that region as
their `value`.
`ui.slider(key, { label = "Zoom", steps = { "50%", "100%", "200%" }, value = 1 })`
makes an empty node a native slider over those steps: pressing or dragging
it and ←/→, Home and End move it, `ev.ev == "step"` reports each step it
moves to and `"change"` the one it ended on (0-based, as `value`).
`ui.split(key, first, grip, second, basisPoints, column)` binds a divider
between three children; a drag reports `ev.ev == "resize"` with the first
pane's fraction on release.
`ui.menu(key, rows, { x = ev.clientX, y = ev.clientY })` shows a Tern menu
below the node or at the pointer and answers once with
`ev.ev == "menu"` and the chosen row's id (`""` when dismissed);
`ui.confirm(key, { title = "Delete?", confirm = "Delete", destructive = true })`
shows a modal alert answering `"confirm"` or `"cancel"`. Tern draws both,
moves focus into them and back, and handles their keys.
`ui.focus(key)` moves focus within the bundle, and
`ui.motion(key, { flip = 280, exit = 160 })` lets a node glide to new places
and fade out when removed. If you supply an `event` handler, call
`ui.send(key, name, value)` inside that handler for events the service should
handle; without one bound events are forwarded. The service's `event` hook
gets the same fields.

`tern.kit.view()` renders declaratively over the same keyed tree: each
`view.render(ui, "", nil, function(root) … end)` declares the whole tree and
the view sends only what changed, moves children with the fewest inserts and
removes what the pass left out, with its bindings. `kit.el(parent, key, tag,
props)` keys a child in its parent's scope (`parent.key .. "/" .. key`);
`kit.place(scope, key, parent, tag, props)` keys it in another scope, so a
node that moves between parents keeps its element, focus and draft. Props
are `class`, `text`, `icon`, `svg`, `value` (a field's text, never echoed
back over typing), `on` (event handlers, bound on first use and called from
`view.event(ui, ev)`), `keys` (claimed chords), `debounce`, `drag`, `motion`,
`swipe`, `layer`, `anchor`, `vlist`, `follow` (true keeps a scroller at its
end; false lets go), `canvas` (the drawing's items, sent again only when
they differ), `split` (`{ first = "a", grip = "g", second = "b", bp = 4000,
column = false }`, naming children this pass declares; a dragged basis is
an echo, the old one a reset), `slider` (`{ label, min, max, step, unit,
value, format, disabled }`, drawn natively; a range the step doesn't divide
still ends at `max`) and attributes. Dropping `canvas` or
`slider`, or changing a split's slots or axis, draws the node again empty.
`kit.memo(node, dep)` skips an unchanged subtree, `kit.provide`/`kit.use`
pass context down, `kit.on(node, ev, fn)` adds a handler to a node the pass
declared, `kit.slot(node)` keeps state that retires with the node, and a virtual list's
`row` hook renders each row with `view.render(ui, rowKey, props, fn)`
(`view.forget(rowKey)` in `retire`). A key declared twice in a pass is an
error. The kit's helpers (`button`, `toggle`, `checkbox`, `segmented`,
`tabs`, `field`, `search`, `toolbar`, `chip`, `empty`, `dialog`,
`swipeActions`, `kbds`, `facts`, `detail` and more) draw on a view and take
a product's class names from `kit.style(root, {...})`. `kit.select` opens
Tern's menu on its options and steps with ↑/↓, `kit.switch` toggles on a
press, Space or Return, `kit.slider` is that native slider and reports
values in your model's units, `kit.tooltip` shows next to its trigger (with `hover`,
on a resting pointer or keyboard focus), and `kit.table` keys rows by `id`,
sorts from its headers and selects with clicks, ↑/↓, Home, End and Return;
their handlers get the event last.

`ui.after(ms, fn, owner)` and `ui.every(ms, fn, owner)` schedule `fn(ui)`;
`ui.cancel(id)` stops one. A timer with an `owner` key ends when that node is
removed, and every timer ends with the instance. `require(name)` loads only
its entry's `modules`, by file stem, once per instance; a module cycle or
error faults that instance. `tern.i18n.t(key, args)` formats the entry's own
`locales`, else the package's `ui.*` messages.
The bundle cannot run programs, make network requests, or access the window
API. It reaches native data only through `ui.cap`, under the capabilities its
entry declares and you approved in Preferences › Plugins: `git` (`status`;
`stage`/`unstage` with `git.write`), `files` (`list`, `read`; `write` with
`files.write`), `db` (`tables`, `rows` of a SQLite file, read only), `session`
(`panes`), `settings` (`get`; `set` with `settings.write`), `clipboard`
(`copy`), `board` (`read`; typed edits with `board.write`, of a board block
in the instance's own window, named by pane; in a browser tab boards only
read, since the windows showing a board own its edits) and `procs`. Files
are opened from the pane's directory one folder at a time without following
a symbolic link (on Windows, any junction or other reparse point; names
Windows reads differently, such as `CON`, `a.txt:stream` or a trailing dot,
are refused too). Hosts other than macOS, Linux and Windows refuse file and
SQLite requests. A SQLite file
is read through that same checked handle into a private read-only snapshot,
and refused while it is being written (a `-wal` or `-journal` file beside
it, WAL mode, or on Windows a writer holding it locked). Git takes only literal repository paths and relies on
git's own refusal of paths outside the worktree or behind a symbolic link. Writes and `copy` happen only
inside a click, key press or submit in that instance. Everything is
answered through `reply(ui, ticket, ok, value)` on the instance's own
connection: a remote host's pane is served by that host's daemon, which
checks its own approvals, and a browser tab gets the same through the
daemon that runs its instance. A script error or a hook exceeding its execution budget faults
that instance, not the window. See the `longrun` SDK example for a complete
service and UI bundle.

### Window mounts

A plugin with a `window` entry can show any of its `[ui.<name>]` entries
without a pane (`tern.ui.mount(id, { ui = "<name>", slot = … })`, `main` by
default): in the sidebar, the widget bar, a popover, a modal, a context menu
or one of its own command lens blocks. The window entry supplies the model
and hears the bundle's events. Switching tabs never hides a window mount. A
mount leases its entry's approved capabilities like a pane's instance, and
its model's `nativeLeaves` show the host's own picker for a terminal or page
on its connection; `cx.cap:embed(kind, "<mount id>", token, pane)` shares
one with a mount of the plugin's own.

```lua
local tern = require("tern")
tern.ui.mount("queue", {
    slot = "sidebar.panel",
    model = { summary = "3 jobs" },
    event = function(ev)
        if ev.key == "clear" and ev.ev == "click" then
            tern.ui.update("queue", { summary = "No jobs" })
        end
    end,
    closed = function(reason) end,
})
tern.ui.update("queue", { summary = "2 jobs" })
```

`inline.lens` also takes `pane` and the plugin's `lens` id and mounts in that
pane's newest block of the lens. `closed` hears `"dismissed"` (Escape, or a
press outside a popover or menu), `"detached"` (the lens block closed) or
`"failed"` with the error; `tern.ui.unmount(id)` removes a mount without
calling it. Reloading the plugin removes its mounts. Terminal and web leaves
are granted only to panes, so window mounts cannot embed them.

To display a native code, diff or Markdown leaf, put its text in
`model.nativeLeaves[token]` with `kind = "code"`, `"diff"` or `"markdown"`,
then call `ui.embed(key, "native", token)`. `kind = "code"` can also set `lang`.

A `"terminal"` or `"web"` leaf requests an existing view rather than
accepting a pane ID, file path or URL in its model. Declare `terminal.embed`
or `web.embed`. The user chooses a source in Tern, or the owning window
plugin grants one from the same connection with
`cx.cap:embed(kind, recipientPane, token, sourcePane)`. A terminal grant is
live and read-only; it does not type into the source. Private HTTP(S) web
leaves are supported on macOS and Linux. A grant ends when either pane
closes or its connection is replaced.

## The block `cx`

Every handler except `title` and `save` receives the block's `cx`. There is
one per running block, so timers and process callbacks may keep it, but
retaining it neither keeps the block alive nor cancels background work.
After the block ends, `render`, `save`, `exit`, `frame` and `blob` requests
are ignored when applied if no block is running in that pane (`blob` still
returns its computed id). The checks are pane-based, not a retained-context
lifetime token. `toast`, `open` and `copy` are not guarded by block liveness
and can still affect the windows after the block ends.

| Member | Meaning |
| --- | --- |
| `cx.pane` | The pane's id on its host |
| `cx.cwd` | The pane's working directory when the block started, or `nil` |
| `cx.cols`, `cx.rows` | The pane's size in cells, updated before `resize` runs |
| `cx:render()` | Re-renders: `view`, title and `save`, as after a handler |
| `cx:save()` | Runs `save` and stores the result now if it changed |
| `cx:exit(code)` | Ends the block with exit status `code` |
| `cx:frame(ops)` | Sends raw surface protocol frame ops |
| `cx:blob(bytes, mime)` | Sends bytes (an `"image/png"`, say) and returns the blob id for an `image` node's `blob` prop |
| `cx:status(state, opts)` | Says what the block is doing (`"idle"`, `"working"`, `"blocked"`, `"done"`, `"error"`; `nil` clears), with `opts.msg`, `opts.kind` and `opts.progress`, as a program's OSC 7501 report: the tab, the inbox and the Agents widget show it ([Host API](/notes/tern/reference/api-host/#block-cx)) |
| `cx:toast(level, text, sub?)` | A toast in the windows showing the pane |
| `cx:open(target)` | Opens a path or URL in those windows, through their routes |
| `cx:copy(text)` | Copies to their clipboard |

Requests made through the `cx` are queued and applied after the current
handler returns, in order, so no handler runs inside another.

## The render cycle

You never send a view yourself. After every handler (`init`, `key` unless
it returned exactly `false`, `event`, `resize`) and every `cx:render()`,
the worker:

1. calls `view` and diffs the result against the last view it sent;
2. sends one frame with the changes, if there are any;
3. calls `title` and sends the title if it changed;
4. calls `save` and stores the result if its JSON changed.

A resize of a block without a `resize` handler runs steps 1 to 3: the view
may read `cx.cols` and `cx.rows`, but nothing changed the state to save.

The `cx` requests the handler and `view` made apply after these steps, so a
`cx:frame` sent from `view` follows the frame of its changes: its ops (a
`reveal`, a `focus`) can name the nodes this render adds.

So the model is: mutate `state` in a handler, return, and the view follows.
A handler that raises loses its call, is reported as a toast "Plugin
*name*: list.key failed", and the render after it still runs. A `view` that
raises or returns something malformed is reported the same way, and the last
good view stays on screen.

## Regions, node ids and keys

`view` returns up to three regions:

| Region | Where |
| --- | --- |
| `main` | The block's area |
| `dock` | A strip under it |
| `layer` | A layer over it, for sheets and overlays. What you draw in it takes clicks; the rest of it lets them through to `main` |

A region you leave out shows nothing. Each region's root node is the region
itself: Tern draws its children into the pane, and applies the root's
`role` prop to the region element, but doesn't draw the root's own content.
Make every region root a container, such as `ui.col({ … })`; a bare
`main = ui.text(…)` shows nothing.

The worker names every node so it can diff views. A region's root is named
after the region (`main`), and each child is `<parent id>.<key>`, where
`key` is the child's `p.key` when it has one (a string or a number), else
its 0-based index among its siblings:

```text
main                 ui.col({ listing })
main.items           the list, p.key = "items"
main.items.i7        an item, p.key = "i7"
main.items.i3        an item, p.key = "i3"
dock.0               the dock's first child, unkeyed
```

Between two views, a node with the same id and kind gets only its changed
props; a text node whose text grew by a suffix gets an append; a kind
change replaces the node; children that disappear, appear or move are
deleted, added and moved by id.

Keys matter for anything that can be reordered, inserted or deleted.
Unkeyed, the third item of a list is `main.items.2` whatever it shows, so
deleting the first item shifts every id: each row gets rewritten, and Tern's
view state (scroll position, focus, a section's collapsed state) stays with
the old position instead of the item. Keyed by something stable, such as
an item id, a row keeps its id and its view state wherever it moves, and
the diff only moves it. Two siblings with the same key are an error
(`main.items: duplicate child key "i3"`), and that view is rejected.

Ids are also how a view refers to its own nodes: a list's `selected` prop
holds the id of the selected item, and events report the node acted on in
`ev.id`.

## Keys and paste

When the block's pane has focus, keys reach it the way they reach any
program: the window's key bindings take the keys they bind first, and every
other key goes to `key`:

```lua
key = { name = "j", text = "j", ctrl = false, alt = false, shift = false, meta = false }
```

`name` is the key: a lowercase character (`"a"`, `"+"`) or a named key
(`"enter"`, `"tab"`, `"backspace"`, `"escape"`, `"space"`, `"up"`, `"down"`,
`"left"`, `"right"`, `"home"`, `"end"`, `"page_up"`, `"page_down"`,
`"delete"`, `"f1"` to `"f35"`, …). `text` is what the key types, when it
types something. `meta` is Cmd on macOS. The full list is in
[Host API](/notes/tern/reference/api-host/#key).

A paste arrives as one call with `name = "paste"` and `text` holding the
pasted text, newlines included.

`key`'s return value decides whether a render follows. Return exactly
`false` when the key changed nothing: the worker skips the render and the
save, so keys the block ignores cost no `view` call. Any other return
(`true`, or nothing at all) renders and saves. A handler that changes the
state and then returns `false` leaves the view (and the saved state) behind
until something else renders it, so return `true` (or nothing) from every
branch that changes something and `false` only for keys you don't use. The
return value doesn't route keys: a key `key` ignores is not passed anywhere
else.

When the pane resizes, `cx.cols` and `cx.rows` change and the block
re-renders, so a `view` that lays out by `cx.cols` follows the pane with no
`resize` handler. A `resize` handler runs first when there is one (to
recompute something from the new size), then the block renders and saves;
without one it only renders.

## Events from the view

Nodes with an `actions` prop send events when clicked. With
`p.actions = { click = "check=7" }` on a node, `event` receives:

```lua
ev = { ev = "action", id = "main.items.i7", act = "check", value = "7" }
```

The name is split at its first `=` into `act` and `value`, and `mods` lists
the modifiers held, when any. `event` also receives `select`, `activate`
and `toggle` events from nodes that ask for them, and `change` events from
checkboxes and radios ([Forms and controls](/notes/tern/guides/views/#forms-and-controls)). The full list and the
built-in action names are in [Building Views](/notes/tern/guides/views/#actions-and-events).

A [picker](/notes/tern/elements/lists/#picker) with `window = { at = first, size = total }`
asks for missing rows with `ev.ev == "range"`. In `event`, save the range in
the block's state: `s.first, s.last = ev.from, ev.to`. Tern ignores the return
value of `event` and calls `view` with that state. In `view`, return the picker
with `items` and `order` covering `s.first` through `s.last - 1` (zero-based,
including overscan).
Set `window.at` to the first index you supply and keep `window.size` at the
total count. Use stable item ids across windows.

Handle Home and End in `key`: move `selected` and supply the rows around it
together. Don't rely on a second `range` for the [last requested span](/notes/tern/elements/lists/#picker):
if you drop those rows, scrolling straight back can leave placeholders.

A `range` asks for data, not a change of selection. It can arrive on the
first layout or a resize, and scrolling within the supplied rows sends
nothing. If you're renaming a row, keep its id and draft in the block
and put a keyed `editor` in the picker's preview. Update `items` and
`order` without replacing that editor, so scrolling the row out of view
doesn't interrupt an input method's composition.

## Updating in the background

Handlers run when something happens to the block. To change the view on
your own schedule (a poll, a finished process), change `state` from a timer,
process or fetch callback and call `cx:render()`. Host-side timer, process
and fetch callbacks receive no `cx`, so keep the block's `cx` from `init` in
a closure.

A block has no "closed" handler, so background work must notice the block
is gone on its own. `tern.pane.list()` lists the host's panes whose program
hasn't exited, blocks included; stop when the block's pane isn't there.
Cancel producers where possible and check again in completion callbacks
before updating state or sending effects. When your own code ends the block
with `cx:exit()`, also set a local stopped flag before queuing the exit:
the pane list does not reflect queued requests until the handler returns.

This block runs its launch arguments as a command every two seconds and
shows the output:

```lua
--!strict
local ui = tern.ui

type WatchState = { argv: { string }, out: string, status: number?, at: number }

local EVERY_MS = 2000

-- Whether pane `pane` still runs (a block that ended is gone from the list).
local function running(pane: number): boolean
	for _, p in tern.pane.list() do
		if p.pane == pane then
			return true
		end
	end
	return false
end

local watch: BlockDef<WatchState> = {
	init = function(cx, args, _saved)
		local state: WatchState = { argv = args, out = "", status = nil, at = 0 }
		local function tick()
			if not running(cx.pane) then
				return
			end
			tern.process.run(state.argv, { cwd = cx.cwd, timeout_ms = 10000 }, function(r)
				if not running(cx.pane) then
					return
				end
				state.out, state.status, state.at = r.stdout .. r.stderr, r.status, tern.now()
				cx:render()
				tern.timer(EVERY_MS, function()
					if running(cx.pane) then
						tick()
					end
				end)
			end)
		end
		if #args > 0 then
			tick()
		end
		return state
	end,
	title = function(state)
		return if #state.argv > 0 then "watch " .. table.concat(state.argv, " ") else nil
	end,
	view = function(state, _cx)
		if #state.argv == 0 then
			return { main = ui.col({ ui.text({ ui.span("Pass the command to run as arguments", "muted") }) }) }
		end
		return {
			main = ui.col({ ui.ansi(state.out) }),
			dock = ui.row({ ui.text({
				ui.span(if state.status == 0 then "ok" else "exit " .. tostring(state.status), if state.status == 0 then "success" else "error"),
				ui.span(" · every " .. EVERY_MS // 1000 .. "s", "muted"),
			}) }),
		}
	end,
}

tern.block.define("watch", watch)
```

Liveness is checked before launching each process, in its completion
callback, and in the timer before scheduling another run.
The block's own pane is listed from before `init` runs, so the same check in
`init` passes too. The process itself runs on
a pool thread, so the worker stays free for keys and other blocks in the
meantime. A reload stops the old worker, timers included, and the block's
new `init` starts the loop again.

## Saving and restoring

A block restarts in two situations: a plugin reload moves running blocks to
the new worker, and a daemon restart restores them with the rest of the
session. Both call `init` again with the same `args` and with `saved`, the
last value `save` returned, decoded from JSON. Nothing else carries over:
the state table, timers and processes of the old run are gone, and after a
daemon restart the block starts on a blank screen.

So whatever must survive goes through `save`:

- `save` returns JSON-able values: tables, strings, numbers, booleans,
  `tern.json.null`. It runs after every handler; the daemon stores the
  value only when its JSON changed, so returning the same value is cheap.
- Wrap lists that may be empty in `tern.json.array(t)`, or an empty list
  encodes as `{}`. Decoded arrays come back as Lua arrays.
- In `init`, prefer `saved` over `args` when both are present; `args` are
  the launch arguments and arrive every time.
- Keep derived and transient data (selection, scroll, caches) out of
  `save`, or restore it with defaults.

An `init` that raises ends the block: its error is printed in the pane and
the pane exits with status 1.

## Opening blocks

| From | How | `args` | Placement |
| --- | --- | --- | --- |
| Command palette | "New *title* block", for each Ready block type with `palette` not `false` on the current host | none | Beside the focused pane, or as the palette's placement modifier says |
| A file's menu | "Open With › *title*" in the Files pane and file block menus, for block types whose `files` globs match the file name | `{ path }` | Beside the focused pane, in the file's folder |
| A route | `tern.route.open` or `tern.route.link` returning `{ block = "checklist.list", args = { … } }` | as given | Where the open would have gone |
| A window handler | `cx:new_block("checklist.list", args?, how?)` in a command, bind or event; returns the pane | as given | `how`, like `cx:open` |
| A layout | `{ block = "checklist.list", args = { … } }` as the `launch` of `cx.layout:new_tab`, `:split` or a workspace leaf | as given | That tab or split |

Kinds are `<plugin>.<block>`, without a `plugin.` prefix. The window must
see the kind in its host's catalog: a block type on a host whose plugin
failed or is disabled doesn't open. See [Routing Opens and Links](/notes/tern/guides/routing/)
and [Layout and Workspaces](/notes/tern/guides/layout/).

## Titles and exit

`title(state)` names the pane (and the tab, while the block is focused). It
runs after every `view`; a different string is sent, and `nil` keeps the
current title. Before any title, the pane shows the manifest `title`.

`cx:exit(code)` ends the block: it is removed from the worker, the pane's
program counts as exited with that status, and no reload restarts it. The
pane then behaves like any pane whose program exited. Use it for blocks
that finish, such as a wizard after its last step.

## A block as a chat

A block can be a chat Tern treats as an agent, as it treats omp. Define it
with `chat = true` (Tern draws it in the user's chat style and the pane wears
the Agent chip), usually `mode = "inline"`, and `features = { "edit", "undo",
"send" }`. Then mark its nodes with the public parts of
[Chat capabilities](/notes/tern/protocol/documents/#chat-capabilities) and
[Composer capabilities](/notes/tern/protocol/documents/#composer-capabilities):

- in `main`, a `card` with `chatPart = "welcome"` while the transcript is
  empty, then for each turn a block with `chatPart = "prompt"` and a `col`
  with `chatPart = "reply"` (thoughts in it are `section`s with
  `chatPart = "thought"`; `tool` nodes fold with them);
- in `dock`, a `col` with `composerPart = "composer"` holding an `editor`
  and a row with `composerPart = "bar"` (its `model` part names the model).

Set the editor's `sendable` to true while the block takes a prompt. Prompts
from the Agents widget, `cx.agents:ask` and Carly then arrive as `send`
events (`ev.text`) instead of keystrokes. Report each turn with
`cx:status("working")` and `cx:status("done")`, so that the tab, the inbox
and the Agents widget follow it.

```lua
tern.block.define("echo", {
	chat = true,
	mode = "inline",
	features = { "edit", "undo", "send" },
	init = function(_cx, _args, saved) return { turns = saved or {} } end,
	view = function(s)
		local main = {}
		for i, prompt in s.turns do
			table.insert(main, tern.ui.node("col", { key = "p" .. i, chatPart = "prompt" },
				{ tern.ui.text({ tern.ui.span(prompt) }) }))
			table.insert(main, tern.ui.node("col", { key = "r" .. i, chatPart = "reply" },
				{ tern.ui.md("You said: " .. prompt) }))
		end
		local composer = tern.ui.node("col", { composerPart = "composer" }, {
			tern.ui.node("editor", { key = "draft", text = "", sendable = true }),
			tern.ui.node("row", { composerPart = "bar" }, {
				tern.ui.node("text", { composerPart = "model", text = "echo" }),
			}),
		})
		return { main = tern.ui.col(main), dock = tern.ui.col({ composer }) }
	end,
	event = function(s, ev, cx)
		if ev.ev == "send" then
			table.insert(s.turns, ev.text)
			cx:status("done", { msg = "Echoed" })
		end
	end,
	save = function(s) return s.turns end,
})
```

The hello fixture's `echo` block (`app/tern-plugins/fixtures/hello`) is a
fuller version, with thoughts, tools and a delayed reply.

## Worked example: a checklist

A checklist that starts from its launch arguments, takes pasted lines as
new items, moves with `j`/`k` or the arrows, toggles with Space, Enter or a
click, deletes with `d`, and survives reloads and restarts.

`plugin.toml`:

```toml
schema = 1
id = "checklist"
name = "Checklist"
version = "0.1.0"
description = "A checklist pane that survives restarts."
host = "host.luau"

[[blocks]]
id = "list"
title = "Checklist"
```

`host.luau`:

```lua
--!strict
-- Block `checklist.list`: launch arguments become items; j/k (or the
-- arrows) move, space toggles, d deletes, pasted lines are added, clicks
-- toggle. Items keep their ids, so reorders and deletes keep view state.

local ui = tern.ui

type Entry = { id: number, text: string, done: boolean }
type State = { items: { Entry }, sel: number, seq: number }

local function add(state: State, text: string)
	local trimmed = string.match(text, "^%s*(.-)%s*$") or ""
	if trimmed ~= "" then
		state.seq += 1
		table.insert(state.items, { id = state.seq, text = trimmed, done = false })
	end
end

local function clickable(node: Node, act: string): Node
	local p: { [string]: any } = node.p or {}
	p.actions = { click = act }
	node.p = p
	return node
end

local function counts(state: State): (number, number)
	local done = 0
	for _, item in state.items do
		if item.done then
			done += 1
		end
	end
	return done, #state.items
end

local list: BlockDef<State> = {
	init = function(_cx, args, saved)
		if saved then
			return { items = saved.items or {}, sel = 1, seq = saved.seq or 0 }
		end
		local state: State = { items = {}, sel = 1, seq = 0 }
		for _, arg in args do
			add(state, arg)
		end
		return state
	end,

	title = function(state)
		local done, total = counts(state)
		return string.format("Checklist %d/%d", done, total)
	end,

	view = function(state, _cx)
		local rows: { Entry } = state.items
		local items = {}
		for i, item in rows do
			items[i] = {
				label = if item.done then { ui.span(item.text, "del muted") } else item.text,
				icon = if item.done then "check" else nil,
			}
		end
		local listing = ui.list(items)
		local children: { Node } = listing.c or {}
		for i, child in children do
			clickable(child, "check=" .. rows[i].id)
			local p: { [string]: any } = child.p or {}
			p.key = "i" .. rows[i].id
		end
		local current = rows[state.sel]
		listing.p = {
			key = "items",
			selected = if current then "main.items.i" .. current.id else nil,
			empty = { ui.span("Paste lines to add items", "muted") },
		}
		local done, total = counts(state)
		return {
			main = ui.col({ listing }),
			dock = ui.col({
				ui.row({
					ui.text({ ui.span(string.format("%d of %d done", done, total), "muted") }),
					clickable(ui.badge("Clear done", "accent"), "clear"),
				}),
			}),
		}
	end,

	key = function(state, key, _cx)
		local n = #state.items
		if key.name == "paste" then
			for line in string.gmatch(key.text or "", "[^\r\n]+") do
				add(state, line)
			end
		elseif key.name == "j" or key.name == "down" then
			state.sel = math.min(state.sel + 1, math.max(n, 1))
		elseif key.name == "k" or key.name == "up" then
			state.sel = math.max(state.sel - 1, 1)
		elseif key.name == "space" or key.name == "enter" then
			local item = state.items[state.sel]
			if item then
				item.done = not item.done
			end
		elseif key.name == "d" or key.name == "backspace" then
			table.remove(state.items, state.sel)
			state.sel = math.max(math.min(state.sel, #state.items), 1)
		else
			return false
		end
		return true
	end,

	event = function(state, ev, _cx)
		if ev.ev ~= "action" then
			return
		end
		if ev.act == "check" then
			for i, item in state.items do
				if tostring(item.id) == ev.value then
					item.done = not item.done
					state.sel = i
				end
			end
		elseif ev.act == "clear" then
			local kept = {}
			for _, item in state.items do
				if not item.done then
					table.insert(kept, item)
				end
			end
			state.items = kept
			state.sel = 1
		end
	end,

	save = function(state)
		return { items = tern.json.array(state.items), seq = state.seq }
	end,
}

tern.block.define("list", list)
```

How it uses the pieces above:

- **Stable keys.** Each item has an id from `seq`, which only grows and is
  saved, so `i7` means the same item before and after a delete, a reload or
  a restart. The list's `selected` prop names the selected item by its node
  id, `main.items.i<id>`, which follows from the keys: the list is keyed
  `items` under `main`.
- **Actions carry their target.** A click sends `check=<id>`, so `event`
  finds the item by `ev.value`, not by position.
- **Regions.** `main` and `dock` are both `col` roots; the dock's `row`
  sits inside its root so the count and the button line up.
- **What's saved.** Items and `seq` are saved; the selection isn't, and
  starts at the first item after a restart. `tern.json.array` keeps an empty
  list a JSON array.
- **Opening it.** "New Checklist block" in the palette opens an empty list.
  A window half could open a prepared one with
  `cx:new_block("checklist.list", { "Write tests", "Update docs" })`.

## Related pages

- [Host API](/notes/tern/reference/api-host/#ternblockdefine): every field, op and
  message.
- [Building Views](/notes/tern/guides/views/): builders, actions, tones and CSS.
- [Lifecycle and Reload](/notes/tern/concepts/lifecycle/): what restarts when.
- [Files, Processes, and Storage](/notes/tern/guides/io/): timers, processes and `tern.kv`.
