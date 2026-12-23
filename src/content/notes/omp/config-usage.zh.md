---
title: "配置发现与解析"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/config-usage'
published: true
---

本文档描述 coding-agent 当前如何解析配置：扫描哪些根目录、优先级如何运作，以及解析后的配置如何被设置、技能、钩子、工具和扩展使用。

## 范围

主要实现：

- `packages/coding-agent/src/config.ts`
- `packages/coding-agent/src/config/config-file.ts`（由 `config.ts` 重新导出）
- `packages/coding-agent/src/config/settings.ts`
- `packages/coding-agent/src/config/registry.ts`（设置定义、类型化句柄）
- `packages/coding-agent/src/config/all-settings.ts`（导入每个域的 `settings.ts` 定义）
- `packages/coding-agent/src/discovery/builtin.ts`
- `packages/coding-agent/src/discovery/helpers.ts`

关键集成点：

- `packages/coding-agent/src/capability/index.ts`
- `packages/coding-agent/src/discovery/index.ts`
- `packages/coding-agent/src/extensibility/skills.ts`
- `packages/coding-agent/src/extensibility/custom-tools/loader.ts`
- `packages/coding-agent/src/extensibility/extensions/loader.ts`

---

## 解析流程（图示）

```text
         Generic helper order (`config.ts`)
┌───────────────────────────────────────┐
│ 1) ~/.omp/agent                       │
│ 2) <cwd>/.omp                         │
└───────────────────────────────────────┘
                    │
                    ▼
        capability providers enumerate items
 (native provider scans project .omp before user .omp;
  other providers have their own loading rules)
                    │
                    ▼
      provider priority sort + capability dedup
                    │
                    ▼
          subsystem-specific consumption
   (settings, skills, hooks, tools, extensions)
```

## 1) 配置根目录与来源顺序

## 规范根目录

`src/config.ts` 定义了固定的来源优先级列表：

1. `.omp`（原生）—— 唯一来源；其他工具的目录由其各自的发现提供者处理，而非这些辅助函数

用户级基础目录（只有一个；omp 从不读取其他工具的主目录配置）：

- OMP 原生：当前 agent 目录 `getAgentDir()`（通常为 `~/.omp/agent`；`PI_CONFIG_DIR`、命名 profile 或默认 profile 的 `PI_CODING_AGENT_DIR` 会按下文所述改变它）

项目级基础目录：

- `<cwd>/.omp`

`CONFIG_DIR_NAME` 为 `.omp`（`packages/utils/src/dirs.ts`）。`PI_CONFIG_DIR` 会改变通用辅助函数使用的 OMP 用户根目录。在默认 profile 下，`PI_CODING_AGENT_DIR` 会替换整个 agent 目录，因此它连同原生发现、设置和运行时状态一起重定位通用 `getConfigDirs()` / `findConfigFile()` 的 OMP 用户基础目录。项目基础目录保持为 `<cwd>/.omp`。命名 profile 会忽略 `PI_CODING_AGENT_DIR`。

## Profiles

命名 profile（`omp --profile <name>`、`OMP_PROFILE` 或遗留回退项 `PI_PROFILE`）会重定位 OMP 用户基础目录。当 `OMP_PROFILE` 被定义时（包括其显式为空时）优先；`default`、空字符串或空白会选择默认 profile。当某个 profile 处于活动状态时，本文中写作 `~/.omp/agent/...` 的每个 OMP 原生用户级路径通常解析为 `~/.omp/profiles/<name>/agent/...`。`--alias <command>` 本身不会选择 profile：与 `--profile` 配对时，它会为该 profile 创建 shell 快捷方式。

在命名 profile 活动时，状态栏的 `pi` 段会给品牌加上 profile 名称标签（`π-work`，或回合运行中的 `⠋-work 12s`），以便一眼区分不同 profile 的会话。默认 profile 显示裸字形。设置 `statusLine.segmentOptions.pi.showProfile: false` 可在所有 profile 下保持裸字形，例如当每个 profile 已有自己的主题时。

该重定位在原生提供者（`builtin.ts`）和通用 `config.ts` 辅助函数中保持一致，因此覆盖斜杠命令、规则、提示词、指令、钩子、工具、扩展、设置、技能和 MCP，外加顶层 `SYSTEM.md` / `RULES.md` / `AGENTS.md` 文件以及运行时状态（会话、blob、`agent.db`）。profile 只能看到自己的 OMP 配置，永远不会看到默认 profile 的 agent 配置。

键绑定是一个例外：命名 profile 会将默认 profile 的 `~/.omp/agent/keybindings.*` 合并到其自己的 `~/.omp/profiles/<name>/agent/keybindings.*` 之下，profile 文件按绑定覆盖（[#4867](https://github.com/can1357/oh-my-pi/issues/4867)）。键绑定描述的是用户面前的终端/键盘，不随活动 profile 改变，因此用户级重映射在每个 profile 下都继续有效，除非该 profile 显式覆盖它们。继承来的文件对该 profile 进程是只读的——默认 profile 文件的旧格式迁移仅在默认 profile 自己运行时发生。

在 macOS 和 Linux 上，已存在的 `$XDG_DATA_HOME/omp`、`$XDG_STATE_HOME/omp` 或 `$XDG_CACHE_HOME/omp` 可以重定位对应的 data、state 或 cache 路径。对于命名 profile，OMP 仅当该类别已经包含 `omp/profiles/<name>` 时才使用 XDG 类别；否则该类别保持在 `~/.omp/profiles/<name>` 下。依赖 XDG 路径之前请先运行 `omp config init-xdg`。

其他来源基础目录不按 profile 划分，在每个 profile 下加载完全相同：项目级基础目录（`<cwd>/.omp`）以工作目录为键。在本文档中，除非讨论的是环境变量覆盖或 XDG 路径，否则请将 `~/.omp/agent` 理解为活动 profile 的 agent 目录的简写。

## 重要约束

`src/config.ts` 中的通用辅助函数**不**将 `.pi` 纳入来源发现顺序。

---

## 2) 核心发现辅助函数（`src/config.ts`）

## `getConfigDirs(subpath, options)`

返回有序条目：

- 用户级条目在前（`~/.omp/agent`）
- 随后是项目级条目（`<cwd>/.omp`）

选项：

- `user`（默认 `true`）
- `project`（默认 `true`）
- `cwd`（默认 `getProjectDir()`）
- `existingOnly`（默认 `false`）

此 API 用于基于目录的配置查找（命令、钩子、工具、agent 等）。

## `findConfigFile(subpath, options)` / `findConfigFileWithMeta(...)`

在有序基础目录中搜索第一个存在的文件，返回首个匹配（仅路径或路径+元数据）。

## `findAllNearestProjectConfigDirs(subpath, cwd)`

向上遍历父目录，返回**最近的存在 `.omp` 目录**。

当你希望项目配置从祖先目录继承时使用（monorepo/嵌套工作区行为）。

---

## 3) 文件配置包装器（`src/config/config-file.ts` 中的 `ConfigFile<T>`，由 `src/config.ts` 重新导出）

`ConfigFile<T>` 是用于单个配置文件的 schema 校验加载器。

支持的格式：

- `.yml` / `.yaml`
- `.json` / `.jsonc`

行为：

- 根据提供的 omptype schema 校验解析后的数据。
- 当 `.yml` 缺失时，`.yml` 目标会回退到同级的 `.yaml`；已存在的 `.yaml` 还会抑制 JSON 迁移。`.yaml` 目标不会回退到 `.yml`。
- `.json` 和 `.jsonc` 均按 JSONC 解析。
- 缓存加载结果直到 `invalidate()`。
- 通过 `tryLoad()` 返回三态结果：
   - `ok`
   - `not-found`
   - `error`（带 schema/解析上下文的 `ConfigError`）

仍支持遗留迁移：

- 如果目标路径为 `.yml`/`.yaml`，同级的 `.json` 会自动迁移一次（`migrateJsonToYml`）。

---

## 4) 设置解析模型（`src/config/settings.ts`）

### 定义（`src/config/registry.ts`）

每个设置在其所属域的 settings 模块中通过 `register({ id, type, default, env?, protocolDefault?, validate?, pathScoped?, credential?, ui? })` 声明一次（例如 `src/tools/settings.ts`、`src/session/settings.ts`、`src/config/model-settings.ts`）。`src/config/all-settings.ts` 按设置面板顺序导入每个域。`register` 返回类型化的 `Setting` 句柄（`cfgX`）；代码通过它读写，而非字符串键：

- `cfgX.get(scope)` —— 有效值；`scope` 是 `Settings` 实例或任何携带一个实例的对象（`AgentSession`、`ToolSession`）。读取按 scope 记忆化。
- `cfgX.set(scope, v)` —— 写入**全局**层并排队后台保存；定义类型拒绝的值会抛错。
- `cfgX.unset(scope)` —— 从全局层移除该键（即 `omp config reset` 和清空设置面板文本字段所做的操作），以便后续默认值变更仍能生效。
- `cfgX.setEntry(scope, key, v)` / `cfgX.setMember(scope, item, { member })` —— 写入 record 设置的一个条目（`undefined` 会移除它）或在全局层中添加/移除 list 设置的一个项；保存时仅变更 `config.yml` 中该条目或项，因此另一个层（`--config` 覆盖层）提供的条目永远不会落在这里。
- `cfgX.override(scope, v)` / `cfgX.clearOverride(scope)` —— 仅运行时覆盖，永不持久化。
- `cfgX.map(fn)` / `combine({...}, fn)` —— 记忆化的派生值；`.listen(scope, cb)` 观察句柄或派生值的变更。
- `cfgX.provenance(scope)` —— 提供值的层：`"env" | "runtime" | "overlay" | "project" | "global" | "default"`。
- `cfgX.layered(scope)` —— 仅来自设置层的值，忽略环境变量（设置面板显示和编辑的内容）。

配置值若不符合声明的类型（或枚举值），会被忽略并给出警告，使用默认值；定义的 `validate` 在加载时、每次重载时以及每次写入前拒绝格式错误的值。keep-last-good watcher 重载，以及合并对 `config.yml` 外部编辑的保存，会仅将无效文件所在层保持在其最后的有效值（警告会指出该文件），而其他层仍会刷新。配置的 `null` 通常视为未设置。诸如 model roles 和 model presets 的 record 条目可在 runtime 或 overlay 层使用 `null` 作为 tombstone 来隐藏下层条目；project/global 的 null 条目保持未设置。

### 层（`src/config/settings.ts`）

有效优先级（从高到低）：

1. 定义上声明的环境变量（`env: "NAME"`），由设置的类型解析；无法解析的文本视为未设置。布尔值遵循 `parseFlag`：空为未设置，`1`/`y`/`true`/`yes`/`on`（大小写均可）为 true，其他任何文本为 false
2. 运行时覆盖：内存中、非持久化
3. 配置覆盖：`PI_CONFIG_FILES`（平台路径列表），随后是重复的 `omp --config <path>` 文件；全部按 `config.yml` 风格的 YAML 加载，仅对当前进程生效
4. 项目设置：通过 settings 能力发现（来自各提供者的 `settings.json` 和 `config.yml`）
5. 全局设置：`~/.omp/agent/config.yml` 和 `config.yaml` 中第一个存在的文件
6. 定义默认值

定义也可以声明 `env: { name, fallback: true }`：该变量仅替换默认值，任何层配置的非 null 值都胜出（`SEARXNG_BASIC_*` 使用此机制）。`fallback: "blank"` 还允许该变量胜过配置的空字符串或空白字符串（`SEARXNG_ENDPOINT`、`SEARXNG_TOKEN` 和 `MNEMOPI_EMBEDDING_MODEL` 使用此机制）。

在覆盖列表中，后出现的文件覆盖先出现的文件（`PI_CONFIG_FILES` 条目先于 `--config` 文件加载）。覆盖路径相对于当前活动项目目录解析（在 `~` 展开之后）。

定义了 `protocolDefault: ["rpc", "acp"]` 的定义会让 RPC/ACP 宿主从定义默认值开始：启动时 `applyProtocolDefaults`（`src/main.ts`）将默认值固定为软运行时覆盖，除非该值已被配置。该固定会在以下情况被释放：对该设置执行 `cfgX.set`/`cfgX.unset`/`cfgX.setEntry`/`cfgX.setMember`（设置面板、agents hub、`cfg://`）；一次重载发现某个持久化层配置了它（RPC 文件监视器捕获的 `config.yml` 编辑）；以及重新确定 scope 或克隆到配置了它的项目中（ACP 会话自己的项目配置）。

子代理接收 `parent.overlay(overrides)`：读取实时穿透到父代理，而覆盖和后续写入留在子代理中且永不持久化。

通用设置句柄写入目标是全局层；配置覆盖是只读的。Model roles 有显式的项目写入 API：`setProjectModelRole()` / `clearProjectModelRole()` 更新项目层，并仅将变更的角色持久化到 `<cwd>/.omp/config.yml`。如果已存在的运行时覆盖会遮蔽该角色，设置项目角色会临时替换它；清除则移除该运行时槽位。原始覆盖会被捕获，以便在切换项目 scope 时恢复。

### 设置加载失败

- 缺失的全局/项目 YAML 视为空配置。
- 无效的全局或原生项目 YAML 会在文件锁下移动到唯一的 `.broken-<timestamp>-<pid>-<uuid>` 同级文件，随后启动失败并给出原始路径和备份路径。不可读文件失败且不会被移动。
- 每个 `PI_CONFIG_FILES` / `--config` 覆盖都是严格的：缺失文件、无效 YAML 和非 mapping 文档根均为硬错误。覆盖文件不会被隔离。

## 仍然生效的迁移行为

启动时，如果全局 `config.yml` 和 `config.yaml` 都不存在：

1. 从 `~/.omp/agent/settings.json` 迁移（成功后重命名为 `.bak`）
2. 与来自 `agent.db` 的遗留 DB 设置合并（DB 值赢得冲突）
3. 将合并结果写入 `config.yml`

`#migrateRawSettings` 中的字段级迁移：

- `queueMode` -> `steeringMode`
- 遗留扁平 `theme: "..."` -> `theme.dark/theme.light` 结构

---

## 5) 能力/发现集成

大多数非核心配置加载通过能力注册表（`src/capability/index.ts` + `src/discovery/index.ts`）进行。

## 提供者排序

提供者按数值优先级排序（高者优先）。完整集合：

- Native OMP（`builtin.ts`）：`100`
- OMP plugins（`omp-plugins`）：`90`
- Claude：`80`
- Agent Plugins standard（`agent-plugins`）：`75`
- Codex / agents / Claude plugins marketplace：`70`
- OpenCode：`55`
- agents-md（`AGENTS.md` 文件）/ claude-md（独立 `CLAUDE.md` 文件）：`10`
- mcp-json / ssh-json / managed-skills（auto-learn）：`5`
- ssh-config（`~/.ssh/config` 主机别名）：`3`
- Built-in default rules（`builtin-defaults`）：`1`

```text
Provider precedence (higher wins)

native (.omp)           priority 100
omp-plugins             priority  90
claude                  priority  80
agent-plugins           priority  75
codex / agents /
  claude-plugins        priority  70
opencode                priority  55
agents-md / claude-md   priority  10
mcp-json / ssh-json /
  managed-skills        priority   5
ssh-config              priority   3
builtin-defaults        priority   1
```

## 去重语义

能力定义了一个 `key(item)`：

- 相同 key => 首个条目胜出（更高优先级/更早加载的条目）
- 无 key（`undefined`）=> 去重，保留所有条目

相关 key：

- skills：`name`
- tools：`name`
- hooks：`${type}:${tool}:${name}`
- extension modules：`name`
- settings：无去重（保留所有条目）

---

## 6) 原生 `.omp` 提供者行为（`packages/coding-agent/src/discovery/builtin.ts`）

原生提供者（`id: native`）从以下位置读取原生配置：

- 项目：`<cwd>/.omp/...`
- 用户：`~/.omp/agent/...`

### 目录准入规则

- 斜杠命令、目录规则、提示词、指令、钩子、工具、扩展模块和设置仅在根目录存在且非空时才使用项目/用户根目录。
- 技能扫描 `<ancestor>/.omp/skills`：从当前工作目录向上直到仓库根/主目录边界的每个祖先，加上 `~/.omp/agent/skills`，且不要求根 `.omp` 目录本身非空。
- `SYSTEM.md`、`SYSTEM_TEMPLATE.md`、`RULES.md` 和 `.omp/AGENTS.md` 直接读取用户级文件，项目文件则使用最近的、非空的祖先 `.omp` 目录。项目系统提示词条目先于用户条目加载。`RULES.md` 成为始终应用的粘性规则。关于完整的 `SYSTEM.md` / `APPEND_SYSTEM.md` 契约，参见 [`docs/system-prompt-customization.md`](/notes/omp/system-prompt-customization/)。
- MCP 不使用非空根目录准入辅助函数。它直接读取项目 `.omp/mcp.json` 然后 `.omp/.mcp.json`，随后是用户 `mcp.json` 然后 `.mcp.json`。

### 按 scope 加载

- 技能：`<ancestor>/.omp/skills/*/SKILL.md` 和 `~/.omp/agent/skills/*/SKILL.md`
- 托管技能：`~/.omp/agent/managed-skills/*/SKILL.md`，通过独立的优先级 5 提供者；来自任何其他提供者的手写技能在名称冲突时胜出。发现是无条件的；`autolearn.enabled` 控制写入/提示，而非加载。
- 斜杠命令：`commands/*.md`
- 规则：`rules/*.{md,mdc}` 加上顶层 `RULES.md`
- 提示词：`prompts/*.md`
- 指令：`instructions/*.md`
- 钩子：`hooks/pre/*`、`hooks/post/*`
- 工具：`tools/*.{json,md,ts,js,sh,bash,py}` 和 `tools/<name>/index.ts`
- 扩展模块：在 `extensions/` 下发现（+ 遗留 `settings.json.extensions` 字符串数组）
- Settings 能力：`settings.json`，然后 `config.yml`
- 上下文文件：`.omp/AGENTS.md`；独立的祖先 `AGENTS.md` 文件由低优先级 `agents-md` 提供者单独加载

### 最近项目查找的细节

对于 `SYSTEM.md`、`SYSTEM_TEMPLATE.md`、`RULES.md` 和 `.omp/AGENTS.md`，原生提供者向上走到最近的、非空的项目 `.omp` 目录。

## 7) 主要子系统如何使用配置

## Settings 子系统

- `Settings.init()` 按上述优先级加载全局 YAML 文件、已发现的项目设置、`PI_CONFIG_FILES` / `--config` 覆盖和运行时覆盖。
- 只有 `level === "project"` 的能力条目才会合并进项目层。

### 会话标题提示词覆盖

在任意通用配置基础目录中创建 `TITLE_SYSTEM.md`：

```text
# ~/.omp/agent/TITLE_SYSTEM.md
Generate a session name using lowercase `<type>:<primary-objective>`.
```

- 缺失 `TITLE_SYSTEM.md` 时保留内置标题提示词。新会话的第一个标题随后来自其首次回复的分叉：当回复的第一个文本块或工具调用块开始时，会话自己的模型在缓存前缀上以旁路回合回答 `src/prompts/system/title-fork.md`，命名标题并附带卡片索引（Nerd Fonts 图标、emoji、1-6 字符代码），窗口标题显示为 `<icon> <CODE>: <title>`。当分叉失败、超时、拒绝或回复从未开始时，微型标题模型接管。
- 存在 `TITLE_SYSTEM.md` 时，第一个标题跳过该分叉，由带覆盖的微型标题模型生成，重新规划刷新同样如此。
- 发现时先检查当前项目目录（`<cwd>/.omp`），然后是用户基础目录（`~/.omp/agent`）。与原生 `SYSTEM.md` 不同，项目标题发现**不**遍历祖先目录。
- 该覆盖仅替换自动会话标题生成的系统提示词；正常的 `SYSTEM.md` / `APPEND_SYSTEM.md` 提示词定制不受影响。
- 在线路径要求标题模型将标题包裹在 `<title>...</title>` 中，并从文本中宽松解析（普通句子、截断/未闭合标签或多余的 `{"title": "..."}` JSON 回显也都能工作）。`TITLE_SYSTEM.md` 覆盖会在其后追加 wrap-in-`<title>` 指令。本地微型标题路径保留 `<title>...</title>` 的预填充/停止包装器，并将该文件作为其系统回合。

## 技能子系统

- `extensibility/skills.ts` 通过 `loadCapability(skillCapability.id, { cwd })` 加载。
- 应用来源开关和过滤器（`ignoredSkills`、`includeSkills`、自定义目录）。
- 遗留命名的开关仍然存在（`skills.enablePiUser`、`skills.enablePiProject`），但它们门控的是原生提供者（`provider === "native"`）。

## 钩子子系统

- `discoverExtensionPaths()`（在 `extensibility/extensions/loader.ts` 中）将来自 hook 能力的 `.ts`/`.js` 钩子路径追加到扩展模块列表。
- 这些模块随后像任何其他扩展一样通过扩展加载器和运行器加载和运行。

## 工具子系统

- `discoverAndLoadCustomTools()` 从 tool 能力 + 插件工具路径 + 显式配置的路径解析工具路径。
- 声明式 `.md/.json` 工具文件仅含元数据；可执行加载期望代码模块。

## 扩展子系统

- `discoverAndLoadExtensions()` 加载原生扩展模块能力条目、JS/TS 钩子工厂、已安装插件入口点和显式配置的路径。
- 环境扩展模块能力发现被显式限制为 `provider: "native"`；此步骤不扫描外部提供者。

---

## 8) 可依赖的优先级规则

使用这个心智模型：

1. `config.ts` 中的来源目录顺序决定候选路径顺序。
2. 能力提供者优先级决定跨提供者优先级。
3. 能力 key 去重决定冲突行为（带 key 的能力首个胜出）。
4. 子系统特定的合并逻辑可进一步改变有效优先级（尤其是设置）。

### Settings 特定注意点

Settings 能力条目不去重；`Settings.#loadProjectSettings()` 按返回顺序深度合并项目条目，因此后出现的条目覆盖先出现的。提供者按优先级从高到低访问，这意味着低优先级提供者的设置可能覆盖高优先级设置。在原生提供者内部，项目 `config.yml` 跟在 `settings.json` 之后并覆盖它。随后原生 `.omp/config.yml` 的 model roles 作为权威项目 model-role 层重新应用。

---

## 9) 仍存在的遗留/兼容行为

- 针对以 YAML 为目标的文件的 `ConfigFile` JSON -> YAML 迁移。
- 从 `settings.json` 和 `agent.db` 到 `config.yml` 的设置迁移。
- 字段迁移覆盖已重命名/移除的设置和值形状变更，包括 `queueMode`、changelog 设置、扁平 `theme`、已弃用的图像工具设置、任务隔离/急切设置、已移除的编辑与压缩模式、`inlineToolDescriptors`、状态栏段、提供者/搜索设置、记忆/hindsight 设置以及嵌套叶子重命名。当前详尽列表请查阅 `Settings.#migrateRawSettings()`。
- 遗留设置名 `skills.enablePiUser` / `skills.enablePiProject` 仍然是原生技能来源的生效门控。

如果这些兼容路径在代码中被移除，请立即更新本文档；当前仍有若干运行时行为依赖它们。
