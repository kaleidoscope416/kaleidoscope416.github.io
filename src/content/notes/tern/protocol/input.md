---
title: "Input and Events"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Keys reach the program as they always have: on the pty, as input. What a
pointer does in a surface, and what changes in the pane, comes back as events.

## Keys

Keys reach the program as pty input: the kitty keyboard protocol, bracketed
paste. A focused `editor` or `input` (the `focus` op) shows Tern's caret, but
the text model is yours: you answer keys with `text` or `splice` ops and a new
`cursor`. IME composition happens in Tern's hidden text area, is drawn as
preedit at the field's caret, and is committed to the pty as typed text.

The exceptions are native editing below: keys acting on Tern's selection
become an `edit` event, and the undo key an `undo` event. And in an inline
surface, while the focus is an `editor` in `dock` (a chat's composer) and no
`overlay` is anchored at its caret, plain PgUp and PgDn page the pane, as a
chat app's message field pages its history: `main` scrolls with the pane, so
they never reach you there. A field with `typeahead` holds typing back until
you can read it ([Typeahead](#typeahead)). A key a field lists in `hold`
comes held as `hold` events instead of its auto-repeat
([Holding a key](#holding-a-key)).

## Native editing

With the `edit` program feature in your `hello`, Tern keeps a selection of its
own in your `editor` and `input` fields, as a GUI text field has, unless the
field has a `mode` (a Vim mode) or is `readonly`. The user can turn it off
(Settings › Terminal › Native composer editing). For a program without `edit`
every key stays the program's, since a key acting on Tern's selection would
reach it as an event it drops.

- ⇧ with the arrows (⇧⌥ or ⇧⌃ ←/→ for words, ⇧⌘ ←/→ or ⇧Home/End for the
  line, ⇧⌘ ↑/↓ for the text), or a drag, double or triple click select; ⌘A
  selects all. On PC keyboards Ctrl stands for ⌘ as their text fields have
  it (Ctrl+A, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+⇧←/→, Ctrl+⇧Home/End); Alt and
  Windows/Super chords stay yours and the app's (a Mac with Ctrl and ⌘
  swapped keeps its ⌥ keys).
- Tern draws its selection instead of your `cursor` and `anchor` until the
  text changes. With a selection, typing, pasting, IME commits, ⌫, ⌦ (with
  their word and line variants) and ⌘X or ⌃X replace it, ⌘C copies it
  locally, and a plain arrow collapses it. Without one, only the selecting
  keys, the drawn-line moves and the word and line deletes below are
  Tern's: ⌘C, ⌘X, ⌃X, ⌫, ⌦ and on PC keyboards Ctrl+V stay yours. An empty
  field has nothing to select, so every key there stays yours (undo aside).
- A click in a field places the caret: an `edit` event with `from == to`,
  sent only when the caret moved. In a field without the focus it follows
  a `focus` event ([Events](#events)). On macOS the click that brings the
  window forward only focuses: it sends `focus` when the field lacks it, and
  no `edit`.
- Only Tern knows where text soft-wraps, so a plain ↑ or ↓ moves the caret to
  the drawn line above or below (at the x a run of them started from), and
  ⌘← or ⌘→ (Home, End) to the drawn line's start or end. On a Mac ⌥↑ or ⌥↓
  moves it to its paragraph's start or end, or the one before's or after's
  when already there (⇧ selects), as a Mac text field does; at the text's
  start or end the key is yours. Each of these goes to you as one `edit`
  event, never as keys.
- ⌘⌫ and ⌘⌦ delete to the drawn line's start or end, ⌥⌫ and ⌥⌦ (Ctrl+Backspace
  and Ctrl+Delete on PC keyboards) the word before or after the caret, as a
  text field does: one `edit` event replacing that range with `""`. With
  nothing to delete (⌘⌫ at a line's start) the key is yours.
- Otherwise every key is yours as before: ↑ on the first drawn line and ↓ on
  the last (your history), ↑ and ↓ while an `overlay` anchored at the caret
  is open (its list). On PC keyboards, without a selection, Ctrl+Home/End
  (the text's start or end) stay yours too.
- Over a misspelling decorated `typo`, the context menu leads with the
  platform spell checker's guesses; a pick sends an `edit`.
- On iPhone, iPad and Android, the keyboard reads the focused editor's
  text around the caret, the composer's or any other's (a field in the
  transcript or a sheet): a suggestion, autocorrection or dictation
  revising a word you
  hold reaches you as one `edit` over that word (unless the user turned
  Settings › Terminal › Autocorrect in chat off), and the system's caret,
  selection handles and edit menu select as the keys above do. Tern
  measures each `edit` against the text you will hold once you read the
  input queued before it, so keep applying input in the order it arrives.
- Text typed at your `cursor` draws there at once, before you read it, and
  stays while you draw nothing (you are still starting, or your event loop
  is busy), however long. It goes when a frame shows it, or five seconds
  after your first frame since the last key when none does. The keys still
  reach you as typed and in order, so a Return typed after the text sends
  it. On iPhone and iPad the system's caret sits after it while the input
  travels to you.
- While the link to a program on another machine is lost, a field keeps
  what is typed into it (and what was on its way when the link went) as a
  draft, drawn in place of your text; nothing goes to you. Once the link is
  back you get the draft as one `edit` replacing all your text, measured by
  `len` against the text you show; when that text moves on first (input
  that was already on its way), the `edit` comes again against it, until
  you show the draft. A Return typed meanwhile reaches you after it.

**Undo.** With the `undo` feature too, ⌘Z or ⌃Z (Ctrl+Z on PC keyboards) in a
natively edited field goes to you as one `undo` event instead of a key, with
or without a selection and in an empty field, so a cleared draft can come
back. The history is yours, each `edit` event one step. In Vim mode, with
native editing off, or without `undo`, ⌃Z stays your key.

**Sending.** With the `send` feature, Tern can submit a prompt into your
composer atomically (an initial prompt for an agent, Carly asking it): a
`send` event, not a paste followed by Enter. A field accepts it only while it
reports `sendable:true` (and is not `readonly`, `disabled` or `hidden`),
meaning its owner, its submission handler and what that depends on are
ready. Writable text and focus are separate: a focused,
editable field can still be `sendable:false` while the program starts. Send a
frame setting `sendable:true` when ready, even if nothing else changed; Tern
holds its prompts until then.

**Replying.** While your focused `editor` sits in `dock` (a chat's composer),
the context menu over a selection in the pane offers Reply with Selection. It
pastes the selected text as a Markdown quote (`> ` before each line, `>` alone
on a blank one, then a blank line) the way any paste reaches you: bracketed,
or as a paste event with mode 5522. Nothing is sent; the quote is your draft
to edit and undo, and the pane takes the keys so the user can type the reply
under it.

## Paste events (OSC 5522)

A program that turns on mode 5522 (`CSI ? 5522 h`) gets each paste as a
paste event instead of bracketed text, and reads the pasted data itself,
in any of the types the clipboard holds. Values marked b64 are base64.
The event is three packets, with no `id`:

```text
OSC 5522;type=read:status=OK:pw=<b64 password>
OSC 5522;type=read:status=DATA:mime=Lg==:pw=<b64 password>;<b64 the types, space separated>
OSC 5522;type=read:status=DONE:pw=<b64 password>
```

Read it with that one-time password, a human-readable `name` and the types
you want:

```text
OSC 5522;type=read:id=<id>:pw=<b64 password>:name=<b64 name>;<b64 text/plain>
```

The reply is `status=OK`, one `status=DATA:mime=<b64 type>;<b64 data>`
packet per type (data in chunks of 4096 bytes before encoding), then
`status=DONE`. Every reply packet, and a refusal, carries the read's `id`
when it gave one (its `[A-Za-z0-9_+.-]` characters, up to 512), so a program
with several reads or paste events in flight should give each read an `id`
and match replies by it. Each password reads its paste once.

Every other read (no password or name, a password already used, one of
another paste) is refused with `status=EPERM`: programs never read the
clipboard beyond what the user pasted.

## Typeahead

A program that cannot read input yet (it is still starting, its event loop
busy) can set `typeahead: true` on its focused `editor` or `input`, as a
terminal's line discipline echoes typing before a program reads it. While it
is set, Tern keeps what is typed into the field instead of writing it to the
pty, and draws it at your `cursor` as if your text held it: typed text and IME
commits without line breaks or other control characters, and ⌫ over what it
kept. Clear the prop once you read keys again: Tern writes what it kept to
the pty as typed, and draws it on until a frame changes the field's `text`.

Any other key (Enter, an arrow, a shortcut, a paste) goes to the pty as
usual, after what was kept: you read both in the order they were typed.
That key may consume the text (Enter sends the draft) and leave `text` as it
was, so text that went ahead of a key draws until a frame changes `text` or
clears the prop.
Native editing steps aside while Tern holds kept text. A field with a `mode`
or `readonly` keeps nothing; what a field kept is lost when the node or the
surface goes away. A Tern without typeahead ignores the prop: keys reach the
pty as they are typed.

Before any field exists, Tern holds typing itself for a chat agent it sees
starting (an agent block, or `omp` or `hermes` run alone or with flags
first) until the program shows a surface, drawing the text at the terminal
cursor. A program that begins a synchronized update (`CSI ? 2026 h`), or
prints text before it sends its `hello`, draws in the cells instead, so Tern
stops holding then too: send the `hello` before your first paint. Either way it writes
what was typed in typing order, keys encoded as you read them by then. If
you list the `send` feature, a Return typed during the
launch, and everything typed after it, waits until your focused prompt
composer reports `sendable:true`, so it submits the text typed before it
instead of reaching a composer that cannot submit yet. Ctrl+C discards what
Tern holds; Ctrl+D, Ctrl+Z and Ctrl+\\ go at once, after it.

## Holding a key

Push-to-talk needs to know when a key is held and when it comes up, which
keys on a pty cannot tell: a held key arrives as its auto-repeat, and fast
typing looks much the same. With the `hold` terminal feature, an `editor` or
`input` lists the keys whose holds it wants in its `hold` prop, named as
Tern's `keybinds` name them (`space`, `f13`, `shift+space`), and hears of
them while it has the focus:

```json
{"id": "composer", "k": "editor", "p": {"text": "", "hold": ["space"]}}
```

- The press reaches you as a key, as always: a tap types.
- Held 300 ms with no other key pressed, it is a hold:
  `{"ev":"hold","sf":"s:1","id":"composer","key":"space","on":true}`, `key`
  the name as your list has it. What the press typed reached you before it:
  take it back if a hold types nothing (omp removes the space).
- From its first auto-repeat until it comes up, the key's repeats never
  reach you, before the hold too.
- One `on:false` ends every hold: the key came up, another key went down
  (the event comes ahead of that key), the pane lost the keys or the window
  went to the background.

List a key only while its hold does something (omp lists Space while
push-to-talk is on and its composer types): a listed key never repeats.
Tern leaves the feature out while a Tern too old to report holds shows the
pane, and tells you when it comes back (`features`); meanwhile, and in any
other terminal, tell a hold from the repeats yourself.

## Pointer actions

The common `actions` prop says what a pointer does on a node. It is an
object with an action per gesture, `{"click": act, "dblclick": act, "menu":
[act…], "outside": act, "swipe": {"left"?, "right"?, "up"?, "down"?}}`,
every key optional:

```json
{"id": "row", "k": "text", "p": {"text": "build.log",
  "actions": {"click": "open-log", "dblclick": "copy", "menu": ["rerun", "sort=name"]}}}
```

| Action | Where it runs | Event |
| --- | --- | --- |
| `toggle` | Tern folds or unfolds the node (a collapsible `card`, `section`, `tool`, `agent`, `checklist`) at once | `{"ev":"toggle","id","collapsed","key?"}` |
| `copy` | Tern copies the node's text (Markdown source for `md`, raw text for `code`, `ansi` and `text`, a `block`'s raw output, the `href` when it has one), flashes the node and shows Copied | none |
| `open` | Tern opens the node's `href` or `path` | none |
| `zoom` | Tern shows the `image` large in its viewer, stepping through the images beside it | none |
| `annotate` | Tern opens the `image` in its annotator, a canvas over the window to draw, write and mark on the picture; Done sends the result (terminal feature `annotate`) | `{"ev":"change","id","value":{"mime","data","w","h"}}` on Done, none on Cancel |
| `select` | The program | `{"ev":"select","id","item","values?"}` |
| `activate` | The program | `{"ev":"activate","id","item","values?"}` |
| any other name | The program | `{"ev":"action","id","act","value?","item?","mods?","checked?","values?"}` |

- `click` and `dblclick` give the node `.sf-act` and the pointing-hand
  cursor. A click that opens a link
  (⌘-click, or a plain click on an inline link when Settings › General ›
  Links opens them on a plain click) opens it instead of running `click`.
- `menu` lists context-menu entries, labeled from the action name
  (`open-file` reads Open file), with Tern's Copy appended unless the list
  names `copy` (`{"id": "copy", "hidden": true}` leaves it out). An entry
  can also be `"-"` (a separator), `{"header"}` (a
  section title) or an item object with the fields of a
  [      ](/notes/tern/elements/lists/#menu) row: `id` (the action), `label`,
  `icon`, `keys`, `detail`, `checked`, `radio`, `disabled`, `danger`,
  `hidden` (left out) and `items` (a submenu). A pick runs the action as a
  click does, without `mods`; a check or radio row's action also carries
  `checked`, its new state.
- `toggle`'s `key` is still the bare node `key` prop, when it has one; the
  event does not qualify it with the parent. Tern remembers the local fold
  by that key among the node's siblings, not surface-wide. A `del` followed
  by an `add` with a new node id and the same key under the same parent
  preserves the fold; the same key under another parent has independent
  state. Without a key, local state uses the node's id.
- `outside` runs when a press (any button or finger) starts outside the
  node, anywhere in the surface's `main` or `dock` but the dock's composer:
  a press there writes to the node, so it counts as inside, as do presses
  on overlays and menus. A press in a `modal` overlay, on its backdrop or
  in its card, runs it only for that overlay's own nodes it lands outside
  of (the overlay itself is inside its card, so a backdrop press runs the
  overlay's `outside`): the modal blocks `main` and the dock. It runs on
  every such press, so make it harmless to repeat (blur only what is still
  focused). A scroll does not run it.
- For `select` and `activate` on an `item` of a `list`, `id` is the list and
  `item` the item; on a `table` row, `id` is the table and `item` the row's
  `id`; from the other kinds below that pick something (a nav item, a
  crumb, a preset, a frame, a suggestion, a question), `id` is the node and
  `item` what was picked; on any other node both are the node's id.
- `item` on an `action` names the table row a button cell or a row `menu`
  entry ran on, the `menubar` menu a row was chosen from, or the question a
  `questions` step left; other actions have none.
- A custom name with `=` splits into `act` and `value` (`"sort=name"`).
  `mods` lists the modifiers held, in the order `shift`, `ctrl`, `alt`,
  `meta` (⌘ is `meta`), and is absent when none is.
- `values` is there when the node sits in an `el` `form`
  ([Form values](#form-values)).
- `swipe` names an action per side the node can be thrown toward
  ([Throwing a node](#throwing-a-node)); its event is the click's, from the
  node thrown.

Hover, scrolling, text selection, tooltips and the context menu are Tern's
own. Some kinds send events of their own without an `actions` prop:

| Kind | Events |
| --- | --- |
| `list` items | `select` on click, `activate` on double click, `id` the list ([Lists](/notes/tern/elements/lists/#item)); an item's own `click` or `dblclick` action replaces the matching one |
| `table` with `selectable` | `select` on a row click, `activate` on a double click, `id` the table, `item` the row ([Data](/notes/tern/elements/data/#table)) |
| `table` with `sortable` | `action` `sort` with `value` `{"col","dir"}` on a header click ([Data](/notes/tern/elements/data/#table)) |
| `table` with `multi` | `change` with `value` the picked row ids; its `bar` buttons `action` with `value` the picked ids ([Data](/notes/tern/elements/data/#table)) |
| `table` button cells, row `menu` | `action` with the cell's `act` or the menu entry, `item` the row |
| `button` | `action` with `act` its `actions.click`, else `"click"` ([Inputs and Buttons](/notes/tern/elements/input/#button)) |
| `select` | `change` with `value` the option picked; `toggle` with `open` when the pointer opens or closes its menu ([Inputs and Buttons](/notes/tern/elements/input/#select)) |
| `switch` | `change` with `value` the new state, `true` or `false` ([Inputs and Buttons](/notes/tern/elements/input/#switch)) |
| `slider` | `change` on release with `value` a number, or `[lo, hi]` for a range; with `input = true`, `input` with each new value while dragging ([Inputs and Buttons](/notes/tern/elements/input/#slider)) |
| `otp` | `action` `focus` with `value` the cell the caret went to ([Inputs and Buttons](/notes/tern/elements/input/#otp)) |
| `calendar` | `change` with `value` a `"YYYY-MM-DD"` day or a `[from, to]` range; `select` with `item` a preset's id; `action` `month` with `value` `"YYYY-MM"` ([Inputs and Buttons](/notes/tern/elements/input/#calendar)) |
| `date` | `toggle` with `collapsed` (`false` when it opened), then `change` and `action` `month` as `calendar` ([Inputs and Buttons](/notes/tern/elements/input/#date)) |
| `tabs` | `select` with `item` the tab's id ([Tabs](/notes/tern/elements/lists/#tabs)) |
| `menu` | `action` with `act` the row's id, and `checked` for a check or radio row; `toggle` with `open` ([Menus](/notes/tern/elements/lists/#menu)) |
| `menubar` | `action` with `act` the row's id, `item` the menu's id, `checked?`; `toggle` with `item` the menu's id and `open` ([Menus](/notes/tern/elements/lists/#menubar)) |
| `nav` | `select` with `item` the item or sub-item ([Navigation](/notes/tern/elements/lists/#nav)) |
| `breadcrumb` | `select` with `item` the crumb ([Navigation](/notes/tern/elements/lists/#breadcrumb)) |
| `pager` | `change` with `value` the page (1-based); `action` `more` ([Navigation](/notes/tern/elements/lists/#pager)) |
| `tree` | `toggle` with `key` the item ([Data](/notes/tern/elements/data/#tree)) |
| `split` | `change` on release with `value` every pane's share, summing to 1 ([Layout](/notes/tern/elements/layout/#split)) |
| `scroll` with `report` | `scroll` once the view rests, `value` `{"top","left","view":{"w","h"},"content":{"w","h"}}` in CSS px ([Layout](/notes/tern/elements/layout/#scroll)) |
| `carousel` | `change` with `value` the index of the slide now shown ([Data](/notes/tern/elements/data/#carousel)) |
| `image` with the `annotate` action | `change` with `value` the annotated picture `{"mime","data","w","h"}` once the user is done ([Data](/notes/tern/elements/data/#image)) |
| `attachment` | `action` with `act` `remove`, `retry` or one of its `actions` ([Data](/notes/tern/elements/data/#attachment)) |
| `picker` | `select`, `activate` and `action` ([Picker events](/notes/tern/elements/lists/#events)) |
| `prefs` | `select`, `activate`, `action`, `focus`, and `change` with `item` and `value` ([prefs](/notes/tern/elements/work/#prefs)) |
| `checklist` (hud) | `activate` with `item` `"hud"` when its pill opens or closes ([checklist](/notes/tern/elements/work/#checklist)) |
| `tool` with `confirm` | `action` `allow`, `deny` or `always`, `value` the scope when there is one ([tool](/notes/tern/elements/work/#tool)) |
| `trace` | `toggle` with `open`, `item` the line's id (none for the head) ([trace](/notes/tern/elements/work/#trace)) |
| `message` | `change` with `value` a reaction chip's text and `on`; `action` from its action buttons ([message](/notes/tern/elements/work/#message)) |
| `suggestions` | `activate` with `item` the item's `id`, else its text ([suggestions](/notes/tern/elements/work/#suggestions)) |
| `questions` | `change` with `item` the question and `value` its answer; `action` `next`, `back` or `skip` with `item`, `submit` with `value` every answer; `select` with `item` in a `list` ([questions](/notes/tern/elements/work/#questions)) |
| `stacktrace` | `select` and `activate` with `item` the frame's index ([stacktrace](/notes/tern/elements/work/#stacktrace)) |
| `el` checkbox, radio | `change` ([HTML Elements](/notes/tern/elements/el/#the-change-event)) |
| `editor`, `input` | `focus`, `edit`, `undo` (above) |
| `input` addons | `action` `clear`, `inc` or `dec`, or an attached button's act ([Inputs and Buttons](/notes/tern/elements/input/#addons)) |
| any node with `drag`, `drop` | `action` on the release of a drag, `item` the child dragged ([Drag and drop](#drag-and-drop)) |
| any node with `actions.swipe` | `action` with the side's action once thrown ([Throwing a node](#throwing-a-node)) |

## Drag and drop

The common `drag` prop makes a node's children draggable; `drop` makes a
node take a child dragged from another `drag` container:

```json
{"id": "layers", "k": "col", "p": {"drag": "reorder-layer"}, "c": [
  {"id": "layers.a", "k": "text", "p": {"text": "Layer a"}},
  {"id": "layers.b", "k": "text", "p": {"text": "Layer b"}}]}
{"id": "facts.x", "k": "text", "p": {"text": "Fact x", "drop": "move-fact"}}
```

A mouse or pen press on a child that moves past a few pixels lifts it; on a
touch screen a long press lifts it at once, with a medium haptic, and opens
no menu (neither `actions.hold` nor the host's). Tern draws the drag: the
child follows the pointer where it was grabbed, a slot of its size opens
where it would land among its siblings (before the first one past the
pointer, row by row when they run across), and over a `drop` node outside
the container the slot closes and the node marks the side the child would
go. The program hears nothing until the release, which sends one event:

| Release | Event |
| --- | --- |
| at another index in its container | `{"ev":"action","id":<container>,"act":<drag>,"item":<child>,"value":<index>}` |
| on a `drop` node | `{"ev":"action","id":<drop node>,"act":<drop>,"item":<child>,"value":"before"\|"after"}` |

- `value` for a move is the child's 0-based index among the container's
  children once moved. A `drop` node's side is the half of it under the
  pointer: left or right when its siblings run across, else top or bottom.
- The smallest `drop` node under the pointer takes the drop; one inside the
  child dragged never does. Over its own container a child only moves within
  it; anywhere else but a `drop` node it takes the nearest place in its
  container.
- A release where the child started sends nothing, and neither does a drag
  cut short: the pointer lost, or a frame that changes the container
  mid-drag. Either puts the child back.
- After the event, the child shows where it landed (hidden after a drop)
  until a frame changes its container, or for at most 1.5 s: apply the move
  in your next frame and it lands without a jump back; ignore it and the
  child goes home.
- `drag` and `drop` take no keys: offer keyboard moves of your own.

## Throwing a node

`actions.swipe` lets the pointer throw a node off to a side, as a card on a
dating app's stack: `{"left"?, "right"?, "up"?, "down"?}`, an action per
side, any kind of node:

```json
{"id": "deck.k3", "k": "col", "p": {"role": "app.card",
  "actions": {"swipe": {"left": "no", "right": "yes", "up": "skip"}}}, "c": [
  {"id": "deck.k3.title", "k": "text", "p": {"text": "Dark mode by default?"}}]}
```

A mouse or pen press, or a finger, that drags the node a few pixels picks it
up (a press that moves less stays a click on what it landed on: a link, an
image, a button inside). The node follows the pointer and tilts with the
horizontal drag, up to 15°. Released past the threshold toward a side with an
action (two fifths of the node's size that way, between 56 and 150 px), or
flicked fast that way, it flies off that way, fading, and then the side's
action runs as a click's does: `{"ev":"action","id":<node>,"act":<side's
action>,"mods?"}`. Released short of it, toward a side without an action, or
when the pointer is lost, Escape is pressed (with focus in the node) or a
frame changes the node mid-drag, it springs back and nothing is sent.

- Remove the node when its action arrives: it stays flown off until a frame
  changes or removes it, and comes back after 1.5 s if none does. Under
  reduced motion the action runs at once, without the flight.
- Style sheets see the drag: the node has class `sf-swipe` (`sf-swiping`
  while it follows the pointer, `sf-thrown` once thrown); while it follows,
  `--sf-swipe-x` and `--sf-swipe-y` hold the drag over the threshold on each
  axis (signed, right and down positive, within ±1.5), `--sf-swipe-left`,
  `--sf-swipe-right`, `--sf-swipe-up` and `--sf-swipe-down` the same toward
  each side within 0…1 (an `opacity` as it is: a stamp that fades in), and
  `data-swipe` names the side it is past the threshold toward while that side
  has an action (kept while it flies off). The drag moves it with the
  `translate` and `rotate` properties, leaving `transform` to the sheet.
- A finger's drag on the node is the node's, not a scroll, unless it only
  throws left and right: then a vertical drag still scrolls.
- Terminals without `swipe` ignore it: offer buttons or keys for the same
  actions.

## Events

Every terminal → program message is an `e` event, `ESC _ tsp;e;{…} ESC \`
(OSC 877 through a Windows ConPTY, see [Transport](/notes/tern/protocol/transport/#windows)). An
event about one surface carries its id as `sf`: every event below but
`theme`, `motion`, `features`, and a `gone` answering an `adopt`; an `error` has it when
the rejected message named a surface.

| Event | Payload | When |
| --- | --- | --- |
| `ack` | `s` | The highest frame applied *and drawn*; at most one per displayed frame. A pane not drawn (another tab, a window out of sight) acks each frame as it applies it ([Flow control](/notes/tern/protocol/operations/#flow-control)). |
| `resize` | `cols`, `cell` (`{"w","h"}`), `visible` | The pane's live surface was first drawn, or the pane's width in columns or its cell size changed. A pane shown in several windows (another computer, a phone, a browser) has one width, that of the window the user worked in last, and only it is reported; the first one may then only come with a change, the `hello` reply's `cols` standing until then. Only needed for `rows` and ANSI-width decisions. |
| `theme` | `dark` | The appearance switched. |
| `features` | `features` | The terminal's features changed (Tern drops `tray` when its Agents tray setting is turned off or a Tern too old to draw the tray attaches, and adds it back when that ends; `jobs` goes and comes back the same way with a Tern too old to draw job lines, and `inline` with one too old to draw a screen surface in place of the inline one). The list replaces the `hello` reply's; describe again what depends on them. |
| `visible` | `visible` | The pane was hidden (in another tab, or its window covered, minimized or on another Space, with no other window showing it) or shown again: pause expensive work. |
| `checkout` | `shown` | The window reads this pane's checkout (its branch, what changed, its branch's pull request) and shows it in the pane's composer bar itself. Show the branch and changes from `shown` and read none of it yourself while it is `true`; read them again when it goes back. Sent when the pane's live surface is first drawn, and again when `shown` or the surface changes; absent from a window that shows no checkout. A pane shown in several windows (another computer, a phone, a browser) hears the window its width comes from (see `resize`), again when another one takes over. |
| `toggle`, `select`, `activate`, `action` | above (`item` for list items, tabs, table rows and what the kinds above pick; `checked` from a check or radio menu row; a `toggle` from `select`, `menu`, `menubar` or `trace` carries `open` instead of `collapsed`) | A user action. |
| `input` | `id`, `value` | A `slider` with `input: true` reached a new value while dragged; its `change` follows on release ([Inputs and Buttons](/notes/tern/elements/input/#slider)). |
| `change` | `id`, `value`, `checked`, `name?`, `values?`; from `prefs`: `id`, `item`, `value`; from the other kinds above: `id`, `value` (with `item` from `questions`, `on` from `message`) | The user flipped an `el` checkbox or radio ([HTML Elements](/notes/tern/elements/el/#the-change-event)), changed a `prefs` row's value, changed a control kind's value (a select, switch, slider, calendar or date, a pager's page, a split's sizes, a carousel's slide, a `multi` table's picks, a reaction, an answer), or annotated an `image` (`value` the new picture). |
| `focus` | `id` | A click asked for the keys: in an `editor` or `input` (not `readonly`) that isn't the focus, or in a `prefs` node while the focus is in a field outside it. Move your focus there (and answer with a `focus` op), or ignore it: a modal overlay keeps the keys. |
| `edit` | `id`, `from`, `to`, `text`, `cursor`, `len` | Native editing: replace UTF-16 `[from, to)` of field `id`'s text with `text` (one undo step), then put the caret at `cursor`. `from == to` with empty `text` only moves the caret. `len` is the length of the text Tern saw: ignore the event when your text has changed since (keys in flight). Only with the `edit` feature. |
| `undo` | `id` | Undo the last change to field `id` through your own history; nothing when there is none. Written in order with the keys around it. Only with the `undo` feature. |
| `send` | `id`, `text` | Submit `text` through composer `id`'s normal submission path, keeping multi-line text, commands and attachments. Only to a live, editable field reporting `sendable:true` of a program with the `send` feature; anything else is dropped. |
| `hold` | `id`, `key`, `on` | Key `key`, which field `id` lists in `hold`, is held (`on:true`), or that hold ended (`on:false`) ([Holding a key](#holding-a-key)). Only with the `hold` terminal feature. |
| `error` | `s`, `op`, `msg`; or `msg` (with `s` when known); or `sheet`, `msg`; or `id`, `msg` | A rejected op in frame `s` (`op` its index); a rejected message or a dropped chunk; from the view, a stylesheet's parse errors (`sheet`, the messages joined with `; `) or an `el` with an unknown tag (`id`). `msg` is English whatever language Tern shows: a frame or stylesheet for a surface Tern doesn't know reads `unknown surface <sf>`. |
| `gone` | `ids` | Tern dropped these nodes under its retention budget; dropped a surface whose anchor line left (scrolled out of the scrollback, the scrollback cleared, the alternate screen left), `ids` its own id; or an `adopt` found nothing. Stop referencing them. |

## Form values

An `action`, `select`, `activate` or `change` event whose node sits inside an
`el` `form` carries `values`: each enabled, named control of that form as it
is at that moment. A radio group gives its checked radio's `value` (`null`
when none is), a lone checkbox `true` or `false`, and checkboxes sharing a
name the array of the checked ones' values in document order. The click that
submits a form carries what was picked, so you never have to ask:

```json
{"ev":"action","sf":"pick","id":"go","act":"submit","values":{"size":"l","notify":true,"tags":["a","c"]}}
```

The algorithm, with a worked example, is in
[HTML Elements](/notes/tern/elements/el/#form-values).

## Only to a listening program

Whatever the terminal writes to the pty is typed text to a shell, so Tern
sends only what a program reads:

- Events Tern originates (`ack`, `resize`, `visible`, `checkout`, `theme`, `motion`,
  `features`, pointer and view events) go out only while some surface of the pane is open,
  and an event that names a surface only while that surface is open.
- A surface opened with `listen:false` never hears anything: no acks, events
  or errors about it, and after its `o` no answers at all until your next `q`
  or listening `o`.
- Answers to what you sent (replies to `q`, `error`, `gone`) go out unless the
  program is known to be gone: after a shell prompt, the pane's process
  exiting, or RIS, until something asks (`q`) or opens a surface (`o`). A late
  `f`, or the `x` of a surface the prompt already discarded, gets no answer. A
  program that closed its own surfaces with `x` still hears about its
  mistakes, because it may still be reading ([Leaving](/notes/tern/protocol/surfaces/#open-and-close)).
