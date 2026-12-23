---
title: "上下文文件"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/context-files'
published: true
---

上下文文件是 Markdown 指令文件，`omp` 会在会话开始前自动发现它们并注入代理的项目上下文。它们可用于记录仓库约定、架构说明、测试和审查期望，以及需要随用户账户或项目一起携带的指令。

无需再要求代理去读取 `AGENTS.md`、`CLAUDE.md` 或类似文件——相关文件在会话开始时就已经被发现、加载并放入上下文。

## 上下文文件与其他概念的关系

四个名称相似的事物有着不同的行为，请将它们区分清楚：

- **上下文文件**会作为纯 Markdown 读取，并在生成的项目指令中展示给代理（使用默认提示模板时位于 `<repo-rules>` 内）。它们是会话开头的指令和仓库工作的背景信息。
- **粘性规则**来自顶层的原生 `RULES.md`。它们会被转换为始终应用的规则，其完整正文会在每次请求时携带，因此即使可见对话不断增长，它也会保留在上下文中并持续生效。参见下文“粘性规则与普通上下文”。
- **发现提供方**是配置源适配器，知道每个工具将其文件保存在哪里。完整注册表包括 `native`、`omp-plugins`、`claude`、`agent-plugins`、`codex`、`agents`、`claude-plugins`、`opencode`、`agents-md`、`claude-md`、`custom-context`、`mcp-json`、`ssh-json`、`ssh-config`、`skillshare`、`omp-managed` 和 `builtin-defaults`。其中只有部分提供方贡献上下文文件（`native`、`claude`、`codex`、`opencode`、`agents`、`agents-md`、`claude-md`、`custom-context`）；其余提供方贡献其他能力，例如规则、MCP 服务器、技能、命令、钩子、工具或 SSH 主机。贡献上下文文件的同一个提供方也可能贡献 MCP 服务器、斜杠命令、技能、钩子、工具、提示和设置。
- **模型提供方**是推理后端，例如 `anthropic`、`openai`、`google`、`groq`、`ollama` 和 `openrouter`。它们与上下文文件无关，只是两类 id 共用同一个 `disabledProviders` 列表——参见下文“禁用发现提供方”和 [提供方](/notes/omp/providers/)。

编写 **技能**和**规则**文件（不同于粘性 `RULES.md`）的内容参见 [技能](/notes/omp/skills/)。使用 `SYSTEM.md` 自定义系统提示的内容参见 [系统提示自定义](/notes/omp/system-prompt-customization/)。

## 原生 `.omp` 文件

原生提供方是新项目推荐使用的格式。它会从你的用户代理目录以及项目内的 `.omp/` 目录中读取文件，并且拥有最高的发现优先级，因此在同一范围内，它的文件会胜过其他所有约定。

| 文件                                          | 范围   | 行为                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `~/.omp/agent/AGENTS.md`                      | 用户   | 用户级上下文，除非 `native` 提供方被禁用。主会话和顾问会收到它；任务子代理不会收到，包括它们重新发现额外工作区根目录时。参见 [按会话类型的输入](/notes/omp/system-prompt-customization/#inputs-by-session-type)。                                                                                                    |
| `<nearest-non-empty-ancestor>/.omp/AGENTS.md` | 项目   | 项目上下文，但前提是在从 cwd 向仓库根目录遍历时找到的**最近的非空 `.omp/` 目录**中存在 `AGENTS.md`。当最近的目录缺少此文件时，OMP 不会继续查找更远的 `.omp/` 目录。主会话和顾问会收到它；任务子代理不会继承它。                                                                                                    |
| `~/.omp/agent/RULES.md`                       | 用户   | 用户级粘性规则内容。它会作为始终应用的规则加载，而不是上下文文件。                                                                                                                                                                                                                                                      |
| `<nearest-non-empty-ancestor>/.omp/RULES.md`  | 项目   | 项目粘性内容，但前提是 `RULES.md` 存在于遍历所选的同一个最近的非空 `.omp/` 目录中。                                                                                                                                                                                                                                      |

有两个细节很重要：

- **最近的非空 `.omp/` 目录决定原生项目的发现结果。** 发现过程从当前工作目录开始，向仓库根目录逐级向上查找。一旦找到非空的 `.omp/` 目录，它就会停止；原生 `AGENTS.md` 和 `RULES.md` 都只从该目录读取。缺少某个文件不会让发现过程继续向上。
- **空目录和空文件不贡献任何内容。** 空的 `.omp/` 目录在向上遍历时会被跳过。在被选中的非空目录中，空的 `AGENTS.md` 或 `RULES.md` 不贡献任何内容。

`~/.omp/agent` 是当前活动原生代理目录的简写。`PI_CODING_AGENT_DIR` 会将其重定位。命名配置文件（`omp --profile <name>`、`OMP_PROFILE` 或 `PI_PROFILE`）默认使用 `~/.omp/profiles/<name>/agent`。

### Monorepo 示例

```text
repo/
  .omp/
    AGENTS.md
    RULES.md
  packages/api/
    .omp/
      AGENTS.md
```

在 `repo/packages/api` 中启动会话时：

- 原生上下文文件是 `repo/packages/api/.omp/AGENTS.md`（最近的一个）。`repo/.omp/AGENTS.md` **不会**同时包含。
- 因为 `repo/packages/api/.omp/` 是最近的非空原生目录，项目粘性内容只能来自 `repo/packages/api/.omp/RULES.md`。如果该文件不存在，`repo/.omp/RULES.md` **不会**被使用。

将宽泛而持久的项目背景放在 `AGENTS.md` 中。将 `RULES.md` 留给简短、硬性的要求，这些要求必须在长对话中始终保持可见。任务子代理会丢弃所有名为 `AGENTS.md` 的上下文文件——无论继承自父代理，还是为额外工作区根目录发现的——但仍会获得 `RULES.md`，因此辅助代理必须遵循的内容应放入 `RULES.md`。过滤只依据文件名：通过 `@` 导入从其他文件（例如 `CLAUDE.md`）引入的 `AGENTS.md` 文本，以及 `contextFiles.extra` 文件（例如 `AGENTS.local.md`）仍会到达子代理。

## 其他受支持的上下文约定

`omp` 还会发现其他代理工具的项目级上下文文件，使现有仓库无需迁移即可继续工作。其他工具的主目录配置（`~/.claude`、`~/.codex`、`~/.config/opencode` 等）永远不会被读取；用户级上下文只来自原生代理目录和 `~/.agent` / `~/.agents`。如果你之前通过 `enabledProviders` 选择了这些来源，omp 会在首次交互式启动时提供一次性迁移，将你原来继承的内容复制或符号链接到 `~/.omp/agent`。

| 提供方 id        | 约定路径                                    | 范围           | 说明                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `native`         | `.omp/AGENTS.md`                            | 用户 + 项目    | 推荐的 OMP 格式。用户文件位于当前活动原生代理目录中；项目文件只从向仓库根目录遍历时最近的 `.omp/` 目录中读取。                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `claude`         | `.claude/CLAUDE.md`                         | 项目           | 仅 `<cwd>/.claude/CLAUDE.md`（不向上查找祖先目录）。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `agents`         | `.agent/AGENTS.md`, `.agents/AGENTS.md`     | 用户 + 项目    | 用户文件来自 `~/.agent/` 和 `~/.agents/`；项目文件在从当前目录向仓库根目录向上遍历时发现。                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `agents-md`      | `AGENTS.md`                                 | 项目           | 独立的（非配置目录）`AGENTS.md` 文件，通过从当前目录向仓库根目录向上遍历发现；当该仓库嵌套在用户主目录下时，还会遍历外层工作区目录，直到（但不包括）主目录。没有仓库根目录时，发现过程使用主目录作为主目录下会话的边界，并包含该边界文件。父目录名称以 `.` 开头的文件会被忽略——这些文件属于配置目录提供方——除非该目录是仓库根目录（或没有仓库时的当前目录），因此克隆到 `~/.dotfiles` 的仓库会加载它自己的文件。 |
| `claude-md`      | `CLAUDE.md`                                 | 项目           | 独立的（非配置目录）`CLAUDE.md` 文件，通过从当前目录向仓库根目录向上遍历发现；当该仓库嵌套在用户主目录下时，还会遍历外层工作区目录，直到（但不包括）主目录。没有仓库根目录时，发现过程使用主目录作为主目录下会话的边界，并包含该边界文件。父目录名称以 `.` 开头的文件会被忽略，但同样有 `agents-md` 所述的仓库根目录例外。 |
| `custom-context` | `contextFiles.extra` 中的名称               | 用户 + 项目    | 可选加入的文件名，例如 `AGENTS.local.md`。项目遍历方式与 `agents-md` 一致。还会检查用户代理目录，以及会话位于链接 worktree 时的主检出根目录。它是附加的：不会占用或遮蔽每层一个的槽位。配置前为空。                                                                                                                                                                                                                                                                                                                                             |

标记为“（不向上查找祖先目录）”的提供方只会查看当前工作目录的配置目录。如果你需要向上查找祖先目录的行为，请优先使用原生 `.omp/AGENTS.md` 格式，或独立的 `AGENTS.md` / `CLAUDE.md`（`agents-md` / `claude-md` 提供方），或者从包含该配置目录的目录中启动 `omp`。

发现注册表还包含完全不贡献上下文文件的提供方：`codex`（`<cwd>/.codex/config.toml` 中的 MCP 服务器和 `.codex/skills`）、`opencode`（`opencode.json[c]` 中的 MCP 服务器、`.opencode/skills`、`.opencode/commands`）、`mcp-json`（MCP 服务器）、`claude-plugins`（OMP 市场安装、项目插件注册表、`--plugin-dir`：技能、命令、规则、钩子、工具、MCP 服务器）、`omp-plugins`（OMP 插件：技能、命令、规则、提示、钩子、工具、MCP 服务器）、`agent-plugins`（Agent Plugins 标准包：技能和 MCP 服务器）、`ssh-json`（SSH 主机）、`ssh-config`（来自 `~/.ssh/config` 和 `/etc/ssh/ssh_config` 的 `Host` 别名）、`skillshare`（通过 `omp skill install` 安装的注册表技能）、`omp-managed`（`~/.omp/agent/managed-skills` 下的自动学习技能）以及 `builtin-defaults`（内置默认规则）。这些提供方会在规则和其他能力以及下文的共享 `disabledProviders` 开关中发挥作用。

## 额外文件名

内置发现只识别固定名称（`AGENTS.md`、`CLAUDE.md`）。在 `contextFiles.extra` 中列出任何其他文件名即可同样加载它：

```yaml
# ~/.omp/agent/config.yml
contextFiles:
   extra:
      - AGENTS.local.md
```

你也可以在 `/settings` 的 **上下文** → **额外上下文文件**中编辑**全局**列表。输入 JSON 数组，例如 `["AGENTS.local.md", "TEAM.md"]`；`[]` 会禁用全局额外文件，而清空该字段会移除全局覆盖设置。当项目配置（`.omp/config.yml`）设置了 `contextFiles.extra` 时，这一行会隐藏，因此仓库的列表永远不会被复制到你的全局配置中；要更改它，请编辑或移除项目设置。启动新会话以加载更新后的文件。

该列表默认为空。条目是文件名，而不是路径——`../AGENTS.local.md` 会在加载设置时被拒绝，内置名称 `AGENTS.md` 和 `CLAUDE.md` 也一样（它们已有提供方，列出它们会导致文件重复或绕过遮蔽规则）。这是硬编码 `.local.md` 同级文件发现机制（[#12496](https://github.com/can1357/oh-my-pi/pull/12496)）的可配置替代方案：由你选择名称，而未设置列表时不会发现任何文件。

每个名称的查找方式与独立的 `AGENTS.md` 相同（`agents-md` 遍历：从 cwd 到仓库根目录，并采用相同的主目录边界）。如果文件的父目录名称以 `.` 开头，则会被跳过，除非该目录是仓库根目录（或没有仓库时的 cwd）。空文件不贡献任何内容。

每个名称还会检查另外两个位置：

- 当前活动的用户代理目录（`~/.omp/agent/<name>`，或 profile / `PI_CODING_AGENT_DIR` 目录），作为用户级文件。当生效的列表来自项目配置（`.omp/config.yml`）时会跳过此项，因此仓库无法将 `config.yml` 这类文件从你的代理目录拉入提示。
- 当会话位于链接的 git worktree 中时，还会检查 `<primary-checkout>/<name>`。常规遍历会在 worktree 的 `.git` 处停止，因此这一检查会发现仅存在于主检出目录中的、被 git 忽略的 `AGENTS.local.md`。只检查主检出根目录，而不检查其中与你的 cwd 对应的目录。

额外文件不会占用每层一个的范围槽位，也不会被占用该槽位的文件遮蔽。`AGENTS.local.md` 会与 `AGENTS.md` 一起加载。在同一层级，额外文件会在范围胜出文件之后注入，因此它在这两者中更靠后、也更突出。额外文件中的 `@` 导入会从该文件自身所在目录解析。

使用 `disabledExtensions` 关闭某一个名称（`context-file:project:AGENTS.local.md` 或 `context-file:user:AGENTS.local.md`）。使用 `disabledProviders: [custom-context]` 关闭该提供方。项目或 `--config` 的 `disabledExtensions` 列表会追加到全局列表，而 `enabledExtensions` 会重新启用被较低层禁用的 id；优先级更高的 `disabledProviders` 列表会替换较低层的列表。

## 加载顺序与遮蔽

当两个提供方描述_同一个_范围时，优先级更高的提供方胜出。完整注册表优先级如下：

| 优先级 | 提供方 id                         |
| ------: | ----------------------------------- |
|      100 | `native`                            |
|       90 | `omp-plugins`                       |
|       80 | `claude`                            |
|       75 | `agent-plugins`                     |
|       70 | `agents`、`claude-plugins`、`codex` |
|       55 | `opencode`                          |
|       10 | `agents-md`                         |
|       10 | `claude-md`                         |
|        9 | `custom-context`                    |
|        5 | `mcp-json`、`ssh-json`              |
|        3 | `ssh-config`                        |
|        1 | `builtin-defaults`                  |

随后按范围对已发现的文件进行去重：

- **所有提供方之间只保留一个用户上下文文件。** 由于 `native` 的优先级最高，`~/.omp/agent/AGENTS.md` 会遮蔽其他每个用户级上下文文件。
- **额外文件名不使用该槽位。** 来自 `contextFiles.extra` 的文件会与范围胜出文件一起加载。参见 [额外文件名](#extra-filenames)。
- **每个目录深度只保留一个项目上下文文件。** 深度从当前目录开始计算：cwd 是深度 0，其父目录是深度 1，依此类推。祖先的配置子目录（`.claude/`、`.omp/` 等）计为与那个祖先相同的深度。
- **在同一深度，优先级更高的提供方会遮蔽其余提供方。**
- **跨不同深度时，可以保留多个文件。** 在 monorepo 中，祖先 `AGENTS.md` 和包级文件属于不同深度，因此两者都会加载。
- **包含内容会在导入展开后折叠。** 如果靠后、更近的文件连续包含较远祖先的全部规范化段落序列，则较远的祖先会被省略。这包括完全相同的副本；改写过的段落或交错插入的段落不会被视为重复项。在此包含检查中，没有深度的用户文件排在项目文件之前，因此与之匹配的项目副本会保留。

最终注入顺序是：**幸存的用户范围文件最先**，然后是较远的项目祖先，最后是距离 cwd 更近的项目文件。后面的文件位于生成上下文更靠后的位置，因此也更突出。

### 遮蔽示例

```text
repo/
  AGENTS.md
  packages/api/
    AGENTS.md
    .claude/CLAUDE.md
```

从 `repo/packages/api` 启动时：

- `repo/AGENTS.md` 由 `agents-md` 在深度 2 发现并保留。
- `repo/packages/api/AGENTS.md`（`agents-md`，优先级 10）和 `repo/packages/api/.claude/CLAUDE.md`（`claude`，优先级 80）都解析到深度 0。Claude 的优先级更高，会遮蔽包级独立的 `AGENTS.md`，因此该深度由 Claude 文件胜出。
- 保留的两个文件按根目录在前、包目录在后的顺序排列，因此 `packages/api` 的文件更突出。
- 如果添加 `repo/packages/api/.omp/AGENTS.md`，`native`（优先级 100）会直接赢得深度 0，遮蔽两个优先级更低的文件。

## 注入行为

发现的上下文文件会作为一个 `<repo-rules>` 块注入，按上述排序顺序，每个幸存文件对应一个 `<file>` 元素。该块位于末尾的 `<project-context>` 系统块中，排在静态系统提示之后，并与其他所有由工作目录派生的区块（`<dir-context>`、`<workspace-tree>`、`<workspace-roots>`）一起，因此不同目录中的会话可以共享静态提示作为缓存前缀：

```xml
<repo-rules>
MUST follow these context files for all tasks:
<file path="/abs/path/to/repo/AGENTS.md">
...root content...
</file>
<file path="/abs/path/to/repo/packages/api/.claude/CLAUDE.md">
...package content...
</file>
</repo-rules>
```

当 `SYSTEM.md` 选择内置的自定义提示模板或自定义模板时，也会输出相同的末尾区块。在每种模式下，代理都能看到每个文件的绝对路径和完全展开的 Markdown 内容（其中 `@` 导入已解析）。

加载是自动的——无需在会话期间指示代理搜索 `AGENTS.md`、`CLAUDE.md` 或类似文件。

启用工作区树扫描（`includeWorkspaceTree`）时，更深目录中的、_未_自动加载的 `AGENTS.md` 文件（例如位于当前目录之下的文件）会单独出现在 `<dir-context>` 块中，该块列出它们的路径，并告诉代理在编辑那些目录之前先读取它们。这些文件只是指针，不是完整注入的内容。

`<workspace-tree>` 和 `<dir-context>` 背后的工作区扫描是一个快照：它在启动时获取，并在会话目录发生变化（`/move`，或从另一个项目恢复会话）或全新对话开始（`/clear`、`/new`）时重新获取。它不会跟随对话中的文件编辑或分支检出，而在同一目录中恢复会话会保留该快照，因此现有对话的提示前缀仍可被缓存。

## `@` 导入

在任何上下文文件中，`@path` 标记会在注入前就地展开为所引用文件的内容：

```markdown
# Project notes

Read @docs/architecture.md before changing storage code.
Shared release steps live in @../RELEASE.md and personal aliases in @~/.notes/aliases.md.
```

具体规则如下：

- **相对路径从发起导入的文件自身所在目录解析**，而不是从会话的工作目录解析。
- **`~/` 和 `~`** 从用户主目录解析；绝对路径按原样使用。
- **围栏代码块和行内代码段内的标记保持原样**——当你想_讨论_某个 `@token` 而不实际展开它时很有用。
- **`git@github.com:org/repo.git` 和 `user@example.com` 形式的标记不会被当作导入。** 只有当 `@` 位于行首，或位于空格或制表符之后时，该标记才算导入。
- **路径末尾的句子标点会被裁剪掉**（`. , ; : ! ? ) ] } " '`），因此 `@docs/setup.md.` 会导入 `docs/setup.md`。
- **导入最多递归五跳。** 被导入的文件本身也可以包含 `@` 导入，总深度最多为五层。
- **重复导入和循环会被跳过。** 已经拉入当前展开树的文件不会再次展开，即使来自另一分支；它后续的 `@token` 会保持为字面文本。
- **目标缺失或不可读时，会保留原始 `@token` 文本**，而不是报错。

## 粘性规则与普通上下文

将大部分指导内容放入普通上下文文件（`AGENTS.md`、`CLAUDE.md`、`.claude/CLAUDE.md` 等）：仓库概览、代码风格、构建和测试命令、审查期望以及本地约定。这些内容会加载到开头生成的项目上下文中。

对于即使在长对话将开头上下文推到记录很远处之后仍须保持生效的少数硬性要求，请使用顶层的 **`RULES.md`**：

```markdown
# ~/.omp/agent/RULES.md

Never commit or push unless the user explicitly asks.
Do not edit generated files.
```

`RULES.md` 很特殊：

- 它**只**会从原生位置读取：当前活动的用户代理目录，以及由 cwd 到仓库根目录遍历选出的最近非空项目 `.omp/` 目录。如果该项目目录中没有 `RULES.md`，OMP 不会回退到更远的 `.omp/RULES.md`。
- 它会作为**始终应用的规则**加载，而不是上下文文件，因此其完整正文会在每次请求时携带——绝不会降级为按需规则手册条目——并在长会话中持续生效。默认情况下，它随系统提示一起发送；在启用了 `snapcompact.systemPrompt` 图像化的视觉模型上，系统提示（包括此规则）可能改为以附加图像帧的形式发送，但无论哪种方式，正文都会随请求传输。
- 它会在会话启动时以及 `/clear`、`/new` 等会话范围的重新构建时从磁盘重新发现，因此在 OMP 运行期间创建或编辑它会在下一次重置时生效——无需重启。
- 它**始终是粘性的**：frontmatter 无法使其变为非粘性。如果你需要条件式或可选择加入的行为，请改为编写普通规则文件（参见 [技能](/notes/omp/skills/)）。
- 用户和项目候选使用不同的规则名称：`RULES` 和 `RULES@project`。两者可以一起加载。规则去重基于名称，因此避免使用这些名称编写普通规则：原生普通规则会加载得更早，并可能遮蔽粘性候选。
- 如果自定义提示、追加文本或上下文文件中已经存在始终应用的内容，则通过规范化段落包含检查，将其从生成的始终应用部分中省略；该内容仍会随包含它的来源一起传输。

保持 `RULES.md` 简短。较长的背景内容应放在 `AGENTS.md` 中；生成的上下文与始终应用的规则都会在请求中占用系统提示上下文。

## 禁用发现提供方

可通过 `~/.omp/agent/config.yml`、项目的 `.omp/config.yml` 或 `--config` 覆盖层中的 `disabledProviders` 设置关闭提供方：

```yaml
# .omp/config.yml
disabledProviders:
   - claude
   - codex
```

`disabledProviders` 是一个**共享同一个 id 命名空间的整体提供方开关**，由两个互不相关的子系统使用：

| Id 类型            | 示例                                                                                                          | 列出后的效果                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 发现提供方 id      | `native`、`claude`、`codex`、`opencode`、`agents`、`agents-md`、`claude-md`、`custom-context`                | 整个配置源会被移除——不仅其上下文文件，还包括它原本会贡献的任何 MCP 服务器、斜杠命令、技能、钩子、工具、提示和设置。                                                                                     |
| 模型提供方 id      | `anthropic`、`openai`、`google`、`groq`、`ollama`、`openrouter`                                               | 即使凭据存在，模型后端也会从选择中移除。参见 [提供方](/notes/omp/providers/)。                                                                                                                           |

id 是精确的，两个命名空间不会意外冲突：`google` 禁用 Google 模型后端，而 `claude` 禁用 Claude 的发现文件。禁用发现提供方的影响比看起来更大——例如禁用 `claude` 还会丢弃 Claude 发现的 MCP 服务器、命令、技能、钩子、工具和设置，而不仅仅是 `CLAUDE.md`。如果只想丢弃上下文文件而保留该提供方贡献的其他所有内容，请改用 [`disabledExtensions`](#disabling-a-single-context-file)。

只有 `enabledModels` 和 `disabledProviders` 支持**按路径限定范围**的条目，因此你可以按子树改变提供方的可用性：

```yaml
disabledProviders:
   - codex # disabled everywhere
   - path: ~/work/legacy-claude
     providers:
        - claude # disabled only under this directory
```

当 cwd 等于配置路径或位于其下时，限定范围的条目会生效；`~` 会展开为家目录。直接字符串条目在所有位置生效。

请记住，更高优先级的设置层会**替换**数组设置，而不是追加。如果你的全局配置禁用了 `claude`，而项目配置设置了 `disabledProviders: [codex]`，那么在该项目内 Claude 发现会被重新启用，且仅 Codex 被禁用。有关完整的层级优先级、合并规则和按路径限定范围的数组细节，请参见 [设置](/notes/omp/settings/)。

## 禁用单个上下文文件

`disabledProviders` 会移除整个配置源。若只想丢弃一个上下文文件并保留其提供方贡献的其他内容，请在 `disabledExtensions` 中列出它的扩展 id：

```yaml
# ~/.omp/agent/config.yml, .omp/config.yml, or a --config overlay
disabledExtensions:
   - context-file:project:CLAUDE.md
```

上下文文件 id 的形式为 `context-file:<level>:<basename>`，其中 `<level>` 是 `user` 或 `project`，`<basename>` 是不含目录部分的文件名：

| Id                               | 禁用的内容                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `context-file:project:CLAUDE.md` | 禁用了每个项目级 `CLAUDE.md`，同时 Claude 的 MCP 服务器、命令和技能仍会继续加载。                                   |
| `context-file:project:AGENTS.md` | 禁用了**每个**项目级 `AGENTS.md`，覆盖遍历到达的每个目录深度——该 id 不携带深度信息。                                |
| `context-file:user:AGENTS.md`    | 禁用了每个名为 `AGENTS.md` 的用户级文件，无论由哪个提供方提供。                                                     |

匹配只依据层级和文件名，因此一个条目会覆盖在该层级提供该文件名的每个提供方，而项目条目无法缩小到单个深度。当你需要按目录控制时，请在应有所不同的子树中使用项目 `.omp/config.yml`，或使用上文的按路径限定 `disabledProviders` 形式。

禁用并不等同于遮蔽，二者区别可见：被禁用的文件会在去重之前被丢弃，因此不会占据其范围。**原本被它遮蔽的文件会替代加载。** 在同时包含 `.claude/CLAUDE.md` 和 `AGENTS.md` 的项目中，`CLAUDE.md` 通常赢得深度 0 范围；禁用 `context-file:project:CLAUDE.md` 后，`AGENTS.md` 会成为项目上下文，而不是让该范围变空。要让该范围完全没有文件，请禁用每个候选名称。

两种常见用法：

- **非交互式运行。** 为你的交互式会话编写的用户级上下文文件，通常不适合由另一个程序驱动的 `-p` 运行，因为这类运行会带来自己的指令。在 `--config` 覆盖层中禁用它，可以保持交互式设置不变。
- **委派工作。** 当一个代理驱动另一个代理时，调用方自身的操作指令会作为用户级上下文进入被调用方的提示中，并可能与它实际收到的任务相矛盾。

`disabledExtensions` 不支持按路径限定范围：只有 `enabledModels`、`disabledProviders`、`bash.patterns`、`bashInterceptor.patterns` 和 `toolInterceptor.rules` 接受 `path:` 形式。非空的项目列表和 `--config` 列表会追加到全局列表而不是替换它；空列表 `[]` 或会话覆盖会替换它。在 `enabledExtensions` 中列出某个 id，可以在较低层禁用它时保持其启用。

可使用 `/extensions` 交互式浏览这些 id，它会列出每个发现的上下文文件及其层级、来源和当前状态，并切换同一个设置。

## 故障排查

### 文件未加载

- 原生项目上下文只从最近的非空 `.omp/` 目录读取。该目录必须包含非空的 `AGENTS.md`；如果不包含，发现过程不会继续查找更远的原生目录。
- 独立的 `CLAUDE.md` 由 `claude-md` 处理，而不是 `native`。
- `.claude/CLAUDE.md` 只从当前工作目录的配置目录读取——不会从每个祖先目录读取。
- 其他工具的主目录文件（`~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md` 等）永远不会被读取。请将这些指导内容移入 `~/.omp/agent/AGENTS.md`。
- 对于原生和独立提供方，空文件不贡献任何内容。
- 被禁用的发现提供方不贡献任何内容——请检查全局、项目和 `--config` 各层中的 `disabledProviders`。
- 单个文件也可以单独关闭——请检查 `disabledExtensions` 中是否有匹配的 `context-file:<level>:<basename>` 条目，并记住项目条目会在每个深度生效。若是这个原因，`/extensions` 会将该文件显示为 `disabled`。
- 不是 `AGENTS.md` 或 `CLAUDE.md` 的名称，只有在 `contextFiles.extra` 中列出时才会被发现。链接的 worktree 不会看到主检出目录中的副本，除非设置了该配置；常规遍历会在 worktree 处停止。

### 错误的文件胜出

在同一个用户范围或项目深度，优先级更高的提供方会遮蔽其他提供方（native > claude > agents > agents-md > claude-md）。要强制获得确定的行为，请将指导内容移入 `.omp/AGENTS.md`（native 总是胜出），或禁用竞争的发现提供方。

### 用户上下文消失

只有一个用户级上下文文件会保留，而 `~/.omp/agent/AGENTS.md` 的优先级最高；它会遮蔽 `~/.agent`/`~/.agents` 文件。其他工具的用户级文件（`~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md` 等）完全不会被读取；请将这些指导内容整合到原生文件中。

### `RULES.md` 文件被忽略

只有原生 `RULES.md` 位置才是粘性的：当前活动的用户代理目录，以及从 cwd 向仓库根目录选出的最近非空项目 `.omp/` 目录。如果存在更近的非空 `.omp/` 目录，即使其中没有 `RULES.md`，它也会阻止更远的原生目录。位于其他任何位置的 `RULES.md` 都不是受识别的约定。

### `@` 导入未展开

确认目标存在，并且路径相对于发起导入的文件（而不是 cwd）。围栏代码块或行内代码段内的导入会被有意保留为字面文本，`git@`/类似电子邮件的标记永远不会被导入，循环会被跳过，展开在五跳后停止，而缺失目标会保持原始 `@path` 文本不变。
