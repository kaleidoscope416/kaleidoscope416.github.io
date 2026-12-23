---
title: "技能"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/skills'
published: true
---

技能是在启动时被发现、并以如下方式暴露给模型的文件支持能力包：

- 系统提示中的轻量元数据（名称 + 描述）
- 通过 `read` 工具针对 `skill://...` 的按需内容
- 可选的交互式 `/skill:<name>` 命令

本文档涵盖 `packages/coding-agent/src/extensibility/skills.ts`、`packages/coding-agent/src/discovery/builtin.ts`、`packages/coding-agent/src/internal-urls/skill-protocol.ts` 和 `packages/coding-agent/src/discovery/agents-md.ts` 中的当前运行时行为。

## 此代码库中的技能是什么

被发现的技能表示为：

- `name`
- `description`
- `filePath`（`SKILL.md` 路径）
- `baseDir`（技能目录）
- 来源元数据（`provider`、`level`、路径）

能力校验器仅要求 `name` 和 `path`；各个提供方会施加额外的 frontmatter 要求。匹配质量取决于 `description` 是否有意义。

## 必需布局与 SKILL.md 约定

### 目录布局

对于常规提供方根目录（native/Claude/Codex/Agents/plugins），技能被发现为 **`skills/` 下一层**：

- `<skills-root>/<skill-name>/SKILL.md`

类似 `<skills-root>/group/<skill>/SKILL.md` 的嵌套模式不会被递归发现。Claude-plugin 提供方除其直接子目录外，还接受清单声明的、直接包含 `SKILL.md` 的技能目录。Agent Plugins 包仅使用固定的 `skills/<name>/SKILL.md` 布局；注册表安装的 Skillshare 包则在根目录有一个 `SKILL.md`。

对于 `skills.customDirectories`，扫描使用相同的非递归布局（`*/SKILL.md`）。

```text
Provider-discovered layout (non-recursive under skills/):

<root>/skills/
  ├─ postgres/
  │   └─ SKILL.md      ✅ discovered
  ├─ pdf/
  │   └─ SKILL.md      ✅ discovered
  └─ team/
      └─ internal/
          └─ SKILL.md  ❌ not discovered by provider loaders

Custom-directory scanning is also non-recursive, so nested paths are ignored unless you point `customDirectories` at that nested parent.
```

### `SKILL.md` frontmatter

技能类型支持的 frontmatter 字段：

- `name?: string`
- `description?: string`
- `globs?: string[]`
- `alwaysApply?: boolean`
- `hide?: boolean`
- `disableModelInvocation?: boolean`（Agent Skills 中 `hide` 的等价物；从 kebab-case 的 `disable-model-invocation` 规范化而来）
- 额外的键会被常规扫描器保留为未知元数据
- `enabled: false` 会在常规扫描器和 Skillshare 发现中跳过技能

`globs` 和 `alwaysApply` 在这里是元数据，而不是自动技能调用控制项。Agent Plugins 包使用更严格的 Agent Skills 校验，而不是宽松的扫描器：必需提供 name/description、目录名一致、合法命名，以及封闭的 frontmatter 字段集合。诸如 `hide` 和 `enabled` 这类 OMP 专用字段在那里不被接受。

当前运行时行为：

- `name` 默认为技能目录名
- `description` 对以下情况是必需的：
   - 原生 `.omp` 提供方技能发现（`requireDescription: true`）
   - `omp-plugins` 扩展包技能，它们也传入 `requireDescription: true`
   - 通过 `src/discovery/helpers.ts` 中 `scanSkillsFromDir` 进行 `skills.customDirectories` 扫描（非递归）
- claude/codex/agents/opencode/claude-plugins 提供方可以在没有 description 的情况下加载技能
- `agent-plugins` 会根据 Agent Skills 规范校验必需的 `name` 和 `description`

## 发现流水线

`packages/coding-agent/src/extensibility/skills.ts` 中的 `loadSkills()` 执行三遍处理：

1. **能力提供方**：通过 `loadCapability("skills")`（managed/auto-learn 提供方的技能在这里被跳过，并在第 3 遍处理）
2. **自定义目录**：通过 `scanSkillsFromDir(..., { requireDescription: true })`（单层目录枚举）。自定义目录技能会覆盖同名的默认提供方技能；被挤掉的提供方技能仍可通过其命名空间名称访问，除非其正文完全相同。
3. **受管（自动学习）技能**（`omp-managed` 提供方）：最后解析，因此任何同名的、来自提供方或自定义目录的已启用作者技能优先。

如果 `skills.enabled` 为 `false`，发现不返回任何技能。

### 内置技能提供方与优先级

提供方排序优先按优先级（高者胜），优先级相同时按注册顺序。

当前注册的技能提供方：

1. `native`（优先级 100）——通过 `src/discovery/builtin.ts` 发现 `.omp` 用户/项目技能
2. `skillshare`（优先级 95）——固定在项目 `.omp/skills.lock.json` 或用户代理目录的 `skills.lock.json` 中的包，从 Skillshare 存储加载；名称冲突时作者技能仍优先于这些
3. `omp-plugins`（优先级 90）——通过 `extensions:`、`--extension`/`-e` 加载的扩展包旁边捆绑的 `skills/`，或 `~/.omp/plugins/node_modules` 下已安装的插件
4. `claude`（优先级 80）
5. `agent-plugins`（优先级 75）——带有标准根 `plugin.json` 的可移植包；常规插件提供方将其技能/MCP 发现让给该提供方
6. 优先级 70 组（按注册顺序）：
   - `claude-plugins`
   - `agents`
   - `codex`
7. `opencode`（优先级 55）
8. `omp-managed`（优先级 5）——`~/.omp/agent/managed-skills` 下的自动学习技能，在 `src/discovery/builtin.ts` 中注册并无条件发现（只有写入/提示受 `autolearn.enabled` 门控）；始终让位于同名的作者技能。每个都携带 `x-omp-provenance` frontmatter（写入工具、创建/更新时间、贡献的会话和项目）；`/skills learned` 会连同该来源信息一起列出它们（包括被遮蔽的），而 `/skills forget <name>` 删除一个

能力去重键是技能名称；在去重后的 `items` 视图中，具有给定名称的第一项获胜。`loadSkills()` 自己解析同名冲突（见“冲突与重复处理”）。

### 来源开关与过滤

`loadSkills()` 应用这些控制项：

- 来源开关：`enableClaudeProject`、`enablePiUser`、`enablePiProject`、`enableAgentsUser`、`enableAgentsProject`
- 带 `skill:<name>` 的 `disabledExtensions` 条目
- `ignoredSkills`（排除；glob 模式）
- `includeSkills`（包含允许列表；glob 模式；为空表示包含全部）

过滤顺序是：

1. 未被 `disabledExtensions` 禁用
2. 来源已启用
3. 未被忽略
4. 已包含（如果存在包含列表）

`agents` 提供方（`.agent[s]/skills`）有它自己的 `enableAgentsUser`/`enableAgentsProject` 开关——禁用 Claude/Codex/Pi **不会**关闭它。Claude、Codex 和 OpenCode 技能仅从项目根（`.claude/skills`、`.codex/skills`、`.opencode/skills`）加载；它们的主目录技能永远不会被读取。原生 OMP 来源和注册在 `~/.omp/plugins` 下的 marketplace 插件默认加载。

### 仅手动技能

`skills.manualSkills`（glob 模式，默认 `[]`）保持匹配的技能加载，但将其从模型的技能目录中移除，与 frontmatter `hide: true` 相同，而无需编辑其 `SKILL.md`。对于更新会覆盖其文件的第三方技能，请使用它：

```yaml
skills:
  manualSkills: ["third-party-*", "pdf"]
```

- 匹配项仍可通过 `/skill:<name>`（启用技能命令时）和 `skill://<name>` 访问，并在 `omp skill list --json` 中报告 `hide: true`。
- 每个模式会分别对原始 frontmatter 名称和最终名称进行测试。匹配原始名称涵盖每个冲突别名：`calendar` 也会隐藏 `second/calendar` 和 `second/calendar~2`。`<namespace>/*` 模式仅匹配冲突别名，因为技能只有在其名称冲突时才会获得命名空间；它不会选择某个插件的所有技能。
- `*` 不跨 `/`；使用 `**` 也可匹配带命名空间的名称。
- `manualSkills` 只增加隐藏：frontmatter 隐藏的技能保持隐藏，`ignoredSkills` 仍会完全移除技能。
- 与其他数组设置一样，项目 `manualSkills` 会替换全局列表；项目 `manualSkills: []` 会清除它。

### 冲突与重复处理

- 能力去重为去重后的 `items` 视图保留每个名称的第一个技能（最高优先级提供方）；`loadSkills()` 基于去重前的超集工作，因此低优先级副本仍可被检查。
- `extensibility/skills.ts` 随后：
   - 通过 `realpath` 对相同文件去重（符号链接安全）
   - 后续同名技能若正文相同且解析后的 frontmatter 与已加载项深度相等，则静默丢弃（同一技能安装了两次，例如插件副本镜像到 `~/.agents/skills`）。当传入技能优先级高于裸名称持有者（见下文）时，它取代的相同副本（裸名称持有者和任何命名空间别名）会被丢弃，因此覆盖操作绝不会重新接纳自己的重复项
   - 同名技能不同时，高优先级技能保留裸名称，其他所有变体获得 `<namespace>/<name>` 后缀，并产生指出路径的冲突警告。优先级：作者技能高于注册表安装的包（`skillshare` 提供方、`omp skill install`）；自定义目录技能高于提供方技能（#7190）；否则先被接纳者——提供方按提供方优先级顺序，自定义目录按 `skills.customDirectories` 中的数组顺序——保留裸名称。当提供方跟踪时，命名空间是来自提供方元数据的插件身份（每个注册表支持的提供方都提供一个：`claude-plugins` 和 `agent-plugins` 使用插件名，`omp-plugins` 使用扩展包名，`skillshare` 使用包名——因此已安装插件按自身名称形成命名空间，而不是按缓存路径中的版本段，且命名空间在插件更新后仍然保留）；否则使用拥有技能 `skills/` 树的目录，或技能根目录的目录名，对于点目录形式的主目录（如 `~/.claude/skills`）回退到提供方 id。若命名空间槽位已被另一个不同的技能占据，则获得 `~2`、`~3`、…… 后缀；任何不同技能都不会在没有警告的情况下被丢弃。
   - 对所有提供方和自定义目录，拒绝原始 frontmatter `name` 中包含 `/` 或 `\`（并给出警告）：分隔符保留给命名空间形式和 `skill://<name>/<path>` 解析，因此原始名称不能声称一个命名空间地址
   - 保留便捷的 `loadSkillsFromDir({ dir, source })` API 作为 `scanSkillsFromDir` 之上的薄适配器
- 命名空间技能通过 `skill://<namespace>/<name>[/<path>]` 和 `/skill:<namespace>/<name>` 令牌解析，无论位于开头还是提示中部（提示中部的令牌恰好接受一个 `/`；更深的路径保留为普通文本）。由于技能名称从不包含 `/`，精确的 `<host>/<first segment>` 匹配没有歧义，并且优先于将该段解读为相对于与命名空间同名的裸技能的路径。

## 运行时使用行为

### 系统提示暴露

系统提示构建（`src/system-prompt.ts`）按如下方式使用已发现的技能：

- 如果某个活跃工具声明了 `readsSkillUris: true`：
   - 包含已发现的技能列表，排除隐藏技能
   - 当挂载工具的能力元数据被投影时，挂载工具命令也计入
- 否则：
   - 省略已发现的列表

当没有提供工具元数据时，提示构建器使用 `read` 的存在作为兼容性回退。

`hide: true` 不会禁用技能。隐藏技能仍会被加载，并且在启用技能命令时仍可通过 `skill://<name>` 和 `/skill:<name>` 访问。

Task 工具子代理会通过普通会话创建接收会话的已发现/已提供技能列表，如果代理定义声明了 `skills` 允许列表则按其过滤（见 [Task 代理发现](/notes/omp/task-agent-discovery/#agent-definition-shape)）；没有针对单次任务的技能固定覆盖。

### 交互式 `/skill:<name>` 命令

如果 `skills.enableSkillCommands` 为 true，交互模式会为每个已发现技能注册一个斜杠命令。

以其中一个开头的 CLI 提示（`omp "/skill:implement fix the bug"`，`-p` 也一样）会以相同方式运行技能。只有位置参数提示才会选择技能：管道 stdin 和 `@file` 文本会作为上下文传给技能，其中的 `/skill:` 令牌永远不会被调用。

`/skill:<name> [args]` 行为：

- 识别传统的开头形式和嵌入普通文本中、以空白分隔的 `/skill:<name>` 令牌
- 对于嵌入令牌，移除令牌并将周围文本作为参数传入
- 当草稿以另一个斜杠命令或本地 bash/Python 执行标记开头时，不将嵌入令牌视为调用
- 直接从 `filePath` 读取技能文件
- 剥离 frontmatter
- 用技能名称、基础目录和可选用户参数包装正文，然后将其作为自定义消息注入
- 投递模式遵循**提交键绑定**：
   - **Enter** → 流式传输时在 `steer` 队列调用技能（与自由文本 Enter 一致，同样是 steer），非流式时作为普通空闲提示
   - **Ctrl+Q / Ctrl+Enter**（默认 `app.message.followUp` 绑定）→ 流式传输时在 `followUp` 队列调用技能，非流式时作为普通空闲提示

没有 flag、模式选择器或 frontmatter 开关来覆盖投递模式——键绑定*就是*选择，与流式传输期间的自由文本路由完全相同。两条提交路径都通过 `input-controller.ts` 中的 `#invokeSkillCommand` 分发，后者委托给 `src/modes/skill-command.ts` 中的 `invokeSkillCommandFromText`。

被调用的技能内容由调用类型标识，每种类型有自己的提示模板（位于 `src/prompts/skills/`，由 `src/extensibility/skills.ts` 中的 `buildSkillPromptMessage` 渲染）：

- **用户调用**（`user-invocation.md`，供 `/skill:<name>` 使用）：消息开头声明用户调用了该技能，嵌入技能正文，并附加技能目录（`[Skill directory: <baseDir>]`）以及针对该目录解析技能相对路径（脚本、模板）的说明，外加可选的 `User: <args>`。
- **自动加载**（`autoload.md`）：仅包含来源信息的最小格式——正文后跟 `Skill: <path>` 和可选 `User: <args>`——用于子代理自动注入通过 `autoloadSkills` 代理 frontmatter 字段声明的技能；这些隐藏消息不得声称是用户调用了它们。

## `skill://` URL 行为

`src/internal-urls/skill-protocol.ts` 支持：

- `skill://<name>` → 对 `read` 解析为该技能的 `SKILL.md`；在 `bash` 中它是技能目录（说明位于 `skill://<name>/SKILL.md`），`realpath`/`readlink` 打印物理路径
- `skill://<name>/<relative-path>` → 在该技能目录内解析

```text
skill:// URL resolution

skill://pdf
  -> <pdf-base>/SKILL.md

skill://pdf/references/tables.md
  -> <pdf-base>/references/tables.md

Guards:
- reject absolute paths
- reject `..` traversal
- reject any resolved path escaping <pdf-base>
```

解析细节：

- 技能名称必须精确匹配
- 相对路径会被 URL 解码
- 拒绝绝对路径
- 拒绝路径遍历（`..`）
- 解析后的路径必须词法上位于 `baseDir` 内
- Agent Plugins 和 Skillshare 技能还会对其包根目录进行 realpath 包含性检查，防止符号链接逃逸；指向该包内另一位置的符号链接是允许的
- 目录返回目录列表
- 缺失文件返回显式的 `File not found` 错误
- 没有已加载技能拥有该名称时，会在失败前重新发现主会话的技能，因此会话开始后创建或安装的技能可以解析（并加入会话技能列表和系统提示）；此类未命中每 2 秒最多触发一次重新发现，而子代理继承的列表不会获得新技能

内容类型：

- Markdown 路径 => `text/markdown`
- `.json` => `application/json`
- 其他文件 => `text/plain`

不会对缺失资产进行回退搜索。

MCP 通告的技能：

- 当 `skill://` URL 中的名称没有已加载技能拥有时，`read` 会提供 MCP 服务器恰好在该 URI 下通告的资源（例如 Figma 的 `skill://figma/figma-use/SKILL.md`），类似 `mcp://skill://…` 但支持行选择器。所有权按上述规范化 URL 判定，因此已加载的裸技能或命名空间技能总是优先；URI 模板仅通过显式 `mcp://` 匹配。
- 读取会等待仍在连接或列出资源的 MCP 服务器，与 `mcp://` 读取一致，然后才报告 `Unknown skill`；等待受 MCP 连接/请求超时限制，并在读取被取消时结束。
- 需要本地文件的操作（`%load`、计划模式写入检查、`:img` 选择器）返回 `Unknown skill`，不会联系 MCP。
- MCP 提供的文本保留 `read` 的常规结果限制；只有本地技能文件会整篇读取。
- `omp read` 仅在读取触及 MCP 资源时才启动 MCP 服务器，因此读取本地技能永远不会生成它们。

## 技能与 AGENTS.md、命令、工具、钩子的区别

### 技能与 AGENTS.md

- **技能**：按任务上下文选择或显式请求的具名可选能力包
- **AGENTS.md/上下文文件**：作为上下文文件能力加载的持久指令文件，并按级别/深度规则合并

`src/discovery/agents-md.ts` 从 `cwd` 遍历祖先目录以发现独立的 `AGENTS.md` 文件。对于嵌套在用户主目录下的仓库，它会继续穿过外层工作区目录，直到但不包括主目录。主目录下没有仓库根时，仍会包含主目录边界。否则它停止于仓库根，或在主目录之外未知仓库根时停止于文件系统根。隐藏所有者目录中的文件会被跳过。

### 技能与斜杠命令

- **技能**：模型可读的知识/工作流内容
- **斜杠命令**：用户调用的命令入口点
- `/skill:<name>` 是注入技能文本的便捷包装器；它不改变技能发现语义

### 技能与自定义工具

- **技能**：通过提示上下文和 `read` 加载的文档/工作流内容
- **自定义工具**：模型可调用的可执行工具 API，带有模式与运行时副作用

### 技能与钩子

- **技能**：被动内容
- **钩子**：事件驱动的运行时拦截器，可在执行期间阻止/修改行为

## 与发现逻辑相关的实用编写指南

- 将每个技能放在自己的目录：`<skills-root>/<skill-name>/SKILL.md`
- 始终包含显式的 `name` 和 `description` frontmatter
- 将引用的资产保留在同一技能目录下，并通过 `skill://<name>/...` 访问
- 对于嵌套分类（`team/domain/skill`），将 `skills.customDirectories` 指向嵌套父目录；扫描本身保持非递归
- 发生名称冲突时，高优先级技能保留裸名称；相同副本合并，不同副本仍可通过命名空间访问。
