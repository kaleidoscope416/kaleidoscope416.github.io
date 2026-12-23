---
title: "样式表与图标"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/protocol/theme"
published: true
---

程序可以自带 CSS（`s`）和图标字形。两者都可选：没有它们时，Tern 以自己的主题绘制 surface。

Tern 在 `hello` 应答中以 `dark` 上报其外观，并在变化时发送 `{"ev":"theme","dark":bool}`。`t` 动词（曾经的程序调色板）被接受并忽略。

## 样式表

```text
ESC _ tsp;s;{"sf":"s1","name":"main","css":".ask label{display:flex;gap:8px}"} ESC \
```

`s`（特性 `styles`）安装或替换 surface `sf`（缺省时为活 surface）名为 `name`（1–64 个 `A–Z a–z 0–9 _ -`）的样式表；`css` 为 null、缺失或空时移除它。

- 一个 surface 的样式表按首次发送的顺序级联在 Tern 自己的之后；被替换的样式表保有其位置。
- 关闭后它们随 surface 保留，所以其回滚缓冲保持其外观，快照也回放它们。
- 一个 surface 最多持有 256 KiB 的 CSS，以其所有样式表之和计，新文本计入被替换者的位置。超限的 `s`、名字非法的、`css` 不是字符串的、或指向未知 surface 的都会被拒绝并报一条 `error` 事件，且什么都不变。
- **局限于 surface。** 每个选择器都相对该 surface：`.ask label` 只匹配其 `main`、`dock` 和 `layer` 区域之内，别处都不匹配。区域元素本身在外面，所以点名 `.sf-main` 的选择器什么也匹配不到。Tern 的界面元素、其他面板和其他 surface 都够不到。这个作用域不加特异性，所以你的规则会胜过同等特异性的 Tern 规则。
- **够不到的。** 带 `url()` 和 `position: fixed` 的声明被丢弃并上报；`@font-face` 被忽略，`@import` 被上报为不支持。样式表的 `@keyframes` 是它自己的；动画点名该样式表未定义的 keyframes 时，用 Tern 的。
- **错误。** 窗口跳过它无法解析的内容，或在其 CSS 每次变化时对一张样式表的问题丢弃并各上报一次，全部合在一条事件里：`{"ev":"error","sf","sheet":name,"msg":"<line>:<col>: …; <line>:<col>: …"}`。

一张给 `el` 节点表单排布、并把 Tern 的卡片改直角的样式表——它能到达它们，因为它们位于 surface 之内：

```css
.ask { display: flex; flex-direction: column; gap: 6px }
.ask label { display: flex; gap: 8px; align-items: center }
.ask .q { font-weight: 600; color: var(--sf-c-accent) }
.sf-card { border-radius: 4px }
```

```json
{"id":"n1","k":"card","p":{"tone":"pending","head":"Apply edits"},"c":[
 {"id":"n2","k":"el","p":{"tag":"form","class":"ask"},"c":[
  {"id":"n3","k":"el","p":{"tag":"div","class":"q","text":"Apply 3 edits to src/server.rs?"}},
  {"id":"n4","k":"el","p":{"tag":"label"},"c":[
   {"id":"n5","k":"el","p":{"tag":"input","type":"checkbox","checked":true}},
   {"id":"n6","k":"el","p":{"tag":"span","text":"Run tests after"}}]},
  {"id":"n7","k":"el","p":{"tag":"label"},"c":[
   {"id":"n8","k":"el","p":{"tag":"input","type":"checkbox"}},
   {"id":"n9","k":"el","p":{"tag":"span","text":"Commit when green"}}]}]}]}
```

<figure class="tn-figure">
<img class="tn-light" loading="lazy" decoding="async" src="../figures/protocol-theme-sheet.light.png" srcset="../figures/protocol-theme-sheet.light.png 2x" alt="A card with square corners holding an accent question and two checkbox rows, laid out by the program's sheet">
<img class="tn-dark" loading="lazy" decoding="async" src="../figures/protocol-theme-sheet.dark.png" srcset="../figures/protocol-theme-sheet.dark.png 2x" alt="A card with square corners holding an accent question and two checkbox rows, laid out by the program's sheet">
</figure>

可指向的钩子、级联和配方见[为视图设置样式](/notes/tern/styles/)；CSS 引擎支持什么见[支持的 CSS](/notes/tern/styles/css/)。插件不发送 `s`：它们的样式表来自 manifest 和 `tern.css`。

## 图标与字形

- **命名的图标。** 固定的图标槽（`icon` 节点、`item` 或 `seg` 的 `icon`、某个 `role` 为一张卡片挑的图标）取 Tern 图标集里的名字。名字列在 [Data](/notes/tern/elements/data/#icon-names)。
- **文本中的字形。** 行间文本里的图标是带 `icon` 记号的 span 中的 Nerd Font 码点（私有使用区），并保留任何颜色记号（`"statusLineModel icon"`）。Tern 以图标度量把 `icon` span 画在其等宽 Nerd Font 字形中，文本跟随时带自己的间隙，所以省去你在终端里会在一个字形之后放的那个填充空格。Tern 也会把任何其他一段私有使用区码点自己挪进 icon span，保留其 span 的样式：在没有 `icon` 记号的 span 中，以及不是 span 的文本中（编辑器的缓冲、`md` 散文）。不要发送 emoji 或图标替身的 Unicode 字符。
