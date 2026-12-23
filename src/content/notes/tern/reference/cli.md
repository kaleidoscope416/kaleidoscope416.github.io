---
title: "Command Line"
pubDate: 2026-12-22
lang: 'en'
published: true
---

`tern plugin` manages the packages in this machine's plugins folder and asks
the session daemon to reload them. It works on files and on the running
daemon only; it never runs plugin Lua itself. iOS has no command line: copy
packages into the Files app's Tern › Plugins folder instead.

`tern docs` prints this book from the command line, without a network or a
browser: see [`tern docs`](#tern-docs) below.

## Synopsis

```sh
tern plugin list [--json]
tern plugin reload [ID] [--json]
tern plugin dir [--json]
tern plugin install SRC [--force] [--json]
tern plugin remove ID [--json]
tern plugin link DIR [--json]
tern plugin unlink ID [--json]
tern plugin types DIR [--json]
tern plugin --help
tern report issue|feature|performance [--message TEXT] [--screenshot PATH] [--no-log] [--json]
```

## Common behavior

| Flag | Meaning |
| --- | --- |
| `--json` | Print the result as pretty-printed JSON instead of text |
| `--window KEY` | Accepted as by every `tern` command (the window whose daemon connection is used: `--window`, else the window of the pane the command runs in, else the first window). There is one daemon per user, so it doesn't change which plugins a verb sees |
| `--help`, `-h` | Print the usage below and exit 0 |

Flags may come before or after the words, and `--name=value` works for
`--window`. Any other flag is a usage error. The plugins folder belongs to
the machine, not to a window, which is why `tern plugin --help` has no
window note.

"The daemon" is the session daemon on this machine's socket
(`$TERN_DAEMON_SOCKET`, else `daemon.sock` in the runtime or settings
directory). `tern plugin` never starts one.

### Exit codes

| Code | When |
| --- | --- |
| `0` | Success, including mutating verbs whose follow-up reload reported trouble |
| `1` | The verb failed (message on standard error); `reload` also exits 1 when the new catalog has a Failed plugin or a problem |
| `2` | A usage error: unknown flag, missing or extra words. The message is followed by the usage text |
| `124` | The daemon did not answer `reload` within 60 s |

Errors print as `tern plugin: <message>` on standard error.

### Reload after a change

`install`, `remove`, `link` and `unlink` change the plugins folder and then
ask the daemon to reload every plugin, waiting up to 60 s for the new
catalog. What they print after their own line:

| Outcome | Text mode (standard output) | `--json` (standard error) |
| --- | --- | --- |
| No daemon is running | `no daemon running; changes apply at next start` | same |
| The reload succeeded and everything loaded | nothing | nothing |
| Plugins failed or the folder has problems | One `list` line per Failed plugin, then `problem …` lines | same |
| The reload request failed | `the daemon did not reload its plugins: <error>` | same |

None of these change the exit code. Windows reload their own window halves
when they see the folder change; see
[Lifecycle and Reload](/notes/tern/concepts/lifecycle/#watching).

## `tern plugin list`

Prints the running daemon's catalog as it was when the command connected:
every installed plugin with its status, then the folder's problems. With no
daemon, it reads the plugins folder and settings directly without running
any Lua: every valid package the settings allow is `ready`. A window entry
that fails to load is never shown as failed here, because the host's catalog
doesn't know about it.

Text output, one line per plugin, then one per problem:

```text
hello 0.1.0 Hello — 2 blocks, 1 lenses, window  ready
k8s 0.3.0 Kubernetes — 2 blocks, 1 lenses  disabled
jsonx 1.0.0 JSON Explorer — 0 blocks, 1 lenses  failed: lens tree is declared in plugin.toml but not defined with tern.lens.define
problem /Users/me/Library/Application Support/Tern/plugins/broken: no plugin.toml
```

| Part | Meaning |
| --- | --- |
| `ID VERSION NAME` | From the manifest |
| `— N blocks, M lenses` | Counts of `[[blocks]]` and `[[lenses]]` |
| `, window` | Present when the manifest has a `window` entry |
| Status (after two spaces) | `ready`, `disabled`, or `failed: ` and the first line of the error; a ready plugin whose host-half hooks are paused for running over budget adds `, paused over budget: ` and their names (`ready, paused over budget: timer`) |
| `problem DIR: ERROR` | A folder entry that is not a usable plugin |

An empty folder prints `no plugins`. Exit code 0.

`--json` prints the catalog:

```json
{
  "plugins": [
    {
      "id": "hello",
      "name": "Hello",
      "version": "0.1.0",
      "description": "The plugin fixture: a greeting lens, a counter block and a few hooks.",
      "icon": "sparkle",
      "css": "…",
      "blocks": [
        { "id": "counter", "title": "Counter", "icon": "sparkle", "files": ["*.json"], "palette": true }
      ],
      "lenses": [{ "id": "greet", "patterns": ["tern-hello *"] }],
      "host": true,
      "window": true,
      "status": "ready"
    }
  ],
  "problems": [{ "dir": "/…/plugins/broken", "error": "no plugin.toml" }],
  "jit": false
}
```

| Field | Meaning |
| --- | --- |
| `plugins[]` | Installed plugins, sorted by id |
| `.icon`, `.blocks[].icon` | Resolved icon names (`puzzle` for unknown) |
| `.css` | The manifest `styles`, concatenated |
| `.lenses[].patterns` | The manifest `match` globs |
| `.host`, `.window` | Whether each entry exists |
| `.status` | `"ready"`, `"disabled"`, or `{"failed": "<full error>"}` |
| `.paused` | Host-half hooks paused now for running over their budget; left out when none |
| `problems[]` | `{dir, error}` per unusable folder entry |
| `jit` | Whether the daemon runs Luau with native code generation; always `false` without a daemon |

## `tern plugin reload`

Has the daemon re-read `settings.json` and the plugins folder and reload
every plugin, or only plugin `ID` when given, then prints the new catalog as
`list` does. The windows of this machine reload the same: all their window
halves, or only `ID`'s. Running blocks of the reloaded plugins restart from
their last saved state; the other plugins keep running untouched. A daemon
older than this reloads every plugin even when `ID` is given. See
[Lifecycle and Reload](/notes/tern/concepts/lifecycle/#reloading).

Exits 1 when a plugin is Failed or the folder has problems, after printing
the catalog, so scripts and CI can check a package:

```sh
tern plugin link . && tern plugin reload
tern plugin reload hello   # only the plugin you're working on
```

| Error | Exit |
| --- | --- |
| `no daemon running` | 1 |
| `the session daemon did not answer` (60 s passed) | 124 |

## `tern plugin dir`

Prints the plugins folder: `<config>/plugins`, which is
`$TERN_CONFIG_DIR/plugins` when that variable is set. `--json` prints
`{"dir": "<path>"}`. The folder may not exist yet; `install` and `link`
create it. Fails with `no config directory for plugins` when the machine has
no configuration directory.

## `tern plugin install`

```sh
tern plugin install ./my-plugin
tern plugin install github.com/me/tern-k8s
tern plugin install github.com/stencil-hq/tern/sdk/plugins/examples/jsonx
tern plugin install https://example.com/me/tern-k8s.git --force
```

Copies a package into the plugins folder as `<plugins>/<id>`, named after
the manifest id, then reloads.

`SRC` is a git source when it starts with `https://`, `http://`, `git@` or
`ssh://`, or is `github.com/OWNER/REPO[/PATH]` (`https://github.com/OWNER/REPO`
is cloned, and the package is its directory `PATH`). An `http://` URL
installs with a warning: a plugin runs with your access, and anyone on the
network can alter what plain HTTP fetches.
Git sources are cloned with `git clone --depth 1 --quiet` into a temporary
directory, with `GIT_TERMINAL_PROMPT=0` so a private repository fails instead
of asking for a password. With a `PATH`, the clone adds `--filter=blob:none
--sparse` and `git sparse-checkout set PATH` checks out only that directory
(and the files at the repository's root), so a plugin in a large repository
downloads little more than itself. Anything else is a local directory, relative to
the current directory; a leading `~` or `~/` is the home directory (so a
quoted `~/src/plugin`, or one typed in Preferences, works). The package must
be at the root of the source, or of `PATH`.

The source is checked before anything is copied, by the loader's own check:
the manifest passes every
[text rule](/notes/tern/reference/manifest/#how-the-manifest-is-read), the entries it names
exist, and the style sheets it names can be read and fit the size limit.
The copy follows symbolic links, leaves out
`.git` and `.tern-origin.json`, is staged in a dot-named sibling the loader
skips, and is renamed into place; replacing an existing copy moves the old
one aside first and puts it back if the rename fails. A copy from git gets a
`.tern-origin.json` recording where it came from: `url` (the repository,
without any user or token an `https://` URL carries),
`path` (the package's directory in it, when there is one) and `commit` (the
full id of the commit installed).

| Flag | Meaning |
| --- | --- |
| `--force` | Replace an installed package with the same id. If that package lives in a differently named folder inside the plugins folder, the old folder is removed after the new copy is in place |

Output: `installed ID VERSION → DIR`; from git,
`installed ID VERSION (COMMIT) → DIR` with the commit shortened. `--json`
prints `{"id", "version", "dir"}`, from git with `"commit"`, the full commit
id. A clone over `http://` also prints
`tern plugin: warning: URL is plain http, which anyone on the network can alter; prefer https://`
on standard error, and `--json` adds that text as `"warning"`.

| Error | Cause |
| --- | --- |
| `ID is already installed (DIR); --force replaces it` | A package with this id, or a file or folder named `<id>`, is already there |
| `ID is linked (DIR); use unlink first` | The id is a linked package; `--force` never replaces a link |
| `no directory SRC: <io error>` | The local source does not exist |
| `SRC is not a directory` | The local source is a file |
| `DIR is not a plugin: no plugin.toml` | No manifest at the source's root |
| `DIR is not a plugin: <manifest message>` | A [manifest rule](/notes/tern/reference/manifest/) fails, or `plugin.toml is larger than 64 KiB` |
| `DIR is not a plugin: missing entry FILE` | An entry named in the manifest is absent |
| `DIR is not a plugin: cannot read style FILE: <io error>` | A style sheet named in the manifest is absent or unreadable |
| `DIR is not a plugin: styles are larger than 256 KiB` | The style sheets together are too large |
| `installing from git needs git` | `git` is not on `PATH` |
| `git clone URL failed: <git's stderr>` | The clone failed |
| `git sparse-checkout set PATH in URL failed: <git's stderr>` | Git refused `PATH`: a file, a symbolic link, a pattern, or a path out of the repository |
| `no directory PATH in URL` | The clone has no `PATH` |
| `PATH is not a directory in URL` | `PATH` is a file, or leads out of the clone (through `..` or a symbolic link) |

## `tern plugin remove`

Deletes the installed package whose manifest id is `ID` (its folder inside
the plugins folder, whatever the folder is called; a symbolic link is removed
itself, not its target), then reloads. When no valid package has that id,
a file or folder named exactly `ID` in the plugins folder is removed instead,
which clears out a broken package.

Output: `removed ID (DIR)`. `--json` prints `{"removed": "<path>"}`.

| Error | Cause |
| --- | --- |
| `ID is linked; use unlink` | The id belongs to a linked package |
| `no plugin ID in DIR` | Nothing by that id or name |
| `no plugin id ID` | `ID` is empty, starts with `.`, or contains `/` or `\` |

## `tern plugin link`

```sh
tern plugin link ~/src/tern-k8s
```

Uses a package where it is: writes `<plugins>/<id>.path`, whose content is
the package's absolute, canonical path and a newline, then reloads. Tern
loads the package from that directory and watches it, so edits reload
without copying. This is the development setup; see
[Getting Started](/notes/tern/guides/getting-started/).

The directory is checked as for `install`. Linking an id that is already
linked repoints the link.

Output: `linked ID VERSION → DIR`. `--json` prints `{"id", "version", "dir"}`.

| Error | Cause |
| --- | --- |
| `ID is already installed (DIR)` | An installed copy (not a link) has this id; `remove` it first |
| `DIR is not UTF-8` | The package path can't be written to a `.path` file |
| `no directory …`, `… is not a directory`, `… is not a plugin: …` | As for `install` |

## `tern plugin unlink`

Deletes the `.path` file that links `ID` (normally `<id>.path`, or whichever
`.path` file names the package's directory), then reloads. The package
directory itself is untouched.

Output: `unlinked ID (FILE)`. `--json` prints `{"removed": "<path>"}`.

| Error | Cause |
| --- | --- |
| `ID is installed, not linked; use remove` | The id belongs to a copy in the plugins folder |
| `no plugin ID in DIR` | Nothing by that id |
| `no plugin id ID` | `ID` is empty, starts with `.`, or contains `/` or `\` |

## `tern plugin types`

```sh
tern plugin types .
```

Writes `DIR/tern.d.luau`, the Luau definition file for the `tern` module
that this Tern ships, creating `DIR` if needed (relative to the current
directory). It overwrites an existing file. Output: `wrote FILE`; `--json`
prints `{"file": "<path>"}`. It doesn't touch the plugins folder or the
daemon. See [API Reference](/notes/tern/reference/api/#types-for-luau-lsp) for the luau-lsp
settings.

## Errors

Usage errors exit 2 and print the message, then the usage:

| Message | Cause |
| --- | --- |
| `tern plugin: plugin takes other arguments` | No verb, an unknown verb, or the wrong number of words (`tern plugin install` without `SRC`) |
| `tern plugin: unknown flag --NAME` | A flag the verb doesn't take (`--force` is `install`'s only flag) |
| `tern plugin: --window takes a value` | `--window` at the end of the line |

Every other failure exits 1 (or 124 for a timeout) with
`tern plugin: <message>`; the messages are in each verb's table above and in
[Errors](/notes/tern/reference/errors/#command-line).

## `tern report`

Send feedback without opening a window. Supply the text with `--message` or
pipe it to standard input (up to 16 KiB of UTF-8).

```sh
tern report issue|feature|performance [--message TEXT] [--screenshot PATH] [--no-log] [--json]

tern report issue --message "Tabs disappear after wake" --screenshot ./tabs.png
printf '%s\n' 'Please add a shortcut for this' | tern report feature --no-log --json
```

Tern sends the report under your signed-in account when available. It includes
the build, system details and, unless you pass `--no-log`, the end of Tern's
log if available. `performance` sends what you describe, not a recording;
use **Report performance issue** in the palette to record a profile.

Only `--screenshot` attaches an image. The CLI sends it without prompting.
To review or redact a screenshot, use **Report issue or feature request** in
the palette instead. Capture the window with **Screenshot** or select a file
with **Choose image…**, which also replaces an existing attachment. Drag over
the preview to black out private regions, **Undo** the last rectangle, or
remove the image with ×. The original file stays untouched.

Success prints the report id, or `{"id":"…"}` with `--json`. A nonzero exit
means no receipt id was returned. If Tern says the report was queued, it will
retry on a later launch; don't resubmit. Development builds save locally by
default.

## `tern docs`

```sh
tern docs [--json]
tern docs PAGE [--json]
tern docs search WORD... [--limit N] [--json]
tern docs --pane [PAGE | search WORD...]
tern docs --help
```

Every build carries this book, so `tern docs` reads the pages of the Tern
it belongs to, with each example's included files written out.

| Command | Prints |
| --- | --- |
| `tern docs` | Every page's path and title, under its part of the book |
| `tern docs PAGE` | The page's Markdown. `PAGE` is its path (`guide/remote`, `guide/remote.md`, `docs/src/guide/remote.md`; a folder names its `index` page) or its title (`"Remote Hosts and Phones"`), in any case |
| `tern docs search WORD...` | The sections holding every word, best first, a line each: `PAGE:LINE  HEADING — EXCERPT`. Words match anywhere in a word and ignore case; a page that holds them only across sections comes after the sections. At most 20 hits unless `--limit N` says |
| `tern docs --pane [PAGE \| search WORD...]` | Nothing: it opens the book's contents, the page, or the best hit's page at its line in a file block of the running Tern (starting one when none runs), beside the pane it runs in, as `tern open` does |

With `--json`, the list is an array of `{"path", "title", "part"}`, a page
is `{"path", "title", "part", "text"}` and the hits are an array of
`{"path", "title", "line", "heading", "excerpt"}` (`heading` is `null`
before a page's first heading).

A search that finds nothing prints `tern docs: nothing matches …` on
standard error (`[]` with `--json`) and exits 0. An unknown page prints
`tern docs: no page PAGE` with the nearest pages and exits 2, as does a
usage error (an unknown flag, `search` without words, a `--limit` that is
no count of 1 or more, `--pane` with `--json`).

In a pane, the book's pages render as Markdown, read-only, each closed by
links to the page before it, the contents and the page after it; a link
followed shows its page in the same block. The palette's **Open Tern
manual** opens the contents the same way, and **Search Tern manual…** lists
the pages and, as you type, the sections holding every word, each opening
its page at its line. The pages are written once per build to Tern's cache
folder (`manual/`).

## Related pages

- [Distribution](/notes/tern/guides/distribution/) for publishing packages.
- [Packages and Manifests](/notes/tern/concepts/packages/#the-plugins-folder) for
  the folder layout and `.path` links.
- [Manifest Reference](/notes/tern/reference/manifest/) for the rules `install` and `link` check.
