---
title: "Manifest Reference"
pubDate: 2026-12-22
lang: 'en'
published: true
---

`plugin.toml` declares a package: its identity, its entries, its style
sheets, and the block types and command lenses its host half defines. Every
replica of a host learns these declarations from the catalog without running
any Lua, so the manifest is what decides which commands a plugin claims and
which block types the palette offers.

This page lists every key with its type, default and validation rule, and
the exact text each rule fails with. For the concepts behind them see
[Packages and Manifests](/notes/tern/concepts/packages/).

## Example

```toml
schema = 1
id = "k8s"
name = "Kubernetes"
version = "0.1.0"
description = "Pods as a block, kubectl get as a table."
icon = "box"
host = "host.luau"
window = "window.luau"
styles = ["k8s.css"]

[[blocks]]
id = "pods"
title = "Pods"
files = ["*.yaml"]

[[blocks]]
id = "logs"
title = "Logs"
icon = "file"
palette = false

[[lenses]]
id = "get"
match = ["kubectl get *", "k get *"]
```

## How the manifest is read

The manifest is checked in two steps:

1. **Text rules**, which need only the file: size, TOML syntax, schema, key
   names and types, ids, name length, entry, style, syntax and icon paths,
   and the `[[blocks]]`/`[[lenses]]` rules. `tern plugin install` and
   `tern plugin link` apply them before touching the plugins folder.
2. **Package rules**, which need the package directory: the named entry files
   and syntaxes exist, and the style sheets can be read and fit the size cap.
   The loader applies them every time it scans the plugins folder.

The first rule broken is the only one reported. A package that breaks a rule
is a **problem**, listed with the message in `tern plugin list`, Preferences ›
Plugins and the "plugins have problems" toast; it loads nothing. Messages
below are quoted as the loader reports them; `tern plugin install` and
`link` prefix them with `<dir> is not a plugin: ` (see
[Command Line](/notes/tern/reference/cli/#errors)).

Unknown keys are errors, at the top level and in every `[[blocks]]` and
`[[lenses]]` table. A misspelled key fails the package instead of being
ignored.

## Top-level keys

| Key | Type | Required | Default | Rule |
| --- | --- | --- | --- | --- |
| `schema` | integer | yes | | Must be `1` |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`; unique among installed packages |
| `name` | string | yes | | 1–64 characters |
| `version` | string | yes | | Free-form |
| `description` | string | no | `""` | Free-form, one line |
| `icon` | string | no | `"puzzle"` | One of the package's own `icons`, else a Tern icon name; unknown names become `puzzle` |
| `icons` | table of strings | no | `{}` | At most 8; names `^[a-z][a-z0-9-]{0,31}$`; each value a relative `.svg` path inside the package, 32 KiB at most; see [`[icons]`](#icons) |
| `service` (alias `host`) | string | one of `host`, `window`, `ui`, `syntaxes` | absent | Relative path inside the package, ending `.luau` or `.lua` |
| `window` | string | one of `host`, `window`, `ui`, `syntaxes` | absent | Relative path inside the package, ending `.luau` or `.lua` |
| `ui` | table of tables (`[ui.<name>]`) | one of `host`, `window`, `ui`, `syntaxes` | `{}` | Named restricted UI entries; see [`[ui.<name>]`](#uiname) |
| `capabilities` | array of strings | no | `[]` | What the window entry asks for (`cx.cap`): capability names and `terminal.embed`/`web.embed`; granted only once the user approves them |
| `styles` | array of strings | no | `[]` | Each a relative path inside the package; 256 KiB in total |
| `syntaxes` | array of strings | one of `host`, `window`, `ui`, `syntaxes` | `[]` | Each a relative path inside the package: a `.sublime-syntax` file or a folder of them |
| `locales` | string | no | `"locales"` if that directory exists | Relative catalog directory inside the package |
| `default_locale` | string | no | `"en"` | Valid language tag; fallback for plugin messages |
| `l10n` | table | no | `{}` | Localized plugin and block metadata by language tag |
| `blocks` | array of tables (`[[blocks]]`) | no | `[]` | Requires `host` or `ui` |
| `lenses` | array of tables (`[[lenses]]`) | no | `[]` | Requires `host` |

### `schema`

The manifest format version. Only `1` exists. The check runs before any
other key is read, so a future schema fails with a clear message rather than
a list of unknown keys.

| Manifest | Message |
| --- | --- |
| No `schema` key | `missing schema` |
| `schema = 2` | `unsupported schema 2` |
| `schema = "1"` | `schema must be an integer` |

### `id`

The plugin's identity on the machine. It names everything the plugin
contributes: block kinds `<id>.<block>`, lens ids `plugin.<id>.<lens>`,
actions `plugin.<id>.<command>`, style sheets `plugin:local:<id>:…`, and the
data folder `<state>/plugin-data/<id>`. See
[Packages and Manifests](/notes/tern/concepts/packages/#ids-and-names).

The id must be 1–32 bytes: a lowercase ASCII letter, then lowercase letters,
digits or `-`.

| Manifest | Message |
| --- | --- |
| `id = "K8s"`, `id = "1x"`, a 33-character id | `invalid id "K8s" (lowercase letters, digits and -, 1-32 long)` |
| Another package earlier in name order has the same id | `duplicate id k8s` (reported for the later directory) |

The directory name doesn't have to match the id; `tern plugin install`
names its copy after the id.

### `name`

The display name: the palette group of the plugin's commands, the first
line of its toasts ("Plugin *name*: *hook* failed"), Preferences and
`tern plugin list`. It is counted in Unicode characters, not bytes.

| Manifest | Message |
| --- | --- |
| `name = ""`, or longer than 64 characters | `name must be 1-64 characters` |

### `version`, `description`

Free-form strings shown in `tern plugin list` (version only) and
Preferences. Tern never compares versions.

### `icon`

One of the package's own icons ([`[icons]`](#icons)) first, else an icon from
Tern's set ([Icon names](/notes/tern/elements/data/#icon-names): `box`, `sparkle`,
`terminal`, `chev-r`, …), or one of the aliases Tern accepts for omp
(`success`, `git-branch`). For Tern's names, anything up to the last `.` is
ignored, so `icon.folder` is `folder`. An unknown or absent name becomes
`puzzle`; this is not an error. The catalog carries the resolved name.

### `[icons]`

The package's own icons: a name for each SVG file in the package. `icon` at
the top level and in `[[blocks]]`, `tern.command`'s `icon` and
`tern.chrome.widget`'s `icon` in this package look a name up here before
Tern's set, so a package icon named like one of Tern's replaces it for this
package only. Other plugins cannot name these icons.

```toml
icon = "mark"   # before [icons]: keys after a table header belong to that table

[icons]
mark = "icons/mark.svg"
```

Each file is drawn as Tern draws its own icons:

- The root `<svg>` needs a `viewBox` with a positive width and height.
- A `stroke` attribute on the root makes a stroke icon, drawn in the theme's
  ink like Tern's line icons.
- `fill="currentColor"` parts follow the theme's text color.
- Any other color stays as drawn.

| Manifest | Message |
| --- | --- |
| More than 8 icons | `more than 8 icons` |
| `[icons]` `Mark = "m.svg"` | `invalid icon name "Mark"` |
| `mark = "../m.svg"` | `icon "../m.svg" must be a relative path inside the plugin` |
| `mark = "m.png"` | `icon "mark": "m.png" is not an .svg file` |

An icon file that cannot be drawn (missing, outside the package, larger than
32 KiB, not UTF-8, no `viewBox` on the root, or an SVG that does not parse)
is not a manifest error: Tern's log names it (`unusable plugin icon`), what
names it draws `puzzle`, and the rest of the plugin loads.

### `host`, `window`

At least one entry must be present, unless the plugin ships `syntaxes`. `service`
and `host` are two spellings for the same entry; specify only one. Each is a
path relative to the package directory, made only of
normal components and `.` (no `..`, no root, no drive), ending in `.luau` or
`.lua`.

| Manifest | Message |
| --- | --- |
| No entry and no `syntaxes` | `needs one of: host, window, ui, syntaxes` |
| `host = "../h.luau"`, `host = "/abs/h.luau"`, `host = ""` | `host "../h.luau" must be a relative path inside the plugin` |
| `window = "w.js"` | `window "w.js" must be a .luau or .lua file` |
| The file does not exist | `missing entry host.luau` |

`host` runs in the host context: the worker that owns blocks, lenses, host
events and the `spawn` filter. `window` runs in every Tern window. See
[Architecture](/notes/tern/concepts/architecture/#the-two-halves).

### `[ui.<name>]`

Each restricted UI entry is a table named by its entry name
(`^[a-z][a-z0-9-]{0,31}$`). Every entry has its own identity: its source,
modules, messages, styles, images, slot and capability scope are hashed
together, so changing any of them is a new bundle whose instances lease
their capabilities anew.

```toml
[ui.main]
entry = "ui.luau"
styles = ["pane.css"]
modules = ["rows.luau"]
capabilities = ["git", "files", "terminal.embed"]

[ui.side]
entry = "side.luau"
locales = "side-locales"
images = ["logo.png"]
capabilities = ["board", "board.write"]
```

| Key | Type | Required | Default | Rule |
| --- | --- | --- | --- | --- |
| `entry` | string | yes | | Relative path inside the package, ending `.luau` or `.lua` |
| `slot` | string | no | `"pane.body"` | `"pane.body"` or `"pane.header.actions"`: where a block's pane mounts it |
| `styles` | array of strings | no | `[]` | Relative CSS paths confined to this entry's mounts (`.plugin-mount[data-plugin=<id>][data-ui=<name>]`) |
| `modules` | array of strings | no | `[]` | Relative Luau files this entry may `require` by file stem |
| `locales` | string | no | the package's `ui.*` messages | This entry's own catalog directory |
| `images` | array of strings | no | `[]` | Relative PNG files it may draw, by file stem; at most 32, 256 KiB each, 1 MiB in all |
| `capabilities` | array of strings | no | `[]` | `board`, `clipboard`, `db`, `files`, `git`, `procs`, `session`, `settings`, the writes `board.write`, `files.write`, `git.write`, `settings.write`, and `terminal.embed`/`web.embed` |

Earlier manifests' top-level `ui = "…"`, `slot`, `ui_styles` and
`ui_modules` no longer load (`ui = "ui.luau"` fails with `invalid type`):
move them into `[ui.main]` as `entry`, `slot`, `styles` and `modules`, and
list `terminal.embed`/`web.embed` in that entry's `capabilities`. Hosts and
windows from before the change don't exchange named entries: a plugin UI
from an older host, or shown in an older window, fails with that reason
instead of opening without its UI.

An entry, its modules (each file and its stem) and its messages (keys and
text) together stay within 1,048,576 bytes (1 MiB) of raw source: comments
and blank lines count. An entry packages at most 32 modules, each named by a
stem of letters, digits, `_`, `-` and `.`. An entry's `styles` don't count
there; they share the package's 256 KiB of `styles` with the top-level
sheets. Windows from before Tern 0.9.61 run entries up to 256 KiB, styles
included: they show a plugin with a larger entry as failed, asking to update
Tern. See
[Client-side UI bundles](/notes/tern/guides/blocks/#client-side-ui-bundles). A block
type mounts the entry its `[[blocks]] ui` names (`main` when absent) in its
own pane's `pane.body` or `pane.header.actions`, never another pane's. The
window's slots (`sidebar.panel`, `statusbar.widget`, `statusbar.popover`,
`overlay.modal`, `context.menu`) and command lens blocks (`inline.lens`) take
no pane: the window entry mounts any entry there with
`tern.ui.mount(id, { ui = "<name>", slot = … })`
([Window mounts](/notes/tern/guides/blocks/#window-mounts)).

Declaring a capability grants nothing. Preferences › Plugins lists what each
entry declares, and only the names you turn on there (`plugin_grants` in
that machine's `settings.json`, by `<plugin>/<entry>`, `window` for the
window entry) are leased to its instances: on the connection the instance
renders for, never another's, and revoked when the instance unmounts, its
bundle reloads, its connection changes or you turn the name off. Reads are
typed and bounded; `<name>.write` and `clipboard` act only inside a click,
key press or submit in that instance. Native windows and browser tabs follow
the same rule: a browser's instances lease on the daemon that runs them.

| Manifest | Message |
| --- | --- |
| `[ui.side]` with `slot = "sidebar.panel"` | `slot "sidebar.panel" is not a pane's: a window entry mounts it with tern.ui.mount` |
| `[[blocks]]` with `ui = "x"` and no `[ui.x]` | `block "b" names no UI entry "x"` |
| `capabilities = ["shell"]` | `unknown capability "shell"` |
| An entry with modules and messages over 1 MiB | `ui.main: its entry, modules and messages are over the 1048576-byte UI source limit (comments count)` |
| `[ui.main]` with 33 `modules` | `ui.main: more than 32 modules` |
| Top-level and entry `styles` over 256 KiB together | `styles are larger than 256 KiB` |

A window that receives an entry it cannot run fails only that plugin, with
the reason in `tern plugin list`, and keeps every other plugin's blocks.

### `styles`

CSS files, each a relative path inside the package (same rule as the
entries, any extension). They are read in order, joined with a newline
between files, and installed as one global sheet `plugin:local:<id>:styles`
in every window that allows the plugin, before its window entry runs and
whether or not it has one. See [Chrome and Styling](/notes/tern/guides/chrome/).

| Manifest | Message |
| --- | --- |
| `styles = ["../x.css"]` | `style "../x.css" must be a relative path inside the plugin` |
| A file cannot be read | `cannot read style k8s.css: <io error>` |
| The joined text exceeds 256 KiB | `styles are larger than 256 KiB` |

CSS parse errors are not manifest errors: the sheet installs and the window
logs `plugin style sheet has errors`.

### `syntaxes`

Syntax highlighting grammars in the
[Sublime syntax](https://www.sublimetext.com/docs/syntax.html) format, each
a relative path inside the package (same rule as the entries, any
extension): a `.sublime-syntax` file, or a folder whose `*.sublime-syntax`
files load in file-name order. A plugin that ships grammars needs no entry.
Tern highlights code, diffs and Markdown code blocks with them while the
settings allow the plugin, and reloads them as they change. Plugins load in
id order, each one's grammars in manifest order, and a later grammar wins a
name or extension an earlier one or a built-in one has; the user's own
syntaxes folder comes after every plugin. See
[Custom Syntax Highlighting](/notes/tern/guides/syntaxes/#shipping-syntaxes-in-a-plugin).

| Manifest | Message |
| --- | --- |
| `syntaxes = ["../x.sublime-syntax"]` | `syntax "../x.sublime-syntax" must be a relative path inside the plugin` |
| The file or folder does not exist | `missing syntax syntaxes/zed.sublime-syntax` |

A grammar that does not load (invalid YAML, a regex that does not compile)
is not a manifest error: it is skipped and named in Tern's log, and the
plugin's other grammars still load.

### Localization

Translation files are named `<locale>.toml` or `<locale>.json` (for example,
`ja.toml` or `fr-CA.json`). The VM loads them into
[           ](/notes/tern/reference/api-shared/#localization). `locales` is relative to the
package root and defaults to `locales/` when it exists. `default_locale`
is a language tag, used as a fallback for messages in `tern.i18n`.

Put localized metadata directly in `plugin.toml`:

```toml
locales = "translations"
default_locale = "en"

[l10n.ja]
name = "クラスター"
description = "クラスターの管理"

[l10n.ja.blocks.pods]
title = "ポッド"
```

Or place it in the translation files under `manifest.name`,
`manifest.description`, and `manifest.blocks.<id>.title`. `plugin.toml`
wins if both sources specify the same field and language tag. Missing
metadata fields fall back independently through the active locale and its
parents, then English, then the base `name`, `description` or `title`. The
catalog includes these translations, so replicas do not need the plugin's
files or a Lua VM to look them up.

## `[[blocks]]`

Each table declares one block type, kind `<plugin>.<id>`. The host entry
must define it with
[                   ](/notes/tern/reference/api-host/#ternblockdefine); the declaration is what
the palette, "Open with" menus and route decisions see on every replica.

| Key | Type | Required | Default | Rule and meaning |
| --- | --- | --- | --- | --- |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`, unique among this plugin's blocks |
| `title` | string | yes | | Palette row "New *title* block", "Open with *title*", and the pane title until the block's `title` handler returns one |
| `icon` | string | no | The plugin's icon | An icon name as for the top-level `icon` (the package's own first); unknown becomes `puzzle` (not the plugin's icon) |
| `files` | array of strings | no | `[]` | File-name globs; a matching file offers "Open With › *title*" |
| `palette` | boolean | no | `true` | Whether the palette offers "New *title* block" |
| `fullscreen` | boolean | no | `false` | Whether the block has its tab to itself |
| `ui` | string | no | `"main"` in a package with UI entries | The [`[ui.<name>]`](#uiname) entry its panes mount; must name one |

`files` globs are matched against the file's name only (not its directory),
ignoring ASCII case: `*.yaml` matches `Deploy.YAML`. "Open with *title*"
starts the block beside the focused pane, in the file's folder, with the
file's path as its only argument. The menu lists only block types of Ready
plugins on the host the current session runs on.

A `fullscreen` block is the only block of its tab. It opens in a tab of its
own wherever it is asked to open, and it never splits, floats, parks or
moves in with other blocks: a split, a picture in picture or a block opened
beside or over it gets a tab of its own instead. Its tab is a tab like any
other (named, reordered, moved to another session, closed).

| Manifest | Message |
| --- | --- |
| `[[blocks]]` without `host` or `ui` | `blocks need a host or ui entry` |
| `id = "Pods"` | `invalid block id "Pods"` |
| Two tables with the same `id` | `duplicate block id "pods"` |
| Missing `title` | ``missing field `title` `` |
| Unknown key | ``unknown field `shape`, expected one of `id`, `title`, `icon`, `files`, `palette`, `fullscreen` `` |

The plugin's entry must agree with the declarations; these fail the plugin
(status Failed) rather than the package:

| Entry | Error |
| --- | --- |
| `tern.block.define("x", …)` for an undeclared id | `tern.block.define: block "x" is not declared in plugin.toml` (raised in the entry) |
| A declared id never defined | `block x is declared in plugin.toml but not defined with tern.block.define` |

## `[[lenses]]`

Each table declares one command lens, id `plugin.<plugin>.<id>`, and the
globs over command lines it claims. The host entry must define it with
[                  ](/notes/tern/reference/api-host/#ternlensdefine).

| Key | Type | Required | Default | Rule and meaning |
| --- | --- | --- | --- | --- |
| `id` | string | yes | | `^[a-z][a-z0-9-]{0,31}$`, unique among this plugin's lenses |
| `match` | array of strings | yes | | At least one glob over `program args…` |

### Match patterns

A command the shell reports (OSC 133) is first read as a simple command:

- leading `VAR=value` assignments are skipped;
- wrapper programs are skipped with their options: `sudo`, `doas`, `exec`,
  `time`, `nice`, `nohup`, `env`, `command`, `builtin`, `caffeinate`, `npx`,
  `bunx`, `pnpx`, `uvx`, `pipx`;
- the program loses its directories (`/usr/bin/git` is `git`);
- quotes and escapes are removed and redirections dropped;
- a line whose output isn't one program's is never claimed: pipelines,
  lists (`;`, `&&`, `||`), stdout redirections, subshells, heredocs, and
  command substitution in the program word.

The program and its arguments are joined with single spaces, and each
pattern must match that whole text. `*` matches any run of characters
(including none), `?` exactly one, and every other character itself.
Matching is case-sensitive.

| Pattern | Command line | Claimed |
| --- | --- | --- |
| `kubectl get *` | `kubectl get pods` | yes |
| `kubectl get *` | `FOO=1 sudo kubectl get pods -A` | yes |
| `kubectl get *` | `kubectl get` | no (the space must be there) |
| `kubectl get *` | `kubectl get pods \| grep x` | no (pipeline) |
| `kubectl get *` | `Kubectl get pods` | no (case) |
| `kubectl *` | `kubectl logs x` | yes |

A pattern that names a shell alias doesn't see through it: the line is
matched as the shell reported it. List alias forms as extra patterns
(`"k get *"`).

### Claim order

When several lenses match, the first Ready plugin by id wins, and within it
the first lens in manifest order whose patterns match. Disabled and Failed
plugins claim nothing. A plugin's claim takes precedence over Tern's
built-in lenses. Order lenses from most to least specific.

| Manifest | Message |
| --- | --- |
| `[[lenses]]` without `host` | `lenses need a host entry` |
| `id = "Get"` | `invalid lens id "Get"` |
| Two tables with the same `id` | `duplicate lens id "get"` |
| `match = []` | `lens "get" needs at least one match pattern` |
| Missing `match` | ``missing field `match` `` |

| Entry | Error |
| --- | --- |
| `tern.lens.define("x", …)` for an undeclared id | `tern.lens.define: lens "x" is not declared in plugin.toml` (raised in the entry) |
| A declared id never defined | `lens x is declared in plugin.toml but not defined with tern.lens.define` |

## TOML and type errors

Syntax and type errors carry the TOML parser's message without a location:

| Manifest | Message |
| --- | --- |
| `name =` (no value) | `string values must be quoted, expected literal string` |
| A line `not toml =` | ``key with no value, expected `=` `` |
| `id = 5` | ``invalid type: integer `5`, expected a string`` |
| `palette = "no"` | `invalid type: string "no", expected a boolean` |
| `version` missing | ``missing field `version` `` |
| `color = "red"` | ``unknown field `color`, expected one of `schema`, `id`, `name`, `version`, `description`, `icon`, `icons`, `host`, `window`, `styles`, `blocks`, `lenses`, `locales`, `default_locale`, `l10n` `` |

## File and folder rules

| Rule | Message |
| --- | --- |
| `plugin.toml` larger than 64 KiB | `plugin.toml is larger than 64 KiB` |
| A directory without `plugin.toml` | `no plugin.toml` |
| `plugin.toml` unreadable (permissions, not UTF-8) | `cannot read plugin.toml: <io error>` |
| More than 64 valid packages | `too many plugins` for each package past the 64th by id |

`<name>.path` files in the plugins folder link a package kept elsewhere; their
own messages (`cannot read link: …`, `link target "x" is not an absolute
path`, `link target /x is not a directory`) are listed in
[Errors](/notes/tern/reference/errors/#plugins-folder-problems).

## Related pages

- [Packages and Manifests](/notes/tern/concepts/packages/) for layout, folders and
  settings.
- [Limits](/notes/tern/reference/limits/) for every size and count.
- [Command Line](/notes/tern/reference/cli/) for installing and linking packages.
