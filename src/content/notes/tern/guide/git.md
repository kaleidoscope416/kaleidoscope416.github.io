---
title: "Git"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Tern reads the repository of the directory you work in. Git shows up in
three places:

- **Git blocks**: **New git block** ⌥⌘G (Ctrl+Alt+Shift+G) opens one on
  the focused block's checkout, beside it. It shows the commit graph,
  branches, a commit's details and diffs, and your working changes.
- **The Files pane**'s Changes and Refs tabs, for the same work next to
  your files ([Files and the Editor](/notes/tern/guide/files/#the-files-pane)).
- **Review changes**: reviews the focused block's checkout's changes over
  the tab. A click on the branch widget does the same.

`git` commands typed in a shell also show as native views; see [command
lenses](terminal.md#command-lenses).

## GitHub

GitHub blocks show a github.com repository's pull requests, issues and
Actions runs natively, each with its list. Run **List pull requests**,
**List issues** or **List Actions runs** from the palette ⌘K for the
focused block's repository (its `upstream` remote, else `origin`), or click
any github.com link to a pull request, issue, list or run: in a terminal,
an agent chat, Markdown or a file. ⌥-click opens the link where web links
open instead; Settings › General › Links › Open GitHub pages in Tern turns
this off.

- **Pull requests**: the conversation (description, comments, reviews with
  their comments on the diff, commits and events), Commits, Checks and
  Files changed, and the reviewers, assignees, labels, milestone, projects
  and linked issues beside them. Comment, approve or request changes,
  merge (squash, rebase or a merge commit, or auto-merge), mark ready or
  convert to draft, close and reopen, edit the title, labels, assignees and
  reviewers, and check the branch out in a new tab (when the block was
  opened from a checkout of the repository).
- **Issues**: the same conversation and facts; comment, close as completed
  or not planned, reopen, edit the title.
- **Actions**: runs by workflow, status, branch and actor; a run's jobs,
  annotations and artifacts, each job's steps and logs. Re-run all or
  failed jobs, re-run one job, or cancel a run.

The toolbar goes Back and Forward (⌘[ and ⌘]), reloads (⌘R) and, in its
corner, opens the page on GitHub in your browser. Pages that run (a run in
progress, pending checks) refresh on their own.

GitHub blocks talk to GitHub through the [GitHub CLI](https://cli.github.com)
on this machine, as you: install it and sign in with `gh auth login` (a
block that finds it signed out offers to). Phones and browser tabs open
GitHub pages in the browser.

## Moving around

In a git block or the Files pane's git tabs:

| Key | Does |
| --- | --- |
| j k, or ↓ ↑ | Next and previous commit, or line in a diff |
| ⌥↓ ⌥↑ (also ⌃↓ ⌃↑) | Next and previous hunk |
| ] [ | Next and previous file |
| Space | Peek at the selected commit or file |
| z, ⇧z | Show more context, or all of it |
| w | Wrap lines, or select the working tree |
| e | Edit the file |
| / | Filter refs |
| r | Refresh |
| ⌘F (Ctrl+Shift+F) | Find in the diff, or search the graph |
| ⌃- ⌃⇧- (Alt+← Alt+→) | Back and forward |

## Staging and committing

| Key | Does |
| --- | --- |
| s or u | Stage or unstage the selection |
| x | Discard the selected lines |
| ⌫ or Delete | Discard the file |
| c | Write the commit message |
| ⌘Z ⇧⌘Z (Ctrl+Z Ctrl+Y) | Undo and redo |
| ⌘B (Ctrl+B) | New branch |

Settings › Git sets fetching, how history and diffs show, your commit
identity, SSH and signing, git notifications, an external editor and the
git executable. Large file storage and Sparse checkout apply to the
repository in focus.

**Fast-forward the default branch** (Settings › Git, off by default) keeps
the checkouts your panes and git blocks work in current: after each
auto-fetch interval Tern fetches each one's remote (`origin`, or its only
remote) and moves the branch the remote's `HEAD` names to what the remote
has, when it has no commits of its own. It never merges. A checked-out
default branch waits while tracked files have uncommitted changes, a merge,
rebase, cherry-pick or revert runs, or an agent or command works in that
checkout; with another branch checked out only the branch moves, unless
another worktree has it checked out. A toast says when a branch moved, and
once when it diverged from the remote.

## Reviewing

**Review changes** reads your changes file after file: the working tree's,
unstaged or staged, or, picked at the top of its sheet, the checked-out
branch since it left the default branch (as a pull request shows it), the
branch's pull request when `gh` knows one, or a recent commit. **Review**
in a commit's menu in a git block reviews that commit (**Review selected
commits** with several selected reviews them as one change); **Review** in
a branch's menu reviews that branch.

- **Comments**: pick lines in the gutter (click, ⇧-click or drag) and
  press c, or **Comment** in the bar over the picked lines; or hover a
  line and click its **+**. Write the comment and press ⌘↩ (Ctrl+Enter).
  It shows under its lines, with Edit and Delete, and follows its line
  when lines above it change. A comment whose line is gone says
  **Outdated**. The comment button in the file's header comments on the
  whole file (an image, a binary file, or the change as a whole); those
  comments show under the header.
- **Ask an agent**: **Ask agent** in the comment box sends what you wrote
  as a question about the lines, with the file, the line numbers and the
  change around them, to the agent working in the repository (one is
  started in it when there is none) and focuses it; a comment's own
  **Ask agent** asks about it. **Send comments to agent** in the list asks
  the agent to address every comment as one review.
- **Reviewed files**: v, or the check before a file in the list, marks the
  file reviewed. The list shows how many files are reviewed; a file whose
  changes change again is no longer marked.

Comments and reviewed files belong to what you review (a branch's stay as it
gains commits) and stay with the repository after Tern restarts.

## AI help

Git blocks can ask an AI model for help. It runs through
[omp](/notes/tern/guide/agents/#omp) with omp's sign-ins, so it needs omp installed:

- **Explain with AI** on a commit, in its details or its right-click menu,
  explains what the commit does. It also reads the `AGENTS.md` at the
  repository's root, as it is in the working tree on the machine where the
  repository lives (up to 24 KiB), for context. **Copy**, beside
  **Dismiss**, copies the whole explanation as Markdown.
- The commit message composer writes the message from the staged changes.
- **Stage with AI…** stages only the changes a description you type
  matches.

Settings › Git › AI assistant › Model picks the omp model or role; empty
uses omp's commit role, else its smol role.

## Sending code to an agent

Select text in a file block and choose **Send selection to agent** ⌥⌘L
(Ctrl+Alt+Shift+L): the selection goes into an agent's prompt with its path
and lines. See [Agents and Carly](/notes/tern/guide/agents/).

The same works in a diff, unstaged, staged, a commit's or a range's, unified
or split: select code text, or pick lines in the line-number gutter (Shift
extends, ⌘ (Ctrl) adds lines apart; in a commit or range picking only
selects), and press ⌥⌘L. The agent's prompt gets the file's path (old → new
for a rename), the change (`unstaged changes`, `staged changes`,
`commit <id> <subject>` or the range) and the old and new line numbers, then
a `diff` block of just those lines: removed lines on their old line numbers,
added ones on their new ones, unchanged lines in between as context, one `@@`
hunk per stretch of lines. In split view the selection takes the side or
sides it covers.
Nothing is sent or staged; finish the prompt and send it yourself.
