---
title: "Control Commands"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Control commands inspect and drive a running Tern window or headless server
through `tern ctl`. Use them to inspect plugin UI, check app state, restyle a
window without rebuilding, or measure rendering. Unlike ordinary scenario
commands, most inspections reply immediately rather than settling animations.

## Connection and replies

| Command | Does |
| --- | --- |
| `tern serve [--control <endpoint>] [--out <dir>]` | Starts a headless control server. |
| `tern --control <endpoint> [ARGS]` | Opens a desktop window with a control endpoint. |
| `tern ctl [--control <endpoint>] <command...>` | Sends one line and prints its JSON reply. |
| `tern ctl [--control <endpoint>] --file <scenario>` | Sends each nonblank, non-comment line over one connection, waiting for its reply before sending the next. |

An endpoint is a socket path or a numeric TCP port on `127.0.0.1`. Port `0`
asks the server to choose a free port. The default is `/tmp/tern.sock` on
Unix and `tern.sock` in the user's temporary directory on Windows. Windows
socket endpoints require Windows 10 1803 or later. Several clients may
connect; commands run one at a time.

In a Tern pane, `tern ctl` without `--control` needs no endpoint: the session
daemon relays each line to the Tern window on this machine showing the pane,
which runs it on itself (`state`, world commands and `quit` included) and
answers as an endpoint would. With no such window (the pane is shown only by
a window on another machine, or its window is closed), the reply is
`{"ok":false,"error":"…"}`. `tern ctl --control <endpoint>` in a pane still
goes to that endpoint.

The wire protocol is one command line followed by one JSON reply line:

- No result: `{"ok":true}`.
- Object result: its fields are merged into `{"ok":true,...}`.
- Any other result: `{"ok":true,"value":...}`.
- Failure: `{"ok":false,"error":"..."}`.

`--file` prints each command and up to 400 characters of its reply, and
stops at the first unsuccessful reply. The underlying reply is not truncated.
Harness waits and app-command settles pace the file; inspection commands do
not add a wait. Control-only commands are not accepted by `tern shot`.

Control syntax differs from the [scenario syntax](/notes/tern/scripts/#syntax):
`dump`, `tree` and `webreports` take the entire remaining line as a selector,
without removing quotes. `webcall` takes everything before the first `{` as
its selector and parses the remainder as JSON. `css` takes the first word as
the sheet name and the rest of the line as the path, which may contain
spaces. Do not add script quotes or trailing comments to these arguments.

## Inspecting a window

| Command | Does |
| --- | --- |
| `dump [<selector>]` | Returns the screenshot layout JSON: element paths, boxes and computed geometry; a selector limits it to matches with geometry. |
| `tree [<selector>]` | Returns the visible element tree, or visible matches with text, values, focus and web-view address/title. |
| `pick <x> <y>` | Returns the element at a viewport point and its geometry and relevant styles. |
| `state` | Returns Tern's app state. |
| `stats` | Returns clocks, frames, document size, viewport/scale, pointer, resolved cursor, animations, caret, next timer, outgoing drag and web views. |
| `layers` | Returns `count` and `layers` in paint order, with depth, bounds, opacity, transform, clip, mask, filters and backdrop effects. |
| `a11y` | Returns the accessibility tree, rooted at the window. |
| `menus` | Returns native menu bar, Dock, tray and open context-menu rows. |
| `system` | Returns system integration state and recent one-shot requests. |

Coordinates and accessibility bounds use viewport CSS pixels. `pick` takes
exactly two numbers. Invalid selectors fail the reply. Bare commands reject
arguments; `a11y` with arguments instead performs a harness accessibility
action, documented in [Harness Commands](/notes/tern/scripts/harness/).

Accessibility nodes have `id`, `role`, and optional `name`, `description`,
`value`, `placeholder`, `states`, `level`, `posinset`, `setsize`, `bounds`,
`actions` and `children`. Empty fields and text-field text runs are omitted.
Menu actions include ids, labels, enabled/checked state and accelerators;
submenus contain `items`. `system` includes dialogs, notifications, badge,
progress, title, edited/represented document, recent documents, shortcuts,
sleep, secure input, accent, displays, secrets and a request log. Headless
system integrations are simulated; inspecting them does not answer dialogs.

These snapshots describe UI and host state, not separate Tern `state` fields.
For example, use `stats` for the pointer or outgoing drag, `menus` for native
menus, and `system` for pending dialogs.

### Tern state fields

`state` merges these top-level fields into the successful reply. Closed or
inactive features may be `null` or empty.

| Fields | Describes |
| --- | --- |
| `tabs`, `focused`, `panes`, `sessions`, `decks`, `tabs_out` | Tabs, focused terminal, pane grid dimensions and session/navigation layout. |
| `palette`, `palette_scope`, `find`, `menu`, `picker`, `pane_drag`, `focused_element` | Open navigation UI, search and element focus. |
| `theme_dark`, `theme_light`, `theme_preview`, `theme` | Selected themes and preview. |
| `layout`, `tab_orientation`, `tab_badges`, `pane_headers` | Pane and tab presentation. |
| `widgets` | The widget bar: its `ids`, whether it is `shown`, whether its editor is `editing`. |
| `material`, `opacity`, `blur`, `hud`, `density`, `gaps`, `viewport`, `csd` | Window appearance, viewport and decorations: `hud` names the HUD panel showing (`glass`, `gaps`), `gaps` the pane cards' `pane` and `edge` gaps in px. |
| `font`, `ui_font`, `font_family`, `face`, `faces` | Terminal and interface font sizes, requested family and resolved faces by style. |
| `inbox`, `hosts`, `prefs`, `peek`, `pips`, `pip_commits`, `files` | Feature-specific state. |
| `file_blocks`, `task_manager_blocks`, `screen_blocks`, `sqlite_blocks`, `board_blocks`, `profile_blocks` | Block-specific state. |
| `quicklook`, `lightbox`, `term_link`, `account`, `screen_effect` | Preview, link, Stencil account and screen-effect state. |
| `git_blocks`, `notebook_blocks`, `carly` | Desktop-only block and assistant state; absent on web and iOS. |
| `update` | Update state; absent on iOS. |

`focused` includes the pane id, label, working directory, git status, running
command, busy state, last command/status, exit/error state, prompt readiness
and selected terminal text. `viewport` reflects resizing; CSS patches,
profiling and web calls have no dedicated Tern state field.

## Desktop pet (Clawdi)

Use these commands from a Tern pane, or use `tern ctl --control <endpoint>`
against a running desktop Tern window. They work on macOS, Windows and Linux,
not in `tern serve` (except `clawdi help`). They do not require `target clawdi`.

| Command | Does |
| --- | --- |
| `clawdi help` | Lists the available commands. |
| `clawdi show` / `clawdi hide` | Shows or hides Clawdi and saves that preference. |
| `clawdi state` | Reports `visible`; when shown, also reports the window `frame`, its local `catRect`, `skin`, `petSize` and current behavior. Rectangles are `[x, y, width, height]`. |
| `clawdi move <x> <y>` | Moves the top-left of the resting pet's square in desktop points, with y increasing downward. It keeps the pet on the nearest display's usable area. On Wayland, the compositor may restrict placement to the current output. |
| `clawdi reset-position` | Brings the pet back to its default spot on the primary display. |
| `clawdi shape cat` / `clawdi shape flower-claude` | Picks Cat or Flowery Claude. |
| `clawdi size <points>` | Changes the pet's size (20–400 points). |
| `clawdi preset <id>` | Applies a coat preset, such as `brown-tabby` or `calico-cat`, to Cat. |
| `clawdi yawn [<seconds>]` | Plays a yawn while idle (default 1.5 seconds). |
| `clawdi react jump\|tilt\|pop\|shake\|none` | Plays a body reaction; `none` perks its ears. |
| `clawdi stretch` / `clawdi sleep` / `clawdi wake` / `clawdi shake` | Stretches, simulates an idle period, wakes, or cues the hunting crouch. |
| `clawdi speak <text...>` | Shows a speech bubble for four seconds. |
| `clawdi demo complete\|ask\|plan\|knead\|edit\|all` | Previews a reaction or plays all five in order, without starting an agent. |
| `clawdi demo edit [flight <seconds>] [rise <fraction>]` | Previews a flying edit pill with optional flight time (0.1–10 seconds) and height (0–2 times the pet's height). |

Show Clawdi first, then send actions. The animation continues after the
command replies. If Clawdi is stretching, a move sets where it returns
afterward. If a saved position would put Clawdi off-screen when it reopens,
it returns to the primary display instead.

```sh
tern ctl clawdi show
tern ctl clawdi move 120 180
tern ctl clawdi shape cat
tern ctl clawdi size 40
tern ctl clawdi yawn
tern ctl clawdi demo all
```

## CSS patches

| Command | Does |
| --- | --- |
| `css` | Lists `sheets` with `name` and `rules`, in cascade order. |
| `css <name> <path>` | Reads a CSS file and replaces the named sheet, or appends a new patch. |
| `css <name>` | Drops every sheet with that name, including a built-in. |
| `css reload [<dir>]` | Reads every sheet's file again and swaps in those that changed. |

`tern ctl` sends paths absolute, resolved against the directory it runs in;
over a raw connection a relative path resolves against the running app's
working directory. `css reload` finds a built-in sheet's file (its path in
Tern's source tree, which only a developer build records) from `<dir>` or a
parent directory, so run `tern ctl css reload` inside the checkout. It replies
with `reloaded` (each sheet with its `errors`), `failed` (files it could not
read) and the `unchanged` count.

Replacing a sheet keeps its cascade position; a new sheet goes last and wins
against equal-specificity earlier rules. Loading replies with `sheet`,
`rules` and `errors` (`file`, `line`, `column`, `message`). Invalid CSS rules
are dropped but the remaining rules apply: parse errors do not make the
reply unsuccessful. An unreadable file does. Dropping replies with `dropped`.
A successful patch schedules a live frame or draws a headless frame; it does
not wait for animations to finish. Inspect `css` or `dump`, not `state`, to
check the patch.

## Measuring frames and traces

| Command | Does |
| --- | --- |
| `perf` | Returns frame timing since the last reset. |
| `estimate-frame-costs` | Uses reproducible frame-cost estimates for headless DevTools screenshots. `perf on` still measures actual timings. |
| `devtools open quiet` | Opens DevTools without informational and debug process logs in Console. Warnings, errors and REPL output still appear. |
| `perf on` | Starts a fresh collection, with GPU timestamps when available. |
| `perf off` | Stops headless timing; a desktop window keeps CPU timing. |
| `perf reset` | Restarts the existing collection. |
| `perf mark` | Starts counting subsequent frames for `perf since`. |
| `perf since` | Returns timings since the mark, including `settled`. |
| `trace` | Returns `recording`, a trace path or `null`. |
| `trace start [<directives>]` | Starts a process-wide Chrome trace and returns `path`. |
| `trace stop` | Finishes the trace and returns `path`, `events` and `bytes`. |

Headless timing must be enabled with `perf on` before `perf`, `perf mark` or
`perf since`; `perf reset` does not enable it. Live `on`, `off` and `reset`
reset the collection and reply with `gpuTiming`; `off` disables GPU timing.
`perf since` fails without a mark. Its `settled` is `null` until a frame asks
for no more frames, then reports accumulated frame counts, time and work up
to that frame. It observes settling; it does not wait for it.

Trace directives filter recorded spans/events; without them, the default
records Stencil spans, coarse git spans and dependency warnings. For example,
`trace start stencil_ui=trace,warn`.
Open the resulting trace in `ui.perfetto.dev`. Starting while already
recording, invalid directives and file errors fail; stopping without a
recording fails. These measurements are separate replies, not Tern state.

## Viewport and lifetime

| Command | Does |
| --- | --- |
| `resize <width> <height>` | Sets headless viewport or live window content size without a settle. |
| `thaw` | Resumes a document timeline stopped by `freeze-anims` or `motion-at`. |
| `quit` | Stops the headless server, or ends the live app: every window closes, the endpoint goes and the process exits. |

`quit` replies `{"ok":true}` first, then the process ends, whichever window
runs it (a `tern ctl quit` in a pane included): a socket endpoint's file is
removed right away, so a script can wait for the path to disappear or the
process to exit. It does not close one window and keep the app running, and
it does not ask about busy programs or unsaved text the way ⌘Q can. If the
app's teardown stalls, the process is killed 10 seconds later and the log
says so. A phone app does not quit: `quit` fails there.

`resize` requires exactly two numbers, both at least 1 CSS pixel. Headless
resizing preserves device scale and draws a frame. At a control endpoint it
means window resizing, not Tern's pane-resizing command. `thaw` is a harness
command, not a control-only inspection; it takes no arguments. Use `stats`
for timeline/frame activity and `state.viewport` for viewport dimensions.

This sequence follows the bell-ripple golden; send it with `ctl --file` to
capture a held effect and its resting frame:

```text
ready
prefs search "ripples"
click ".pf-seg[aria-label=Ripples] button:nth-child(3)"
prefs close
freeze-anims
feed "goldens/fixtures/bell.txt"
motion-at 120
shot bell-held
thaw
wait 1300
shot bell-rest
stats
```

## Driving web pages

| Command | Does |
| --- | --- |
| `webcall <selector> <json>` | Calls the page in the first matching element that embeds a web view; replies with its answer. |
| `webreports <selector>` | Returns recent driven-page reports in `reports`, oldest first. |

Both require a live window; headless sessions fail with “a headless session
shows no pages”. Missing pages or invalid selectors fail. `webcall` waits
for the native page's answer in real time, with Tern's 20-second condition
timeout; its answer goes only to the control client. `webreports` retains
only the last few hundred reports across pages. Reports include messages,
frames, dialogs, choosers, downloads, responses, committed/loaded navigation
and blocked requests. Use these replies, not `state`, to inspect calls.

The JSON object requires `op`. Optional fields may be absent or `null` unless
noted. Unknown operations, invalid names, missing required fields or wrong
field types fail. The following lists every accepted operation; field names
in parentheses are optional.

| Command | Does |
| --- | --- |
| `webcall <selector> {"op":"eval","function":<string>}` | Evaluates a function expression; optional `args` array (default `[]`), `world` (`page\|isolated`, default `page`) and `frame` string. Replies with `value`, or no value for JavaScript `undefined`. |
| `webcall <selector> {"op":"capture"}` | Captures an image; optional `rect` (`x`, `y`, `width`, `height`), `full` (false), `scale` (1), `format` (`png\|jpeg\|jpg`, default `png`) and `quality` (80). JPEG quality rounds and clamps to 1–100. Replies with base64 `data`, `mime`, `width`, `height`. |
| `webcall <selector> {"op":"pdf"}` | Replies with base64 `data` and `mime`. |
| `webcall <selector> {"op":"input","events":<array>}` | Injects page input using the event forms below. |
| `webcall <selector> {"op":"edit","action":<copy\|cut\|paste\|selectAll\|undo\|redo>}` | Performs a page editing action. |
| `webcall <selector> {"op":"cookies"}` | Replies with a `cookies` array. |
| `webcall <selector> {"op":"setCookie","cookie":<object>}` | Sets a cookie with required `name`, `value`, `domain`; optional `path` (`/`), `expires` (Unix seconds), `httpOnly` (false), `secure` (false), `sameSite` string. |
| `webcall <selector> {"op":"deleteCookie","name":<string>,"domain":<string>}` | Deletes a cookie; optional `path` defaults to `/`. |
| `webcall <selector> {"op":"scripts","scripts":<array>}` | Replaces injected scripts: each requires `source`; optional `world` (`page\|isolated`, default `page`), `frames` (`main\|all`, default `main`), `at` (`start\|end`, default `start`). |
| `webcall <selector> {"op":"agent"[,"value":<string\|null>]}` | Overrides the user agent, or clears the override. |
| `webcall <selector> {"op":"media"[,"value":<string\|null>]}` | Overrides media, or clears the override. |
| `webcall <selector> {"op":"appearance"[,"value":<dark\|light\|null>]}` | Overrides page appearance, or clears the override. |
| `webcall <selector> {"op":"dialogs","report":<bool>}` | Enables or disables dialog reporting. |
| `webcall <selector> {"op":"dialog","accept":<bool>}` | Answers a page dialog; optional `text` supplies prompt text. |
| `webcall <selector> {"op":"files"[,"paths":<array\|null>]}` | Supplies chooser paths, or cancels. |
| `webcall <selector> {"op":"downloads"[,"dir":<string\|null>]}` | Sets or clears the download directory. |
| `webcall <selector> {"op":"allow"[,"hosts":<array\|null>]}` | Sets or clears the allowed-host list. |
| `webcall <selector> {"op":"credentials"[,"username":<string>,"password":<string>]}` | Sets authentication credentials; both absent/null clears them, only one fails. |
| `webcall <selector> {"op":"insecure","value":<bool>}` | Changes insecure-connection permission. |
| `webcall <selector> {"op":"find","text":<string>[,"backwards":<bool>]}` | Finds `text` (any case, wrapping) with the engine's find: without `backwards` a new search from the top, with it the previous (`true`) or next (`false`) match; empty `text` ends the search. Returns `{count,current}` where the engine counts matches (`current` 1-based or null), else success. |

Operations without a listed result return only success. Page input accepts:

- `{"type":"mouse","action":"move|down|up","x":N,"y":N}`;
  optional `button` is `left|right|middle` (default `left`), `clicks` defaults
  to 0 for move and 1 otherwise, and clamps/truncates to 0–16.
- `{"type":"wheel","x":N,"y":N}` with optional `dx`, `dy` (both 0).
- `{"type":"key","action":"down|up","key":"..."}` with optional
  `code` and `text` strings.
- `{"type":"text","text":"..."}`.

Mouse, wheel and key events accept `mods`, an array of `shift`,
`ctrl|control`, `alt|option` and `meta|cmd|command` (default empty).
Native page capabilities vary by platform; parsing a call does not guarantee
that the host supports it. Pages are driven on macOS, Linux and Windows. On
Windows (WebView2), frames another process renders, such as cross-site
frames, are out of reach: `eval` with their `frame` fails and their messages
are not reported; `credentials` answers HTTP basic authentication only. Tern
browser operations such as `snapshot` and
`act` are not accepted here; use [Browser Blocks](/notes/tern/scripts/browser/).

## See also

- [Scripts](/notes/tern/scripts/): running, fixtures and timing.
- [Harness Commands](/notes/tern/scripts/harness/): input, screenshots and timeline controls.
- [Browser Blocks](/notes/tern/scripts/browser/): Tern's browser-specific driver.
- [Debugging](/notes/tern/guides/debugging/#driving-a-window-from-a-script): plugin UI workflows.
