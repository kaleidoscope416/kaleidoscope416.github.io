---
title: "tmux in Tern"
pubDate: 2026-12-22
lang: 'en'
published: true
---

tmux runs in a Tern pane like any other program, and Tern understands a
good part of what it shows. This page covers what Tern adds when plain
`tmux` runs in a pane, tmux's control mode (`tmux -CC`), which shows a tmux
session as Tern tabs and panes, the settings that go with them, and what
does not reach Tern through tmux.

## What works

| What | How |
| --- | --- |
| The status line | Tern draws the tmux session's windows as its own status line, in the pane headers' look; a click switches windows. Turn it off with Settings › Appearance › Panes › **tmux status line** (`tmux_status`, on by default). |
| The pane's directory | tmux keeps the OSC 7 its shells write to itself, so Tern asks tmux instead: a pane running tmux works in the directory of the tmux pane its client shows (`pane_current_path`), not where tmux was started. |
| TSP programs in tmux panes | Programs speaking TSP in a tmux pane are drawn by Tern over the tmux client's grid, the same as outside tmux. Keys still go to tmux; a click or scroll over such a program goes to it. Programs detect this through the `@tern-tsp` session option (see [Handshake](/notes/tern/protocol/handshake/#inside-tmux)). |
| tmux's keys for Tern's own panes | Settings › Keyboard › Preset › **Shortcuts** › tmux (`"keymap": "tmux"`) binds tmux's prefix table to Tern's splits, tabs and layouts. **Prefix** (`keymap_prefix`, default `ctrl+b`) sets the prefix key; pressing it twice sends it to the program, so a tmux in a pane still gets it. |

To watch a session, Tern's daemon attaches a control-mode client of its own
(`tmux -C attach-session -f ignore-size`) through the same tmux executable,
socket and `TMUX_TMPDIR` as the client in the pane. It never resizes the
session, so it does not show up as a smaller client to other attachments.

```json
{
  "tmux_status": true,
  "keymap": "tmux",
  "keymap_prefix": "ctrl+a"
}
```

## tmux windows as Tern tabs (`tmux -CC`)

Run `tmux -CC` (or `tmux -CC attach`, also over `ssh` or `tern ssh`) in a
pane, as with iTerm2. Instead of tmux drawing its own screen there, each
tmux window opens as a Tern tab named after it, and each of its panes as a
Tern pane, laid out as tmux lays them out. The session's current window
shows.

| What | How |
| --- | --- |
| Typing, pasting | Keys and pastes in a tmux pane's Tern pane go to that tmux pane. tmux's own prefix keys don't apply: use Tern's shortcuts. |
| Sizes | Resizing the window or dragging a divider resizes the tmux window and panes to match. |
| Changes in tmux | Windows and panes opened, closed, split, renamed or rearranged from tmux (another client, a script, a hook) show in Tern at once. |
| Closing a pane | Closing a tmux pane's Tern pane kills that tmux pane. |
| Detaching | Press Escape in the pane `tmux -CC` runs in, run `tmux detach` in any tmux pane, or close that pane: the tabs close and the session goes on in tmux. Running `tmux -CC attach` again, from any machine, brings them back. |

The pane `tmux -CC` runs in stays in its tab and takes no other keys while
the session shows.

## What does not work

Tern does not unwrap tmux's DCS passthrough (`ESC P tmux; … ESC \`). Splits
and tabs made in Tern itself stay Tern's, even beside a tmux pane: they do
not become tmux panes or windows. What a shell inside tmux writes for Tern
alone stops at tmux:

- **Prompt marks and the native prompt.** Shell integration's prompt and
  command marks do not reach Tern, so blocks, jumping between prompts and
  Tern's native prompt do not work for shells inside tmux.
- **Graphics.** Images a program inside tmux draws with the kitty or iTerm2
  protocols do not show.
- **`allow-passthrough`.** Turning on tmux's `allow-passthrough` changes
  nothing: tmux then wraps those sequences in `tmux;` passthrough, which Tern
  ignores.

TSP is the exception above because the daemon reads the tmux panes' raw
output itself rather than relying on tmux to forward it.

For prompt marks, blocks and graphics, use Tern's own splits and tabs
instead of tmux's, with the tmux keymap preset if your fingers know tmux.
