---
title: "系统提示词自定义"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/system-prompt-customization'
published: true
---
介绍 coding agent 如何组装其系统提示词，以及用户可以通过 `SYSTEM_TEMPLATE.md`、`SYSTEM.md`、`APPEND_SYSTEM.md`、`TITLE_SYSTEM.md` 和 CLI 标志控制哪些部分。程序化 API 选项在暴露相同路由或完整替换能力的地方会单独指出。

主要实现：

- `packages/coding-agent/src/main.ts`（`applyResolvedSystemPromptInputs`）
- `packages/coding-agent/src/sdk.ts`（`CreateAgentSessionOptions`、提示词构造）
- `packages/coding-agent/src/system-prompt.ts`（`discoverSystemPromptOverride`、`buildSystemPrompt`、`BuildSystemPromptOptions`）
- `packages/coding-agent/src/prompts/system/system-prompt.md`（默认指令模板）
- `packages/coding-agent/src/prompts/system/custom-system-prompt.md`（纯文本 `SYSTEM.md` 模板）
- `packages/coding-agent/src/prompts/system/project-prompt.md`（生成的 `<project-context>` 页脚）

## 块布局与提示词缓存

面向 provider 的提示词是一个有序块数组。与 cwd 无关的静态块排在前面：块 0（默认、自定义或模板指令块）以及 eval-prelude 指引。所有由工作目录派生的部分随后放在一个尾部页脚块中，该块以 `<project-context>` 开头：工作站数据、带路径的上下文文件（`<repo-rules>`）、`<dir-context>` 指针、`<workspace-tree>`、`<workspace-roots>`、活动嵌套仓库上下文、最终完成要求以及追加文本。任务子代理会在页脚之后追加各自的每派生角色/任务块。

在 Anthropic 上，系统缓存断点落在第一个 `<project-context>`（或 `<memories>`）块之前的最后一个块上，因此同一 agent 在不同目录中的会话和子代理派生（例如每个任务一个 git worktree）会共享静态提示词作为缓存前缀。其他 provider 收到相同的排序块。

## 输入与优先级

| 输入                                   | 来源                 | 效果                                                                                                                             |
| --------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--system-prompt-template <path>`       | CLI                    | 严格将 `<path>` 作为模板源读取，并替换内置的默认指令块。自定义提示词最高优先级。 |
| `--system-prompt <text-or-file>`        | CLI                    | 现有的纯文本自定义路由。自定义提示词最高优先级。与模板标志互斥。                     |
| `SYSTEM_TEMPLATE.md`                    | 发现的配置文件 | 原始模板源。仅在未提供显式覆盖且未发现 `SYSTEM.md` 时使用。                              |
| `SYSTEM.md`                             | 发现的配置文件 | 现有的纯文本自定义路由。仅在未提供显式覆盖时使用。                                                 |
| `--append-system-prompt <text-or-file>` | CLI                    | 向渲染后的提示词中添加纯文本。追加最高优先级。                                                                 |
| `APPEND_SYSTEM.md`                      | 发现的配置文件 | 现有的纯文本追加路由；在追加标志缺省时使用。                                                             |
| `systemPromptTemplates`                 | `config.yml` 设置   | 按模型的模板文件。仅当上述自定义提示词均不适用时使用。参见[按模型模板](#per-model-templates)。 |

**CLI 优先级：** 显式的 `--system-prompt` 或 `--system-prompt-template` 标志优先于发现的 `SYSTEM_TEMPLATE.md` 和 `SYSTEM.md`；显式的 `--append-system-prompt` 优先于发现的 `APPEND_SYSTEM.md`。两个自定义提示词标志互斥，同时提供会明确失败。显式提供的空 `--system-prompt` 字面量仍算作显式指定，并会抑制自定义提示词发现。

程序化 API 选项使用独立的契约，而不是 CLI 标志；参见[程序化 API 选项](#programmatic-api-options)。

该空字面量会抑制发现的 `SYSTEM.md` 和 `SYSTEM_TEMPLATE.md`，但不会禁用 OMP 生成的指令；只有程序化的 `CreateAgentSessionOptions.systemPrompt` 完整替换选项才会这样做。

在没有显式自定义源时，发现顺序为先项目级、后用户级。在每个作用域内，字面量优先于模板：项目 `SYSTEM.md` 优先于项目 `SYSTEM_TEMPLATE.md`，后者优先于用户 `SYSTEM.md`，再优先于用户 `SYSTEM_TEMPLATE.md`。`SYSTEM.md` 是长期确立的覆盖方式，因此现有字面量会持续有效，直到其作者有意移除它并改用模板。这两个文件名都通过相同的能力提供者解析，因此祖先向上查找（从嵌套 cwd 到仓库根目录 `.omp`）以及 `.agent` / `.agents` 目录对模板的作用与对字面量的作用完全一致。

原生用户路径跟随活动 profile：使用 `omp --profile work` 时，`~/.omp/agent` 变为 `~/.omp/profiles/work/agent`。`PI_CONFIG_DIR` 会更改原生配置目录名称。能力发现（`SYSTEM.md`、`SYSTEM_TEMPLATE.md`）和共享配置基址查找（`APPEND_SYSTEM.md`、`TITLE_SYSTEM.md`，后者仅搜索 `<cwd>/.omp/` 和 agent 目录）都通过 `getAgentDir()` 解析原生用户基址，因此在默认 profile 下，`PI_CODING_AGENT_DIR` 会重定位这四个文件；具名 profile 会忽略它。显式的 CLI 标志或程序化 API 选项仍优先于所有发现的文件。共享配置目录契约参见[配置用法](/notes/omp/config-usage/)。

`--system-prompt-template <path>` 是严格的文件路径：缺失、不可读、空或格式错误的模板都是错误，绝不会被当作字面提示词。发现到的空 `SYSTEM_TEMPLATE.md` 会被跳过（若存在发现的字面量，它已在发现阶段胜出）。由 `buildSystemPrompt()` 直接发现的格式错误模板会发出警告并渲染内置提示词。CLI 发现会将加载的源作为显式 SDK 模板转发，因此发现到的格式错误模板会导致 CLI 启动失败。同作用域的字面量总是在发现阶段胜出，因此字面量旁的格式错误模板永远不会被渲染。发现的模板通过能力发现只读取一次；之后的运行时重建会重新渲染该内存中的源。

### 文本或文件解析

现有的纯文本标志保留其解析规则。对于单行的 `--system-prompt` 或 `--append-system-prompt` 值，OMP 首先尝试将该值作为文件路径读取。如果读取失败是因为路径不存在（或路径过长），该值会被按字面使用。包含换行的值会直接按字面使用，不进行文件读取。其他文件读取失败会记录日志，原始值仍按字面使用。此回退**不**适用于 `--system-prompt-template`。

## 纯文本 `SYSTEM.md` 替换了什么

`SYSTEM.md` 不会变成原始的、唯一的系统消息。CLI 将其存储为 `CreateAgentSessionOptions.customSystemPrompt`，并且 `buildSystemPrompt` 会渲染 `custom-system-prompt.md` 而不是默认的 `system-prompt.md`。

纯文本自定义模板保留以下生成的内容面：

- 自定义文本；
- 发现的技能；
- 始终应用的规则以及规则手册列表；
- 启用时的密钥脱敏指引。

独立的 `<project-context>` 页脚仍然保留，并承载工作站数据、发现的上下文文件、更深层目录上下文指针、可选的工作区信息、活动嵌套仓库上下文、最终完成要求以及追加文本。可选的额外系统块（如 computer-tool 安全）在适用时也会保留。面向 provider 的可调用工具 schema 仍由面向 provider 的会话生成。

消失的是默认指令模板独有的内容：其内置的角色/个性文本、工具清单与通用工具策略、internal-URL 目录、探索/委派/工作流规则，以及已挂载工具的命令目录。生成的技能和规则**不会**丢失；内置的纯文本自定义模板会显式渲染它们。

后果：

- 要在保留完整默认提示词的同时添加少量指令，请仅使用 `APPEND_SYSTEM.md` 或 `--append-system-prompt`。
- 要替换默认指令模板同时保留内置纯文本自定义的生成部分，请使用 `SYSTEM.md` 或 `--system-prompt`。
- 如果纯文本自定义提示词仍需要默认的工具策略或工作流，请自行复制并维护所需指引；不支持从 `system-prompt.md` 选择性继承。

### 追加内容的放置位置

在没有 `SYSTEM.md` 或 `SYSTEM_TEMPLATE.md` 时，追加文本会渲染在 `project-prompt.md` 末尾，位于默认指令块和项目/环境内容之后。

使用 `SYSTEM.md` 时，追加文本同样渲染在 `project-prompt.md` 末尾；`custom-system-prompt.md` 承载自定义文本、技能和规则，而页脚（包含上下文文件和追加文本）跟随该块。

使用 `SYSTEM_TEMPLATE.md`（或 `--system-prompt-template`）时，追加文本仍由常规项目/页脚路由生成；原始模板控制块 0，且不会隐式获得追加文本的副本。

OMP 生成的追加内容（用于已启用的记忆/自动学习功能和 MCP 指引）会在用户提供的追加文本之前合并。
这些生成的块可能以 `## MCP Server Instructions` 结尾，其中的文本声明自身由服务器控制且未经验证。每当某个生成的块位于用户提供的文本之前时，该文本会渲染在自己的 `## User Instructions` 标题下，以免被读成服务器所有部分的末尾段落。单独出现时——没有生成的块——追加文本会原样输出，不带标题。

## 按会话类型的输入

哪些自动输入会进入每种会话。输入仅在其存在或启用时才生效，“个性”指默认模板的个性块。Advisor 构建专用提示词，其中还包含记忆指令以及共享指令和每 advisor 指令；`WATCHDOG.md` 中的 `@path` 导入会被展开。

| 会话类型         | `AGENTS.md`  | `CLAUDE.md`  | `APPEND_SYSTEM.md` / `--append-system-prompt` | MCP 工具 | MCP 服务器指令 | `WATCHDOG.md` | 个性 |
| ---------------- | ------------- | ------------------------- | --------------------------------------------- | --------- | ----------------------- | ------------- | ----------- |
| 主会话     | 发现    | 发现                | 是                                           | 是       | 是                     | 否            | 已配置  |
| 任务子代理    | 不继承 | 继承                 | 否                                            | 继承 | 继承               | 否            | `none`      |
| 顾问/看门狗 | 继承     | 继承                 | 否                                            | 否        | 否                      | 是           | 无        |

1. 任务子代理会丢弃所有 basename 为 `agents.md`（不区分大小写）的上下文文件，无论它是从父级继承还是为额外工作区根发现的，包括用户级的 `~/.omp/agent/AGENTS.md`。通过 `@` 导入拉入的文本不会被过滤。
2. 上下文发现会按目录深度选择一个用户文件和一个项目文件，更高优先级的提供者胜出。其他工具的家目录文件永远不会被读取。支持独立的 `CLAUDE.md`。
3. 任务 agent 的 `tools:` 列表不会移除 MCP 工具或服务器指令：这些工具仍在顶层或作为 bash 工具命令可用。计划模式任务和受限会话的子级运行时会使用 `restrictToolNames`，它会丢弃这两者。

## 模板路由

`SYSTEM_TEMPLATE.md` 和 `--system-prompt-template <path>` 从文件中选择原始模板源。程序化调用方也可以改为通过 `CreateAgentSessionOptions.systemPromptTemplate` 或 `buildSystemPrompt({ systemPromptTemplate })` 传入原始源；这些程序化选项本身就是模板，而不是路径。每条路由都会替代内置的 `system-prompt.md` 进行渲染，并与该内置模板使用相同的实时数据。

块 0 之外的生成块保持正常：`<project-context>` 页脚（包括生成的上下文、活动嵌套仓库上下文和追加材料）、computer safety 以及 provider 工具 schema 都会被保留。通常位于内置模板内的数据驱动部分不会凭空追加。`skills`、`rules`、`alwaysApplyRules`、`toolInventory`、`internalUrls`（会话中每个可用的内部 URL scheme 渲染一行）、`internalUrlReference`（那些行省略的子路径、查询和限制语法，每个 scheme 一行；内置模板仅在 `read` 缺失时内联它，因为 `read help://read/urls` 会按需提供）、`mountedCommands`、`toolCommandDocs` 和 `hasDynamicToolCommands` 可供模板使用，但只有模板引用时才输出。具体而言，省略 `{{toolInventory}}` 或 `{{toolCommandDocs}}` 就会省略该块内目录。内置模板的 `# Tool Commands` 部分由 `{{#if mountedCommands.length}}` 控制：它说明每个列出的工具也是 `{{toolRefs.bash}}` 中的命令，其 `--help` 用法派生自其 schema，然后插入 `{{toolCommandDocs}}` 以提供目录和内联用法。已挂载工具的 `{{toolRefs.<tool>}}` 是其裸名称，也是要运行的命令；当任一已挂载命令带有动态摘要时，`hasDynamicToolCommands` 为 true。挂载通知渲染 `tool-command-mount-notice.md`，已挂载 MCP 指引渲染 `mcp-tool-command-guidance.md`。挂载通知去重遵循渲染输出：只有当渲染后的块 0 实际包含 `toolCommandDocs` 文本时，重建才会认领目录名称，因此引用 `{{toolCommandDocs}}` 的模板会保留去重，而省略该部分的模板则保持诚实。纯文本自定义提示词路由（`SYSTEM.md` / `--system-prompt`）从不认领它。

生成的项目/页脚路由已经渲染了一次 `contextFiles` 和 `appendPrompt`。模板不应在块 0 中渲染这些字段，除非有意想要重复副本。

当 `{% for %}` 迭代将每个上下文文件和技能渲染在各自的行上时，`/context` 会将其显示在各自类别中。内联列出技能的模板会将其保留在 System Prompt 中。指令文件来自项目块，因此模板不会影响其归属。

使用生效的会话设置和实时工具数据，而不是复制今天的渲染文本。渲染任务子代理的提示词时，`subagent` 为 true；内置模板用它来将验证职责替换为移交给主 agent。`eagerTasks` 和 `eagerTasksAlways` 反映会话启动时捕获的任务设置，而 `toolCommandDocs`、`toolInventory` 和 `toolRefs` 在每次提示词重建时反映已挂载工具命令和工具状态。`toolCommandDocs` 还反映该次重建所使用的 `tools.commandDocs` / `tools.commandInline` 设置。

该语言使用 Jinja 风格子集外加三个扩展：循环分隔符、空值合并和 slot。`{{ expr }}` 输出表达式；可用 `{% if %}` / `{% elif %}` / `{% else %}` / `{% endif %}`、`{% for %}` / `{% else %}` / `{% endfor %}`、`{% set %}`、`{% raw %}` 和 `{# comments #}`。表达式支持字面量；属性和索引访问；`not`、`and`、`or`；比较；`in`；`+`、`-` 和 `~`；条件表达式；以及 defined 测试。过滤器包括 `join`、`length`、`default`、`tojson`、`plural`、`wrap`、`trim`、`yield_schema`、`format` 和 `indent(width)`。

- `{% for x in xs if predicate sep ", " %}{{ x }}{% else %}none{% endfor %}` 在过滤后的迭代之间插入字符串分隔符，从不插在第一个之前或最后一个之后。过滤器是可选的，`sep` 也是可选的；分隔符表达式在需要时于外层作用域求值一次，并且必须产生字符串。分隔符循环体周围的仅标签边界行属于布局：多行和单行循环体渲染结果相同。使用 `sep "\n\n"` 可在迭代之间恰好产生一个空行。当没有项通过过滤器时，`else` 分支仍会执行。
- `{{ value ?? "fallback" }}` 仅对 null 或 undefined 使用回退值，惰性求值，并保留 `false`、`0` 和 `""` 等值。`??` 右结合，优先级低于 `or` 且高于内联 `if … else`。相比之下，`value | default("fallback")` 还会替换假值。
- `{% slot name %}` 声明一个没有结束标签的空命名块。它在追加、前置、替换、元数据和类型方面表现得像 `{% block name %}{% endblock %}`。

插入模板的值为数据，而非第二次模板处理：`toolCommandDocs`、上下文文件、工具描述或其他值中看起来像模板的文本不会被递归渲染。

应将此边界两侧都视为提示词输入。像保护其他系统级配置一样保护模板文件，并在将工作区、扩展、MCP 和已挂载工具命令描述视为受信任策略之前先审查它们；动态命令摘要是第三方文本。CLI 在启动时读取模板文件一次。程序化原始源已在内存中。之后的运行时提示词重建会使用当前实时数据和设置重新渲染该内存中的源，但不会重新读取已更改的文件；编辑文件后请重启 OMP。

## 纯文本与模板契约

`SYSTEM.md`、`APPEND_SYSTEM.md`、`--system-prompt` 和 `--append-system-prompt` 仍为纯文本。它们是插入内置模板的值；其内容不会被递归编译。

`SYSTEM.md`、`APPEND_SYSTEM.md` 以及传递给 `--append-system-prompt` 的文件中的 `@path` 导入，会像在上下文文件中一样相对于导入文件展开。字面量 `--append-system-prompt` 文本按原样使用。

例如，如果 `SYSTEM.md` 包含：

```text
Working in
{{cwd}}
on
{{date}}.
{% if internalUrls %}Internal URLs available.{% endif %}
```

这些字面字符会原样到达模型。`cwd`、`skills`、`rules` 和 `toolRefs` 等内部值在纯文本路由中仍是私有实现细节。日历日期不作为模板值暴露——它随首个用户回合的每请求提醒一起传递，同时携带会话 cwd。

只有选择启用的 `SYSTEM_TEMPLATE.md` / `--system-prompt-template` / `systemPromptTemplates` / 程序化 `CreateAgentSessionOptions.systemPromptTemplate` 和 `buildSystemPrompt({ systemPromptTemplate })` 路由会编译模板。用户编写的模板将缺失值渲染为空。显式指定的格式错误或空模板会明确失败，绝不会降级为纯文本。发现的空模板会被跳过。由 `buildSystemPrompt()` 发现的格式错误模板会发出警告并回退到内置提示词；CLI 发现到的源会作为显式 SDK 输入转发，因此会在模板语法格式错误时失败。

## 实践示例

### 向默认提示词添加规则

在不存在 `SYSTEM.md` 或 `SYSTEM_TEMPLATE.md` 的情况下创建 `APPEND_SYSTEM.md`：

```text
# ~/.omp/agent/APPEND_SYSTEM.md
Prefer Bun APIs over Node APIs in this project.
When you change a public function, run `bun check` before yielding.
```

### 提供自定义基础提示词

```text
# <cwd>/.omp/SYSTEM.md
You are a code reviewer. Read changes, surface concrete issues, and never edit files.
Cite paths with backticks.
```

OMP 仍会添加生成的上下文、技能、规则以及项目/环境页脚，但不会添加默认指令模板的工具和工作流指引。

### 迁移内置提示词

1. 将 `packages/coding-agent/src/prompts/system/system-prompt.md` 复制到 `~/.omp/agent/SYSTEM_TEMPLATE.md` 或 `<cwd>/.omp/SYSTEM_TEMPLATE.md`。
2. 编辑正文，同时保留所需的模板语句和实时数据占位符。
3. 绝不要复制渲染后的 `/dump` 提示词：它会冻结设置、工具目录和已挂载工具命令数据。
4. 更新 OMP 时，将你的模板与随附源路径进行 diff。
5. 移除或重命名任何同作用域的 `SYSTEM.md`：发现的字面量优先于发现的模板，因此只有字面量消失后模板才会生效。

### 提供模板

创建 `<cwd>/.omp/SYSTEM_TEMPLATE.md`（或将同一文件传递给 `--system-prompt-template`）：

```jinja
# Delegation
{% if eagerTasksAlways %}
After settling the design, MUST delegate substantial work through `{{ toolRefs.task }}`.
{% elif eagerTasks %}
After settling the design, SHOULD delegate substantial work through `{{ toolRefs.task }}`.
{% else %}
Delegate only when the request or repository guidance calls for it.
{% endif %}

# Tools
{{toolInventory}}

{% if mountedCommands %}
# Tool Commands
The commands documented below (not the Tool Inventory above) run inside `{{ toolRefs.bash }}`: `<tool> <positional> [--flag value]`; `<tool> --help` prints usage derived from its schema.
Raw JSON arguments object: `-j '<json>'`, `@file`, or `-` (stdin); bad arguments exit 2 with a usage hint.
{{toolCommandDocs}}
{% endif %}
```

这是一个完整、可运行的 Markdown 模板。它使用语句、表达式和实时字段。它有意引用 `eagerTasksAlways`、`eagerTasks`、`toolInventory`、`mountedCommands`、`toolRefs` 和 `toolCommandDocs`；省略的字段不会自动插入。

### 迁移 Handlebars 模板

旧块语法会被拒绝，并报错指出新语法。普通 `{{variable}}` 和 `{{a.b}}` 仍适用于字符串、数字和布尔值。列表使用 `| join`，结构化值使用 `| tojson`。

在源码检出目录中，运行 `bun scripts/migrate-prompt.ts path/to/SYSTEM_TEMPLATE.md` 预览转换，或运行 `bun scripts/migrate-prompt.ts --write path/to/SYSTEM_TEMPLATE.md` 原地更新文件。转换器会报告不支持的构造，而不是猜测。

| 旧写法 | 新写法 |
| --- | --- |
| `{{#if a}}…{{else}}…{{/if}}` | `{% if a %}…{% else %}…{% endif %}` |
| `{{#unless a}}…{{/unless}}` | `{% if not a %}…{% endif %}` |
| `{{#each xs}}{{name}}{{/each}}` | `{% for x in xs %}{{ x.name }}{% endfor %}` |
| `{{#has tools "lsp"}}…{{/has}}` | `{% if "lsp" in tools %}…{% endif %}` |
| `{{#ifAny a b}}…{{/ifAny}}` | `{% if a or b %}…{% endif %}` |
| `{{#when a "==" b}}…{{/when}}` | `{% if a == b %}…{% endif %}` |
| `{{#list xs}}{{this}}{{/list}}`, `{{join xs ", "}}` | `{{ xs \| join(", ") }}` |
| `{{{raw}}}` | `{{ raw }}` |

### 按模型模板

`config.yml` 中的 `systemPromptTemplates` 将模型选择器子串映射到模板文件。匹配的模板会为该模型替换内置的 `system-prompt.md`：

```yaml
systemPromptTemplates:
  "openrouter/qwen": ~/.omp/agent/prompts/qwen-openrouter.md
  "qwen": ~/.omp/agent/prompts/qwen.md
```

#### 从内置模板开始

每个按模型模板都应基于内置默认指令模板。参考副本：[GitHub 上的 `system-prompt.md`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/prompts/system/system-prompt.md)（检出目录中：[`packages/coding-agent/src/prompts/system/system-prompt.md`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/prompts/system/system-prompt.md)）；请使用与所安装版本匹配的 tag 中的文件。复制该文件，然后针对目标模型调整其正文。它带有从零编写的模板会丢失的工具策略、委派和工作流指引，以及只有该模板才插入的部分（`{{toolInventory}}`、`{{skills}}`、`{{rules}}`、`{{alwaysApplyRules}}`、`{{internalUrls}}`、`{{toolCommandDocs}}`、`{{#if subagent}}`）；省略其中某个部分的模板渲染时就不会包含该部分。遵循[迁移内置提示词](#migrate-the-bundled-prompt)，并在每次 OMP 更新后将你的副本与随附文件进行 diff。

#### 匹配

- 键以不区分大小写的子串方式匹配活动的 `provider/model-id`。
- 当多个键匹配时，无论配置顺序如何，最长的胜出（与 `edit.modelVariants` 规则相同）：上例中 `openrouter/qwen/qwen3-coder` 使用 `qwen-openrouter.md`，其他所有 qwen 模型使用 `qwen.md`。
- 空键会被拒绝。对于适用于所有模型的提示词，请使用 `SYSTEM.md`、`SYSTEM_TEMPLATE.md` 或 `APPEND_SYSTEM.md`。
- 路径必须是绝对路径或以 `~/` 开头。相对路径会被拒绝，因为它们会在每个项目和子代理 worktree 中解析到不同文件。

#### 运行时行为

- 模板同样适用于子代理会话；请保留内置模板中的 `{{#if subagent}}` 分支。
- 当选中的模板发生变化时，提示词会重新渲染：包括 `/model` 和角色切换、重试回退跳转以及会话中对 `systemPromptTemplates` 的编辑。
- 显式和发现的提示词（`--system-prompt`、`--system-prompt-template`、`SYSTEM.md`、`SYSTEM_TEMPLATE.md`）优先；当其中之一适用时不会读取按模型文件。
- 该文件像发现的 `SYSTEM_TEMPLATE.md` 一样读取：文件缺失、为空或格式错误会记录警告并回退到内置提示词。

### 替换个性块

默认模板渲染由 `personality` 设置（`default`、`friendly`、`pragmatic`、`none`）选择的个性块。用户级的 `PERSONALITY.md` 会替换所选预设的文本：

```text
# ~/.omp/agent/PERSONALITY.md
Follow ASD-STE100 Simplified Technical English for all responses.
```

仅检查 agent 目录（默认为 `~/.omp/agent`；支持 profile 和 XDG）——不存在项目级或其他配置基址查找。`personality: none` 仍会完全省略该块（子代理始终以 `none` 运行），打印模式（`-p`、`--mode json`）也是如此，而空文件或不可读文件会记录警告并回退到已配置的预设。

### 自定义自动会话标题

`SYSTEM.md` 和 `APPEND_SYSTEM.md` 不影响标题生成调用。请使用 `TITLE_SYSTEM.md`：

```text
# ~/.omp/agent/TITLE_SYSTEM.md
Generate a session name using lowercase `<type>:<primary-objective>`.
If the message has no concrete task, output exactly `none`.
```

`TITLE_SYSTEM.md` 首先在 `<cwd>/.omp/` 中查找，然后查找 `~/.omp/agent/`，不会向上遍历祖先目录；不搜索 `.claude/` 和 `.codex/` 目录。缺省时，OMP 会从首次回复的 fork 为新会话命名（使用会话自身的模型、在缓存提示词上运行），并以内置的小模型标题提示词作为回退。该覆盖同时用于初始自动标题和 replan 驱动的标题刷新，并会关闭回复 fork：标题来自小标题模型。

即使使用自定义提示词，生成的标题输出也受强制规范化契约约束。OMP 仅考虑第一个去除首尾空白后的行，剥离周围的引号、`<title>...</title>` 标记和末尾标点，并将 `none` 或 `<title/>` 视为“暂无标题”。超过 80 个字符或 12 个词的结果会被拒绝而不是截断。空输出、延迟输出或被拒绝的输出会让会话保持未命名，以便稍后符合条件的标题尝试为其命名。

## 程序化 API 选项

程序化 API 调用方使用独立选项，而不是 CLI 标志：`CreateAgentSessionOptions.systemPromptTemplate` 和 `buildSystemPrompt({ systemPromptTemplate })` 接受原始模板源；`CreateAgentSessionOptions.customSystemPrompt` 是已加载的字面文本，而 `buildSystemPrompt` 的 `customPrompt` 是带路径或字面量解析的纯文本（或者 `resolvedCustomPrompt` 是已加载文本）。

模板源与字面自定义提示词不能组合：`systemPromptTemplate` 在 `CreateAgentSessionOptions` 中与 `customSystemPrompt` 冲突，在 `buildSystemPrompt` 中与 `customPrompt` / `resolvedCustomPrompt` 冲突。这些组合会明确失败，而不是静默选择其一。

## 面向 provider 的完整替换（仅程序化 API）

`CreateAgentSessionOptions.systemPrompt` 是另一个更低层的程序化 API。固定字符串或数组——包括空字符串或空数组——会替换每个 OMP 生成的块，并绕过未使用的系统提示词模板的发现/渲染。它不会绕过选项校验：同时定义 `systemPromptTemplate` 和 `customSystemPrompt` 会被拒绝，即使其中任一值为空，或 `systemPrompt` 是固定替换。回调则接收常规模板/自定义组装后生成的块数组并返回其替换；常规模板发现和错误规则适用于该路由。两种形式都可以省略所有生成的上下文和安全性块。

`CreateAgentSessionOptions.systemPromptTemplate` 是上文描述的组合式程序化 API：它接受原始模板源、替换块 0，并保留 OMP 生成的页脚（上下文、活动仓库上下文、追加文本）、安全性块和 provider 工具 schema。它与 `customSystemPrompt` 互斥。导出的 `buildSystemPrompt({ systemPromptTemplate })` 选项具有相同的原始文本契约和冲突行为；其 `customPrompt` 选项仍为纯文本并支持路径或字面量解析。

CLI 标志和文件**不会**设置 `systemPrompt`：它们选择纯文本/模板自定义路由和追加路由，这些路由继续经过上述 OMP 生成的块。

## 快速参考

| 目标                                                                       | 使用                                                                                                                    |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 在保留完整默认提示词的同时添加指令                 | `APPEND_SYSTEM.md` 或 `--append-system-prompt`                                                                         |
| 用纯文本替换默认指令块                      | `SYSTEM.md` 或 `--system-prompt`                                                                                       |
| 用模板替换默认指令块                      | `SYSTEM_TEMPLATE.md` 或 `--system-prompt-template <path>`                                                              |
| 为特定模型替换默认指令块                  | `systemPromptTemplates` 设置，从 [`system-prompt.md`](https://github.com/can1357/oh-my-pi/blob/main/packages/coding-agent/src/prompts/system/system-prompt.md) 的副本开始 |
| 通过程序化 API 提供原始模板源                    | `CreateAgentSessionOptions.systemPromptTemplate` 或 `buildSystemPrompt({ systemPromptTemplate })`                      |
| 替换每个面向 provider 的系统块                                 | `CreateAgentSessionOptions.systemPrompt`                                                                               |
| 自定义自动会话标题                                         | `TITLE_SYSTEM.md`                                                                                                      |
| 在保留默认提示词其余部分的同时替换个性块 | `PERSONALITY.md`                                                                                                       |
| 在普通用户文件中使用 `{{cwd}}` 或其他内部变量             | 不支持；普通用户内容按原样插入                                                                 |
| 在模板中包含实时设置、工具清单或已挂载工具命令文档          | 引用相应字段，例如 `{{eagerTasks}}`、`{{toolInventory}}` 和 `{{toolCommandDocs}}`       |
| 自动继承选定的默认模板部分                   | 不支持；模板必须引用它需要的数据                                                             |
| 按目录覆盖                                                     | 受支持的项目配置基址；原生 `.omp` 以及 `.agent` / `.agents` 自定义提示词也支持祖先发现 |
| 全局覆盖                                                            | 活动的原生 agent 目录，或另一个受支持的用户配置基址                                               |
