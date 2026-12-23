---
title: "Workplanes"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A Workplane is a plane of agents in a tab of its own: each agent lies on it
as a sheet, and what would float over a block elsewhere (a picture in
picture) hangs off its sheet as a tile, tied to it by a thread. An agent's
subagents turn on a ring around its sheet, and a sheet, a tile or a
subagent opens over the plane when the user goes into it. `workplane`
commands open one, dispatch agents onto it, move its camera and go into
what lies on it without pointer coordinates.

Every command except `workplane new` acts on the Workplane the window shows
and fails with `the window shows no Workplane` otherwise.

Only development builds offer New Workplane (Tern's `workplane` feature,
on by default and left out of what CI ships); the `workplane` commands
themselves work in any build.

## Opening and dispatching

| Command | Does |
| --- | --- |
| `workplane new` | Opens a Workplane in a tab of its own and shows it. |
| `workplane bar` | Opens the dispatcher (the prompt bar) at the middle of the plane's surface, as `N` does. |
| `workplane bar <x> <y>` | Opens the dispatcher at a point of the surface (px from its top left), as a double-click there does. |
| `workplane run <prompt>` | Dispatches an agent on the prompt from the middle of the surface: a new sheet, focused, which the camera flies to. All words after `run` form the prompt. |

The dispatcher takes text from `type` and starts the agent on `key Enter`;
`key Escape` closes it. The agent runs the agent command (pin it with
`agent-command` for repeatable shots) in the Workplane's directory, and gets
the prompt once it is ready. A sheet asked for where another lies lands at
the nearest free place: on its right, then its left, then below.

Sheets count as blocks in sight: commands that wait for every block's prompt
(`ready`, and most commands once they ran) wait for theirs too, so a pinned
agent command should print a prompt again after it read one.

Block commands apply on a plane too: `block agent` with a Workplane or one of
its sheets focused adds a sheet beside the focused one, `pip new` with a
sheet focused hangs a browser tile off it, and any other new block opens a
tab of its own. `move-pane tab <n>` onto a Workplane's tab lays the focused
terminal block on its plane, at the next free place. A block opened on a
side of a sheet or tile (a dropped file, a plugin's split) hangs off that
sheet instead: a card has no side to split.

## Camera and sheets

| Command | Does |
| --- | --- |
| `workplane fit` | Frames everything on the plane, as `0` does. |
| `workplane zoom <percent>` | Sets the zoom about the middle of the surface, at once. The zoom is kept between 18 and 160. |
| `workplane pan <dx> <dy>` | Pans by an offset in stage px, at once. |
| `workplane move <n> <dx> <dy>` | Moves sheet `n` (one-based, in the order they came) by an offset in plane px, as dragging its head does. Fails with `the plane has no sheet <n>` past the last one. |
| `workplane size <n> <w> <h>` | Sizes sheet `n` to a width and height in plane px, as dragging its corner does: its top left corner stays in place. A sheet is kept between 360×240 and 1600×1200. |

`fit` and a dispatch fly the camera; the commands wait for the flight before
the next line runs.

A sheet wears its own head and foot instead of its block's header: what
its agent was asked (omp's first prompt), how long its turn has run, what
it does now and how many tools it ran. On the plane it shows its
transcript alone: omp's welcome and its dock, the composer with it, show
once the user goes into it.

## Going in and rings

| Command | Does |
| --- | --- |
| `workplane enter <n>` | Goes into sheet `n`, as clicking it does: a glass surface opens out of it over the plane, which dims and recedes, and its block shows inside, its composer back. |
| `workplane enter <n> tile <t>` | Goes into tile `t` (one-based, in the order it came) of sheet `n`, as clicking it does. |
| `workplane enter <n> agent <name>` | Goes into subagent `name` of sheet `n`'s agent, as clicking its card at the front of the ring does. |
| `workplane leave` | Leaves the surface, as Escape does: the block lies back on the plane. |
| `workplane turn <n> <name>` | Turns sheet `n`'s ring to subagent `name`, as clicking its card does. |
| `workplane turn <n>` | Turns sheet `n`'s ring back to the sheet. |
| `workplane subagents <count>` | Waits (real time) until the plane's rings show that many subagent cards. |

`enter`, `leave` and `turn` wait for their motion before the next line
runs. The subagents come from the sheet's omp document: each `agent` row
of a Task card, and each agent card of omp's tray, takes the next place
on the ring, alternating above and below the sheet. A recording replayed
into the focused sheet with `surface-play` gives a ring to shoot, as Tern's
own scenario does with `goldens/fixtures/workplane/subagents.jsonl`.

## Files an agent writes

A sheet whose agent reports an omp session on this computer shows what that
session writes to its `local://` space: each file hangs off the sheet as a
tile once its directory was read, which happens when the sheet first shows
and after its agent draws, at most twice a second (real time). Tiles show
as previews at half their size beside the sheet, turned toward it,
alternating right and left; a file new to the plane is marked new, and one
written again while it hangs is marked updated, until the user goes into
it. Spills (`<n>.log`) and dotfiles show none, and no more than six files
hang off a sheet at once. The files its agent wrote close with a sheet
unless they were edited there; the other tiles get a tab of their own.

| Command | Does |
| --- | --- |
| `workplane tiles <n>` | Waits (real time) until `n` tiles hang off the plane's sheets, pictures in picture included. |

A stand-in for omp makes this repeatable: it reports a session file the way
omp does, by setting the `omp_session_file` user variable (OSC 1337
`SetUserVar`) to an absolute `.jsonl` path, and writes into the directory
beside that file, `<session>/local/`. Tern's own scenario uses the script
`{fixtures}/../workplane/agent`.

`tern ctl state` exposes the shown Workplane in `workplane`: its `pane`, the
`camera` (`x`, `y`, `zoom`), whether it is `flying`, whether the `dispatcher`
and the `hint` show, and `placed`, one entry per sheet and tile with its
`pane`, its box on the stage (`x`, `y`, `w`, `h` before `zoom` scales it),
whether it is a `tile` and whether it lies `away`, out of sight; `xp`, the
surface gone into (`open`, its `target`, and whether it `settled`); and
`rings`, one per sheet whose agent has subagents, with its `sheet`, its
`angle`, the subagent it turns to (`target`) and the one in `front`,
whether it is `moving`, and its `members` (each `agent` id, `name`,
`status`, `slot`, whether it is in `front`, whether a surface shows it
(`open`) and how far it has come in, `shown`). It is `null` when the window
shows none.
