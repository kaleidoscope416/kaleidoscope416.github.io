---
title: "Surfaces"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A **surface** is a document a program shows in its pane. Everything in a live
surface stays editable at any time, including the parts that scrolled up into
history: scrollback is part of the document, not a sealed record of past rows.
A pane holds any number of closed surfaces in its scrollback, but at most one
live surface of each mode per screen buffer.

## Modes

| Mode | For | Sits | After the program |
| --- | --- | --- | --- |
| `inline` (default) | A program that runs a session in the pane (omp) | At the cursor row of the main screen, owning the pane while live | Discarded at the next shell prompt |
| `screen` | A full-screen view (an app, a full-screen overlay) | Over the whole pane, like the alternate screen | Discarded on close |
| `flow` | A program that isn't full-screen: a CLI that prints a table, asks a question or shows progress, then exits (feature `flow`) | At the cursor row of the main screen, among the output around it | Kept in the scrollback, like output |

## Open and close

```json
// tsp;o
{"id":"s1","mode":"inline","title":"omp","role":"omp.session"}
```

| Field | Meaning |
| --- | --- |
| `id` | Your name for the surface: frames and events carry it as `sf`. Required; an `o` without one is an error. Give each open surface its own id: `f` and `x` go to the first open surface with it, the active screen buffer's first. |
| `mode` | `inline`, `screen` or `flow`. An unknown mode is an error. |
| `title` | Names the pane until your program sets its own title (OSC 0/2). |
| `role` | Names the surface for style sheets: it is `data-surface` on the surface's three region elements (`omp.session`, `omp.rewind`). Not `data-role`, which belongs to the region nodes. |
| `adopt` | `true` reopens a closed inline surface (below). |
| `listen` | `false` says the program never reads its input (below). Default `true`. |
| `closable` | `true` says closing the pane loses nothing, so Tern closes it without asking (below). Default `false`. |
| `chat` | `true` says the surface is a chat session (below). Default `false`; the role `omp.session` implies it. |
| `inline` | `true` on a `screen` surface draws it in place of your live inline surface (below; feature `inline`). Default `false`. |
| `font` | `"sans"` draws the surface in the UI face, `"mono"` in the terminal's (below). Default `"mono"`; any other value is `"mono"`. |

- **Inline.** Anchored at the cursor row of the main screen; it flows with
  the scrollback. While live it owns the pane like the alternate screen
  (**clean pane**): the shell's rows, the command that started the program,
  the scrollback and older closed surfaces are not drawn, and nothing scrolls
  above the surface's first row. They come back when the surface closes or
  suspends. Opening one on the alternate screen is an error.
- **Screen.** Fills the pane like the alternate screen, overlays included.
  It is discarded on close, whatever `keep` says.
- **Flow.** Anchored at the cursor row of the main screen like `inline` (an
  error on the alternate screen), but it never owns the pane: the shell's rows
  above it and the output below it stay, and it spans the pane like the rows
  do, without a transcript's chat style. It is command output: closing it
  (`x` with `keep:true`, or the program exiting) keeps it in place, and so does
  the next shell prompt, which closes it first if the program left it open. It
  stays until its anchor row leaves the scrollback. While open it is a live
  surface like an inline one, with frames, events, a `dock` and a `layer`.
- **In place of the inline surface** (feature `inline`). A `screen` surface
  opened with `inline:true` while your inline surface is live stands in for
  it: Tern draws it as it draws the inline surface (`main` in the pane,
  scrolling with it, in the chat style's column; `dock` and `layer` as
  the pane's), and keeps the inline surface's document, unseen and
  unchanged, until the screen surface closes. It takes the inline surface's
  place once its document holds a node. For an `omp.session` that opens
  with an empty `dock` region, Tern waits for its contents, acknowledging
  the earlier frames as they arrive. Until then the pane keeps showing the
  inline surface, though input already goes to the screen surface. Show
  another chat this way (omp shows a subagent's) and return to your session without describing it
  again. As it opens and as it closes, the pane goes to the end of the chat
  it then shows.
  Without a live inline surface beneath it, it covers the pane as any screen
  surface does. Without the feature, Tern draws it as a page: replace your
  inline surface's `main` instead.
- **Chat.** An `o` with `chat:true` opens a chat session: `main` is its
  transcript, `dock` its composer. Tern draws it in the user's chat style,
  treats its pane as an agent (tabs, the inbox, the Agents widget) and
  prompts it through the composer's `send` event. omp's role `omp.session`
  implies it. An `adopt` applies what the new `o` says.
- **Safe to close.** With **Confirm before closing** on **Running programs**
  (`confirm_close`, the default), Tern
  asks before closing a pane whose program is still running. A program that
  keeps nothing a close would lose (a viewer, a dashboard) opens its surface
  with `closable:true`: while that surface is open, the pane closes without
  the prompt. It applies to the one surface; once it closes, or with an
  `adopt` that doesn't repeat it, the program guards closing again. A program
  that has unsaved work some of the time reports its state instead with the
  Program Status sequence `ESC ] 7501 ; state=idle ESC \` (or `BEL` instead
  of `ESC \`): once a program reports, Tern asks only while the last report
  says `state=working` or `state=blocked`, so write `state=working` while
  something is unsaved and `state=idle` when it is safe again.
- **Not listening.** `listen:false` (any mode) says the program never reads
  its input. Tern then sends nothing about the surface: no acks (send frames
  without waiting for credits), no events, no errors, and no answers at all
  until your next `q` or listening `o`. Its controls don't flip. A program
  that prints a static view this way needs no raw mode and leaves nothing in
  the input queue for the shell:

  ```text
  ESC _ tsp;o;{"id":"ls","mode":"flow","listen":false} ESC \
  ESC _ tsp;s;{"sf":"ls","name":"main","css":".size{text-align:right}"} ESC \
  ESC _ tsp;f;{"sf":"ls","s":1,"ops":[["add","main","ls",null,{"id":"main","k":"col","c":[
    {"id":"t","k":"el","p":{"tag":"table"},"c":[
      {"id":"a","k":"el","p":{"tag":"tr"},"c":[
        {"id":"a.n","k":"el","p":{"tag":"td","text":"Cargo.toml"}},
        {"id":"a.s","k":"el","p":{"tag":"td","class":"size","text":"2.1K"}}]},
      {"id":"b","k":"el","p":{"tag":"tr"},"c":[
        {"id":"b.n","k":"el","p":{"tag":"td","text":"README.md"}},
        {"id":"b.s","k":"el","p":{"tag":"td","class":"size","text":"14K"}}]},
      {"id":"c","k":"el","p":{"tag":"tr"},"c":[
        {"id":"c.n","k":"el","p":{"tag":"td","text":"build.rs"}},
        {"id":"c.s","k":"el","p":{"tag":"td","class":"size","text":"312"}}]}]}]}]]} ESC \
  ESC _ tsp;x;{"id":"ls","keep":true} ESC \
  ```

  <figure class="tn-figure">
  <img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-surfaces-ls.light.png" srcset="../figures/protocol-surfaces-ls.light.png 2x" alt="A three-row table of file names with their sizes right-aligned, kept in the pane as command output">
  <img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-surfaces-ls.dark.png" srcset="../figures/protocol-surfaces-ls.dark.png 2x" alt="A three-row table of file names with their sizes right-aligned, kept in the pane as command output">
  <figcaption>The closed flow surface: the table spans the pane like the rows around it.</figcaption>
  </figure>

- **Font.** A surface draws in the terminal's mono face by default, which
  suits output among shell output. `font:"sans"` (feature `font`) draws it in
  the UI face instead, as Tern's own apps are, and is what an app (a dashboard,
  a form, a session) should open with ([Designing Views](/notes/tern/guides/design/#typography)).
  Its three region elements get class `sf-sans`: text is `13px/18px` Geist
  (`--sans`), zoomed with the interface, and the region's line (`--sf-lh`,
  `"lines"` extents, list rows, table rows) is 18px rather than the terminal's.
  Only code stays mono: the `code` span token and Markdown inline code draw in
  the terminal face at 12.5px, and the kinds that show code or output (`code`,
  `diff`, `ansi`, `rows`, `editor`, `input`, `json`, `math`, and fenced code in
  `md`) keep the terminal face, size and line. Identifiers (the `mono`, `num`
  and `path` span tokens, a table column with `mono`) keep the text's face with
  tabular figures, and keys draw as sans keycaps. Everything else (`text`, `md` prose,
  card and section heads, `kv`, lists, tabs, badges, tables, trees) follows
  the region. An adopting `o` takes the `font` it carries.

  ```text
  ESC _ tsp;o;{"id":"app","mode":"screen","title":"Deploys","font":"sans"} ESC \
  ```

- **Screen over inline.** A program that doesn't use the alternate screen
  shows a full-screen view by opening a screen surface while its inline
  surface is live. The screen surface covers the pane: the grid rows and the
  inline surface's `main`, `dock` and overlays are hidden, and pointer input,
  the caret and view events (`resize`, `visible`) go to the screen surface. It
  never closes or changes the inline surface: its document, `dock`, `layer`,
  focus and frame sequence stay as they were, and frames addressed to it still
  apply. When the screen surface closes, the inline surface shows again
  exactly as it was. Nothing has to be resent.
- **Replacement.** A new `o` replaces the buffer's live surface of the same
  mode: an inline or flow one is closed as if `keep:true`, a screen one is
  discarded. A new inline `o` (a program starting its session) also discards
  any screen surface still covering the buffer. A screen `o` never touches
  the inline surface, and neither touches a flow surface.
- **Close.** `x` with `{"id":"s1","keep":true}` closes the surface: its
  live-only regions (`dock`, overlays, focus) go and its `main` stays in the
  scrollback, until the shell's next prompt for an inline surface and for good
  for a flow one. `keep:false` removes it, and an inline surface's anchor row
  is undone right away as at the shell's prompt (below), so what the program
  writes after it starts where the program found the cursor. `keep` defaults
  to `true`.
- **Adopt.** `o` with `{"id":"s1","adopt":true}` reopens the newest closed
  inline surface with that id still in this pane's scrollback: the same
  document, fully editable again, with no `dock` or `layer` (close dropped
  them; add them again). `mode` is ignored; `title` and `role` replace the
  old ones when given, and `listen` applies as on any `o`. Like a new inline
  `o`, it closes the buffer's live inline surface (as if `keep:true`) and
  discards a screen surface; adopting the id that is already live does
  nothing. A program adopts after a stop/start cycle (an external editor) so
  its transcript continues in place instead of printing a second copy. If
  the id isn't in the pane, Tern answers `{"ev":"gone","ids":["s1"]}` (unless
  the `o` says `listen:false`) and you open a new surface.
- **Suspend.** The `["suspend"]` and `["resume"]` frame ops hand the pane back
  to the grid for a while (an interactive shell command, an external
  `$EDITOR`). A suspended surface keeps its place and takes no pointer focus;
  grid output appears below it.
- **Crash safety.** When the pane's process exits, every live surface closes:
  inline and flow ones as if `keep:true` (a dead pane stays to be read),
  screen ones discarded. RIS (`ESC c`) clears the screen and its surfaces with
  it. The program is then known to be gone, and Tern sends nothing more until
  something asks (`q`) or opens a surface (`o`).
- **Back at the prompt.** A shell prompt (OSC 133;A) means the program is
  gone. Tern discards every inline and screen surface of the pane, including
  the ones closed with `keep:true`, so quitting a session program takes its
  transcript off the pane and the shell's rows show as they were. If the
  program wrote nothing to the grid below its inline surface's anchor, the
  anchor row is undone and the shell's cursor is back where the program
  found it. Flow surfaces and Tern's own command-lens blocks stay: they are
  command output.
  `keep:true` on an inline surface therefore lasts only while the program
  owns the pane without a prompt in between. After a job-control suspend
  (`^Z`, `fg`) an `adopt` hears `gone`.
- **Leaving.** Close your surfaces (`x`) *before* you stop reading input, then
  drain the input briefly, so replies and events in flight never reach the
  next reader of the pty. That reader is usually the shell, which takes them
  as typed text: zsh reads `ESC _` as insert-last-word. Never print or echo
  TSP input. A program that doesn't read input opens with `listen:false`
  instead.
- **Title.** When a command opens its first listening surface (not
  `listen:false`), Tern drops the title the shell gave the pane (zsh's
  preexec title is the command line), so the `o` `title` names the pane
  until the program sets its own; set yours after the `o`. Later surfaces of
  the same command leave the program's title alone.
- **Stray output.** Bytes that aren't TSP while a surface is live (a
  library's logging, stderr) go to the grid as usual. While an inline surface
  owns the pane they stay hidden with the rest of the grid until it closes or
  suspends.
- **Alternate screen.** A program that switches to the alternate screen (a
  `vim` your program starts) covers the pane as usual. Inline and flow
  surfaces belong to the main screen and come back when it ends. A screen
  surface belongs to the buffer that was active when it opened: one opened
  on the alternate screen goes when the program leaves (or clears) the
  alternate screen, and a listening program hears
  `{"ev":"gone","sf":"s1","ids":["s1"]}`.

## Anchoring in the grid

An inline or flow surface occupies exactly one grid row, its **anchor**. On
`o`, Tern ends the cursor's row first if it holds anything (the cursor past
column 0, text, another anchor), turns the cursor's row into the anchor and
moves the cursor to the start of the row below. The anchor is the
only row the surface takes in the grid's arithmetic, so nodes deep in the
scrollback can grow, shrink, appear or vanish without moving, inserting or
rewrapping a single grid row. The anchor never joins a wrapped line on
resize, isn't trimmed as blank and scrolls into history like any row.
Snapshots carry it with its document.

The surface lives exactly as long as its anchor row. When the row falls off
the end of the scrollback, is erased (`ESC [2J`, `clear`) or scrolled away
inside a scroll region, or the scrollback is cleared, the surface goes with
it, and an open one whose program listens hears
`{"ev":"gone","sf":"s1","ids":["s1"]}`.

Tern draws the pane as runs of grid rows at a fixed height separated by
surface blocks at their natural height. Selection, mouse reporting, links,
find and the cursor all go through that layout.

**Scroll anchoring.** When content changes height above what the user is
looking at (a folded card expands in the scrollback, a past entry is
replaced), the view stays on the content under the viewport; nothing jumps.
Inside a surface the scroll position is a child of `main` and how far into it,
so children above it changing height carry it along. While the view follows
the live end, the tail stays pinned instead. Ops on nodes out of view apply
to the document at once; their layout waits until they come into view, with
an estimate in the meantime.

## Regions

A surface's root (its id is the surface's `id`) has up to three children
with fixed ids:

| Id | Holds |
| --- | --- |
| `main` | The flowing document (a transcript). It scrolls with the pane. |
| `dock` | Sticky at the pane's bottom while the surface is live: an editor, a status line, a working indicator. Removed on close. The pane lays `main` out above it and keeps the tail in view until the user scrolls up. |
| `layer` | Overlays floating above everything ([Overlays](/notes/tern/elements/chrome/#overlay)). Removed on close. |

```text
ESC _ tsp;f;{"sf":"s1","s":1,"ops":[
  ["add","main","s1",null,{"id":"main","k":"col","c":[
    {"id":"m1","k":"text","p":{"text":"Checked 214 crates."}},
    {"id":"m2","k":"text","p":{"text":"Cargo.lock pins serde 1.0.219."}},
    {"id":"m3","k":"text","p":{"text":"serde 1.0.228 is out."}},
    {"id":"m4","k":"text","p":{"text":"Run cargo update -p serde?"}}]}],
  ["add","dock","s1",null,{"id":"dock","k":"col","c":[
    {"id":"ed","k":"editor","p":{"placeholder":"Ask anything"}},
    {"id":"bar","k":"status","c":[
      {"id":"br","k":"seg","p":{"icon":"branch","text":"main"}},
      {"id":"st","k":"seg","p":{"side":"right","text":"ready"}}]}]}],
  ["add","layer","s1",null,{"id":"layer","k":"col","c":[
    {"id":"ask","k":"overlay","p":{"anchor":"top","size":"sm","head":[{"t":"Update serde"}]},"c":[
      {"id":"ask.t","k":"text","p":{"text":"1.0.219 → 1.0.228"}}]}]}],
  ["focus","ed"]]} ESC \
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-surfaces-regions.light.png" srcset="../figures/protocol-surfaces-regions.light.png 2x" alt="An inline surface: four transcript lines in main, an editor and a status strip docked at the bottom, and an overlay card floating over the transcript">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-surfaces-regions.dark.png" srcset="../figures/protocol-surfaces-regions.dark.png 2x" alt="An inline surface: four transcript lines in main, an editor and a status strip docked at the bottom, and an overlay card floating over the transcript">
<figcaption>One inline surface: <code>main</code> above, <code>dock</code> at the bottom, the <code>layer</code>'s overlay over both.</figcaption>
</figure>

Each region draws into an element of its own, not a node of its kind: the
region node's kind and its props other than `role` are ignored (a `col`
draws no `.sf-col`, its `gap` or `class` does nothing), and its children
go straight into the region element. Style the regions through these:

```html
<div class="sf-region sf-main" data-scope="sf1" data-surface="omp.session" data-role="…">…</div>
<div class="sf-region sf-dock" data-scope="sf1" data-surface="omp.session">…</div>
<div class="sf-region sf-layer" data-scope="sf1" data-surface="omp.session">…</div>
```

| Target | Selector |
| --- | --- |
| Any region | `.sf-region` |
| One region | `.sf-main`, `.sf-dock`, `.sf-layer` |
| By the `o` `role` | `[data-surface='omp.session']` (all three regions) |
| By the program's `hello` `app` | `[data-app='hermes']` (all three regions) |
| By the region node's `role` prop | `.sf-main[data-role='…']` |
| Under a modal or full overlay, or a `picker` | `.sf-main.sf-covered`, `.sf-dock.sf-covered` |

A screen surface's regions share its cover: `main` takes the height and
scrolls itself (a `reveal` scrolls it, not the pane), and `dock` sits under
`main`. One opened with `inline:true` over your live inline surface is drawn
as that surface's regions instead (above).

**Aside** (feature `aside`). A `prefs` node in an inline surface's `layer`
opens as a window centered over the pane on a dim backdrop, as Tern's own
Settings: a click on the backdrop sends its `close` action, and the rest of
the surface stays whole under it. With Settings › Appearance › Programs ›
omp settings set to Beside the chat, it is instead
a sheet docked at the pane's right edge, not an overlay: the pane reserves
440 px for it, or the `prefs_width` in `settings.json` (at most 60% of the
pane), the grid rows, `main` and `dock` end beside it, and you get the narrower
`cols` in a `resize`. The rest of the surface stays live beside the sheet; keys
go wherever your `focus` says, and a click moves them with a `focus` event.
Closing the node or the surface gives the width back.

## Tray

With the `tray` feature, a `col` in the `dock` with `role:"omp.tray"` is a
row of cards joined to the top of the composer, one per piece of running
work (omp's subagents and background jobs). You send the data and the
words; Tern owns how they show: the cards' widths and paging, scrolling,
the selection and keyboard movement; the cards show in the order you send
them. Send it right after the dock's status row (`role:"omp.hud.activity"`),
which floats above the tray as it does with no tray, and give it
`hidden:true` while it has no cards. Whatever you dock between the tray and
the composer (a queue of pending messages) shows between the status row and
the tray, so the tray always joins the composer. The composer's context
line rides the tray's top edge while the tray shows cards.

The tray shows its cards whenever anything is live (the tray not `quiet`),
whatever your main agent does: `main` is not read. Tern draws each card's
`status` as a shape and a word (▲ failed, ○ queued, ● running, ✓ done,
■ stopped), color adding meaning, and keeps your order (send it most
urgent first: `failed`, `running` and `queued`, `done`, `stopped`). Your
subagents and jobs never wait on the user: there is no such status. Under the cards a lane holds the segmented bar (one segment
per card in its state's color), the counts per state and a Tape button.
Send the status row whenever the tray has cards, empty when you have
nothing to say: the dots of a folded tray live in it. Tern lets the tray
settle before it switches (a quarter second before the cards come in,
nearly a second before they fold), and the user brings the cards in at any
time with ←← (below), the glance key (⌘. on a Mac, Ctrl+Alt+. elsewhere),
your `focus` bump or a click on the dots; they stay while the user is in
them. In a short pane the cards shrink to one line, the urgency bar (the
selected card, at rest the first, with its shape, name, word, line and
first action, then the counts per state), then to the dots, so the
transcript keeps 200 px. On a phone the tray is a chip that opens the
agents hub (`agents.open`) and lists the agents to jump to when held.

Keep sending finished cards (and the done card) once nothing is left to
watch, with `quiet:true` on the tray while no item is queued, running or
failed. A quiet tray is its dots until the user asks for its cards with
←←, your `focus` bump or a click on a dot: the cards then come in with the
keyboard (at least one line, even in a short pane) and fold back to dots
as the user leaves them. A tray that turns quiet while its cards show folds
once it settled, never under the user.

While your composer shows its viewing header (`omp.composer.focus`, naming
the agent in `omp.composer.agent`), the tray holds its cards up as if the
user were in it, opening them when viewing starts. The viewed agent's card
(the card whose `ref` is that name) is selected and marked, and while it
shows as a card Tern hides the header, unless the header names levels
above the agent (`omp.composer.crumb`). A MAIN bar at the cards' left
end is then the way back: a click on it sends the header's
`omp.composer.exit` click action from that node, as the header does. On
the main session the bar only says where the user is.

The keyboard is in the composer or in the tray, never both, and the
tray's selection shows its ring only while the tray has it. Tern detects
←← itself: two ← in a row under half a second apart (not auto-repeats)
with the composer's draft empty or blank, while the tray has cards, bring
the keyboard into the tray on the viewed agent's card, else the first, on
the main session and in an agent's view alike; the first ← reaches you,
the second does not. In the tray ←/→/Home/End select (while the user views
a subagent the MAIN bar is the first stop, ⏎ on it going back), ↑ does
nothing, ↓, Tab and ⇧Tab give the keyboard back to the composer, Space
looks closer at a card that has a look, and ⏎ opens the selected card. An
agent (or the MAIN bar's way back) opens with the keyboard staying in the
tray on it, so ←/→ and ⏎ switch between agents and the main session; a
job gives the keyboard back to the composer, for the sheet you open and
focus. None of these keys reaches you; letters, as always, go to the
composer. A click that opens a closer look or an agent brings the keyboard
into the tray. While a closer look
shows, a plain Escape closes it wherever the keyboard is, and an Escape
that comes within 350 ms of one the tray took is dropped: neither reaches
you. Text, Backspace and chords go to the composer and on to you, as
always.

| Node | Kind | Props and children |
| --- | --- | --- |
| `omp.tray` | `col` | `main` (`working`, `waiting`, `idle`: what your main agent does; Tern no longer reads it), `quiet` (`true` while no item is queued, running or failed), `focus` (a number: bump it to move keyboard focus into the cards, as ←← does; the first value is not a request, and a bump while the tray has the keyboard changes nothing), `peek` (the `ref` of the card the `omp.tray.peek` child belongs to). Children: the cards, then at most one `omp.tray.peek`. |
| `omp.tray.card` | `col` | `item` (`agent`, `job` or `done`), `ref` (the id the events carry), `status` (`failed`, `queued`, `running`, `done`, `stopped`), `tone`, `acted` (agents: ms since the epoch of the last operation; Tern does not use it), `look` (`false` when its closer look would add nothing to its face: nothing expands for it and a click opens it), `count` (the done card: how many finished agents it stands for, which the counts per state and its dot count instead of 1), `aria` (the card's spoken label). Children: `omp.tray.head` (`omp.tray.dot`, `omp.tray.name`, `omp.tray.unread`, `omp.tray.id`, `omp.tray.time`, then an agent's `omp.tray.tools` once it has progress: a `row` of a `text` (a dim `/` and the tool count) and an `icon` named `gear`, drawn against the time), then an agent's `omp.tray.doing` and `omp.tray.meta` (`omp.tray.model`, and `omp.tray.stats` with its context share or token count when known), a job's `omp.tray.glance` row (`omp.hud.glance`, `omp.hud.spark`, `omp.tray.stage`) or `omp.tray.out`, the done card's `omp.tray.doing`; then `omp.tray.why` (a `text`: why a `failed` card failed, shown in place of its line) and `omp.tray.acts` (a `row` of `button`s whose `actions.click` is `<act>=<ref>`: `tray.retry`, `tray.thread`; it takes the model's line, its first button in the state's tint; a press the row scrolls under clicks nothing). The `omp.tray.dot` is not drawn: the shape stands in for it. |
| `omp.tray.peek` | `col` | `ref`. The closer look at one card, sent after `tray.peek` asks for it: `omp.tray.peek.head` (dot, name, `omp.tray.peek.meta`, time, then `button`s), `omp.tray.peek.task`, an agent's `omp.tray.tail` of `omp.tray.ev` rows (`state`: `ok`, `err`, `run`), a job's widget and `omp.tray.out`, or the done card's `omp.tray.done` list: an `omp.tray.done.item` row per finished agent (`ref`, `status`: `done`, `failed` or `stopped`, which colors its dot, `actions.click` when it can be opened; children a dot, `omp.tray.name`, `omp.tray.line`, `omp.tray.meta`), then an optional `omp.tray.done.more` text. ↑/↓ and ⏎ walk and open its rows. |

Set `batch:true` on `omp.tray` to enable Ctrl/⌘-click toggles and Shift-click
ranges for running or queued agents. All group actions target the same
picked agents. Set `switchModel:true` on an agent card that can open a
session-only model picker; the group menu offers it only when every picked
agent supports it. Opening a chat or dismissing a card remains a
single-card action.

What the user does arrives as actions on the `omp.tray` node
(`{"ev":"action","id":…,"act":…,"value":…}`):

| `act` | `value` | When |
| --- | --- | --- |
| `tray.peek` | a card's `ref`, or empty | A click on a card, Space on the selection, ←/→ while a closer look is open; empty: Esc (from anywhere while it shows), Space again, its close button, or the selection moving onto a card with `look:false` or the MAIN bar. |
| `tray.open` | a card's `ref` | A double click, ⏎ (on the done card ⏎ asks for its closer look instead), a click on a card with `look:false` or when the pane has no room for the closer look, a click on the one-line tier, or a click on a dot when there is no room for cards: the agent's own view, a job's sheet. |
| `tray.thread` | a card's `ref` | The card's own buttons that say so (Log, Output, Result). |
| `tray.stop` | a card's `ref` | Stop turn (an agent) or Cancel (a job) in the menu of a card that is queued or runs. |
| `tray.kill` | a card's `ref` | Stop held down in a running agent's menu; or Kill in a settled agent's menu, pressed a second time within 3 s: the first press draws "Kill? Press again" over the card, which is the second press too. |
| `tray.model` | a card's `ref` | Switch model on an eligible agent card. |
| `tray.batch.stop`, `tray.batch.kill`, `tray.batch.model` | a JSON array encoded as a string, containing the picked live agents' `ref`s | The same actions from a group menu. Switch model opens one picker. |
| `tray.dismiss` | a card's `ref` | Dismiss in the menu of a card that settled. |
| `fleet.tape` | `on` | The Tape button. |
| `agents.open` | | A tap on the phone's chip. Nothing else in the tray opens the hub. |

Buttons inside `omp.tray.peek` send their own `actions` as any button does.

Set `readonly:true` on `omp.tray` when you can show transcripts but can't
control the agents. The card menu offers only Open, Tape stays hidden, and
the viewing header stays visible in place of an editable composer.

## Tape

With the `tray` feature, the Work Tape shows the tray's items over time. Send
it after `fleet.tape=on` (the tray's Tape button, T in the tray) as the one
child of a full-size modal overlay with `role:"omp.overlay.tape"`, and take
it away on `fleet.tape=off`. Tern draws the lanes, the time axis, a time
cursor and a moment inspector beside them; its children are data, none is
mounted.

| Node | Kind | Props and children |
| --- | --- | --- |
| `omp.tape` | `col` | `start` and `now` (ms since the epoch: the axis runs from `start` to the live edge at `now`), `follow` (`true` while the cursor rides the live edge). Children: one `omp.tape.lane` per item, in the tray's order. |
| `omp.tape.lane` | `col` | `ref` (the card's), `name`, `kind` (`agent` or `job`), `status` (the tray's), `meta` (a short line under the name; without it the lane's own duration). Children: its `omp.tape.span`s. |
| `omp.tape.span` | `row` | `t0`, `t1` (ms since the epoch; leave `t1` out while it is open, and it runs to `now`), `state` (`run`, `ok`, `err`), `label` (a short sentence: "Edit dialog.css"), `target` (optional: `{"kind": "file" \| "agent" \| "job" \| "url", "value": …, "line": …}`, the door the inspector offers). Children: a shell call's or job's `omp.tape.cmd`s, oldest first; from two on, Tern lists them under the step and ticks them along its block. |
| `omp.tape.cmd` | `row` | A program the span's run started: `t0`, `t1` (ms since the epoch; leave `t1` out while it runs), `state` (`run`, `ok`, `err`: its exit), `label` (its source on one line: `rg -n 'fn main' src`), `runs` (how many times it ran, when more than once: such a command spans their summed time, ending at its last run). |

The cursor follows the live edge until the user moves it: a press or drag on
a track or the scrubber, ←/→ by 30 s, Home to the start, End or Follow live
back to the edge. ↑/↓ choose a lane. The inspector shows the selected
lane's span under the cursor, else the last one that ended before it. A
file door opens the file (`line` as `#L<line>`, resolved against the pane's
directory) and a link door its URL, the Tape staying open; none of that
reaches you. What else the user does arrives on the `omp.tape` node:

| `act` | `value` | When |
| --- | --- | --- |
| `tray.thread` | a lane's `ref`, or an agent or job door's `value` | ⏎ on a lane, a double click, Open thread, an agent's or job's door; `fleet.tape=off` follows. |
| `fleet.tape` | `off` | Esc or Back to Glance. |
| `tray.retry` | a lane's `ref` | Retry in the inspector of a failed lane. |

## Fleet rows

omp's transcript and composer carry three more roles that Tern styles:

- `omp.fleet.receipt` (a `col`, `ref`, `status` in the tray's grammar): what
  a background agent or job left when it finished, failed or stopped: its
  glyph, name and verb, a meta line (`+a −b`, time, `exit N`, cost), a
  summary, then its `button`s (Show: `tray.open`, the agent's chat, or
  `tray.thread`, the job's tool card; Retry or Re-run). A delivery of
  finished jobs is an `omp.status-block` of their receipts and notes.
- `omp.fleet.sent` (a `row`, `ref`): a message the user addressed to an
  agent, "You → name: text".
- `omp.composer.to` (a `row` in the composer, `ref`, `status`): the agent a
  draft is addressed to: `omp.composer.to.name`, then
  `omp.composer.to.doing`, then a `button` that clears the address.
