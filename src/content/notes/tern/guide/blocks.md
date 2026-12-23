---
title: "Browser and Other Blocks"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Besides shells and agents, a block can hold a web page, a whiteboard, a
database and more. Each opens beside the focused block and splits, moves
and closes like any other.

## Browser blocks

**New browser block…** ⇧⌘B (Ctrl+Shift+B) opens a web page in a block.
**Focus address field** ⌘L (Ctrl+Shift+L) types an address; ⌘[ ⌘] (Alt+←
Alt+→) go back and forward, and ⌘R (Ctrl+R, F5) reloads the page.
**Inspect page** ⌥⌘I (F12) opens the page's
inspector. **New browser picture in picture** ⌥⇧⌘B (Ctrl+Alt+Shift+B) floats
a page over your blocks, and **Open URL in split** opens an address beside
the focused block.

Web links in terminal output open in a browser block unless Settings ›
General › Links › Open web links in says Default browser.

On macOS and Linux, a block's profile chip, in the address bar, picks where
it keeps cookies, logins and caches. Settings › General › Browser › Website
data for new browser blocks sets the default: one store for all, one per
repository, one per session, or a profile you made with New profile… in
the chip.

On macOS 15.4 and later, browser blocks run WebExtensions: Settings ›
General › Browser extensions › Add… takes an unpacked extension's folder or
a `.zip` of one, as does `tern browser extension add PATH` (`list` and
`remove ID` manage them). An extension gets every permission and site its
manifest asks for, and one with an action shows a button in the browser
toolbar that opens its popup. Pages agents browse in their own profile run
no extensions. Browser blocks drawn with ABKit run none either.

Agents and the `tern browser` command can drive browser blocks. The pages
they open keep their data in a store of their own, listed as Agents in the
profile chip so you can sign in there for them, unless the agent names a
`profile`. Settings › General › Browser › Website data for agents' pages
picks another store for them: the shared one, per repository or per
session (by the block the page floats over), or a profile you made.

Settings › General › Browser › Close after opening in default browser makes
a block's Open in default browser button also close the block, or just its
shown tab when it has more.

An agent in a block on a remote host drives browser blocks in the Tern
window that shows that block's session, when the host has no Tern window of
its own: the window showing the block, else the one you used last. Its pages
load through the host, so it needs a Mac on macOS 14 or later or a Linux
machine, and a host whose `access.toml` forwards pages (`forward` other than
`"off"`). It drives only the host's browser blocks, loads only `http`,
`https` and `about:blank` addresses, and cannot read this machine's files or
clipboard or pick where downloads go.

## Canvas blocks

**New canvas block** ⌥⌘E (Ctrl+Alt+Shift+E) opens a whiteboard for shapes,
ink, arrows, text and images that saves with the session. **Open canvas
file…** opens one from a file. Carly can read and draw on canvases.

## Board blocks

**New board block** ⌥⌘K (Ctrl+Alt+Shift+K) opens the project's task file
(`TODO.md` or similar, created with the first change) as a board of cards.
**Open board…** and **Open as board** open other Markdown files that way.

## Notebook blocks

**New notebook** opens an unsaved Jupyter notebook in the focused block's
folder; **Open notebook…** opens an `.ipynb` file. Settings › Notebooks sets
the Python the kernel runs (by default the folder's virtual environment,
else `python3`), when the kernel starts, and how running, editing, outputs
and saving behave.

## SQLite blocks

**New database…** creates a SQLite database, **New in-memory database**
opens a scratch one, and **Open database…** or **Open database read-only…**
⇧⌘O (Ctrl+Alt+Shift+O) opens a file. From a shell, `tern db PATH` does the
same. Settings › Databases sets the data browser, cell colors, the SQL
editor and extensions.

## Task manager and screen blocks

- **New task-manager block** lists the machine's processes. **Profile
  process** samples the selected one into a flame graph.
- **New screen block** shows the display of the machine the session runs
  on, live, and lets you control it. **Stop controlling the screen** ⌃⌥Esc
  (Ctrl+Alt+Esc) leaves it view only.

The screen block's toolbar:

- **Zoom**: − and + step the zoom; the zoom's menu picks **Fit to block**,
  **Actual size (100%)** or a zoom. A pinch zooms at the pointer. A zoomed
  screen pans with a drag or the scroll wheel while view only, and with the
  scroll wheel and ⌃⌥ (Ctrl+Alt) held while you control it.
- **Grab** (⌃⌥G, Ctrl+Alt+G) takes the pointer while you control the
  screen: on macOS, Windows and Linux it hides and stays in the window, and
  its motion moves the remote pointer, so it reaches every edge of the
  remote display. Every key goes to the remote machine then, Tern's own
  shortcuts too, except **Stop controlling the screen** ⌃⌥Esc
  (Ctrl+Alt+Esc), which lets go of the pointer and leaves the block view
  only. Switching to another window or block lets go too. Shortcuts the
  system keeps for itself (⌘Tab, Ctrl+Alt+Del) stay with it.
- **Keys** appears when the keyboard conventions differ, as when a Mac
  controls Windows or Linux, or the reverse. **Translate shortcuts** is the
  default; **Send keys as pressed** passes them through unchanged. A new
  screen block starts with the choice last made for the same machine.
  - **From a Mac**: left ⌘ works as Ctrl (⌘C, ⌘V, ⌘Z, ⌘-click); right ⌘
    stays the Windows/Super key, and ⌃ stays Ctrl. ⌘← and ⌘→ go to the
    start and end of the line (Home and End); ⌘↑ and ⌘↓ go to the start
    and end of the document (Ctrl+Home and Ctrl+End). ⌥← and ⌥→ move by
    word (Ctrl+← and Ctrl+→), ⌥⌫ deletes a word (Ctrl+⌫), and ⌘Q
    closes the window (Alt+F4).
  - **From a PC**: left Ctrl works as ⌘; right Ctrl and the Windows/Super
    key work as ⌃, so right Ctrl+C still interrupts a terminal. Home and
    End go to the start and end of the line (⌘← and ⌘→); left Ctrl+Home
    and Ctrl+End go to the start and end of the document (⌘↑ and ⌘↓).
    Left Ctrl+← and Ctrl+→ move by word (⌥← and ⌥→), left Ctrl+⌫ deletes
    a word (⌥⌫), and Alt+F4 quits the app (⌘Q). Left Ctrl+C and Ctrl+V
    copy and paste through the clipboard, just like ⌘C and ⌘V from a Mac.
- **Sound** plays the other computer’s sound on this computer. It’s off by
  default and appears only if the other computer can share sound (macOS 13
  or later, Windows, or Linux with PulseAudio or PipeWire). It never appears
  when viewing this computer’s own screen. When sharing from a Mac, Tern’s
  own sound is left out. The bitrate follows **Quality**, from 128 kbps
  down to 48 kbps for **Low bandwidth**. A new screen block starts with the
  sound setting last used for the same machine.
- **Quality**: **Auto** (lossless from this machine, JPEG from another),
  **Lossless**, **High**, **Balanced** and **Low bandwidth**, or a
  **Custom** codec, JPEG quality and bitrate cap. Only the codecs the remote
  machine can send show, the change applies without reconnecting, and the
  block keeps it; a new screen block starts with the quality last picked
  for the same machine. A machine running an older Tern shows no quality
  menu.
- **Full screen** (⌃⌥F, Ctrl+Alt+Shift+Enter) shows the block over the whole window
  and puts the window in full screen. The button again, or Escape while the
  block is view only, leaves.

## Pictures in picture

Any block can float over the others: **Picture in picture** ⌃⌘P
(Ctrl+Alt+Shift+P). **Hide pictures in picture** ⌃⌥⌘P (Ctrl+Shift+;) tucks
the tab's pictures against its edge or shows them again, and the **Dock picture in picture** commands put one back
into the split.
