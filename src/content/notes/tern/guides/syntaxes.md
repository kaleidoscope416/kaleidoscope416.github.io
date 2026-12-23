---
title: "Custom Syntax Highlighting"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Tern highlights code in file blocks, diffs and Markdown code blocks with
[Sublime syntaxes](https://www.sublimetext.com/docs/syntax.html). Add your own
to teach it a language, or to replace a built-in one.

```yaml
%YAML 1.2
---
name: Zed
file_extensions: [zed]
scope: source.zed

contexts:
  main:
    - match: '//.*'
      scope: comment.line.double-slash.zed
    - match: '\b(?:widget|gadget)\b'
      scope: keyword.control.zed
    - match: '"'
      push: string

  string:
    - meta_scope: string.quoted.double.zed
    - match: '\\.'
      scope: constant.character.escape.zed
    - match: '"'
      pop: true
```

Save this as `zed.sublime-syntax` in Tern's syntaxes folder, and `.zed`
files, `zed` code blocks and diffs of `.zed` files are highlighted. **Open
syntaxes folder** in the command palette opens the folder in Files, making it
first if it is missing; Settings › Advanced › Syntaxes folder shows its path
(`<config>/syntaxes`, or Tern › Syntaxes in the Files app on iPhone, iPad and
Android). In a Markdown file, **Add a language…** at the end of a code
block's language menu opens this guide.

- A syntax lists the `file_extensions` it highlights; its `name` is what a
  code block's language names (`zed`, case-insensitive).
- An extension may have a dot in it: one that lists `blade.php` highlights
  `view.blade.php`, while other `.php` files stay PHP. The longest extension a
  syntax lists wins.
- One that lists an extension or takes a name a built-in syntax has replaces
  it: a `Rust` syntax in the folder highlights Rust.
- Tern colors the scopes by their prefix, as the built-in syntaxes' are:
  `comment`, `string`, `constant.numeric`, `constant.language`,
  `constant.character.escape`, `keyword`, `storage.type`, `entity.name.function`,
  `entity.name.type`, `support.type`, `variable`, `punctuation`, `markup.heading`,
  `markup.inserted` and `markup.deleted` each have a color in the theme. A scope
  none of these start has no color.
- A file that does not load (invalid YAML, a regex that does not compile) is
  skipped and named in Tern's log (Settings › Advanced › Open logs); the
  others still load.
- Changes apply as you save, without a restart: adding, editing or removing
  a syntax re-highlights the open files, diffs and code blocks about half a
  second after the folder settles. Saving a file whose grammars did not
  change re-highlights nothing. With syntaxes in the folder the first
  highlight after Tern starts waits about 0.2 s longer.

## Shipping syntaxes in a plugin

A [plugin](/notes/tern/concepts/packages/) can carry grammars for whoever installs
it. List them under `syntaxes` in its `plugin.toml`: each a path inside the
package, either a `.sublime-syntax` file or a folder whose `*.sublime-syntax`
files all load (in file-name order). A plugin that only ships grammars needs
no Luau entry:

```toml
schema = 1
id = "zed-syntax"
name = "Zed Syntax"
version = "0.1.0"
syntaxes = ["syntaxes/zed.sublime-syntax"]
```

- The grammars load while the plugin is on: turning it off in Settings ›
  Plugins takes them away, and turning it on brings them back.
- Editing a plugin's grammar applies as you save, as edits to its other
  files do (a plugin linked with `tern plugin link` too).
- When grammars claim the same name or extension, the user's syntaxes folder
  wins over every plugin, and among plugins the one whose id sorts last wins;
  both win over the built-in syntaxes.
- A path that leaves the package (`..`, an absolute path) or does not exist
  is a problem with the plugin, as a missing style is
  ([Manifest Reference](/notes/tern/reference/manifest/#syntaxes)).

The SDK's [`zed-syntax`](https://github.com/stencil-hq/tern/tree/main/sdk/plugins/examples/zed-syntax)
example is such a plugin, with the grammar above.
