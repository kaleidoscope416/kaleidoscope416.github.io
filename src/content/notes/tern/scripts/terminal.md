---
title: "Terminal and Panes"
pubDate: 2026-12-22
lang: 'en'
published: true
---

These commands drive shells, pane splits, tabs and the terminal's appearance.
Use them to arrange a window, wait for output, exercise attention indicators
or replay a plugin surface without running the program that produced it.

## Shells and waits

| Command | Does |
| --- | --- |
| `ready` | Waits for every visible program pane in the active tab to reach its shell prompt or exit, then restarts the focused caret's blink. A shell with integration counts once its prompt is whole and drawn again for the pane's latest size. |
| `git-read` | Waits for the focused pane's directory to have its git information read, and read again when a finished command asked for it. |
| `link-read` | Waits for the path under the pointer to finish its existence check. |
| `run "<command>" [done]` | Writes the command and Enter to the focused shell and waits for it to finish. Replaces every `{fixtures}` with a copy of the file fixtures directory in the session's scratch directory, written `$HOME/tmp/fixtures/files` (quote it with `"`); `{fixtures}/../NAME` reaches fixture folder NAME, copied beside it. |
| `expect "<text>"` | Waits for a substring on one visible terminal row in the focused pane. |
| `expect-gone "<text>"` | Waits until no visible terminal row in the focused pane holds the substring. |
| `expect-cursor "<text>"` | Waits until the focused pane's cursor row, read from the cursor on, starts with the text. |
| `finished` | Waits until no shell in any tab runs a command and each shows its prompt, then restarts the focused caret's blink. |
| `exited` | Waits until the focused pane's program ended. |
| `completing` | Waits for the completion popover to open. |

`run` waits until the shell reports the command finished and draws its next
prompt, and, in a visible pane on this machine, until the directory's git
information was read again; then it settles for 100 ms. A command still
running after 1.2 seconds of real time (a program that keeps running, input a
running program reads, a shell without integration) is left running once the
shell started it; `done` waits for it instead, however long it takes. Follow a
key that ends a command (`key Control+c`) with `finished` rather than a `wait`;
a line ended with `key Enter` may not have started yet, so type it with `run`.
`expect` does not search across rows or through offscreen scrollback. `run`
fails without a running shell; the `expect` forms fail without a focused
terminal. An empty active tab satisfies `ready`, and no focused pane satisfies
`git-read`. Real-work waits fail after 20 seconds.

State: `focused.prompt`, `focused.running`, `focused.last`, `focused.exited`
and `focused.git` describe the shell; `term_link` describes the hovered link.
There is no separate completion or pending-wait field.

## Panes, tabs and menus

| Command | Does |
| --- | --- |
| `split right\|down` | Splits the focused pane horizontally or vertically. |
| `close` | Closes the focused pane. |
| `zoom` | Toggles zoom on the focused pane. |
| `equalize` | Evens out the active tab's splits. |
| `focus left\|right\|up\|down\|next\|prev` | Focuses a neighboring pane or cycles through panes. |
| `resize-pane left\|right\|up\|down` | Moves a split boundary to resize the focused pane. |
| `tab new\|next\|prev\|close\|<n>` | Creates, cycles, closes or selects a tab; `<n>` is a positive, one-based number. |
| `rename "<name>"` | Renames the active tab. |
| `palette [<query>...]` | Opens the command palette, filtered by the rest of the line when given (`palette reload settings`); `{fixtures}` types the staged file fixtures as `~/tmp/fixtures/files`. |
| `find "<query>"` | Opens search in the focused pane's scrollback. |
| `context pane\|tab` | Opens the focused pane's menu or the active tab's menu. |
| `layout rail\|float\|tiles\|studio` | Switches the window layout. |

Layout names are case-insensitive. Pane and tab operations settle after
visible shell prompts are ready; a newly opened shell can therefore delay the
next command. `resize` here changes a pane, not the window's viewport: see
[Control Commands](/notes/tern/scripts/control/) for `tern ctl resize W H`.

State: `panes` gives terminal dimensions, `focused.id` identifies focus,
`tabs` gives titles, pane counts, active, zoomed and broadcast flags, and `decks` describes
arrangement. `layout`, `palette`, `palette_scope`, `find` and `menu` reflect
the corresponding UI.

```text
ready
split right
run "git status"
expect "On branch"
focus left
run "ls"
shot split-status
```

## Fonts and window controls

| Command | Does |
| --- | --- |
| `font <px>` | Sets the terminal font size to a nonnegative whole number, clamped to the supported range; an interface that follows it (no `ui-font-size` set) follows. |
| `ui-font-size [<px>]` | Sets the interface's font size, clamped like `font`; no argument makes it follow the terminal font size again. |
| `font-family ["<families>"]` | Sets regular terminal font families; no argument or an empty string restores built-in faces. |
| `font-family bold\|italic\|bold-italic "<families>"` | Sets a styled terminal face; an empty string inherits regular families. |
| `font-weight <n>` | Sets terminal font weight, clamped to 100–900. |
| `adjust-cell-height <px>\|<n>%` | Adds whole pixels or a finite percentage to terminal row height. |
| `adjust-cell-height ""` | Resets the row-height adjustment. |
| `adjust-cell-width <px>\|<n>%` | Adds whole pixels or a finite percentage to terminal cell width; glyphs keep their size. `""` resets it. |
| `font-thicken on\|off [<strength>]` | Turns text thickening on or off (macOS), on at a strength from 0 to 255 when given. |
| `padding <x> [<y>]` | Sets the room between the terminal's text and its block's edges, across and down (whole px, at most 40); one value sets both. |
| `ui-font ["<families>"]` | Sets UI font families; no argument or an empty string restores the built-in face. |
| `code-font ["<families>"]` | Sets code font families; no argument or an empty string restores the built-in face. |
| `program-icon <program> [<icon>]` | Has the Program icons setting (`program_icons`) give a program key or command name (`codex`, `nvim`) that icon (`provider-openai`); no icon takes the entry out. |
| `decorations system\|lights\|buttons` | Selects system window controls, Tern traffic lights or title-bar buttons. |
| `glass <opacity>` | Sets the window glass's opacity (0–100 %) and keeps the page translucent in headless shots, whose PNGs then carry the alpha a desktop would show through. |

Quote a family list as one argument, for example `font-family "A, B"`.
Styled forms require both the style and a family string. Pixel adjustments
accept signs (`+3`, `-1`); percentages also accept fractions (`-12.5%`). The
resulting row height is rounded and limited to half through three times the
unadjusted height. Font size and weight take unsigned whole numbers.

Headless frames are otherwise opaque, with no desktop behind them; composite a
`glass` shot over a wallpaper to show the window as a desktop shows it.

State: `font`, `ui_font`, `font_family`, `face` and `faces` expose the terminal
and interface sizes and the requested and resolved families. `csd` indicates
client-side decorations, but does not distinguish lights from buttons.
`opacity` is the glass's opacity.
Weight, row-height adjustment and UI/code family settings have no dedicated
top-level state fields.

## Themes, scrolling and copying

| Command | Does |
| --- | --- |
| `theme [dark\|light] "<name>"` | Keeps a named theme's look for the supplied appearance, else the look the name names for its own appearance. |
| `themes ["<name>"]` | Opens the theme picker, previewing the named look when supplied (switching the picker to its appearance). |
| `scroll <lines>` | Scrolls the focused terminal back by a signed whole number of lines; negative values move toward the live end. |
| `copy` | Copies the focused pane's selection and shows copy feedback. |

A name is a theme's id (`nord`) or title (`"Tokyo Night"`), or omp's name of
one of its looks (`dark-nord`, which names the dark look). Without an
appearance, an id or title names the look for the window's appearance, else
the theme's other look. A single argument to `theme` is always a name, even
`dark` or `light`. Changing one appearance's theme preserves the other
appearance's choice. Unknown theme names fail. `themes` with multiple
arguments opens the picker without selecting a name; `copy` ignores
arguments.

Inline surfaces scroll with the terminal. For a surface cover or an overlay
list that scrolls independently, use `move X Y` followed by `wheel DX DY`.
`scroll` fails without a focused pane; a pane without a terminal does not
scroll. `copy` without focus does nothing.

State: `theme_dark`, `theme_light` and `theme_preview` name themes by id, and
`theme` shows the appearance. `focused.selection` exposes selected terminal text;
there is no top-level scroll-position or clipboard field.

## Attention and overview

| Command | Does |
| --- | --- |
| `alert bell ["<detail>"]` | Records a bell on the focused pane; omitted or empty detail uses its label. |
| `alert done <status> "<command>" [<seconds>]` | Records a command's completion, with signed exit status and optional nonnegative whole seconds. |
| `alert exited <status>` | Records a program exit with a signed status. |
| `alert waiting "<message>"` | Records a request for attention. |
| `alert agent-done` | Records an agent completion using the focused pane's label. |
| `inbox` | Opens the attention inbox. |
| `inbox go` | Goes to the selected entry's pane. |
| `inbox clear` | Clears all entries. |
| `inbox close` | Closes the inbox. |
| `peek [strip\|mission\|close]` | Opens the tab strip or Mission Control, or returns to the terminal. Defaults to `strip`. |
| `park` | Parks the focused pane in the current session's parked panes. |
| `park hand` | Opens the parked panes at rest, dealt into their columns, with the first card in the leftmost occupied column selected. |
| `park pick <n>` | Selects the open parked panes' card `n`, counting from 1 down each column in turn. |
| `park deal` | Brings the selected card back beside the focused pane (with the parked panes closed, the first card). |
| `park close` | Closes the parked panes at rest. |
| `park at <percent>` | Rests the pile with its center `percent` of the way across the bottom edge (50 is the middle), as sliding it there does. |
| `park size <percent>` | Sizes the pile at `percent` of its own size (50 to 200), as dragging a card up or down with the secondary button does. |
| `power-off [<progress>]` | Closes the current session and plays its close effect to progress 0–1. Defaults to 1. |

`alert` requires a focused pane and does not run the named command or exit
its program. `inbox go` fails if the inbox is closed or has no selection.
`peek` opens at rest, without transition motion, and waits for its overview
capture to be ready. `park` fails without a focused pane, `park hand` and
`park deal` with nothing parked, `park pick` past the last card, `park at`
past 100 and `park size` outside 50 to 200; each
waits for the cards' images to be captured. `power-off 0` still closes the
session; the argument controls only the effect's timeline. Progress is rounded
to thousandths, and reduced motion uses a fade instead of the power-off.

While the window lacks focus (`window-focus off`), an `alert waiting` entry
also posts a system notification with id `pane:<id>`, and so do
`alert finished` and `alert failed` once `agents.notify_turn_finished` is on
(Settings › Agents › Notifications); `system` lists it under
`notifications`. `notification-click pane:<id>` brings Tern forward on that
pane: `system`'s log shows `activate-app` and `focused` is the pane.

State: `inbox` gives entries and selection, `tabs[].alert` gives tab attention,
`peek` describes overview level and cards, `park` lists the parked cards
with their stacks and states, the pile's place, its size (`size`, times its own,
0.5–2) and how many cards it shows (`cards`, at most six)
and leaves out (`more`), and the open hand, and `screen_effect` gives the active
effect and progress. `sessions` reflects the closed session.

### Program status reports

To exercise the receiver rather than synthesize an `alert`, use `feed`
with OSC 7501 output or run a program that emits it. Tern accepts
[Program Status Protocol revision 0.4](https://www.superlogical.com/rex/docs/build/program-status):
`idle`, `working`, `blocked`, `done` and `error`, with hierarchical ids.
Its feature query (`OSC 7501 ; ? ST`) replies with `OSC 7501 ; ? ST`,
which advertises all five states and the permission, question and auth kinds.

Working and blocked percentages appear in the pane's progress bar and the
Last command widget; an active surface may draw its own progress instead.
A report's `app` selects its program icon and is inherited from the nearest
ancestor. A new shell prompt drops working and blocked records, while done
and error records survive.

Out of sight, blocked, done and error reports enter the inbox and follow the
same notification settings as other attention events. Task titles (or child
ids without titles) identify their messages. Changing a message refreshes its
existing inbox entry without counting another alert or finishing another
turn; selecting a different child in the same state is a new attention event.
Clearing an id removes its entire subtree and surfaces the next most urgent
remaining record.

For example, a file passed to `feed` can contain:

```text
\e]7501;state=working:app=terraform:progress=40\a
\e]7501;state=blocked:id=deploy:kind=permission:title=RGVwbG95:msg=QXBwcm92ZT8=:progress=40\a
```

The second report reads “Deploy: Approve?” and inherits Terraform's icon.
Use `window-focus off` before feeding it to exercise the inbox and system
notifications.

## Output and surface replay

| Command | Does |
| --- | --- |
| `feed "<path>"` | Prints a text fixture into the focused pane as terminal output. |
| `surface-play "<path>" [from <frame>] [until <frame>] [paced [<times>]]` | Replays a JSON-lines surface recording, optionally bounded by frames or at its recorded pace. |
| `surface-highlighted` | Waits for syntax highlighting in the focused pane's mounted diffs before capturing the pane. |

The replay commands read an existing path directly, otherwise resolve it under the
fixture root. `feed` reads UTF-8, converts line endings to CR LF, removes the
last newline and expands literal `\e` and `\a` to Escape and Bell. Both
commands restart the focused pane with a silent replay program when necessary,
then wait for it to listen; they fail without focus or if the file cannot be
read. Replay is unavailable on WebAssembly builds.

A frame is an unsigned sequence number (`3`) or a surface ID plus sequence
(`chat#3`). `from` excludes the named frame and requires an existing replay
in the focused pane; `until` includes its frame. Options can appear in any
order, and a repeated option replaces its earlier value. Invalid recording
JSON fails with a line number.

Without `paced`, replay feeds output at once. `paced` defaults to 1×;
`paced 2` plays twice as fast. The multiplier must be finite and positive.
Paced replay starts without waiting for its last message: use `wait MS` to
advance document time. A second paced recording in the same pane fails while
one is still playing; closing its pane stops playback.

State exposes the resulting pane through `focused` and `panes`, but has no
recording-progress field. Use `tree` or `dump` to inspect rendered surfaces.

```text
ready
surface-play "goldens/fixtures/omp-chat.jsonl" until 3
wait 300
shot chat
```

## Fixture plugins

| Command | Does |
| --- | --- |
| `plugins fixtures` | Loads the source tree's test plugins and reloads their host and window entries, waiting until they loaded. |
| `plugins run <action>` | Runs a named keymap action, including a plugin action such as `plugin.hello.ask`. |
| `plugins expect "<text>"` | Waits for text in a surface belonging to the focused terminal. |

Fixture plugins live in `app/tern-plugins/fixtures`. Loading them requires the
fixture root and fails when the window is attached to a session daemon, whose
plugins are managed separately. The command restores plugin enable/disable
choices from saved settings, even in a headless run. Invalid action syntax
fails. `plugins expect` waits on surface content rather than terminal rows,
and times out after 20 seconds if the text never appears.

There is no dedicated plugin state field. Inspect the rendered surface with
`tree` or `dump`, and use `plugins expect` to wait for its content.

## See also

- [Scripts](/notes/tern/scripts/): running, quoting, fixtures and timing.
- [Harness Commands](/notes/tern/scripts/harness/): input, screenshots and document time.
- [Tabs and Navigation](/notes/tern/scripts/navigation/): navigation and pane arrangement.
- [Sessions and Blocks](/notes/tern/scripts/sessions/): session and block operations.
- [Debugging](/notes/tern/guides/debugging/): driving plugins from scripts.
- [Command Line](/notes/tern/reference/cli/): managing installed plugins.
