---
title: "自定义主题"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/guides/themes"
published: true
---

Tern 使用 omp 的主题，你也可以用 CSS 写自己的主题。主题有暗色外观、亮色外观，或两者都有：omp 的 `dark-github` 和 `light-github` 是同一个主题 GitHub 的两种外观。Tern 为每种外观保留一个主题：窗口是暗色时用暗的那套外观，是亮色时用亮的那套（Settings › Appearance › Appearance；面板中的**切换外观**在两者之间切换）。先添加主题，然后用**更换主题…**（macOS 上为 ⌃⌘T，其他平台为 Ctrl+Shift+M）或在 Settings › Appearance › Theme 里选择它。两者每次都只列出一种外观的主题；它们的 Dark | Light 开关（选择器中按 ⇥）为另一种外观挑选主题。

```css
@import "dark-gruvbox";

:root {
	--tv-bg: #1d2021;
	--accent: #fe8019;
	--omp-mdHeading: #fabd2f;
}

[role='tab'][aria-selected='true'] {
	font-weight: 600;
}
```

把它保存为 `<config>/themes/campfire.css`，一个名为 Campfire 的主题就会出现在选择器的暗色主题之中：gruvbox 配更深的终端、橙色强调色、omp 聊天中的黄色标题，以及加粗的当前标签页。

## CSS 主题

一个 CSS 主题建立在另一个主题之上，把自己的规则盖在它上面。

- **基础。** 开头的 `@import "<look>";` 用 omp 对它的称呼指名它建立在哪套外观上：内置外观（`dark-gruvbox`、`light-github`）、omp 的某个外观，或另一个主题的文件名。不写时它建立在 omp 为其外观准备的默认外观上（暗色 `titanium`，亮色 `light`）。
- **亮或暗。** `:root` 规则里的 `color-scheme: light` 或 `color-scheme: dark` 使它成为那种外观；不写时随其基础，基础也没有时是暗色。`light-dark(<light>, <dark>)` 值取所显示外观的那一边。
- **每条规则都胜出。** 每条声明都算作 `!important`，且这个样式表排在 Tern 和所有插件的样式表之后，所以任何特异性级别的规则都能压过它们的。只有行内 `!important` 能压过它。
- **设置什么。** 把 Tern 绘制时用的变量设置在 `:root` 上：终端的 `--tv-bg`、`--tv-fg`、`--tv-cur` 和 `--ansi0` … `--ansi15`，界面的 `--bg-2`、`--accent`、`--t1` … `--t4`、`--ok`、`--bad` 和 `--warn`，高亮代码的 `--tk-*`，以及 omp 聊天的颜色 `--omp-<token>`。[CSS 变量](/notes/tern/styles/variables/)把它们全部列出。面板跟随 `--tv-bg`，发丝线和 chip 填充跟随 `--t1`。任何其他规则则重塑它选中的东西。
- **CSS 之外。** 选择器的色块，以及程序向终端索要颜色时（OSC 4、10、11 和 12）得到的颜色，来自主题在 `@media` 之外的裸 `:root` 规则：`--tv-bg`、`--tv-fg`、`--tv-cur`、`--tv-cur-ink`、`--accent` 和 `--ansi0` … `--ansi15`，可以是颜色、`light-dark()` 或指向另一个变量的 `var()`。Tern 按原样使用它们，不做它对 omp 主题所做的可读性调整。
- **链条。** 建立在另一个主题之上的 CSS 主题会得到两个样式表，基础的那个在前，并且可以使用基础的 `:root` 变量。

## 导入终端配色方案

Tern 可以导入为其他终端制作的配色方案。在 Settings › Appearance › Theme 中，把下面这些之一粘贴进**导入主题**并点击**导入**：

- [terminalcolors.com](https://terminalcolors.com) 的一个主题页面，例如 `https://terminalcolors.com/themes/tomorrow/night-eighties/`。
- Ghostty 主题或 Alacritty `.toml` 配色方案的 URL。GitHub 的文件页面也行：Tern 读原始文件。
- 这台电脑上这类文件的路径。

Tern 把该方案保存为主题，放进自己的 `themes` 文件夹，按页面或文件命名（`tomorrow-night-eighties.json`），并切换到它。方案里的背景、文本、光标和 16 个 ANSI 颜色为终端着色，Tern 再从它们推算出侧边栏、标签栏、强调色和 omp 的聊天颜色。再次导入同一个方案会替换该主题。与内置主题重名的会加上 `-imported`。

在 shell 里，`tern themes import SOURCE` 做同样的事，`--name NAME` 用来选主题的名字：

```sh
tern themes import https://terminalcolors.com/themes/tomorrow/night-eighties/
tern themes import ~/Downloads/nord.toml --name nord-alacritty
```

这个主题是一个 omp 主题（[见下](#omps-themes)），所以你可以编辑它的文件，或在它之上构建 CSS 主题：`@import "tomorrow-night-eighties";`。

## 主题住在哪里

| 文件夹 | 存放 | 何时读取 |
| --- | --- | --- |
| `<config>/themes/`，在 `settings.json` 旁边 | Tern 的 CSS 主题，`<name>.css`，以及 omp 主题，`<name>.json`（导入的方案） | 总是。 |
| Tern 应用存储里的 `Documents/Themes`，在 `Plugins` 旁边（iOS 上为 Files 应用的“我的 iPhone 或 iPad”› Tern › Themes） | Tern 的 CSS 和 omp 主题 | 在 iOS 和 Android 上，代替 `<config>/themes/`。 |
| omp 的 `themes/`：`~/.omp/agent/themes/`，具名 omp profile 则为 `~/.omp/profiles/<name>/agent/themes/` | omp 的主题，`<name>.json` | 这台机器上配置了 omp。 |

`<config>` 是 Tern 的配置目录（[目录](/notes/tern/concepts/packages/#directories)）；Settings › Advanced 显示这两个文件夹。Tern 不会创建自己的 `themes` 文件夹，所以在添加第一个主题之前先建好它。

连接到主机的手机或平板从它自己的文件夹读主题，而不是主机的。要用一个住在你电脑上的主题，把它的文件复制进 Files 应用的 `Themes` 文件夹，连同它所依赖的 CSS 主题一起。

- **名字。** 文件名去掉扩展名就是这个外观的名字，与 omp 一样。开头的 `dark-` 或 `light-` 只用来区分一个主题的两套外观：`dark-campfire.css` 和 `light-campfire.css` 是同一个主题 Campfire 的两种外观。Tern 显示名字时每个单词首字母大写（`tokyo-night` 读作 Tokyo Night）。以内置外观命名的文件（`titanium.css`、`dark-nord.json`）会被跳过，与 omp 相同。一个文件的主题，如果某个内置主题也拥有该文件外观的那套外观（内置 Paper 旁边一个亮色的 `paper.css`），就顶替该外观的位置。两个文件夹都有同名主题时，Tern 用自己的。
- **实时编辑。** Tern 监视两个文件夹。新建、更改或删除的文件大约一秒内就会出现，所以你可以在主题正在显示时编辑它。
- **坏文件。** `@import` 不是带引号的名字后跟 `;`，或指向不存在、或回指自身的主题的 CSS 主题，以及不是合法 JSON、某个节不是对象、或 `ansi` 列表不是恰好 16 项的 omp 主题，Tern 都会弃之不用。Tern 解析不了的 CSS 声明被丢弃，其余照常生效。[日志](/notes/tern/guides/debugging/#log-files)会说明原因，附上行与列。
- **选择。** 在 Tern 里选一个主题会把它保存进 `settings.json`（`"theme_dark": "nord"` 或 `theme_light`），那种外观就穿它为该外观准备的那套。你选过之前，Tern 跟随 omp 的 `config.yml` 里的 `theme.dark` 和 `theme.light` 设置，它们可以指向任一文件夹里的外观；另一种外观的一套外观代表该主题为这种外观准备的那套。Settings › Appearance › **跟随 omp** 会清掉你的选择，让 Tern 重新跟随 omp。
- **omp profile。** 以另一个 profile 运行 omp 的窗格（`omp --profile work`，或 `OMP_PROFILE=work omp`）用那个 profile 的 `theme.dark` 或 `theme.light` 为它的 omp 聊天着色，读自 `~/.omp/profiles/work/agent/config.yml` 和那个 profile 的 `themes/` 文件夹。窗口其余部分保持自己的主题，没有 profile 的窗格也一样。

## omp 的主题

omp 主题是 omp 格式的一个 JSON 对象，它每个部分对 Tern 都是可选的：

| 键 | 存放 |
| --- | --- |
| `vars` | 其他节可以引用的命名颜色。 |
| `colors` | omp 的颜色 token（`accent`、`success`、`muted`、`syntaxString`，…）。 |
| `export` | omp 的 HTML 导出颜色：`pageBg`、`cardBg`。 |
| `terminal` | 主题为其制作的终端：`background`、`foreground`、`chrome`、`widget`、`cursor` 和 16 色的 `ansi` 列表。 |
| `$schema` | Tern 忽略它；编辑器用它做补全。 |

omp 只加载 `colors` 里每个 token 都齐全的主题；Tern 读其中几个，其余自己推算。要在编辑器里对照 omp 的 schema 检查主题，加上 `"$schema": "https://raw.githubusercontent.com/can1357/oh-my-pi/main/packages/coding-agent/theme-schema.json"`。

### 颜色值

`vars`、`colors`、`export` 和 `terminal` 里的每个值是以下之一：

| 值 | 含义 |
| --- | --- |
| `"#rrggbb"` 或 `"#rgb"` | 那个颜色。alpha 数字（`#rrggbbaa`）被忽略。 |
| 一个 number，`0`–`255` | xterm 256 色表的那个条目。 |
| `"name"` 或 `"$name"` | 名为 `name` 的 var，或该名字的 `colors` token。至多 8 个名字的链会被跟随。 |
| `""` | 未设置：Tern 用它自己的颜色，与省略该键相同。 |

Tern 解析不了的值，比如拼错的名字，按未设置处理。

### Tern 读什么

| 键 | Tern 用它做什么 | 缺失时 |
| --- | --- | --- |
| `terminal.background` | 终端背景。背景暗的主题就是暗色主题。 | `export.pageBg`，然后 `colors.statusLineBg`，否则近黑色。 |
| `terminal.foreground` | 程序不着色的文本。 | `colors.text`，否则背景色相的一个中性色。 |
| `terminal.chrome` | 侧边栏、标签栏和标题栏。 | 比背景更深一档。 |
| `terminal.widget` | 抬升的行和按钮。 | 当 `export.cardBg` 的明度接近背景时用它，否则背景与文本的混合。 |
| `terminal.ansi` | ANSI 颜色 0–15，按序全部 16 个。 | Tern 从主题的其他颜色造出它们。 |
| `terminal.cursor` | 光标。 | 强调色。 |
| `colors.accent` | 选区、焦点、光标（没有 `terminal.cursor` 时）以及高亮的控件。 | `colors.borderAccent`，否则文本色。 |
| `colors.borderAccent`, `colors.border` | 强调渐变里的第二个颜色。 | 强调色。 |
| `colors.success`, `colors.error`, `colors.warning` | 完成、失败和警告标记；没有 `ansi` 列表时也是 ANSI 的绿、红和黄。 | 文本色。 |
| `colors.muted`, `colors.dim` | 次要与更淡的界面文本；`dim` 也是 ANSI 的亮黑。 | 文本与背景的混合。 |
| `colors` 里其他所有文本 token（`mdHeading`、`mdLink`、`mdCode`、`mdQuote`、`syntaxKeyword`、`toolDiffAdded`、`toolTitle`、`thinkingText`、`statusLineModel`，…） | omp 用它着色的东西，出现在 omp 的聊天和窗格中其他原生视图里：标题、链接、引用、高亮代码、diff、工具标题。在 Reader 和 Spine 聊天样式中，除非 Settings › Appearance › Markdown colors 是 Theme，标题、行内代码和列表圆点保持文本色。 | Tern 为那类文本自己的颜色。 |

其余以 `Bg` 结尾的 token（`userMessageBg`、`toolErrorBg`，…）被忽略：卡片和选区保持 Tern 自己的填充。

Tern 忽略一个 `ansi` 列表，除非全部 16 项都是它能解析的颜色。没有它时，它来建表：当色相合适时，红、绿、黄来自 `error`、`success` 和 `warning`，蓝、品红和青来自主题中最接近那些色相的颜色。亮色版本是普通版本的更亮形式。Tern 在 `vars` 和 `colors` 的所有颜色中找这些色相，`Bg` 结尾的 token 除外。同样的颜色也提供主题的橙色，它标记正在运行的工作。

程序也看得到主题：向终端索要颜色的程序（OSC 4、10、11 和 12）得到主题的 ANSI 颜色、背景、前景和光标。

### 可读性

Tern 会调整 omp 主题中在背景上难以辨认的颜色：

- 终端文本至少获得 4.5:1 的对比度。
- ANSI 颜色至少 3:1。暗色主题上的黑和亮色主题上的白保持原样，因为程序把它们当填充用。
- 强调色至少 3:1，次要界面文本在其所在的每个表面上至少 4.5:1。
- omp 聊天用到的 token 颜色在背景、代码块和弹出层上至少 4.5:1；注释、边框、分隔线、`muted` 和 `dim` 得到 3:1。

本来已够清楚的颜色保持你写它的样子。不够的会在它自己的色相里调亮或调暗，直到读得清，所以你文件里一个很暗的颜色在 Tern 里可能显得更亮。

## 一个完整的例子

一个自己的亮色主题，带完整的 ANSI 表，建立在 omp 的默认亮色主题之上：

```css
:root {
	color-scheme: light;
	--paper: #fbf8f1;
	--t1: #1f2328;

	--tv-bg: var(--paper);
	--tv-fg: var(--t1);
	--tv-cur: #2f5f9e;
	--tv-cur-ink: var(--paper);
	--accent: #2f5f9e;
	--ok: #4d7a35;
	--bad: #b0412e;
	--warn: #9a6a00;

	--ansi0: #1f2328;
	--ansi1: #b0412e;
	--ansi2: #4d7a35;
	--ansi3: #9a6a00;
	--ansi4: #2f5f9e;
	--ansi5: #8a3f8f;
	--ansi6: #1f7a7a;
	--ansi7: #d8d2c4;
	--ansi8: #6b6459;
	--ansi9: #c4513c;
	--ansi10: #5e9142;
	--ansi11: #b07d0a;
	--ansi12: #3d72b8;
	--ansi13: #a04ea6;
	--ansi14: #2a9090;
	--ansi15: var(--paper);

	--omp-mdHeading: #8a3f8f;
	--tk-keyword: #b0412e;
	--tk-string: #4d7a35;
}

#widgetbar {
	letter-spacing: 0.01em;
}
```

## 另见

- [CSS 变量](/notes/tern/styles/variables/)：主题能设置的每一个变量。
- [Chrome 与样式](/notes/tern/guides/chrome/)：从插件用 CSS 重新塑造 Tern 的窗口。
