---
title: "Agents and Carly"
pubDate: 2026-12-22
lang: 'en'
published: true
---

## Agent blocks

An agent block runs a coding agent as a chat. **New agent block** ⇧⌘A
(Ctrl+Shift+A) opens one; Settings › General › Tabs and splits › New tabs
and splits open can make every new tab and split an agent block too.

Settings › Agents › Default sets which agent agent blocks run (omp unless
you pick another) and where a new agent block goes.

### omp

omp is the agent Tern is built around: in Tern it draws its conversation
natively (Settings › Terminal › Programs › Native program surfaces).
`tern plain omp` runs it with its own terminal interface once, in any shell;
in zsh, bash, fish and nushell `TERN_TSP=0 omp` does the same. Both work
for an agent that would open as an ACP chat too (`tern plain claude`).
**Install omp** installs the newest stable omp, keeps it up to
date in the background and makes it the `omp` in every Tern terminal;
**Check for omp updates** checks now and **Stop managing omp** leaves it to
you.

How chats read is under Settings › Agents › Chat, and in the palette:
**Chat style: Reader**, **Chat style: Spine**, **Chat style: Console**,
**Fold work** (tool calls and thoughts under one "Worked for …" head, one
line per step, instead of each call on its own), **Fold thinking** (a thought
as a "Thought for 5s" row that opens into its steps, instead of in full) and **Edits: inline or split**. Settings also has **Thought lines**: how many lines (1 to 5, 1 by default) a folded thinking step shows before it is cut off. **Jump to start of reply** ⌘↑ (Ctrl+Shift+Z) goes back to the
start of the answer.

Hover the **+ / −** count beside **Working** or **Worked** for a tree of
affected files and their line counts. Click it to review all the edits that
run recorded. Select a file in the tree to read its diff, or press `[` and
`]` to move between files. The review stays as it was when opened, even if
the agent keeps editing; it does not read or change your working tree.

**Copy link to chat** ⌥⇧⌘C (Ctrl+Alt+Shift+C), in an omp chat's
right-click menu and its tab's, copies a `tern://omp?…` link to that
chat; notes that keep rich text get it named after the chat. Opening the
link later brings Tern forward on the chat, in whichever tab, session or
window it has moved to. Once its block has closed, the link resumes the
session in a new tab (`omp --resume`).

### Other agents (ACP)

With Settings › Agents › ACP chats › Open agent commands as ACP chats on,
typing `claude`, `codex`, `copilot` or `agy` (Antigravity) in a new Tern
shell opens that agent in Tern's chat over ACP, even through an alias, a
wrapper function, `env`, `command` or a full path; `tern plain claude` or
`TERN_TSP=0 claude` runs its own interface. The chat
takes the agent's interactive flags as typed: the session to open (`-c`,
`--resume` with an id, a name to search for, or
nothing for the session list, `codex resume`), a first prompt, the model,
effort and mode, permission flags such as `--dangerously-skip-permissions`
or `codex --yolo`, extra directories, and the flags the agent applies
itself (`claude --append-system-prompt` or `--allowedTools`, `codex -c`,
`copilot --allow-tool`, `agy --sandbox`). Non-interactive and other
commands, such as `claude -p` or `codex exec`, run the agent's own
interface. Settings › Agents › Custom agents adds any command that
speaks ACP over stdio, and Settings › Agents › MCP servers gives agents in
Tern's chat more tools.

In **Claude Code**, **Codex** and local **Antigravity** chats, each subagent
gets a card above the composer. Click one to follow its tool calls and
replies, or type `/agents` to pick from the list. The transcript is
read-only. Click **Task** to find the launch in the main chat, or **Back**
or Esc to return to your draft without stopping the parent. Finished cards
fold into dots. Claude Code and Codex stream the work over ACP; for
Antigravity, Tern reads the child transcripts saved on the machine running
the chat.

### When an agent needs you

An agent that waits for you (an approval, a question, a plan to review, a
sign-in) and a command that failed stay as cards at the window's top right
until they're resolved, one stack per kind with how long each has waited.
Click a stack to unfold it; hover a card for **Options**, **›** to open it
in place and answer there, or **×** to put it off for later. A click on a
card brings its pane up over the tab you're in, a double click goes to its
tab. What finished shows as a passing banner instead.

⇧⌘I (Ctrl+Shift+I) moves the keys to the cards: ↑↓ move, Space unfolds a
stack or opens a card, Enter picks (Allow once, an option, a reply), 1–9
pick an option, ⌫ puts a card off, O opens its Options and Esc steps back.
⇧⌘I again opens the Notification Center: everything that needs you, what's
working now and earlier notifications, grouped per tab. **Peek next
waiting** ⇧⌘U (Ctrl+Alt+U) brings up the pane that has waited longest.

While Tern is in the background, an agent waiting for you, or finishing its
turn, can post a system notification: Settings › Agents › Notifications ›
Needs attention and Turn finished. On a paired phone they arrive as
notifications; see [Remote Hosts and Phones](/notes/tern/guide/remote/#phones-and-tablets).

An agent in another tab or session that starts waiting for you comes to the
middle of the window over the tab you are in, with the keys, so you can
answer it there. Once it no longer waits it goes back where it was. Esc (or
its bell button) leaves it in the Notification Center for later, a click on
the dim around it puts every one off, and its tab button or a double click
on its header goes to it. Several that wait at once stack, the next ones'
cards peeking out
above the front one; click one to bring it forward. While you type, a new one
waits for a pause first. Turn it off under Settings › Agents › Notifications
› Bring to the middle.

## Workplane

**New Workplane** opens a Workplane in a tab of its own: a plane you pan and
zoom, where each agent works on a sheet of its own. Workplanes are in
development builds only for now: a Tern built from source offers them, a
release does not.

- **Start an agent**: double-click the plane, or press N, and write what it
  should do. Enter starts the agent you chose under Settings › Agents ›
  Default on a sheet where you clicked, in the Workplane's directory, with
  that prompt. **New agent block** ⇧⌘A (Ctrl+Shift+A) adds one beside the
  sheet you are on.
- **Move around**: drag the plane or scroll to pan, pinch or ⌘-scroll
  (Ctrl-scroll) to zoom, = and - to zoom by steps, 1 for 100%, 0 to see
  everything, the arrow keys to pan. Double-click a sheet's head (its top
  line) to bring the camera to it.
- **Arrange**: drag a sheet by its head; drag its right or bottom edge, or
  the corner between them, to resize it. Closing a sheet closes its agent,
  and closing the Workplane closes its tab with every sheet on it.
- **Read a sheet**: its head says what the agent was asked and how long its
  turn has run, its foot what it is doing now and how many tools it ran.
  The sheet shows the conversation alone: omp's welcome and its prompt stay
  hidden until you go in.
- **Go in**: click a sheet. It opens over the plane, which dims and steps
  back, with its prompt at the bottom to answer or steer the agent.
  Escape, the × or a click beside it brings you back to the plane.
- **Subagents**: when an omp agent hands work to subagents, each shows as a
  card on a ring above and below its sheet, tied to its row in the agent's
  task. Click a card to turn the ring to it, and click it again to go into
  it; Escape, **Back** or a click on the sheet turns the ring back.

What belongs to a sheet hangs beside it, tied to it by a line:

- **Files the agent writes for you.** An omp agent's `local://` files, such
  as a plan or a report, each show as a small preview beside its sheet as
  they are written, Markdown rendered, marked new, or updated when the agent
  writes it again. Click one to open it full size. Close one and it comes
  back when the agent writes that file again; at most six show per sheet,
  and they close with it unless you edited them. This needs omp running on
  this computer.
- **Pictures in picture.** A browser page, a file or any other block opened
  floating from a sheet hangs there instead of floating over it. It resizes
  like a sheet, and stays with the sheet as you move it. When its sheet
  closes, it moves to a tab of its own.
- **Files you drop.** A file dragged from the Files pane or your file
  manager onto a sheet's edge opens hanging off it. Dropped on the middle of
  the sheet it goes to the agent, as on any agent block.

Blocks you already have join the plane by a drag. Drop a terminal block on
the plane and it lies there as a sheet, where you dropped it; drop any
block on a sheet and it hangs off that sheet. From another tab, drag the
block by its grip to the Workplane's tab and hold it there until the
Workplane opens (dropped on the tab itself, or with **Move pane to tab…**,
it takes the next free place). Parked panes drop the same way, and so do
the blocks of the New tab button's strip: the terminal anywhere on the
plane, any of them on a sheet. A sheet moved out to another tab is a split
like any other, and its tiles float over it.

## Sending a selection to an agent

Select text in a file block and choose **Send selection to agent** ⌥⌘L
(Ctrl+Alt+Shift+L). The selection goes into an agent's prompt with its path
and line numbers. In a git diff, selected or gutter-picked lines go as a
`diff` of just those lines; see [Git](/notes/tern/guide/git/#sending-code-to-an-agent).

## Carly

Carly is Tern's own assistant. Tap ⌘ twice (Ctrl twice on a PC), or choose
**Ask Carly…**, to ask her something. She runs on your omp's sign-ins and
can switch tabs, open files, start agents and draw on canvas blocks.

- **New Carly block** opens your conversation with her as a chat, earlier
  messages included.
- **Carly: New conversation** starts over.
- **Carly: Scheduled tasks** lists reminders and checks you asked her to
  schedule.
- Hold Space in her field, or in a Carly block's, to dictate. What you say
  fills the field, and letting go sends it if it's two words or more; a tap
  still types a space. It uses omp's speech-to-text (`stt.enabled` in omp's
  settings) and works in desktop windows while her voice is off.

Settings › Carly sets her model, her memory (Markdown files she reads at
the start of every conversation and writes as she learns), her voice and
how often she goes through her heartbeat checklist.
Leave the model blank on a phone or in the browser to use the host’s Carly
model. If the host has no model selected, Carly uses `@smol`.
