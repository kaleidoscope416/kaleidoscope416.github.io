---
title: "键位绑定"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/keybindings'
published: true
---

在 `omp` 会话中运行 `/hotkeys` 可查看内置快捷键参考。应用动作的行会反映从磁盘加载的重新映射；导航/编辑示例使用固定组合键。这不是扩展注册快捷键的清单。

基础编辑器、输入和选择器动作使用 `tui.editor.*`、`tui.input.*` 和 `tui.select.*`；应用动作使用 `app.*`。定义位于 `packages/coding-agent/src/config/keybindings/tui-keybindings.ts` 和 `packages/coding-agent/src/config/keybindings/app-keybindings.ts`；加载 `keybindings.yml` 并匹配按键的键位映射是 `packages/coding-agent/src/config/keybindings/keybindings.ts`。

`tui.select.*` 动作（`up`、`down`、`pageUp`、`pageDown`、`confirm`、`cancel`）驱动所有列表：选择器、菜单、设置页面、对话框和设置向导。编辑器与换行绑定适用于文本字段，包括提示符。`tui.editor.redo` 仅在 Vim 模式关闭时适用于提示符。`tui.input.submit` 提交单一用途输入（重命名、标签、表单字段）。列表中的 Home/End、Space、Tab 和 ←/→，以及字段中作为换行的 Alt+Enter 保持固定。按键提示和按钮工具提示会显示你绑定的按键。

## 自定义键位绑定

用户重新映射位于 `~/.omp/agent/keybindings.yml`。该文件是一个 YAML 映射，其键是键位绑定动作 ID，值是一个组合键字符串或组合键字符串数组。它不从 `~/.omp/agent/config.yml` 读取，也不存在嵌套的 `keybindings` 对象。

使用命名 profile 时，先加载默认 profile 的 agent 目录中的绑定，然后活动 profile 的 `keybindings.yml` 会逐动作覆盖它们。在该 profile 启动期间，继承的文件是只读的。

```yaml
app.model.cycleForward: Ctrl+P
app.model.selectTemporary: Alt+P
app.plan.toggle: Alt+Shift+P
```

组合键名称不区分大小写，并使用与 UI 中显示的相同记法，例如 `Ctrl+P`、`Alt+Shift+P`、`Shift+Enter` 和 `Ctrl+Backspace`。修饰键顺序无关紧要（`Shift+Ctrl+P` 等同于 `Ctrl+Shift+P`），`Esc`/`Return` 表示 `Escape`/`Enter`，按住 Shift 输入的符号写成符号本身：`?` 和 `Shift+?` 是同一个键。

如果你的终端将 `Ctrl+Shift+Z` 报告为独立的组合键，可以设置 `tui.editor.redo: ctrl+shift+z`。

将动作设置为空数组即可禁用它：

```yaml
app.history.search: []
```

## 常见动作 ID

| 动作 ID                    | 默认值                                                               | 含义                                                                                                                                                |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app.model.cycleForward`     | `Ctrl+P`                                                              | 向前循环切换角色模型                                                                                                                              |
| `app.model.cycleBackward`    | `Shift+Ctrl+P`                                                        | 向后循环切换角色模型                                                                                                                             |
| `app.model.selectTemporary`  | `Alt+P`                                                               | 临时为本次会话挑选模型                                                                                                              |
| `app.model.select`           | `Alt+M`                                                               | 打开模型选择器并设置角色                                                                                                                  |
| `app.plan.toggle`            | `Alt+Shift+P`                                                         | 切换计划模式                                                                                                                                       |
| `app.history.search`         | `Ctrl+R`                                                              | 搜索提示符历史                                                                                                                                  |
| `tui.editor.redo`            | `Ctrl+^`, `Ctrl+Shift+6`                                               | 在 Vim 模式关闭时重做对提示符的编辑                                                                                                          |
| `app.tools.expand`           | `Ctrl+O`                                                              | 切换工具输出展开状态                                                                                                                           |
| `app.tools.toggleVisibility` | `Ctrl+Shift+O`                                                        | 循环切换工具活动显示：详细、简洁、隐藏（`display.toolActivity`）                                                                                |
| `app.links.hint`             | `Alt+O`                                                               | 为屏幕上的每个[扩展链接](/notes/omp/extensions/#extension-link-schemes)标记提示；输入标记以选择它，`Esc` 取消；再次按下或按 `Page Up` 可浏览全部      |
| `app.ask.hide`               | `Alt+H`                                                               | 将待处理的 `ask` 问题隐藏为一行（Tern 中的 Hide 按钮）；同一按键、`Enter` 或 Show 可将其恢复                                     |
| `app.ask.note`               | `N`, `Alt+N`                                                          | 为高亮的 `ask` 选项添加或编辑备注；下拉菜单使用第一个不输入文本的按键，因为字母会跳转到选项                 |
| `app.approval.approve`       | `Ctrl+Enter`, `Ctrl+Q`                                                | 直接批准待处理的工具调用（Tern 中的 Approve 按钮）；`Esc` 拒绝，`Enter` 采用用方向键高亮选择的 Approve/Deny 选项 |
| `app.thinking.toggle`        | `Ctrl+T`                                                              | 切换思考块可见性                                                                                                                       |
| `app.thinking.cycle`         | `Shift+Tab`                                                           | 循环切换思考级别                                                                                                                                   |
| `app.editor.external`        | `Ctrl+G`                                                              | 在 `$VISUAL` / `$EDITOR` 中编辑草稿                                                                                                                |
| `app.local.open`             | `Alt+G`                                                               | 选择一个会话的 `local://` 文件并在 `$VISUAL` / `$EDITOR` 中编辑它（同 `/local`）                                                                 |
| `app.message.followUp`       | `Ctrl+Q`, `Ctrl+Enter`                                                | 将跟进消息加入队列                                                                                                                              |
| `app.message.dequeue`        | `Alt+Up`, `Shift+Up`                                                  | 将已排队的消息出队并送回编辑器                                                                                                          |
| `app.btw.inject`             | `Alt+I`                                                               | 将 `/btw` 回答的引导提示发送到主会话（需要 `btw.inject`）                                                                        |
| `app.retry`                  | `F5`, `Alt+R`                                                         | 重试上一次失败的助手轮次                                                                                                                   |
| `app.display.reset`          | `Alt+L`                                                               | 重置终端显示                                                                                                                                 |
| `app.clipboard.copyLine`     | `Alt+Shift+L`                                                         | 复制当前行                                                                                                                                  |
| `app.clipboard.copyPrompt`   | `Alt+Shift+C`                                                         | 复制整个提示符                                                                                                                              |
| `app.transcript.pageUp`      | `PageUp`                                                              | 将全屏对话记录向上滚动一页（`tui.screen: fullscreen`；内联时该键交给编辑器）                                               |
| `app.transcript.pageDown`    | `PageDown`                                                            | 将全屏对话记录向下滚动一页；到达末尾后再次跟随新输出                                                                   |
| `app.transcript.top`         | `Ctrl+Home`                                                           | 将全屏对话记录滚动到开头                                                                                                          |
| `app.transcript.bottom`      | `Ctrl+End`                                                            | 将全屏对话记录滚动到末尾并跟随新输出                                                                                      |
| `app.transcript.lineUp` / `lineDown` | `Ctrl+Shift+Up` / `Ctrl+Shift+Down`, `Ctrl+Up` / `Ctrl+Down` | 将全屏对话记录滚动一行，类似终端自身的 scrollback 按键（它们无法触及备用屏幕）。内联时，这些键交给编辑器。 |
| `app.transcript.halfPageUp` / `halfPageDown` | 未绑定 | 滚动全屏对话记录窗口的一半。 |
| `app.transcript.previousPrompt` / `nextPrompt` | `Alt+PageUp` / `Alt+PageDown` | 转到上一条或下一条用户提示。 |
| `app.transcript.search` | `Alt+/` | 查找文本而不替换草稿。Enter / Shift+Enter 在结果间步进；Escape 取消并返回原位置；Ctrl+Enter 在匹配处关闭。 |
| `app.transcript.selectLeft` / `selectRight` / `selectUp` / `selectDown` / `selectLineStart` / `selectLineEnd` / `clearSelection` | 未绑定 | 调整或清除活动的对话记录选择，无需使用鼠标。请显式绑定这些动作，以避免占用 composer 的选择和出队按键。 |
| `app.transcript.copySelection` | `Alt+C`, `Ctrl+Shift+C`, `Super+C` | 复制选中的对话记录文本，包括在自动复制被禁用时。 |
| `app.clipboard.pasteTextRaw` | `Ctrl+Shift+V`, `Alt+Shift+V`                                         | 粘贴剪贴板文本但不折叠它                                                                                                             |
| `app.clipboard.pasteImage`   | Linux: `Ctrl+V`; macOS: `Ctrl+V`, `Cmd+V`; Windows: `Ctrl+V`, `Alt+V` | 从剪贴板粘贴（优先图像，回退文本）                                                                                              |
| `app.stt.pushToTalk`         | `Space`                                                               | 按住录音，松开转写。重新映射此动作或将其设为 `[]`，可在不禁用语音转文本的情况下禁用按键通话（push-to-talk）。                |
| `app.stt.toggle`             | 未绑定                                                               | 每次按下开始或停止语音转文本录音；与按键通话独立。                                                                   |
| `app.live.toggle`            | `Ctrl+L`                                                              | 开始或停止实时语音模式（同 `/live`）                                                                                                        |
| `app.agents.hub`             | `Alt+A`                                                               | [打开 Agent Hub](/notes/omp/agent-hub/)                                                                                                                   |
| `app.session.delete`         | `Backspace`, `Delete`                                                 | 在恢复选择器中请求删除所选会话；同时会向后删除的按键则改为编辑已输入的搜索查询                           |
| `app.session.pin`            | `Alt+K`                                                               | 在恢复选择器中固定所选会话；固定会话保持在顶部，包括在搜索结果中                                                |
| `app.session.unpin`          | `Alt+Shift+K`                                                         | 在恢复选择器中取消固定所选会话                                                                                                        |
| `app.session.family`         | `Alt+E`                                                               | 在恢复选择器中显示或隐藏所选会话的回滚、编辑和重试如何分叉：在 Tern 中是列表上方弹出框中的图，在其他地方则在列表中展开 |
| `app.tree.previousBranch`    | 未绑定                                                               | 在 `/tree` 中跳到上一个可见分支（[详情](/notes/omp/tree/)）                                                                                  |
| `app.tree.nextBranch`        | 未绑定                                                               | 在 `/tree` 中跳到下一个可见分支（[详情](/notes/omp/tree/)）                                                                                      |
| `app.tree.graph`             | `Alt+B`                                                               | 在 `/tree` 的 Branches 图和条目列表之间切换（[详情](/notes/omp/tree/)）                                                                      |

要在保留单独的开关绑定以使用语音转文本的同时禁用按键通话：

```yaml
app.stt.pushToTalk: []
app.stt.toggle: Ctrl+Shift+S
```

启用语音转文本时，不可打印按键和分配给 `app.stt.pushToTalk` 的组合键会被保留：轻按会被吞掉，而不会执行其正常的编辑或应用动作。普通可打印键的轻按仍会正常输入。初始轻按产生的文本辅助转换会被保留；只有在识别到长按时，未变的字面重复文本才会被移除。每个配置的备选按键相互独立；在备选按键之间交替不会将它们合并为一次长按。长按检测需要终端提供按键自动重复。

### 在 Tern 中点击听写

启用 `stt.enabled` 后，原生 composer 会在 Send 旁显示一个麦克风。点击它即可在不按住按键的情况下开始录音。语音模型加载时，按钮显示 **Starting…**；再次点击可取消。一旦变为 **Recording · Stop**，点击即可停止，然后等待 **Transcribing…** 完成。

通过此按钮开始的听写会留在草稿中，与 `stt.submitTrigger` 无关。检查或编辑文本，然后按 Enter 或点击 Send。在听写录音或转写到草稿期间，Enter 和 Send 不起作用。

要进行实时英文转写，请在 `omp setup speech` 中选择 **Nemotron 0.6B (live streaming, English)**，或将 `modelRoles.dictation` 设置为 `local/nemotron-streaming-en-0.6b`。你说话时词语会出现在草稿中。首次录音会等待模型加载后再打开麦克风；当按钮显示 **Recording · Stop** 时开始说话。后续录音会复用已加载的模型。有关下载和语言详细信息，请参见[本地语音模型](/notes/omp/local-models/#speech-to-text)。

## 恢复已清空的提示符

按 `Ctrl+C` 清空未发送的 composer 草稿，然后按 `Up` 将其召回。较早的草稿和已提交的提示共享现有的 Up/Down 导航。召回的草稿仍可编辑，并且在你提交之前绝不会发送。

清空的草稿会在当前编辑器的有界历史（100 条）中保留空白、折叠的粘贴和图像附件。它们不会写入持久化的提示历史，也不会出现在 `Ctrl+R` 搜索中。关闭进程会丢弃这些已取消的草稿；单独的退出时保存行为仍适用于当前在 composer 中的文本。这不是按代理的暂存：历史跟随编辑器，包括 Agent Hub 改变焦点时。

现有的双击 `Ctrl+C` 退出行为保持不变。空清空不会添加历史条目。

要保护非空草稿免受误按 `Ctrl+C` 的影响，请将 **Clear Confirmation**（`input.confirmClear`）设置为 `double`（片刻内再次按下才清空）或 `confirm`（是/否对话框）。通过该门槛的清空不会触发双击 `Ctrl+C` 退出。同样，**Confirm Stopping a Turn**（`input.confirmInterrupt`）会让在正在运行的主代理轮次上按 `Esc` 时先询问再停止；工作行的停止控件仍会立即停止。

恢复功能默认开启。可在 `/settings` 的 Interaction > Input 下关闭 **Recall Cleared Drafts**，或设置 `composer.recallClearedDrafts: false`。这会在下一次清空时生效，无需重启；先前保留的草稿会留在历史中，直到被逐出或编辑器关闭。

在 Windows Terminal 上，`Ctrl+V` 可能在 `omp` 看到之前就被终端粘贴命令处理；当剪贴板图像粘贴看起来没有效果时，请使用 `Alt+V` 备选键。当剪贴板不包含图像时，`app.clipboard.pasteImage` 会改为粘贴剪贴板文本，因此仅投递此组合键的宿主（配置为转发 `Ctrl+V` 的 VS Code 集成终端、通过 `Win+V` 的 Windows 剪贴板历史）对两种载荷类型都有效。Windows Terminal 还会吞掉 `Ctrl+Enter`，因此 `app.message.followUp` 组合键也绑定了 `Ctrl+Q` —— 与 GitHub Copilot CLI 使用的相同组合键 —— 同一组合键还会提交 agent 仪表板的新代理描述和 hook 编辑器提示。如果你现有的 `keybindings.yml` 已将 `Ctrl+Q` 分配给另一个动作，则用户重新映射优先，跟进仍保留 `Ctrl+Enter`，除非你显式绑定 `app.message.followUp`。

实现 OSC 5522 增强粘贴的终端可以直接将剪贴板 MIME 数据发送给 `omp`；图像粘贴会作为 `[Image #N]` 附加，而 text/plain 粘贴事件保持正常粘贴行为。当 OSC 5522 不可用时，括号粘贴仍处理文本，并且当粘贴的单个图像文件路径可从 `omp` 宿主读取时，会将其作为图像加载。

加载 `keybindings.yml` 时会迁移较旧的未限定动作名称，但新文档和新配置应使用上述带命名空间的动作 ID。现有的 `keybindings.json` 文件仍会接受并迁移为 `keybindings.yml`；`keybindings.yaml` 也会被接受。

## Vim 编辑模式

默认关闭。在 `/settings`（Interaction → Input）中开启 **Vim Editing Mode**，或直接设置：

```yaml
tui.vimMode: true
```

每个提示符从 Insert 模式开始，或者在启用 **Vim Start Mode**（`tui.vimStartMode: normal`）时从 Normal 模式开始：在启动时、你每次发送消息后以及在对话框文本框中。`Escape` 切换到 Normal 模式；提示符边框会改变颜色以显示模式（bash/python 模式颜色优先）。软件光标在 Insert 模式下用下划线标出当前字符，在 Normal 模式下使用方块；行尾的 Insert 使用竖条，Visual 模式高亮选区。终端光标形状通过 DECSCUSR 在 Insert 中设为竖条，在 Normal/Visual 中设为方块，并在退出时恢复。这是 Vim 的一个有用子集，而非完整实现。

状态行还会显示模式、正在输入的命令以及多行 Visual 选区大小。**Vim Mode Indicator**（`tui.vimModeDisplay`）可选 `text`（默认）、`icon` 或 `none`（隐藏模式）。**Vim Show Command**（`tui.vimShowCommand`，默认开启）会像 Vim 的 `showcmd` 一样回显输入到一半的命令，因此 `15d` 会在最后一个 `d` 之前显示；即使模式被隐藏，它也会显示。关闭它即可隐藏。

对话框中的文本框使用相同的 Vim 模式：ask 表单的文本区域、单行文本字段、"Other" 答案和选项备注，以及 ask 工具的键入答案和扩展文本提示。在这些地方，`Escape` 首先离开 Insert 模式，只有第二次 `Escape` 才会关闭备注、将按键交回 composer 或取消提示。密码字段保持普通。终端光标形状跟随持有按键的文本框。在 ask 表单的选项行和 Submit 上，`j` 和 `k` 像方向键一样向下和向上移动，而在 Normal 模式的文本框中，它们会从最后一行或第一行离开。下拉菜单保留 `j` 和 `k` 用于字母快速输入；在那里请使用方向键。

| 模式        | 进入方式              | 离开方式                             |
| ----------- | ----------------------- | -------------------------------------- |
| Insert      | `i` `a` `I` `A` `o` `O` | `Escape`                               |
| Normal      | `Escape` 从 Insert    | 任意 Insert 模式按键                    |
| Visual      | `v`                     | `Escape`，或操作符（`y` `d` `c`） |
| Visual line | `V`                     | `Escape`，或操作符（`y` `d` `c`） |

### Normal 模式

| 按键                                | 含义                                                                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `h` `j` `k` `l`                     | 按字符和行移动（方向键也可以）。越过第一行后，`k`（和 `-`）从历史中加载上一条提示，越过最后一行后，`j`（和 `+`）加载下一条，与 zsh 的 vi 模式相同；在最晚的提示之后按 `j` 会恢复你的草稿，包括撤销历史。对召回提示的编辑会保留到你发送为止 |
| `gj` `gk`                           | 按屏幕行在换行后的行中移动，并保持屏幕列（`j`/`k` 按整行移动，与 Vim 相同）                                                                     |
| `0` `^` `$`                         | 行首 / 第一个非空白字符 / 行尾                                                                                                                                           |
| `-` `+` `_`                         | 上一行 / 下一行 / 当前行，落在其第一个非空白字符上；在操作符下按行操作（`d-`、`c+`、`2d_`）                                                                            |
| `w` `b` `e` `ge` / `W` `B` `E` `gE` | 按单词 / 空白分隔的 WORD 移动，像 Vim 一样跨行（空行算作一个单词）                                                                                  |
| `f` `F` `t` `T` + char              | 在该行查找 / 定位到该字符（`;` 重复，`,` 反向）                                                                                                                |
| `gg` `G`                            | 第一行、最后一行（落在其第一个非空白字符上）（`5gg` 和 `5G` 跳到第 5 行）                                                                                                     |
| `1`–`9` prefix                      | 重复移动或操作符，例如 `3w`、`5j`、`2dd`                                                                                                                               |
| `i` `a` `I` `A`                     | 在光标前 / 后、行首 / 行尾插入；计数会重复输入的文本（`3ix` 输入 `xxx`）                                                                        |
| `o` `O`                             | 在下方 / 上方打开一行并插入（`2ofoo` 打开两行）                                                                                                                          |
| `gi`                                | 在最后一次离开 Insert 模式的位置插入                                                                                                                                            |
| `x` `X`                             | 删除光标下 / 前的字符                                                                                                                                    |
| `D` `C` `Y`                         | `d$`、`c$` 和 `yy`（`2D` 删除到下一行行尾）                                                                                                                   |
| `s` `S`                             | 替换：`s` 等同于 `cl`（`3s` 更改三个字符），`S` 等同于 `cc`（`2S` 更改两行）                                                                                     |
| `r` + char                          | 替换光标下的字符（`3rx` 替换三个）                                                                                                                     |
| `R`                                 | 替换模式：输入的字符会覆盖，直到 Escape                                                                                                                             |
| `~`                                 | 切换光标下字符的大小写并右移（`3~` 切换三个）                                                                                                                             |
| `%`                                 | 跳到光标处或之后的匹配 `()` `[]` `{}` `"` `'`。引号停留在本行；括号可以跨行。带计数时，`50%` 跳到缓冲区的该百分比位置。 |
| `{` `}`                             | 上一段 / 下一段（以空行为界）                                                                                                                                   |
| `J` `gJ`                            | 合并行；`J` 去掉下一行的缩进（空行合并时不加空格），`gJ` 保留所有空白                                                           |
| `>>` `<<`                           | 缩进 / 反缩进两个空格（`3>>` 移动三行；`>}` 移动一个动作范围）。空行保持不变。                                                                      |
| `d` `y` `c` + motion                | 对动作范围进行操作，例如 `dw`、`d$`、`yb`、`cw`；从缩进开始的多行删除会变为按行操作，与 Vim 相同                                                     |
| `g~` `gu` `gU` + motion             | 对动作范围或文本对象切换 / 转换为小写 / 大写（`gUiw`）；双写（`gUU`、`guu`、`g~~`）作用于整行                                                                  |
| `dd` `yy` `cc`                      | 按行删除 / 复制 / 更改；`cc` 保留一个空行并完整存储旧行，因此 `p` 会将它们作为行放回                                                         |
| `d` `y` `c` + text object           | 对文本对象进行操作，例如 `diw`、`ca(`、`ci"`、`dap`                                                                                                                       |
| `p` `P` / `gp` `gP`                 | 在光标后 / 前放置；`gp` 和 `gP` 将光标留在放置文本之后                                                                                                              |
| `"x` prefix                         | 为下一次复制、删除或放置使用寄存器 `x`（参见[寄存器](#registers)）                                                                                                  |
| `u` `Ctrl+R`                        | 撤销 / 重做，支持计数（`3u`）；整个 Insert 会话或整个 `.` 算一步，光标返回更改开始的位置                                            |
| `/` `?`                             | 打开提示历史搜索，与 `Ctrl+R` 打开的是同一个                                                                                                                           |
| `:`                                 | 在空提示符上启动斜杠命令：在 Insert 模式输入 `/`，因此命令菜单会打开。有草稿时不起作用                                                      |
| `.`                                 | 重复上一次更改，包括其打开的 Insert 会话中输入的文本；计数会替换原来的计数（`3.`）                                                            |
| `gv`                                | 重新选择上一次 Visual 选区                                                                                                                                                |

### 文本对象

文本对象跟在操作符之后（`diw`）或扩展 Visual 选区（`viw`）。`i` 取内部，`a` 取周围；计数适用，例如 `d2aw`。

| 对象              | 覆盖范围                                                                 |
| ------------------- | ---------------------------------------------------------------------- |
| `iw` `aw`           | 单词；`aw` 还会取相邻空白                         |
| `iW` `aW`           | 空白分隔的 WORD                                              |
| `i"` `i'` `` i` ``  | 当前行引号内部（`a"` 也会取引号）      |
| `i(` `i[` `i{` `i<` | 最内层匹配对内部，可感知嵌套并跨行；光标周围没有匹配对时，取前方下一对，与 Vim 9.2 相同 |
| `a(` `a[` `a{` `a<` | 同一对但包含其分隔符（`b` 和 `B` 是 `(` 和 `{` 的别名） |
| `ip` `ap`           | 段落 —— 连续的非空（或空）行，按行操作            |

### Visual 模式

`v` 开始按字符选择，`V` 开始按行选择；动作移动自由端，`$` 会延伸到换行符。`y` 将选区复制到寄存器，因此 `p` 可以将其放回（仅在使用 `"+` 或 `tui.vimYankToClipboard` 时才会复制到系统剪贴板，参见[寄存器](#registers)），`d` 删除它，`c` 删除它并进入 Insert 模式。`x` 像 `d` 一样删除，`s` 像 `c` 一样更改，`r` + 字符替换每个字符，`u` / `U` / `~` 将其转为小写 / 大写 / 切换大小写，`J` / `gJ` 合并其行。`X`、`D`、`Y`、`C`、`S` 和 `R` 作用于选区触及的每一行，即使它是按字符选择的。`p` 和 `P` 用寄存器替换选区（`p` 随后将被替换的文本保留在寄存器中；`P` 保持寄存器不变）。`o` 跳到选区的另一端。`Escape` 取消。

### 寄存器

复制和删除会像 Vim 一样填充寄存器。不带名称的 `p` 放置最新的一个；`"x` 选择另一个：

| 寄存器  | 内容                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------- |
| `"a`–`"z` | 命名寄存器；`"A`–`"Z` 向其追加                                                                 |
| `"0`      | 最近一次未指定寄存器名称的复制                                                                |
| `"1`–`"9` | 整行或多行的删除，最新的在 `"1`                                                   |
| `"-`      | 最近一次行内删除                                                                             |
| `"_`      | 黑洞：删除内容不存储在任何地方                                                             |
| `"+` `"*` | 系统剪贴板：`"+y` 复制到其中，`"+p` 从中放置（以换行结尾的文本按整行放置） |

在 Insert 模式中剪切的文本（`Ctrl+K`、`Ctrl+W`）就是无名 `p` 放置的内容，直到 Vim 存储更新的内容；Vim 的复制和删除会留在 kill ring 中供 `Ctrl+Y` 使用。

与 Vim 相同，只有 `"+y` 和 `"*y` 会复制到系统剪贴板。开启 **Vim Yanks Copy to Clipboard**（`tui.vimYankToClipboard: true`）可使每次复制都复制到那里，与 Vim 的 `clipboard=unnamed` 相同。删除只能通过 `"+` / `"*` 到达剪贴板。

如果选区会切开诸如 `📷 #1` 或 `📄 #2` 的附件标记，它会带走整个标记，因此删除绝不会留下损坏的片段。

### Escape

`Escape` 与应用层中断共享，因此 Vim 模式仅在有事情要做时才会接管它：

- **Insert 模式** → 切换到 Normal 模式（打开的自动补全弹窗会先用第一个 Escape 将其关闭）。
- **Visual 模式**，或输入到一半的计数或操作符 → 取消并回到安静的 Normal 模式。
- **替换模式**（`R`）→ 切换到 Normal 模式，后退到最后一个被覆盖的字符上。
- **没有待处理内容的 Normal 模式** → 传递给应用行为：关闭自动补全、中止活动工作，或在编辑器为空时运行配置的双击 Escape 动作。空闲的主会话草稿会被保留；bash/python 和聚焦代理视图有各自的 Escape 行为。

Vim 按键绝不会遮蔽应用组合键：`Ctrl` 组合键、`Enter` 和 `Tab` 在所有模式下保持正常行为，因此 `Enter` 仍可从 Normal 模式提交。有两个例外：`Ctrl+R` 在 Normal 模式下是 Vim 的重做（Insert 模式下它仍是历史搜索），而无论终端使用哪种键盘协议，`Ctrl+[` 在 Vim 模式中都会执行 `Escape` 的行为。这类按键还会先取消输入到一半的命令（`d`、`r`、`f`），因此命令绝不会延续到下一个提示符。在 Normal 模式下，`Up`/`Down` 就是 `k`/`j`，包括历史步进；在 Insert 模式下，它们像未启用 Vim 模式时一样浏览历史。

不支持：标记（`m`、`'`、`` ` ``）、在草稿中搜索（`/` 和 `?` 会打开历史搜索）、`n` / `N`、`*` 和 `#`、宏（`q`、`@`）、`Ctrl+A` / `Ctrl+X`、行撤销（`U`）以及 Ex 命令（`:` 仅启动斜杠命令）。
