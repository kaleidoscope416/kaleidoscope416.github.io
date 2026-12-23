---
title: "Files and the Editor"
pubDate: 2026-12-22
lang: 'en'
published: true
---

## The Files pane

**Show/hide files** ⌃⌘E (Ctrl+Shift+E) shows a tree of the focused block's
directory beside your blocks; **Focus Files** ⇧⌘E (Ctrl+0) moves the
keyboard there. It follows the block you work in; **Files: Pin folder /
Follow block** keeps it on one folder, and **Files: Open folder…** picks one.
**Files: Filter…** narrows the tree by name.

Rows show git's state: modified, staged, untracked and conflicted files,
and folders holding them. A folder that is a checkout of its own (a clone
inside the folder you browse, a submodule) shows its own changes too, even
outside any repository.

A click on a file glimpses it: Tern shows it in a card over your blocks
until you click elsewhere. ↑ and ↓ step through files and Esc closes the
card. Double-click a file, or drag it onto a pane or tab, to keep it open
as a file block. Settings › General › Files › Open on click turns the
glimpse off, so a click only selects (double-click or Space opens).

Settings › General › Files also sets:

- **Show hidden files**: dotfiles show. `.git` and `.DS_Store` never do.
- **Show ignored files**: what git ignores shows dimmed.
- **Search ignored files**: the filter looks inside ignored folders such as
  `node_modules`.
- **Compact folders**: a folder holding only one folder shows as one row.
- **Reveal the active file**: the tree follows the file block you work in.

**Sort By** in the pane's ⋯ menu orders each folder by Name, Date
Modified, Date Created or Manual, Ascending or Descending; folders always
come first. With Manual, drag a row onto the top or bottom edge of a
sibling to put it there, or move the selection with ⇧⌘↑ and ⇧⌘↓
(Ctrl+Shift+↑ and Ctrl+Shift+↓) or the up and down buttons of the row
menu's **Move**. Tern keeps each folder's order; new files go after the ones
you placed.

The Files pane also has Changes and Refs tabs for the repository; see
[Git](/notes/tern/guide/git/).

On a remote host, **Files: Upload files to remote folder…** and **Files:
Download to this machine** move files between the host and your computer.

## File blocks

A file block is an editor. Open one with:

- **Open file…** ⌘P (Ctrl+F12), which finds files by name.
- **Search in project…** ⇧⌘F (Ctrl+Alt+Shift+F), or Find pressed again in
  a find bar (⌘F ⌘F), which searches file contents: a search bar drops from
  the top of the window and the matching lines stream in under it, grouped
  by file. ↑↓ choose a line, ↵ opens it (⌘↵ beside the focused pane), Esc
  puts the bar away and keeps the search for next time. Aa, ab and .* match
  case, whole words and regular expressions; the replace glyph (⇧⌘H) adds a
  Replace bar, and the funnel include and exclude globs and hidden and
  ignored files. With the Replace bar open, every matching line shows the
  match struck through and its replacement after it before you replace.
- **Find in Folder…** in a folder's menu in the Files pane, or **Search in
  current folder…** in the palette, opens the same bar over that one folder
  rather than its whole project. A chip before the query names the folder;
  its × searches the whole project again.
- A file link in terminal output, or the Files pane.
- `tern open PATH[:LINE[:COL]]` from a shell in Tern; `--split right`,
  `--split down`, `--tab` and `--preview` choose where it opens.

| Action | Shortcut |
| --- | --- |
| **Save** | ⌘S (Ctrl+S) |
| **Save as…** | ⌥⇧⌘S (Ctrl+Alt+Shift+S) |
| **Go to line…** | ⌃G (Ctrl+G) |
| **Wrap lines** | ⌥Z (Alt+Z) |
| **Toggle Markdown source** | ⌘E (Ctrl+E) |
| **Next change**, **Previous change** | ⌥F5 ⌥⇧F5 (Alt+F5 Alt+Shift+F5) |
| **Send selection to agent** | ⌥⌘L (Ctrl+Alt+Shift+L) |

Markdown files open as formatted text you edit in place; **Toggle Markdown
source** shows the source. **Revert to saved**, **Reopen with encoding…**
and **Convert line endings…** are in the palette.

Type `[[` in a Markdown file or note to link another note: Tern lists the
Markdown files in the file's folder and the rest of its repository (a note's:
its pane's folder), best match first as you type, and ⏎ writes `[[name]]`.
⌘-click (Ctrl-click) a `[[name]]` link to open the note, or ⌥⌘-click to open
it beside; `[[name|shown text]]` and `[[name#Heading]]` work too. A link to a
note that doesn't exist yet offers to create it next to the file.

JSON Lines (`.jsonl` and `.ndjson`) opens in the JSON outline with one row per
record, in file order. Expand a row to inspect or edit its fields. Use the
filter above the rows (⌘F / Ctrl+F) to search keys and values without regard
to case, or match one field exactly:

- `.level=error` matches the string `"error"`; `.request.method=POST`
  follows a nested object.
- `.status=404` matches a number; `.status="404"` matches a string.
  Numbers match as written. `.retry=null` matches an explicit null, not a
  missing field.

For jq-style queries, use `jq:` followed by a path or a pipeline:

- `jq: .request.path` shows just the paths. Each result names its original
  record and field; editing it changes that value in the file.
- `select(.level == "error" and .request.status >= 500)` keeps whole
  records. A query starting with `select(` doesn't need the `jq:` prefix.
- `jq: select(.retry) | .attempts[] | .duration` shows one duration per
  attempt. Use `.attempts[-1]` for the last item or `.["request.id"]` for
  a key that contains a dot.

This is a subset of jq for selecting existing values, not a shell command.
Missing projections produce no row; an explicit `null` is a result.
Use **Table** for SQL or run `jq` in a terminal for transformations such as
`map` or `group_by`. Press ↓ to move to results, → to expand, and Esc to
clear the query. **Source** shows the original lines.

Settings › General › Saving › Auto-save saves file blocks after a delay or
when focus moves. Unsaved text survives quitting either way, and a file
changed on disk is never saved over.

**New note** ⌥⌘N (Ctrl+Alt+Shift+N) opens a Markdown note, kept with the
session, beside the focused block. **Session note** shows the session's own
note, which every tab of the session reaches.

## Language servers

Open a source file to start an installed language server on **the host that owns the file**.
Tern looks on that host’s PATH, then among the servers Zed downloaded on that host; it does
not download servers itself. For example, Go uses `gopls`, Rust uses `rust-analyzer`, C and
C++ use `clangd`, and shell scripts use `bash-language-server`. A script without an
extension is read by its `#!` line, so `#!/usr/bin/env bash` gets Bash highlighting and
the shell server.

To see server status, open **Edit widgets…** in the palette and add **Language Server**
under **Focused pane**. Like **Branch**, it lives in the widget bar and follows focus.
It shows the server for the selected source file and disappears on a terminal or an
unsupported file. Click the widget for server details, to enable servers, or to retry
after installing one. Settings › Files & Editor › Language Servers lets you turn
individual features off or specify a different server command.

With a ready server, press **F12** or **⌘-click** (**Ctrl-click** on PCs) on a symbol to
go to its definition. Hold **Shift** as well to go to its **type definition**, or add
**Option** (**Alt** on PCs) to open the result beside the current file. Option/Alt-click
alone still adds a caret. Right-click a symbol for navigation, references, rename and
code actions, including **Open Definition Beside** without a modifier key.
Type an identifier for completions, or request them with **Ctrl+Space**. Use ↑/↓ to
choose, Tab or Enter to accept, and Esc to dismiss. The actions available depend on
what the server supports. If macOS uses Ctrl+Space to switch input sources, choose
**Trigger Autocomplete** in Tern’s palette instead. In a file no server completes, three
typed letters (or Ctrl+Space) suggest words already in the file, nearest first.

## Previews

Besides text, file blocks and glimpses show images, PDFs, video and audio.
Video and audio play when ABKit is installed: **Install ABKit** in the
palette (or Settings › General) installs it and keeps it up to date.

A SQLite file opens as a database, and a notebook as a notebook; see
[Browser and Other Blocks](/notes/tern/guide/blocks/).
