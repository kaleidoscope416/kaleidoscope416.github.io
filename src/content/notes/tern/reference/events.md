---
title: "Events"
pubDate: 2026-12-22
lang: 'en'
published: true
---

`tern.on(name, fn)` subscribes a handler to an event. The two contexts have
separate event sets: host events describe the panes running on one machine
and are heard by the host half there; window events describe what one Tern
window shows and are heard by the window half in that window. This page
lists every event with its payload, when it fires and in what order.

For the registration call itself see [Host API](/notes/tern/reference/api-host/#ternon) and
[Window API](/notes/tern/reference/api-window/#ternon).

## Choosing a side

Several events exist in both contexts under the same name. They describe the
same thing from different places:

| | Host event | Window event |
| --- | --- | --- |
| Heard by | The host half on the machine running the pane | The window half in every window showing the pane |
| Panes covered | Every pane on that host, whichever windows show it, or none | Every pane in that window's sessions, on any host |
| Fires when no window is open | Yes (the daemon keeps running) | No |
| Runs on | The plugin's worker thread, 2 s budget | The window's UI thread, 50 ms budget |
| `cx` | [Effect cx](/notes/tern/reference/api-host/#effect-cx): toast, open, copy for the pane's windows | [Window cx](/notes/tern/reference/api-window/#window-cx): the session, layout, commands |
| Pane ids | The host's own ids, as `tern.pane.write` takes | The window's ids, with remote hosts' tags ([Pane and tab ids](/notes/tern/reference/api-window/#pane-and-tab-ids)) |

Use a host event for work tied to the machine (record command history,
write to a pane, run a local tool); use a window event for work tied to what
the user sees (rearrange panes, retitle, toast in this window only). A
window half with two windows open hears each window event once per window.

## Host events

| Event | Handler | Payload |
| --- | --- | --- |
| `command_started` | `(ev, cx)` | `{pane: number, line: string, cwd: string?}` |
| `command_finished` | `(ev, cx)` | `{pane: number, line: string, status: number, took_ms: number}` |
| `cwd` | `(ev, cx)` | `{pane: number, path: string}` |
| `title` | `(ev, cx)` | `{pane: number, title: string}` |
| `pane_exited` | `(ev, cx)` | `{pane: number, status: number}` |
| `process_exit` | `(ev, cx)` | See [`unload` and `process_exit`](#unload-and-process_exit) |
| `widget_action` | `(ev, cx)` | `{widget: string, row: string, act: string, value: number?, window: string?}`; see [`widget_action`](#widget_action) |
| `message` | `(ev, cx) -> any` | `{data: any, window: string?}` with `ev:reply(value)`: a message from the plugin's window half (`cx.hosts:send`); see [Messages from the window half](/notes/tern/reference/api-host/#messages-from-the-window-half) |
| `unload` | `(cx)` | None |
| `spawn` | `(spec) -> spec?` | See [The spawn filter](#the-spawn-filter) |
| `reopen` | `(ev) -> string?` | See [The reopen filter](#the-reopen-filter) |
| `locale` | `(ev)` | `{locale: string, prev: string, dir: "ltr" \| "rtl"}` |

Any other name raises `tern.on: unknown host event "<name>" (spawn, reopen,
command_started, command_finished, cwd, title, pane_exited, process_exit,
widget_action, message, unload, locale)`.

### `command_started`

A shell in a pane on this host began running a command line: the shell's
integration reported OSC 133;C. Panes without shell integration never fire
it.

| Field | Meaning |
| --- | --- |
| `pane` | The pane |
| `line` | The command line as the shell reported it |
| `cwd` | The pane's working directory at that moment, from its last OSC 7 report; `nil` when the shell never reported one |

### `command_finished`

The command line ended (OSC 133;D). It fires only after a
`command_started` in the same pane; a finish without a start is ignored.

| Field | Meaning |
| --- | --- |
| `pane` | The pane |
| `line` | The command line, as in `command_started` |
| `status` | The exit status the shell reported |
| `took_ms` | Milliseconds from the start report to the finish report, measured by the host |

### `cwd`

The pane's shell reported a new working directory (OSC 7). Repeated reports
of the same directory don't fire it; a report with no usable path doesn't
either. A pane running a command whose shell reports none (an agent block)
follows its program instead: Tern reads where the program works every couple
of seconds and when it sets its title, and fires `cwd` when that moved
(macOS and Linux).

| Field | Meaning |
| --- | --- |
| `pane` | The pane |
| `path` | The new directory, as an absolute path |

### `title`

The pane's program set its title (OSC 0 or 2), or its icon title (OSC 1).
Setting the same titles again doesn't fire it. A change to the icon title
alone fires with `title` unchanged.

| Field | Meaning |
| --- | --- |
| `pane` | The pane |
| `title` | The pane's title after the change (may be `""`) |

### `pane_exited`

A pane's program on this host exited: a shell, the command a pane ran, or a
plugin block that ended. It fires once per pane, when the host notices the
exit.

| Field | Meaning |
| --- | --- |
| `pane` | The pane |
| `status` | The exit status (a plugin block's `cx:exit` code, `1` when it failed) |

### `locale`

Fires when the host changes its active language tag, not on startup.
`ev.locale` is the new tag, `ev.prev` the previous tag, and `ev.dir` the
new reading direction (`"ltr"` or `"rtl"`). Calls to
[`tern.i18n`](/notes/tern/reference/api-shared/#localization) already use the new locale inside
the handler. The host rerenders the plugin's widgets and open blocks after
delivering the event.

### Delivery and ordering

- The host sends each event to every plugin's worker; a plugin with no
  handler for it ignores it. Each worker handles its queue in order, so a
  plugin sees one pane's events in the order they happened.
- Workers run in parallel. Handlers of different plugins run concurrently
  and in no defined order relative to each other.
- Within one plugin, handlers of an event run in registration order. They
  receive the same payload table and the same `cx`: a field one handler
  changes is visible to the next.
- A handler that raises is reported as "Plugin *name*: *event* failed" in
  the windows showing the pane, and the next handler still runs. A handler
  that trips its budget disables that event's handlers in that plugin until
  the next reload ([Runtime](/notes/tern/concepts/runtime/#a-tripped-budget)).
- Events are handled between other requests to the worker: a block's key
  press and a `command_finished` queued before it are handled in arrival
  order.
- Where the panes run decides who emits: the session daemon emits them for
  its panes; a window that runs its panes without a daemon emits them for
  its local panes itself. iOS runs no host halves, so no host event fires
  there.

## The spawn filter

```lua
tern.on("spawn", function(spec)
	spec.env.EDITOR = "nvim"
	return spec
end)
```

`spawn` is not a notification: it is a synchronous filter over every process
pane this host is about to start (shells, and panes started with a command).
Plugin blocks are not filtered. The handler receives a `SpawnSpec` and returns
a spec to use instead, or `nil` to keep it.

| Field | Type | Meaning |
| --- | --- | --- |
| `program` | `string` | The program to run |
| `args` | `{ string }` | Its arguments |
| `cwd` | `string?` | The working directory |
| `env` | `{ [string]: string }` | The variables Tern sets on top of the inherited environment |

A returned table is read field by field:

| Field returned | Effect |
| --- | --- |
| `program`, `args` | Replace the old value; absent keeps it |
| `cwd` | Replaces the directory when it names an existing directory (a leading `~` is expanded); absent, or not a directory, keeps the pane's directory |
| `env` | The complete set of variables: names missing from it are removed, names already present keep their position, new names follow sorted. Absent removes them all |

Modify and return the table you received rather than building a partial
one.

Semantics:

- Only plugins that registered a `spawn` handler are asked. Plugins run in
  id order; each sees the spec the previous one returned.
- Within one plugin, its `spawn` handlers run in registration order, each
  receiving the previous handler's result.
- The pane waits at most 50 ms for each plugin's answer. The request queues
  behind whatever that plugin's worker is already doing, so a busy worker
  can miss the window. A late answer is discarded, the spec stays as it was
  before that plugin, and the host logs `plugin spawn filter took over 50 ms;
  skipped`. The handler itself still runs to completion under the 2 s budget.
- A handler that returns something other than a table or `nil` is reported
  as `spawn must return a spec table or nil, got <type>`; a table whose
  fields have the wrong types is reported with the conversion error. In both
  cases that handler's result is ignored. `spawn` failures toast in every
  window of the host.

See [Host Hooks and the Spawn Filter](/notes/tern/guides/hooks/).

## The reopen filter

```lua
tern.on("reopen", function(ev)
	local sandbox = ev.line and string.match(ev.line, "^sandbox %-[kp] ")
	if sandbox and ev.command == "omp" then
		return sandbox .. ev.command
	end
	return nil
end)
```

`reopen` is a synchronous filter over the command Tern opens an agent chat's
session with again: when a restart of the session daemon (a crash, an
update, a reboot) or Reopen closed tab brings back a pane that was running
omp or a `tern acp` chat, and when a chat's `/fork` opens a pane of its own.
Tern runs (or types at the shell's first prompt) the command, then the flag
and the session:
`omp --restore '/…/session.jsonl'`. Tern can't tell a wrapper you ran the
chat in (`sandbox -k omp`) from the chat's own command, so a filter puts it
back.

| Field | Type | Meaning |
| --- | --- | --- |
| `pane` | `number` | The pane that ran the chat: the pane a restart starts again, the pane reopened in its place, or the pane a fork copies |
| `cwd` | `string` | The directory it opens in |
| `shell` | `string` | The pane's shell (`/bin/zsh`), whose syntax the command is written in |
| `agent` | `"omp" \| "acp"` | omp, or a `tern acp` chat |
| `session` | `string` | omp's session file, or the `tern acp` chat's `<agent>:<session>` |
| `how` | `"resume" \| "restore" \| "fork"` | The flag that follows the command: `--restore` for an omp that understands it, `--resume` otherwise, `--fork` in a fork |
| `command` | `string` | What Tern runs before the flag: `omp` in a shell where it was typed, an agent pane's own command, or `tern acp` |
| `line` | `string?` | The command line the pane's shell was running (`sandbox -k omp --model x`); `nil` when unknown, as in an agent pane |

Return the command to run in place of `command`, or `nil` to keep it. Tern
appends the flag and the session, quoted for the shell, so the result is
only what comes before them, written for `shell`: quote any word that needs
it.

- An agent pane keeps the command it ran: after a restart that ran your
  result, the next one hands you that result as `command`. Check whether
  your wrapper is already there before adding it. A `tern acp` chat always
  comes as `tern acp`.
- Only plugins that registered a `reopen` handler are asked, in id order,
  each seeing the command the previous one returned; one plugin's handlers
  run in registration order.
- Each plugin has 50 ms to answer, as for `spawn`; a late answer is
  discarded and the host logs `plugin reopen filter took over 50 ms;
  skipped`.
- A result that is not a string or `nil` is reported as `reopen must return
  a command line or nil, got <type>`; a blank string, or one with a newline
  or another control character, as `reopen must return a non-blank command
  line without control characters`. Either way Tern's command stays.
- Only the session daemon reopens chats, so the filter never runs in a
  window that runs its panes itself, nor on iOS.

## `unload` and `process_exit`

Both contexts have these two. They keep a plugin that supervises a
long-running program (`tern.process.run`, `tern.process.spawn`) in charge
of it across reloads.

```lua
-- The server writes its pid to server.pid (in the plugin folder).
tern.process.run({"sh", "-c", "echo $$ > server.pid; exec ./server"}, function(r)
	tern.log.warn("server ended with " .. r.status)
end)

tern.on("unload", function(cx)
	-- Stop it before the reloaded plugin starts a new one.
	tern.process.run({"sh", "-c", "kill $(cat server.pid)"}, function() end)
end)

tern.on("process_exit", function(ev, cx)
	-- The server the previous VM started ended after that VM was gone.
	tern.log.warn("server " .. ev.pid .. " ended with " .. ev.status)
end)
```

`unload` runs just before a reload replaces the plugin's VM or the plugin
is turned off, under the context's usual budget (2 s on the host, 50 ms in
a window). It runs on every reload: `tern plugin reload`, a change under
a linked plugin's folder, Preferences, or a switch that disables it. It
does not run when the daemon quits or upgrades in place, nor when a window
closes.

A child of `tern.process.run` or `tern.process.spawn` doesn't end with the
VM that started it: it runs on, and so does its `timeout_ms`; a spawned
child's stdin closes, and its output is read and dropped. If that VM is
still there when the child ends, its callback runs as usual. If it is gone
(a reload replaced it, or the daemon upgraded in place), the callbacks went
with it, and the plugin's new VM hears the end as `process_exit`, in the
same context and window. A plugin that is turned off and back on hears the
ends that happened meanwhile (at most 64 per plugin). The payload:

| Field | Meaning |
| --- | --- |
| `pid` | The child's process id |
| `status` | Exit code; `-1` when it was killed (timeout) or ended by a signal |
| `stdout` | The last 64 KiB it wrote to standard output |
| `stderr` | The last 64 KiB it wrote to standard error |
| `timed_out` | `true` when its `timeout_ms` killed it |

## Window events

| Event | Handler | Payload |
| --- | --- | --- |
| `window_start` | `(cx)` | none |
| `focus` | `(ev, cx)` | `{pane: number, tab: number}` |
| `pane_created` | `(ev, cx)` | `{pane: number}` |
| `pane_closed` | `(ev, cx)` | `{pane: number}` |
| `tab_created` | `(ev, cx)` | `{tab: number}` |
| `tab_closed` | `(ev, cx)` | `{tab: number}` |
| `command_started` | `(ev, cx)` | `{pane: number, line: string}` |
| `command_finished` | `(ev, cx)` | `{pane: number, line: string, status: number, took_ms: number}` |
| `cwd` | `(ev, cx)` | `{pane: number, path: string}` |
| `title` | `(ev, cx)` | `{pane: number, title: string}` |
| `agent_state` | `(ev, cx)` | `{pane: number, old: string?, new: string}` |
| `agent_finished` | `(ev, cx)` | `{pane: number, result: "done" \| "failed" \| "exited" \| "closed"}` |
| `float_moved` | `(ev, cx)` | `{pane: number, tab: number, over: number, corner: string?, stashed: string?, docked: string?}` |
| `session_ended` | `(ev, cx)` | `{session: number, name: string, shown: boolean}` |
| `budget` | `(ev, cx)` | `{hook: string, state: "paused" \| "resumed", ms: number?, paused_ms: number?}` |
| `canvas_action` | `(ev, cx) -> boolean?` | `CanvasAction`: `{pane, owner, act, node, item?, value?, mods?, text?, title?, about?}` |
| `canvas_resized` | `(ev, cx)` | `CanvasResized`: `{pane, owner, node, sizes}` |
| `widget_action` | `(ev, cx) -> boolean?` | `{widget: string, row: string, act: string, value: number?}`; see [`widget_action`](#widget_action) |
| `annotation` | `(ev, cx) -> boolean?` | `{pane: number, id: string, act: "click" \| "enter" \| "leave"}`; see [`annotation`](#annotation) |
| `notification_action` | `(ev, cx)` | `{id: string, pane: number?}`; see [`notification_action`](#notification_action) |
| `editor_hover` | `(ev, cx)` | `EditorHover`: `{pane, host, path, uri, language?, revision, byte, word, position, range}` with `ev:read()` and `ev:reply(markdown)`; see [`editor_hover`](#editor_hover) |
| `process_exit` | `(ev, cx)` | See [`unload` and `process_exit`](#unload-and-process_exit) |
| `unload` | `(cx)` | None |

Any other name raises ``tern.on: unknown window event `<name>` ``.

### `window_start`

Runs once per plugin per window, after the window's session has settled:
saved tabs restored, or the first tab started. It is the place for workspace
setup that must see the tabs it adds to. A reload doesn't run it again for
plugins that already ran it in this window; a plugin installed or enabled
since does get it. It receives only `cx`. See
[Layout and Workspaces](/notes/tern/guides/layout/#a-workspace-at-launch).

### `focus`

The focused pane of the window's active tab changed: a click, a key, a tab or
session switch, a split, a close. It is deduplicated by pane: it fires only
when the pane differs from the one the last `focus` named, so focusing the
already focused pane again, or moving it to another tab where it keeps the
focus, doesn't fire it (`tab` is not compared). Leaving the
window with no active tab fires nothing; the next focused pane fires again,
even if it is the one named last.

| Field | Meaning |
| --- | --- |
| `pane` | The newly focused pane |
| `tab` | Its tab |

The window gaining or losing system focus is not a `focus` event.

### `pane_created`, `pane_closed`

`pane_created` fires when this window adds a pane of any kind: a new tab, a
split, a pane started from the palette, a plugin block, a pane from
`cx.layout`, and every native block (browser, including the pictures in
picture `tern browser` opens, file, git, database, notebook, board, canvas,
processes, screen, profile and Carly blocks).
`pane_closed` fires for each pane this window closes, including every pane of
a closed tab. Panes and tabs that arrive from the daemon instead (restored
when the window attaches, or created by another window on the same session)
don't fire `pane_created` or `tab_created`.

| Field | Meaning |
| --- | --- |
| `pane` | The pane |

### `tab_created`, `tab_closed`

A tab opened or went away in this window, including a tab made by moving a
pane into a tab of its own, and a tab that disappears because its only pane
moved out. Closing a tab fires `tab_closed` before the `pane_closed` of its
panes.

| Field | Meaning |
| --- | --- |
| `tab` | The tab |

### `command_started`, `command_finished`

As the host events of the same name, for every pane in this window's
sessions, local or remote, but without `cwd` in `command_started`. Read the
pane's directory with `cx.session:panes()` when needed. `took_ms` is measured
by the window, from the start report it saw to the finish report.

### `cwd`, `title`

As the host events of the same name, for every pane in this window's
sessions. A remote pane's `path` is a path on its host.

### `agent_state`

An agent block's state changed, as `cx.agents:list()` reports it:
`working`, `waiting_input` (a question or permission prompt waits, or a
prompt could not be delivered), `idle` or `exited`. It fires once per
change, for agents in every session of the window. The window compares
states after a render, at most every 250 ms, and only while some plugin
listens: the first comparison after a load only learns the states, and a
change that reverts within one look fires nothing. An agent that appeared
since the last look fires with `old` nil. A closed agent fires
`agent_finished` instead.

| Field | Meaning |
| --- | --- |
| `pane` | The agent's pane |
| `old` | Its state at the last look (`nil`: new since) |
| `new` | Its state now |

### `agent_finished`

An agent block's turn ended, or the agent did. A turn that ends while a
prompt waits for the agent is not reported.

| Field | Meaning |
| --- | --- |
| `pane` | The agent's pane |
| `result` | `"done"` or `"failed"` as the agent reported it, `"exited"` when its program exited, `"closed"` when its block closed while the program ran |

### `float_moved`

The user let go of a floating block (a picture in picture) they dragged or
threw, whether or not it moved: once per release, after Tern snapped it into
place. Floats always land in a corner of the block they float over, slide off
an edge as an edge tab, or dock into the split tree. Moving a float with the
keyboard, the menu or `cx.layout:float` doesn't fire it, and neither does
resizing one with its grips.

| Field | Meaning |
| --- | --- |
| `pane` | The floating block |
| `tab` | Its tab |
| `over` | The block it floats over now, or the block it docked beside |
| `corner` | The corner of `over` it snapped to: `"tl"`, `"tr"`, `"bl"` or `"br"`; `nil` when it docked |
| `stashed` | `"left"` or `"right"` when it slid off that edge (it keeps `corner` to come back to); else `nil` |
| `docked` | `"left"`, `"right"`, `"up"` or `"down"` when it docked into the tree on that side of `over` and no longer floats; else `nil` |

### `session_ended`

A session of this window went away: closed in this window (Close session,
`cx.sessions:close`), ended by a block started with `--end-on-success`
whose program exited with status 0, or closed by another window on the
same sessions or by `tern kill session`. It fires after the `tab_closed`
and `pane_closed` of what it held, when this window closed it. Closing a
session's last tab ends the session too, and fires this, while Close empty
sessions (Settings › Sessions › Closing, `close_empty_sessions`, on by
default) is on and the session is neither locked nor holding parked
panes; with it off the session stays there, empty, and nothing fires.
Closing a window's only session leaves it open and empty and fires
nothing, and a host disconnecting doesn't end its sessions either.

When the session ended was the one the window showed, the window shows the
session it showed before it (the most recent one still there), else the
next one in the list; `cx.sessions:current()` already names it when the
handler runs.

| Field | Meaning |
| --- | --- |
| `session` | The session's id, as `cx.session:sessions()` gave it |
| `name` | Its name |
| `shown` | The window showed it when it ended |

### `budget`

One of this plugin's own hooks ran over its budget and is paused, or its
pause ended ([Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/#a-tripped-budget)).
Only the plugin whose hook it is hears it, in the window where it tripped.
Host-half pauses are not delivered here; `tern plugin list` shows them.

| Field | Meaning |
| --- | --- |
| `hook` | The hook (`timer`, `command <id>`, `status`, …) |
| `state` | `"paused"` or `"resumed"` |
| `ms` | The budget it ran over (`paused` only) |
| `paused_ms` | How long it is paused (`paused` only) |

### `canvas_action`

A custom click or a drag release in a canvas this plugin owns
([Canvas cx](/notes/tern/reference/api-window/#canvas-cx)), in the window where it happened. Only the
owner's handlers run, in registration order, and the first truthy return
consumes the action; with none, the window toasts `Nothing handles “<act>”
here`. `cx.session:event(pane, {ev = "action", id = node, act = name})`
delivers the same action without a pointer, after the calling handler
returns; `id` is the action node's id, and `text`, `title` and `about` are
read from the canvas as the call left it, updates made just before included.
Toggle, selection and Tern's own actions (`copy`, `open`,
`zoom`) never arrive, except a `toggle`, `open` or `zoom` with nothing to
collapse, open or zoom, which arrives as a custom action.

| Field | Meaning |
| --- | --- |
| `pane` | The canvas pane |
| `owner` | The plugin id that opened it |
| `act` | The action name |
| `node` | The action node's id: the container on reorder, or the target on drop |
| `item` | The item id when present, including the moved child's id on reorder or drop |
| `value` | The suffix after `=` for a click that supplies one; the new 0-based index on reorder, or `"before"` / `"after"` on drop |
| `mods` | Modifiers held, when any |
| `text` | The action node's text |
| `title`, `about` | The canvas's title and purpose |

### `canvas_resized`

The user let go of a `split` handle they dragged in a canvas this plugin
owns ([Canvas cx](/notes/tern/reference/api-window/#canvas-cx)), or double-clicked one back to
the split's `sizes`, and the panes moved; in the window where they did,
once per release. Every handler of the owner runs. By then the canvas keeps
the new shares as the split's `sizes`: `cx.canvas:get(ev.pane)` reads them,
and the split keeps them when the canvas is recreated.

| Field | Meaning |
| --- | --- |
| `pane` | The canvas pane |
| `owner` | The plugin id that opened it |
| `node` | The split's id, as a click reports it |
| `sizes` | One share per pane, as drawn (minimums applied), summing to 1 |

### `widget_action`

A click on a button of a row of one of this plugin's widget cards, or the
value a row's slider was let go at
([`tern.chrome.widget`](/notes/tern/reference/api-window/#widget-cards)), in either half. It
reaches the half that offers the widget: the window half in the clicking
window when it offers the widget, else the host half on the host whose view
the card shows (the focused pane's host when it offers the widget, else the
first host offering it). Only that plugin's handlers run, in registration
order. In a window half the first truthy return takes the click, and when
none does the window toasts `Nothing handles “<act>” here`. In a host half
every handler runs; its `cx` effects go to the clicking window, and
`ev.window` names that window's key when the host knows it.

| Field | Meaning |
| --- | --- |
| `widget` | The widget's id within the plugin |
| `row` | The row's `id` |
| `act` | The button's `id`; `"change"` for the row's slider |
| `value` | The step the row's slider ended on; `nil` for a button |
| `window` | Host half: the clicking window's key, when known |

A window attached to a host whose Tern predates widget actions shows the
buttons of that host's widgets disabled, and one whose Tern predates card
sliders their sliders.

### `annotation`

The reader acted on one of the plugin's notes
([`cx.session:annotate`](/notes/tern/reference/api-window/#annotations)) in this window: a plain
click on its text (one that selected nothing) or on its badge, or the
pointer coming onto it or leaving it. Only that plugin's handlers run, in
registration order; the first truthy return stops the rest.

| Field | Meaning |
| --- | --- |
| `pane` | The pane the note is on |
| `id` | The note's `id` |
| `act` | `"click"`, `"enter"` or `"leave"` (the pointer moving from one note onto another delivers the first's `leave`, then the other's `enter`) |

### `notification_action`

A click on one of this plugin's system notifications
([`cx:notify`](/notes/tern/reference/api-window/#system-notifications)), in the window that
posted it. Tern has come forward by then, on the notification's `pane` when
that is still open. Only that plugin's handlers run, in registration order.

| Field | Meaning |
| --- | --- |
| `id` | The `id` it was posted with (`""` without one) |
| `pane` | The block Tern came forward on; absent when the notification named none or it closed |
### `editor_hover`

The pointer rests on a word in a native file editor (about 350 ms), or the
Hover command runs at the caret, in that window. Every plugin's handlers
hear it, in plugin then registration order. Positions count from zero and
`character` counts UTF-16 code units, as language servers do, so `position`
and `range` go into a `textDocument/hover` request unchanged.

| Field | Meaning |
| --- | --- |
| `pane` | The file pane |
| `host`, `path`, `uri` | The file's host name, its absolute path there and its `file://` URI |
| `language` | Its language server language id (`rust`, `swift`), when Tern knows one |
| `revision` | The text version the position belongs to |
| `byte` | The byte offset under the pointer |
| `word` | The word under the pointer: letters, digits and `_` |
| `position` | `{line, character}` under the pointer |
| `range` | `{start, ["end"]}`: where the word starts and ends |

`ev:read()` returns the editor's whole text, unsaved changes included, or
nil once the text changed. `ev:reply(markdown)` shows `markdown` in Tern's
hover card, anchored to the word, and returns true. Only the first reply
counts, and it replaces the language server's documentation. A handler can
reply later, from a `tern.process.run` callback, a timer or a `cx` call, as
long as the hover is current: once the pointer leaves the word, the text
changes or the pane closes, `ev:reply` returns false and nothing shows. A
blank reply returns false too. Not replying declines; the language server's
card shows as usual. The card never moves the caret or takes focus.

```lua
tern.on("editor_hover", function(ev, cx)
	if ev.language ~= "swift" then
		return
	end
	tern.process.run({ "my-hover", ev.path, tostring(ev.position.line),
		tostring(ev.position.character) }, {}, function(result)
		if result.status == 0 then
			ev:reply(result.stdout)
		end
	end)
end)
```

While a plugin listens to `editor_hover`, file editors report where the
pointer rests even with language servers off.

### Delivery and ordering

- The window delivers events in order, in turns of up to 64 events. For
  each event, plugins run in id order and handlers in registration order.
  Each handler gets a fresh `cx`. Reloading a plugin cancels its pending
  deliveries without affecting other plugins.
- A window keeps up to 512 pending events with listeners. On overflow it
  keeps focus and lifecycle events first, then shell commands, then the
  latest title and working directory per pane. Older lifecycle and command
  events take priority within their groups. Events kept still arrive in
  their original order. The window logs dropped focus, lifecycle and command
  events. It can coalesce or drop title and directory changes silently.
- Events caused by a handler (a split made through `cx.layout`, a tab closed
  through `cx:command`) are queued and delivered after the current batch, in
  the next round; handlers are never re-entered from inside a handler.
- Events that happen while the window has no loaded window half are dropped,
  not saved for later.
- A handler that raises toasts "Plugin *name*: *event* failed" in this
  window; the next handler still runs. A trip of the 50 ms budget pauses
  that event's handlers in that plugin, in this window (5 s, longer if it
  keeps tripping); events during the pause are skipped.
- The web client runs no Lua; its window hears nothing.

## Related pages

- [Host Hooks and the Spawn Filter](/notes/tern/guides/hooks/) for worked host
  examples.
- [Layout and Workspaces](/notes/tern/guides/layout/#window-events) for window
  examples.
- [Limits](/notes/tern/reference/limits/) for budgets and waits.
