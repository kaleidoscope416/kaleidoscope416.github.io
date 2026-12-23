---
title: "Settings and Shortcuts"
pubDate: 2026-12-22
lang: 'en'
published: true
---

**Settings…** ⌘, (Ctrl+,) opens Settings, its pages listed down the side.
Every change applies at once.

## Settings pages

| Page | What it holds |
| --- | --- |
| General | Your shell; what new tabs and splits start; copy on select; links; browser data; the Files pane; auto-save; macOS permissions, Windows Explorer integration and other system integration; updates; the tools Tern manages (omp, ovnfs, ABKit) |
| Agents | The agent new agent blocks run, agent notifications, ACP chats, custom agents and MCP servers |
| Appearance | Theme, light or dark, interface style (layout, tabs on top or side), panes, fonts, chat style, the cursor |
| Terminal | Scrolling and scrollback, native program surfaces and command output, folding, the native prompt, security (clipboard, links, notifications from programs) and pasting |
| Lenses | Each built-in command lens, on or off |
| Databases | SQLite blocks |
| Notebooks | Notebook blocks: the kernel, running, editing, outputs, saving |
| Carly | Carly's model, memory, voice and schedule |
| Keyboard | Every shortcut, a preset from another terminal, modifiers, global hotkeys, the quick terminal, input methods, Secure Keyboard Entry |
| Git | Git blocks and the repository in focus |
| Plugins | Which plugins load; reload and install |
| Sessions | The session daemon, start at login, the menu bar or tray icon, reconnecting hosts, confirming before closing |
| Hosts | Remote hosts, sharing this machine's sessions, host keys |
| Advanced | `settings.json`, logs and diagnostics, crash reports, themes and syntaxes folders, rendering |

Settings live in `settings.json`, which holds only what you changed from
the defaults. **Open settings.json** opens it and **Reload settings**
applies edits made by hand; Settings › Advanced › Settings file shows where
it is. Custom CSS themes go in the themes folder shown there ([Custom
Themes](../guides/themes.md)).

Tern keeps window and sidebar sizes, the parked panes’ position, recent
databases and other last-used view options in
`state.json` on this device. It moves these entries out of `settings.json`
on first load, following symlinks. You can sync `settings.json` without
syncing that state.

- Linux: `$XDG_STATE_HOME/tern/state.json` (default `~/.local/state/tern/state.json`)
- macOS: `~/Library/Application Support/Tern/state.json`
- Windows: `%LOCALAPPDATA%\Tern\state.json`

If you set `TERN_CONFIG_DIR`, both files live in that directory.

The palette also changes the look directly: **Change theme…** ⌃⌘T
(Ctrl+Shift+M), **Next layout**, **Increase font size** ⌘= (Ctrl+Shift+=),
**Decrease font size** ⌘- (Ctrl+Shift+-) and **Reset font size** ⌘0
(Ctrl+Shift+Backspace).

## Mobile key row

In the iOS and Android apps, swipe sideways above the keyboard to reach
more keys, including Paste, Enter and Hide keyboard. In **Settings ›
Keyboard › Key row**, use the arrows to reorder keys, × to remove one
and + to put it back. The order stays on this device. Swipe up on an
arrow key to use Home, Page Down, Page Up or End.

The `key_row` setting lists the keys from left to right. Its default is
`["esc", "tab", "ctrl", "alt", "left", "down", "up", "right", "paste", "enter", "hide_keyboard"]`.
**Your keys** (`extra_keys`) adds a separate row of shortcuts above them:
separate shortcuts with spaces and steps of a sequence with `>`, for
example `ctrl+alt+delete ctrl+b>%`.

## Changing shortcuts

Settings › Keyboard lists every shortcut by area. Hover a command: **+**
records a shortcut, and **×** on a keycap removes one. Keys typed one after
another make a sequence, and a modifier tapped alone counts, like ⌘ twice. Changes are kept as `keybinds` in `settings.json`, and a dot
marks each changed row.

Settings › Keyboard › Preset › Shortcuts lays another terminal's default
keys over Tern's: Ghostty, kitty, cmux or tmux. Its chords take their keys;
Tern's other shortcuts stay. With tmux, you press the prefix, then a key of
tmux's table.

### The quick terminal

On macOS and Windows, Settings › Keyboard › Global hotkeys sets a key that
shows Tern from any app, and one for the quick terminal: a terminal over
whatever app is in front. On Linux, bind `tern quick` to a key in your
desktop's keyboard settings. Settings › Keyboard › Quick terminal sets its
style and whether it hides when it loses focus. **Keep as a tab in the main
window** ⌘↩ (Ctrl+Alt+Enter) keeps its terminal.

## Default shortcuts

Mac chords first, PC chords (Windows and Linux) in parentheses. Settings ›
Keyboard shows the ones your keyboard and preset use.

### Window and palette

| Command | Shortcut |
| --- | --- |
| Command palette | ⌘K (Ctrl+Shift+P) |
| **Show all commands** | ⇧⌘P (Ctrl+Shift+F1) |
| **Settings…** | ⌘, (Ctrl+,) |
| **New window** | ⌘N (Ctrl+Shift+N) |
| Ask Carly | ⌘ twice (Ctrl twice) |
| **Show needs-attention inbox** | ⇧⌘I (Ctrl+Shift+I) |
| **Show/hide files** | ⌃⌘E (Ctrl+Shift+E) |
| **Focus Files** | ⇧⌘E (Ctrl+0) |
| **Toggle tab orientation** | ⇧⌘S (Ctrl+Shift+\\) |
| **Show/hide sidebar** | ⌘B (Ctrl+Alt+Shift+\\) |
| **Show/hide widget bar** | ⌘J (Ctrl+Alt+Shift+J) |
| **Peek at tabs** | ⌃⌥↓ (Ctrl+Alt+↓) |
| **Mission Control** | ⌃⌥↑ (Ctrl+Alt+↑) |
| **Quit Tern** | ⌘Q (Alt+F4) |

### Tabs, blocks and sessions

| Command | Shortcut |
| --- | --- |
| **New tab** | ⌘T (Ctrl+Shift+T) |
| **New shell block** | ⇧⌘T (Ctrl+Shift+\`) |
| **New agent block** | ⇧⌘A (Ctrl+Shift+A) |
| **New browser block…** | ⇧⌘B (Ctrl+Shift+B) |
| **New git block** | ⌥⌘G (Ctrl+Alt+Shift+G) |
| **New canvas block** | ⌥⌘E (Ctrl+Alt+Shift+E) |
| **Split right** | ⌘D (Ctrl+Shift+Enter) |
| **Split down** | ⇧⌘D (Ctrl+Shift+O) |
| **Close block** | ⌘W (Ctrl+Shift+W) |
| **Close tab** | ⌥⌘W (Ctrl+Shift+Q) |
| **Reopen closed tab** | ⌥⇧⌘T (Ctrl+Alt+Shift+U) |
| **Zoom block** | ⇧⌘↩ (Ctrl+Shift+R) |
| **Broadcast input** | ⌃⌘B (Ctrl+Alt+Shift+B) |
| **Next tab**, **Previous tab** | ⇧⌘] ⇧⌘[ (Ctrl+Shift+→ Ctrl+Shift+←) |
| Tab 1 to 9 | ⌘1…⌘9 (Ctrl+Shift+1…9) |
| **Next block**, **Previous block** | ⌘] ⌘[ (Ctrl+Shift+] Ctrl+Shift+[) |
| **Switch session…** | ⌃⌘K (Ctrl+Shift+Space) |
| **Find pane in all sessions…** | ⌃⌥⌘K (Ctrl+Alt+Shift+Space) |
| **Show running tabs…** | ⌃⌥⌘R (Ctrl+Alt+Shift+D) |
| **Copy link to chat** (an omp chat) | ⌥⇧⌘C (Ctrl+Alt+Shift+C) |
| **Switch host…** | ⌃⌘H (Ctrl+Shift+J) |
| **Add remote host…** | ⌃⌘N (Ctrl+Shift+Y) |

### Terminal

| Command | Shortcut |
| --- | --- |
| **Copy**, **Paste** | ⌘C ⌘V (Ctrl+Shift+C Ctrl+Shift+V) |
| **Find in scrollback** | ⌘F (Ctrl+Shift+F) |
| **Jump to previous prompt** | ⌘↑ (Ctrl+Shift+Z) |
| **Jump to next prompt** | ⌘↓ (Ctrl+Shift+X) |
| **Clear screen and scrollback** | ⇧⌘K (Ctrl+Shift+K) |
| **Insert path…** | ⌥⌘P (Ctrl+Shift+/) |

### Files

| Command | Shortcut |
| --- | --- |
| **Open file…** | ⌘P (Ctrl+F12) |
| **Search in project…** | ⇧⌘F (Ctrl+Alt+Shift+F) |
| **Save** | ⌘S (Ctrl+S) |
| **Send selection to agent** | ⌥⌘L (Ctrl+Alt+Shift+L) |

More keys are on the pages for [tabs and splits](/notes/tern/guide/tabs-panes-sessions/),
[the terminal](/notes/tern/guide/terminal/), [files](/notes/tern/guide/files/) and [git](/notes/tern/guide/git/).
