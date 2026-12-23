---
title: "Handshake"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A program finds out whether its terminal speaks TSP, and what it supports,
with one query.

## Detection

Write the `hello` query followed by a DA1 request (`ESC [ c`), which every
terminal answers:

```text
ESC _ tsp;q;{"q":"hello","v":[1],"app":"omp","ver":"14.2.0","features":["edit","undo","send"]} ESC \  ESC [ c
```

A terminal that speaks TSP answers the query before the DA1 reply, on your
input like any terminal report. A DA1 reply with no `tsp;r` before it means
no TSP: keep your own renderer.

| Field | Meaning |
| --- | --- |
| `v` | The protocol versions you speak. Tern speaks only `1`: a query whose list lacks it gets no reply at all, so it reads as no TSP. |
| `app` | Your program's name. While one of your surfaces is open and listening, Tern shows that program as the pane's (its icon on the tab and in the palette), even in a window that attached after the command started. |
| `ver` | Your program's version. Tern doesn't use it. |
| `features` | What you handle beyond v1 (below). Unknown names are ignored. |

Each `hello` replaces what the last one said: a later `hello` without
`app` or `features` clears them. Tern forgets both once your program is
gone (the shell's next prompt, the pane's process exiting, a terminal
reset), and applies them only while one of your surfaces is open and
listening.

Program features:

| Feature | Means |
| --- | --- |
| `edit` | You apply `edit` events, so Tern may keep a native selection in your editors ([Native editing](/notes/tern/protocol/input/#native-editing)). |
| `undo` | You apply `undo` events, so Tern may take the undo key in them. |
| `send` | You submit text supplied in a `send` event through a composer's normal submission path. This is a capability, not readiness: the target field must also report `sendable:true`. |
| `live-audio` | You can have a Tern on another machine host your voice call's microphone, speaker and WebRTC peer ([Live Audio](/notes/tern/protocol/live-audio/)). |

A snapshot replays the hello first, so the `app` name and features survive a
window restart.

### Inside tmux

tmux answers DA1 from its panes itself, at once, and by default makes every
APC body the pane's title, so the probe above can't work there. Tern draws
the TSP programs of plain tmux running in a Tern pane, and sets the tmux
session option `@tern-tsp` while it does. Inside tmux (`TMUX` set):

1. Run `tmux show-options -qv @tern-tsp`. No output, or a failure, means no
   TSP: Tern isn't drawing this session.
2. Run `tmux set-option -p -t "$TMUX_PANE" allow-set-title off` before your
   first TSP byte.
3. Send `hello` without `ESC [ c`, and wait up to a second for the reply;
   none means no TSP.
4. Whenever you stop speaking TSP (on exit, or when no reply came), give the
   pane its titles back: `tmux set-option -pu -t "$TMUX_PANE" allow-set-title`.

## Reply

```json
{"r":"hello","v":1,"term":"tern","ver":"0.4.3",
 "kinds":["col","row","card","section","rule","spacer","text","md","code","diff","ansi","math",
  "image","media","web","kv","stats","table","tree","json","badge","kbd","icon","spinner","shimmer","elapsed","progress",
  "rate","list","item","tabs","editor","input","button","status","seg","overlay","toast","rows","picker","prefs",
  "tool","checklist","agent","chart","meter","block","effort","select","switch","slider","field","otp",
  "buttons","avatar","avatars","breadcrumb","pager","empty","skeleton","calendar","date","menu","menubar",
  "nav","split","scroll","carousel","message","attachment","trace","stacktrace","shell","suggestions","questions","el"],
 "features":["blobs","settle","adopt","dock","aside","scroll","styles","flow","font","pace","tray","annotate","window","jobs","inline","hold"],
 "apc":65536,"credits":2,
 "cols":120,"cell":{"w":8,"h":17},"dark":true,"hour12":false}
```

| Field | Meaning |
| --- | --- |
| `v` | The version the terminal picked from your list (`1`). |
| `term`, `ver` | The terminal and its version: `tern` and the same version as `TERM_PROGRAM_VERSION`. |
| `kinds` | Every node kind it draws ([Elements](/notes/tern/elements/)). Fall back per kind: a kind not listed can be described another way, or as pre-rendered `rows`. |
| `features` | Behavior a kind alone doesn't imply (below). `features` events update it. |
| `apc` | The largest body to send in one message (65536 bytes); [chunk](/notes/tern/protocol/transport/#chunking) larger ones. |
| `credits` | How many frames you may have unacknowledged (2; [Flow control](/notes/tern/protocol/operations/#flow-control)). |
| `cols`, `cell` | The pane's width in columns and its cell size in pixels. You only need them for `rows` fallback and ANSI-width decisions; `resize` events update them. |
| `dark` | Whether the terminal shows its dark appearance (`theme` events update it). |
| `reduceMotion` | Whether Reduce Motion is on (`motion` events update it). You may drop motion-only nodes then. |
| `hour12` | Whether the user's system reads a 12-hour clock (`3:05 PM`) rather than 24-hour (`15:05`): the window's regional settings (macOS's 24-Hour Time, Windows' short time format, GNOME's or Cinnamon's clock format, else `LC_TIME`, on Linux), even when your program runs on another machine. Format the times you show with it (`hour12` in JavaScript's `toLocaleTimeString`); your own process's locale may not know. |

Terminal features:

| Feature | Means |
| --- | --- |
| `blobs` | The `b` verb and the `blobs` query. |
| `settle` | The `settle` op is a useful hint ([Frame ops](/notes/tern/protocol/documents/#frame-ops)). |
| `adopt` | `o` with `adopt:true` reopens a closed surface ([Surfaces](/notes/tern/protocol/surfaces/#open-and-close)). |
| `dock` | The `dock` region sticks to the pane's bottom ([Regions](/notes/tern/protocol/surfaces/#regions)). |
| `aside` | A `prefs` node in an inline surface's `layer` docks beside the pane ([Regions](/notes/tern/protocol/surfaces/#regions)). |
| `scroll` | The `scroll` op ([Frame ops](/notes/tern/protocol/documents/#frame-ops)). |
| `styles` | The `s` verb ([Stylesheets](/notes/tern/protocol/theme/#stylesheets)). |
| `flow` | `mode:"flow"` surfaces ([Modes](/notes/tern/protocol/surfaces/#modes)) and `listen:false` ([Open and close](/notes/tern/protocol/surfaces/#open-and-close)). |
| `font` | `o` takes `font:"sans"` to draw a surface in the UI face ([Open and close](/notes/tern/protocol/surfaces/#open-and-close)). A Tern without the feature draws every surface mono. |
| `inline` | `o` takes `inline:true` on a `screen` surface to draw it in place of your live inline surface, which Tern keeps unseen until it closes ([Open and close](/notes/tern/protocol/surfaces/#open-and-close)). Without the feature, show another chat by replacing your inline surface's `main`: an older Tern draws the screen surface as a page over the pane. Tern leaves it out while a Tern too old to draw it shows the pane, and a `features` event tells you when that changes. |
| `pace` | An `md` with `stream:true` types the text it receives out at a steady pace, so send each `append` as it arrives rather than pacing the text yourself ([Markdown](/notes/tern/elements/text/)). Once `stream` ends, it shows whole. |
| `annotate` | The `annotate` action on an `image` opens Tern's annotator over the picture and sends the drawn-on picture back as a `change` ([Pointer actions](/notes/tern/protocol/input/#pointer-actions)). Without the feature, keep `image` clicks on Tern's own `zoom`: an older Tern takes `annotate` for an action of yours. |
| `window` | A `picker` takes `window = {at, size}`: `order` is a slice of a longer list that Tern lays out whole, asking for the rest with `range` events as it scrolls into sight ([Picker](/notes/tern/elements/lists/#picker)). Without the feature, send the whole list in `order`. |
| `tray` | A `col` with `role:"omp.tray"` in the `dock` is a row of live cards over the composer that Tern lays out, scrolls, selects and moves through by keyboard itself, telling you what the user asked for with `tray.*` actions ([Tray](/notes/tern/protocol/surfaces/#tray)). Without the feature, describe your running work another way. Tern leaves it out while its Agents tray setting is off, or while a Tern too old to draw the tray shows your session (a phone not yet updated), and a `features` event tells you when that changes. |
| `live-audio` | Listed only when your `hello` listed it: Tern routes the `live-*` queries to a Tern on another machine that hosts the call's media, and tells you which can (`audio-endpoints`; [Live Audio](/notes/tern/protocol/live-audio/)). |
| `hold` | An `editor` or `input` hears of a key it lists in `hold` being held, and of that hold ending, as `hold` events, and the key never auto-repeats in it ([Holding a key](/notes/tern/protocol/input/#holding-a-key)). Tern leaves it out while a Tern too old to report holds shows the pane. |
| `jobs` | A `col` with `role:"omp.hud.jobs"` in the `dock`, right under the activity line, is the tree of a program's running background jobs: `omp.hud.job` rows (an empty `omp.hud.job.hook` Tern draws the branch in, an empty `omp.hud.job.dot` or `omp.hud.job.dot.queued` it draws the state in, then `omp.hud.job.name`, `omp.hud.job.tail` and an `elapsed` `omp.hud.job.time`) and an `omp.hud.job.more` count. Without the feature, send none: a Tern without it draws them as plain rows. Tern leaves it out while a Tern too old to draw them shows the pane. |
| `links` | An `md` takes `links`, the link schemes you handle yourself: its Markdown links of those schemes stay links, and a click on one sends you `action` `link` with the target as `value` instead of opening it ([Markdown](/notes/tern/elements/text/#md)). Without the feature, don't rely on such links: an older Tern draws them as their text. Tern leaves it out while a Tern too old to route them shows the pane, and a `features` event tells you when that changes. |

## Other queries

`blobs` asks which blobs Tern already has, so a restarted program resends
only what's missing:

```text
→ ESC _ tsp;q;{"q":"blobs","ids":["9f86d0…","2c26b4…"]} ESC \
← ESC _ tsp;r;{"r":"blobs","have":["9f86d0…"]} ESC \
```

`ids` are blob ids, the lowercase hex SHA-256 of each blob's bytes
([Blobs](/notes/tern/protocol/transport/#blobs)). `have` lists the ones Tern holds, in the
order you asked: in memory, or in its blob cache on disk, which it then
loads. Asking counts as a use: when Tern
evicts unreferenced blobs, least recently used first, the ones you just
asked about go last.

With the `live-audio` feature, the `live-offer`, `live-answer`, `live-mute`
and `live-close` queries drive a call's media ([Live Audio](/notes/tern/protocol/live-audio/)).

Tern answers no other query: an unknown `q` gets no reply. A `q` (or any
message) whose body isn't valid JSON gets an `error` event, like
`{"ev":"error","msg":"malformed q body: …"}`.

## Starting without waiting

Waiting for the reply delays the first paint by a round trip. When the
environment names Tern (`TERM_PROGRAM=tern`) and you aren't inside a
multiplexer (tmux included), you may send `o` and your first `f` at once,
on assumed v1 capabilities: every kind, `apc` 65536 and `credits` 2, `cols` from the
terminal size, `reduceMotion` and `hour12` false. Switch the tty to raw input before the
query goes out, so Tern's events aren't echoed by a cooked tty. The reply
still decides when it arrives: its `kinds`, `apc`, `credits` and appearance
replace the assumptions. If DA1 answers without a reply, or none arrives
within a second, close the surface (`x` with `keep:false`) and paint with your
own renderer. omp starts this way.

## Environment and opt-outs

- Tern sets `TERM_PROGRAM=tern` and `TERM_PROGRAM_VERSION` for every pane: in
  a window, in the session daemon and in a daemon reached over `tern remote`.
  The environment doesn't survive ssh; the query does, so the handshake is
  what counts.
- Tern's "Native program surfaces" setting turns TSP off: Tern then never
  answers `hello` and ignores every TSP message. Plugin blocks and canvases
  are Tern's own and keep drawing.
- `TERN_BLOB_DIR` names Tern's blob cache folder on the machine your program
  runs on, for handing blobs over without the pty
  ([Through Tern's blob cache](/notes/tern/protocol/transport/#through-terns-blob-cache)).
- screen and zellij swallow APC strings. Inside one, don't probe.
- Inside tmux, probe only when the session's `@tern-tsp` option is set
  ([Inside tmux](#inside-tmux)).
- `TERN_TSP=0` is the user's switch for running one program with its own
  interface (`TERN_TSP=0 omp`, `TERN_TSP=0 claude`; `tern plain omp` sets it
  in any shell): with it set, don't probe. The [SDKs](/notes/tern/protocol/sdks/) report no
  TSP, Tern's `claude`, `codex`, `copilot` and `agy` wrappers run the CLI
  itself rather than Tern's chat, and omp draws its text interface. A switch
  of your own may force your ANSI renderer too (omp has `PI_TUI_NATIVE=0`).
