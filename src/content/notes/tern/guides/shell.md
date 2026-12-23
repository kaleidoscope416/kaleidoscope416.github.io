---
title: "Shell Integration"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Tern's shell integration makes the shell in a pane tell Tern where each
prompt and command begins and ends, how a command ended, which directory
the shell is in and what the title should be. Blocks, command lenses, the
native prompt, `command_started`/`command_finished` hooks and the busy
state of a pane all come from it. Nothing needs installing: Tern hands the
integration to the shells it knows as it starts them, after your own
startup files.

## Shells

| Shell | How Tern starts it integrated | Native prompt |
| --- | --- | --- |
| zsh | `ZDOTDIR` points at the integration, which reads your files from where zsh would have (a zsh with no startup files at all is left alone, so `zsh-newuser-install` still runs) | Every preset; your own powerlevel10k configuration (**Your p10k config**) |
| bash | `--rcfile` for an interactive shell, `ENV` with `--posix` for a login shell; the integration reads your profile and `.bashrc` | Every preset |
| fish | The integration's directory on `XDG_DATA_DIRS` (`vendor_conf.d`) | Every preset |
| PowerShell | `-NoExit -Command` after your profiles | Every preset |
| nushell | `-e "source …/tern-integration.nu"`, which nu runs once it has read `env.nu`, `config.nu`, its autoload directories and, for a login shell, `login.nu` | Every preset |
| xonsh | `--rc` with the integration, which reads your run control files first | No |
| cmd | `PROMPT` reports the directory | No |
| WSL (`wsl.exe`) | Starts your distribution's login shell, integrated when it is bash or zsh | As bash or zsh |

A shell started with a command or a script (`-c`, a file) is left as it is:
only a shell that will show a prompt is integrated. So is a shell started
with options Tern doesn't know to be harmless.

Every integrated shell reports, besides the marks:

- the directory (OSC 7), as a `cd` happens where the shell allows it, else
  at the next prompt;
- the window title: the directory, or the command that runs (xonsh keeps
  its own);
- a bar cursor at the prompt and a block cursor while a command runs;
- with **Command lenses** on, pager variables (`GIT_PAGER=cat`,
  `MANPAGER=cat`, …) for the commands a lens reads, put back once the
  command is done;
- with **Native prompt** on (Settings › Terminal › Prompt), the shell's
  state (exit status, duration, jobs, the variables the prompt's parts
  read) at every prompt, and blank columns where Tern draws the prompt.

It also wraps `ssh` to carry Tern's terminfo entry to the host, and, while
agent CLIs open as ACP chats, `claude`, `codex`, `copilot` and `agy`.
`tern`'s own command line completes through the Tern that started the
shell. A line that starts with `?` asks omp ([below](#asking-omp-with-)).

### Asking omp with `?`

In zsh, bash (4.4 or later), fish, PowerShell and xonsh, a line that
starts with `?` is a question for omp rather than a command:
`? find the biggest files here`, `? why did that fail`. Enter
leaves the line on screen as you typed it and runs nothing; the answer
comes as that line's output, in the pane:

- while omp works, a glass card under the line shows the Stencil mark and
  the end of omp's thoughts as they stream in;
- a question omp needs answered shows in bold, with a field for your
  answer under it;
- an answer shows in bold, and that's the end of it;
- a command omp proposes takes the card's place, with what it does under
  it. Enter (or the green return button) puts it on your next prompt in
  place of the `?` line, to run or edit; Escape (or the red backspace)
  leaves without it. Start typing to say what to change instead, then
  Enter, and omp proposes again.

`?` alone asks for the question in the pane. In nushell, `?` at an empty
prompt does that; elsewhere in a line it types a `?`. cmd has no line
editor to take the `?` from. omp sees the directory, the
shell, and the last command you ran with its exit status; it may read and
search files there, but runs nothing. It uses the `@smol` model with low
thinking: set `TERN_ASK_MODEL` and `TERN_ASK_THINKING` to change them. The
same exchange is `tern ask QUESTION` in any shell, which prints a command
you take rather than placing it on the prompt.

### nushell

nushell needs nothing in its configuration. The integration:

- takes over `PROMPT_COMMAND`, `PROMPT_COMMAND_RIGHT`, the prompt
  indicators (vi modes too) and the multiline indicator, and their
  `TRANSIENT_` twins when you set those. Your own prompt is still drawn,
  inside the marks; a prompt you set later, by hand or from a hook, is
  yours again from the next prompt on. With the native prompt in a preset,
  nu draws only the blank columns Tern draws over.
- turns off nu's own prompt marks, directory and title reports
  (`$env.config.shell_integration.osc133`, `osc7`, `osc9_9` and `osc2`),
  which Tern's take the place of: nu's command mark carries no command
  line, which lenses and blocks need.
- adds its hooks around yours: the end of the last command before your
  `pre_prompt` hooks, the prompt's reports after them, the command line
  after your `pre_execution` hooks.
- wraps your external completer
  (`$env.config.completions.external.completer`) to complete `tern`'s
  command line, and hands every other command line to yours.
- defines `ssh` (on macOS and Linux) and, while agent CLIs open as ACP
  chats, `claude`, `codex`, `copilot` and `agy`. They take the place of
  commands of those names that your configuration defines.

A configuration that set up the native prompt by hand (a `pre_prompt` hook
printing the `npp` state, a `PROMPT_COMMAND` that reads `TERN_PROMPT_FILE`)
can go. Native completion (Settings › Terminal › Native completion) is
zsh, bash and fish only; `cd dir; program` reports `dir` when the next
prompt comes, as nu has no hook between the commands of a line. The
integration needs nushell 0.103 or later.

## Detecting Tern from a shell

### Environment variables

| Variable | Set in | Holds |
| --- | --- | --- |
| `TERM_PROGRAM`, `TERM_PROGRAM_VERSION` | Every pane's program | `tern` and Tern's version |
| `TERN_PANE`, `TERN_PANE_SOCKET` | Panes Tern's session daemon starts | The pane's id, and the daemon's socket `tern` commands talk to |
| `TERN_WINDOW_KEY` | Panes the daemon starts | The window the pane was opened in (empty: the first) |
| `TERN_IDENTITY` | Panes the daemon starts | Who started the pane, as JSON: the chain of people and machines from the keyboard to this user (what `tern whoami` prints) |
| `TERN_EXE` | Every pane | The `tern` executable that started it |

`TERM_PROGRAM=tern` is the check to use from a startup file:

```sh
if [ "$TERM_PROGRAM" = tern ]; then
	# set up what only makes sense in Tern
fi
```

`TERN_IDENTITY` is for access decisions and audit (`tern whoami`, remote
panes), not detection: it says who started the pane, and like every
variable it is inherited by whatever runs below the pane, while
`TERM_PROGRAM` is also set by every other terminal that names itself, so
it changes when one starts in a Tern pane.

No variable can say what terminal is drawing your output now: a `tmux` or
`screen` session started in Tern keeps its environment when you reattach
it from another terminal, and `ssh` carries none of these unless the server
accepts them (`TERM_PROGRAM` is sent when the server's `AcceptEnv` lists
it).

### Asking the terminal

To know for certain, ask the terminal itself with the surface protocol's
[       ](/notes/tern/protocol/handshake/): Tern answers it with `"term":"tern"`
before the reply to the `ESC [ c` every terminal answers, so a terminal
that isn't Tern costs nothing more than that reply. For a POSIX shell:

```sh
in_tern() {
	[ -t 0 ] && [ -t 1 ] || return 1
	saved=$(stty -g) || return 1
	stty raw -echo min 0 time 10
	printf '\033_tsp;q;{"q":"hello","v":[1]}\033\\\033[c'
	esc=$(printf '\033') reply=
	while byte=$(dd bs=1 count=1 2>/dev/null) && [ -n "$byte" ]; do
		reply=$reply$byte
		case $reply in *"$esc[?"*c) break ;; esac
	done
	stty "$saved"
	case $reply in *'tsp;r;'*'"term":"tern"'*) return 0 ;; esac
	return 1
}
```

Tern answers only while **Native program surfaces** is on (Settings ›
Terminal › Programs). Inside tmux, follow
[Inside tmux](/notes/tern/protocol/handshake/#inside-tmux) instead. A terminal
that answers nothing within a second reads as not Tern.

## The environment capture

Programs Tern starts other than your prompt (agent blocks, omp, `git` for
the file and git views) start from the environment your prompt would have:
the `PATH`, the XDG directories and every variable your startup files
export. On macOS and Linux Tern learns it by running your login shell in
the background, once per Tern process (again until it answers):

```sh
$SHELL -l -i -c 'printf MARK; /usr/bin/env -0; printf MARK'
```

It is a login shell and an interactive one, so it reads the same files as
your prompt (`.zprofile` and `.zshrc`, `.bash_profile` and `.bashrc`,
`config.fish`, `env.nu` and `config.nu`) and `[[ -o interactive ]]`,
`case $- in *i*)` and `status is-interactive` are all true there. It runs
from your home directory, without a terminal (its input is `/dev/null`, in
a session of its own), gets 3 seconds the first time and 10 after, and is
stopped with everything it started once it has answered. What it prints
outside the marks is ignored. On Windows there is no capture: programs
start from the user's environment as the registry has it.

Tern sets `TERN_ENV_CAPTURE=1` for that shell and for no other, and leaves
it out of what it captured. Skip in it what only a prompt wants, such as
starting an SSH agent that asks for a PIN:

```sh
# ~/.bashrc or ~/.zshrc
if [ -z "$TERN_ENV_CAPTURE" ]; then
	# start or unlock ssh-agent, gpg-agent, a password prompt…
fi
```

```fish
# ~/.config/fish/config.fish
if not set -q TERN_ENV_CAPTURE
	# …
end
```

```nu
# config.nu
if ($env.TERN_ENV_CAPTURE? | is-empty) {
	# …
}
```

Whatever such a block exports then doesn't reach the programs Tern starts
from the capture (an `SSH_AUTH_SOCK` your session already has does: Tern
passes it on as it is). A Tern too old to set `TERN_ENV_CAPTURE` can be
told apart by the missing terminal: `[ -t 0 ]` is false in the capture and
true at a prompt.

On macOS and Linux every program Tern starts, your prompt included, runs
the `tern` of the Tern that started it: the folder of its executable
(`Tern.app/Contents/MacOS` on macOS) goes first on `PATH`, unless that
`PATH` already runs the same `tern` (a package's `/usr/bin/tern`, the link
Tern made). A `tern` link to another copy of Tern, or none at all, makes
no difference, and the shell integration puts the folder first again after
your startup files.
