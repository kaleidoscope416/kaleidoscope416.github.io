---
title: "自定义语法高亮"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/syntaxes"
published: true
---

Tern 用 [Sublime 语法](https://www.sublimetext.com/docs/syntax.html)为文件块、diff 和 Markdown 代码块中的代码着色。你可以添加自己的语法来教它一门语言，或替换某个内置语法。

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

把它保存为 Tern 语法文件夹里的 `zed.sublime-syntax`，于是 `.zed` 文件、`zed` 代码块以及 `.zed` 文件的 diff 都会被高亮。命令面板中的**打开语法文件夹**会在 Files 里打开该文件夹，缺失时先创建它；Settings › Advanced › Syntaxes folder 显示它的路径（`<config>/syntaxes`，或在 iPhone、iPad 和 Android 的 Files 应用里为 Tern › Syntaxes）。在 Markdown 文件中，代码块语言菜单末尾的**添加语言…**会打开本指南。

- 语法列出它要高亮的 `file_extensions`；它的 `name` 就是代码块的语言名（`zed`，不区分大小写）。
- 扩展名里可以带点：列出了 `blade.php` 的语法会高亮 `view.blade.php`，而其他 `.php` 文件仍是 PHP。语法所列最长的扩展名胜出。
- 列出某个扩展名、或占用某个内置语法名字的语法会替换它：文件夹里的 `Rust` 语法高亮 Rust。
- Tern 按 scope 的前缀着色，与内置语法一样：`comment`、`string`、`constant.numeric`、`constant.language`、`constant.character.escape`、`keyword`、`storage.type`、`entity.name.function`、`entity.name.type`、`support.type`、`variable`、`punctuation`、`markup.heading`、`markup.inserted` 和 `markup.deleted` 在主题里各有一种颜色。不属于这些前缀的 scope 没有颜色。
- 加载不了的文件（无效 YAML、无法编译的正则）会被跳过并记录到 Tern 的日志里（Settings › Advanced › Open logs）；其余的照常加载。
- 改动在保存时即生效，无需重启：增、改、删一个语法会在文件夹安定下来后大约半秒内重新高亮打开的文件、diff 和代码块。保存一个语法未变的文件不会触发重新高亮。语法文件夹里有语法时，Tern 启动后的第一次高亮会多等约 0.2 秒。

## 在插件中发布语法

[插件](/notes/tern/concepts/packages/)可以为安装它的人携带语法。在它的 `plugin.toml` 中列在 `syntaxes` 下：每项是包内的一个路径，可以是一个 `.sublime-syntax` 文件，也可以是一个文件夹，其 `*.sublime-syntax` 文件全部加载（按文件名顺序）。只发布语法的插件不需要 Luau 入口：

```toml
schema = 1
id = "zed-syntax"
name = "Zed Syntax"
version = "0.1.0"
syntaxes = ["syntaxes/zed.sublime-syntax"]
```

- 语法在插件开着时加载：在 Settings › Plugins 里关掉它会拿走它们，再打开则带回来。
- 编辑插件的语法在保存时即生效，与编辑它的其他文件一样（用 `tern plugin link` 链接的插件也是）。
- 当多个语法争用同一个名字或扩展名时，用户的语法文件夹胜过所有插件，插件之间则是 id 排序靠后的胜出；两者都胜过内置语法。
- 越出包的路径（`..`、绝对路径）或不存在的路径是插件自身的问题，正如缺失的样式那样（[清单参考](/notes/tern/reference/manifest/#syntaxes)）。

SDK 的 [`zed-syntax`](https://github.com/stencil-hq/tern/tree/main/sdk/plugins/examples/zed-syntax) 示例就是这样一个插件，带着上面的语法。
