---
title: "web_search"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/web_search'
published: true
---

> 通过已配置的搜索链运行一次网页查询，返回第一个可用的答案/来源，并可选附带引用。

## 源码

- 入口：`packages/coding-agent/src/web/search/index.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/web-search.md`
- 关键协作模块：
   - `packages/coding-agent/src/web/search/provider.ts` — 惰性 provider 注册表；可用性链。
   - `packages/coding-agent/src/web/search/types.ts` — 统一的 `SearchResponse` / `SearchProviderError` 类型。
   - `packages/coding-agent/src/ui/tools/web-search.tsx` / `packages/coding-agent/src/web/search/provider-types.ts` — 转录渲染与共享的响应/provider 类型。
   - `packages/coding-agent/src/web/search/providers/base.ts` — provider 接口与共享参数契约。
   - `packages/coding-agent/src/web/search/providers/utils.ts` — 凭据查找；来源规范化。
   - `packages/coding-agent/src/web/search/providers/browser-headers.ts` — 供抓取类 provider 共享的 Chromium 导航请求头。
   - `packages/coding-agent/src/web/search/query.ts` — Google 风格查询解析、provider 语法格式化，以及宽松的结果过滤。
   - `packages/coding-agent/src/web/search/providers/browser-page.ts` — 供抓取类 provider 共享的 fetch/无头浏览器页面加载器。
   - `packages/coding-agent/src/web/search/providers/anthropic.ts` — Claude web-search provider。
   - `packages/coding-agent/src/web/search/providers/brave.ts` — Brave Search API 适配器。
   - `packages/coding-agent/src/web/search/providers/deepseek.ts` — DeepSeek Search API 适配器。
   - `packages/coding-agent/src/web/search/providers/codex.ts` — OpenAI Codex SSE 适配器。
   - `packages/coding-agent/src/web/search/providers/openai.ts` — 计费的 OpenAI API Responses 适配器，与 Codex OAuth 分离。
   - `packages/coding-agent/src/web/search/providers/openrouter.ts` — 通过 OpenRouter 的 web 插件进行 chat-completions grounding。
   - `packages/coding-agent/src/web/search/providers/duckduckgo.ts` — DuckDuckGo HTML 前端抓取器。
   - `packages/coding-agent/src/web/search/providers/ecosia.ts` — Ecosia 浏览器支持的抓取器。
   - `packages/coding-agent/src/web/search/providers/exa.ts` — Exa API 或 MCP 适配器。
   - `packages/coding-agent/src/web/search/providers/firecrawl.ts` — Firecrawl 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/gemini.ts` — Gemini grounding SSE 适配器。
   - `packages/coding-agent/src/web/search/providers/google.ts` — Google 浏览器支持的 SERP 抓取器。
   - `packages/coding-agent/src/web/search/providers/hackernews.ts` — 面向 HN 限定查询的 Hacker News Search API（Algolia）适配器。
   - `packages/coding-agent/src/web/search/providers/jina.ts` — Jina Reader 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/kagi.ts` — Kagi provider 包装器。
   - `packages/coding-agent/src/web/search/providers/kimi.ts` — Kimi 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/mojeek.ts` — Mojeek 浏览器支持的抓取器（独立索引）。
   - `packages/coding-agent/src/web/search/providers/parallel.ts` — Parallel provider 包装器。
   - `packages/coding-agent/src/web/search/providers/perplexity.ts` — Perplexity API / OAuth 适配器。
   - `packages/coding-agent/src/web/search/providers/public.ts` — 覆盖所有无凭据引擎的 Public Web 聚合器。
   - `packages/coding-agent/src/web/search/providers/searxng.ts` — 自托管 SearXNG 适配器。
   - `packages/coding-agent/src/web/search/providers/startpage.ts` — Startpage（Google 代理）表单流程抓取器。
   - `packages/coding-agent/src/web/search/providers/synthetic.ts` — Synthetic 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/ollama.ts` — Ollama web search 适配器。
   - `packages/coding-agent/src/web/search/providers/tavily.ts` — Tavily 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/tinyfish.ts` — TinyFish 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/keenable.ts` — Keenable 搜索适配器（带密钥或无密钥公共端点）。
   - `packages/coding-agent/src/web/search/providers/sofya.ts` — Sofya 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/xai.ts` — xAI Responses web 与 X 搜索适配器。
   - `packages/coding-agent/src/web/search/providers/zai.ts` — Z.AI 远程 MCP 适配器。
   - `packages/coding-agent/src/web/parallel.ts` — Parallel 搜索/提取 HTTP 客户端。
   - `packages/coding-agent/src/web/kagi.ts` — Kagi HTTP 客户端。
   - `packages/coding-agent/src/tools/index.ts` — 内置工具注册与启用开关。

## 输入

| 字段                 | 类型                                   | 必填 | 描述                                                                                                                                                                                                                                                                                                                   |
| -------------------- | -------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `query`              | `string`                               | 是   | 原始查询。解析器识别 `site:`/`-site:`、`after:`/`before:`、`inurl:`、`intitle:`、`intext:`、`filetype:`、`lang:`/`language:`、带引号的短语、排除词、`OR` 以及指令别名。Provider 会将这些映射为原生过滤器或受支持的语法；正文/语言指令不是核心的来源过滤器。 |
| `recency`            | `"day" \| "week" \| "month" \| "year"` | 否   | 相对时间过滤器。由 Brave、DeepSeek、Perplexity、Parallel、Tavily、SearXNG、Kagi、TinyFish、Keenable、Sofya、Firecrawl、DuckDuckGo、Startpage、Google、Mojeek、Hacker News（`created_at_i` 下界）以及 xAI（当未给出 `after:`/`before:` 边界时用于 `x_search` 的 `from_date`）实现。Public Web 会将其转发给其引擎；其他适配器忽略它。 |
| `limit`              | `number`                               | 否   | 要返回的最大结果数。当 `num_search_results` 缺省时，通常会成为 provider 请求的结果数量参数。TinyFish 在切片前将其用于分页抓取。xAI 只将合并后的值用作解析出的来源/引用的本地上限，默认 `10`，最大 `30`。 |
| `max_tokens`         | `number`                               | 否   | 由 Anthropic、Gemini、OpenAI Responses、xAI 和 Perplexity API-key 模式透传的 token 上限。其他 provider 忽略它。 |
| `temperature`        | `number`                               | 否   | 仅由支持采样参数的 Anthropic 模型、Gemini、xAI 和 Perplexity API-key 模式透传。其他 provider/模型路径会忽略或省略它。 |
| `num_search_results` | `number`                               | 否   | provider 原生的搜索广度或本地结果上限，通常优先于 `limit`。Perplexity API 和 OpenRouter 将其用于上游；Anthropic、Gemini、Codex、OpenAI Responses 和 xAI 在本地对解析出的来源设上限。TinyFish 发送每页数量并进行分页。见下方的适配器限制。 |
| `provider`           | `"auto"` 或某个链搜索族                | 否   | 仅当 `providers.webSearchProviderChoice` 开启时提供（默认关闭），否则忽略。可选值是已配置 `web` 链的搜索族：`web/<engine>` 条目的引擎 id（`web/hosted` 为 `hosted`），或聊天模型的 grounding（`xai`、`anthropic` 等）。指定族的链条目按链顺序运行；调用会失败，而不会回退到其他族。`auto` 或省略会遍历整条链。 |

模式不会对数值字段施加整数、正数或范围约束；provider 适配器会应用各自的上限。该内置工具具备读取批准、严格 schema，并且可被发现。

## 输出

该工具返回单个文本内容块以及结构化 `details`。

- `content`：`[{ type: "text", text: string }]`
- `details`：来自 `packages/coding-agent/src/web/search/types.ts` 的 `SearchResultDetails`
   - `response: SearchResponse`
   - `error?: string`
   - `failures?: SearchFailureDetail[]`：在回退答案和全部失败结果中，按链顺序列出失败的候选；没有失败时不存在。每项为 `{ provider, label, reason, status? }`：`provider` 是搜索 provider id（若 provider 从未加载则为目录模型 id），`reason` 是回退说明引用的扁平化、上限 240 字符的文本，`status` 是 `SearchProviderError` 携带的状态（如果有）（`204` 表示因没有来源或可渲染内容而被拒绝的答案）

`text` 由 `packages/coding-agent/src/web/search/index.ts` 中的 `formatForLLM()` 生成。关于宽松查询约束的说明会最先发出：

- 如果 `response.answer` 存在，则最先发出。
- 如果来源存在，则每个来源一条（`## Sources` 标题及来源计数仅在同时生成了答案时发出）：
   - `[n] <title> (<formatted age or published date>)`
   - `    <url>`
   - 可选的摘要行，截断至 240 字符。
- 如果引用存在，则随后是 `## Citations` 部分，包含 URL/标题以及可选的引用文本（截断至 240 字符）。
- 如果相关问题存在，则随后是 `## Related` 项目符号列表。
- 如果搜索查询存在，则随后是 `Search queries: <n>` 部分，上限为前 3 个查询、每个 120 字符。

当 provider 不可用或 provider 尝试失败时，失败输出不会在工具边界抛出。相反，工具返回：

- `content[0].text = "Error: ..."`
- `details.response.provider = <last attempted provider> | "none"`
- `details.error = ...`
- `details.failures = [...]`，每个失败候选一项（没有模型匹配时不存在，因为什么都没运行）

流式：无。`WebSearchTool.execute()` 将其 `AbortSignal` 传入 `executeSearch()`，而 `executeSearch()` 将其传给 provider。如果在回退处理期间信号被中止，`throwIfAborted(signal)` 会重新抛出取消，而不是返回 `"Error: ..."` 文本结果。

每个 provider 的搜索传输都会从 `providers.webSearchTimeoutSeconds`（默认 `60`，最大 `300`）获得硬超时。当该传输超过上限时，自动链会记录 provider 失败并前进到下一个候选。该设置不是整条链的截止时间，provider 可能施加更短的上游、重试或总体限制。将其设置为正数秒数，例如对于较慢的模型驱动搜索，运行 `omp config set providers.webSearchTimeoutSeconds 180`。

## 流程

1. `WebSearchTool.execute()` 在 `packages/coding-agent/src/web/search/index.ts` 中直接委托给 `executeSearch()`。
2. `executeSearch()` 使用 `roleCandidatePool("web", …)` 构建候选池：`web` 角色接受的可用模型，即 `web/*` 搜索引擎目录模型（类型为 `search`）以及声明了 `webSearch` grounding 的聊天模型。然后对候选排序：
   - 如果设置了 CLI 选择器（`omp q --model <selector>`，在工具参数之外传给 `executeSearch()`），该选择器最多解析为一个候选，并标记为显式；
   - 否则 `resolveRoleChain("web", …)`（`packages/coding-agent/src/config/model-resolver.ts`）生成 [Provider selection](#modes--variants) 中描述的 `web` 角色链。当 `providers.webSearchProviderChoice` 开启时，`provider` 不为 `auto` 则只保留该族的条目；链中不存在的族会在任何查询之前被拒绝。
3. `web/hosted` 在可用时展开为活动模型的同 provider `webSearchModel` 替换，然后是活动模型本身，仅保留具有 grounding 的模型。失败的替换会落到活动模型。无法展开的占位符会被自动跳过或显式失败。每个剩余候选惰性加载其搜索引擎或 grounding 后端（`gemini`、`anthropic`、`codex`、`openai`、`xai`、`openrouter`）。显式候选使用 `isExplicitlyAvailable()`，自动候选使用 `isAvailable()`；不可用的显式候选会记录一次失败，而自动候选会被跳过。
   OpenAI Responses 和 Codex Responses 上的 GPT-5+ 模型使用 `gpt-6-luna` 作为同 provider 的 hosted-search 替换目标。OpenAI 医疗配置（`*-healthcare`）则以自身为目标，因此它们的搜索会进入专用的临床索引。
   如果替换具有与活动模型相同的 provider 和 id，则只尝试活动模型，即使它与目录条目是不同的对象也保留会话特定配置。
4. 如果没有候选可用且没有候选失败，`executeSearch()` 返回 `Error: No web search model configured.`（如果给出了 `params.model`，则返回 `No web search model matches selector "<model>".`），且 `details.response.provider = "none"`。
5. 对每个 provider，`executeSearch()` 按顺序用以下参数调用 `provider.search()`：
   - `query`，
   - `limit`、`recency`、`temperature`、`maxOutputTokens`、`numSearchResults`，
   - `timeoutMs`，源自 `providers.webSearchTimeoutSeconds`，
   - 来自 `packages/coding-agent/src/prompts/system/web-search.md` 的 `systemPrompt`，
   - 解析后的结构化查询，包括已识别的指令以及日期/域/标题/URL/文件类型约束，
   - 候选的 thinking 级别（如 `:<level>` 选择器后缀 `openai-codex/gpt-6-luna:xhigh`）。Codex 和 OpenAI API 将其作为 `reasoning.effort` 发送，像聊天一样截断到模型支持的级别，并在级别未设置、为 `auto` 或 `off` 时省略该字段。Gemini 以相同方式截断，以选择按 effort 路由的 wire 模型 id。xAI 始终发送 effort `low`。其他适配器忽略它。
6. provider 响应后，`applyQueryConstraints()` 对上游不保证的约束对其来源进行宽松后置过滤。它依次应用每个可过滤维度；任何会淘汰所有剩余结果的维度都会被放宽，并发出开头的 `Note: no results matched ...`。答案/引用文本不会被重写。
7. Grounded 聊天响应必须包含来源或引用；仅答案的完成会以状态 `204` 被拒绝。任何没有可渲染内容的响应也会被拒绝。第一个可接受的响应被格式化为一个文本块。
8. 如果 provider 抛出异常，`executeSearch()` 记录错误并尝试下一个 provider。没有 provider 级并行 fan-out；回退是顺序的。
9. 所有候选失败后，`formatSearchProviderFailure()` 归一化每个错误：
   - Anthropic `404` 变为 `Anthropic web search returned 404 (model or endpoint not found).`
   - `401`/`403` 变为 `<Provider> authorization failed ...`，但 Z.AI 除外，它保留其原始消息。
   - 其他 `SearchProviderError` 暴露 `error.message`。
10.   如果多于一个 provider 失败，最终消息为 `All web search providers failed: <provider/error>; ...`；否则仅为归一化后的最后一个错误。

## 模式 / 变体

- **Provider 选择**
   - Provider 选择即 `web` 模型角色。候选是目录模型：搜索引擎的 `web/<engine>`（例如 `web/brave`、`web/duckduckgo`），或目录条目声明了 `webSearch` grounding 的聊天模型（例如 `anthropic/claude-haiku-4-5`、捆绑的 `openai/gpt-6-luna` 或 `openai/gpt-5.6-luna`），此时该模型运行 grounded search。
   - **Primary**：`modelRoles.web`。如果已设置，其第一个匹配可用模型的选择器模式成为第一个候选并且是显式的。如果未设置，角色通过内置 `web` 优先级列表解析。
   - **Fallbacks**：`retry.fallbackChains.web`。如果已设置（即使是空列表），正好这些选择器跟在 primary 之后并且是显式的。如果未设置，内置 `web` 优先级列表中每个匹配可用模型的条目作为非显式候选跟随其后。重复模型会被丢弃，且任何被显式选择器列出的模型保持显式。
   - **Explicit vs automatic**：显式候选使用 `isExplicitlyAvailable()`，因此当你选择 Perplexity 和 Public Web 时可以运行其未认证路径。Parallel、Exa 和 Firecrawl 在任一模式下都运行其无密钥路径。自动候选使用 `isAvailable()`，并在缺少凭据时被跳过。
   - **Keyless services**（`providers.webKeyless`，默认 `true`）：关闭时，`executeSearch()` 跳过每个其 `isKeyless()` 报告搜索会在没有你配置的凭据或端点的情况下到达第三方的候选：Parallel、Exa 和 Keenable 无密钥时，Firecrawl 无密钥或自托管端点时，Perplexity 无直接认证时，以及抓取类引擎（Startpage、DuckDuckGo、Ecosia、Google、Mojeek、Hacker News、Public Web）。这也适用于已配置的 `modelRoles.web` / `retry.fallbackChains.web` 条目，包括迁移后的链；只有每请求选择器（`omp q --model web/duckduckgo`）仍会运行无密钥引擎。Hosted search、SearXNG 和带凭据的引擎不受影响。当所有候选都以这种方式被跳过时，工具返回 `Error: No configured web search service is available, and providers.webKeyless is off. …`。
   - **Per-request selector**：`SearchQueryParams.model`（`omp q --model web/duckduckgo "…"`）用该单个显式候选替换整条链。
   - **Model-picked family**：当 `providers.webSearchProviderChoice` 开启时，工具的 `provider` 参数把链收窄到一个搜索族。无密钥、`--offline` 和限流冷却规则仍适用于其条目；只有 CLI 选择器会在引擎的 429 冷却期内重试引擎。X 和 Hacker News 重排不会为固定请求运行。
   - **xAI credential order**：xAI-grounded 候选按 provider 优先级在各自槽位内重排，因此在两者都出现时 `xai-oauth` 登录会先于 `xai` API key 运行（除非 `modelProviderOrder` 另有说明）；其他候选保持其位置。
   - **X-only queries**：没有每请求选择器时，如果一个查询的 `site:` 值全部是 X 主机或指定了 `from:<handle>` 作者，则将链中 xAI-grounded 候选移到前面；没有此类候选的链会前置 `xaiModelChain()` 的默认 xAI 模型作为自动候选。只有 xAI 的 `x_search` 能访问 X 帖子。链的其余部分仍然跟随。工具描述仅在 xAI-grounded 模型有凭据（`xSearchAvailable()`）时列出这些 X 运算符。该检查每个进程运行一次，在有模型注册表时首次读取描述时运行，因此描述和提示缓存保持稳定；xAI 登录或登出在重启后才会在描述中生效（路由本身实时跟随凭据）。
   - **Hacker News-only queries**：没有每请求选择器时，如果一个查询的 `site:` 值全部为 `news.ycombinator.com`（带或不带路径），则将 `web/hackernews` 移到链的前面，若链未列出则前置为自动候选。链的其余部分仍然跟随，因此失败或为空的 HN 搜索会回退到已配置的引擎。`web/hackernews` 不在默认链中；其他查询只能通过显式角色、回退或每请求选择器到达它。
   - **Default chain**（`web` 角色默认值位于 `packages/catalog/src/compat/rules/runtime/behavior.kdl`，通过 `roleDefaultModels()` 读取）：`web/parallel`、`web/hosted`、`web/exa`、`web/firecrawl`、`web/searxng`、`web/startpage`、`web/duckduckgo`、`web/ecosia`、`web/google`、`web/mojeek`、`web/public`。Parallel/Exa/Firecrawl 提供无密钥路径，但可用时使用已配置凭据；hosted search 使用会话 provider 的凭据。该链不保证零计费。其他付费引擎/聊天 provider 需要显式角色/回退配置。Public Web 仅限显式使用，从不自动运行。
   - **Legacy settings**：加载时，`packages/coding-agent/src/config/settings.ts` 将 `providers.webSearch`、`providers.webSearchOrder`、`providers.webSearchExclude` 和 `providers.webSearchGeminiModel` 迁移到 `modelRoles.web` 加上 `retry.fallbackChains.web`，然后删除旧键。迁移绝不覆盖已设置的角色或链。迁移后的链是列出的 provider 后跟默认链，并移除排除的 provider；`providers.webSearchGeminiModel` 只影响已列出的 `gemini` 条目。
     遗留的 `codex` 偏好和顺序条目解析为 `openai-codex/gpt-6-luna`。
- **Provider timeout**：`providers.webSearchTimeoutSeconds` 为每个 provider 的搜索传输提供硬上限，之后自动链前进。默认 `60`；无效的非正值回退到该默认值，大于 `300` 的值会被封顶，而 provider 特定的上游或总体限制可能仍然更短。
- **Provider adapters**
   - **Perplexity** — `packages/coding-agent/src/web/search/providers/perplexity.ts`
      - 可用性：依次尝试 cookies、存储的 OAuth，然后直接 API 凭据。匿名搜索仅在没有任何凭据方式解析成功且候选是显式的时候才允许；失败过的认证方式不会追加匿名尝试。自动准入需要直接的 Perplexity 认证。绝不复用 OpenRouter 密钥；为 OpenRouter grounding 选择 `openrouter/perplexity/…` 模型。
      - 浏览器 SSO：运行 `/login perplexity`（或在设置向导中选择 Perplexity），然后将邮箱提示留空并按 Enter，或输入 `sso`。在专用浏览器窗口中完成登录，为你的组织选择 **Single sign-on (SSO)**。omp 会自动捕获并验证会话；无需扩展、DevTools、复制 cookie，也无需从你常用的浏览器登出。
      - 浏览器登录需要运行 omp 的机器上有图形会话。它使用隔离的 Chromium 配置文件和隐身上下文，保留 sandbox 和 TLS 检查，在 Chromium 自动化模式之外运行（Google 登录会拒绝自动化控制的浏览器），并在登录完成、取消或达到五分钟超时时关闭浏览器。Microsoft Edge 无法在自动化模式之外启动，因此当解析到的浏览器是 Edge（包括通过 `PUPPETEER_EXECUTABLE_PATH`）时，登录会改用 omp 的 Chrome for Testing 下载。在 omp 中按 Escape 取消。如果操作系统保持文件锁定，配置文件清理使用现有的重试并警告行为。
      - 保存的会话使用现有的 Perplexity 订阅，包括 Enterprise 席位；浏览器 SSO 不会切换到单独计费的 API 凭据。如果 Perplexity 过期或撤销会话，请重新登录。在同一提示下输入你的邮箱地址，则改用邮箱验证码和认证器验证码流程。
      - 遗留的 `ai.perplexity.mac` 会话仍可能在登录提示之前被借用。以 `PI_AUTH_NO_BORROW=1` 启动 omp 可跳过借用。受限 Keychain 中较新的 Mac 应用会话不会被借用。
      - SDK 宿主可以提供 `OAuthController.onBrowserSession`，按偏好顺序检查，返回第一个匹配 `request.cookieNames` 的非空 cookie 值。回调私下返回值；pi-ai 验证它而不导入浏览器自动化。没有该回调的宿主保留邮箱验证码流程。RPC 登录不会启动浏览器。
      - OAuth/cookie/匿名模式：POST 到 `https://www.perplexity.ai/rest/sse/perplexity_ask`，消费 SSE，合并部分事件，提取答案和来源 URL，设置 `authMode: "oauth"`（未认证回退时为 `"anonymous"`）。
      - API-key 模式：以模型默认 `sonar-pro`（`PI_PERPLEXITY_API_MODEL` 可覆盖）、`search_mode: "web"`、搜索广度和 token/采样控件流式请求 `https://api.perplexity.ai/chat/completions`。原生域/日期/语言过滤器由查询派生；绝对日期优先于 recency。
      - `num_search_results` 仅在 API-key 模式下控制上游 API 广度。`limit` 单独保留为 `num_results`，并在两种认证模式下解析后对返回的 `sources` 进行切片。
      - 输出可能包括 `answer`、`sources`、`citations`、`usage`、`model`、`requestId`、`authMode`。
   - **Gemini** — `packages/coding-agent/src/web/search/providers/gemini.ts`
      - 可用性：一个 Google Developer API key，或 Google AI Ultra 计划登录（`google-ai-ultra`）。
      - 查询：在所选模型的端点上使用 Google Search grounding 的 SSE `streamGenerateContent`。Google AI Ultra 模型则使用 `google_search` 工具流式调用 `interactions:createPerUserQuota`，计入该计划的月度额度；其 `url_citation` 注解成为来源和引用（偏移为 UTF-8 字节），拒绝会携带计划自身的错误文案。认证使用模型注册表解析器。HTTP 重试最多四次，使用指数/服务器提供的延迟，封顶五分钟，受传输信号限制；在计划上，因额度耗尽而产生的 429 不会重试。
      - 模型：所选的 `web` 候选（`google/…` 聊天模型）。`google-ai-ultra` 会话在其 `webSearchModel`（Gemini 3.5 Flash-Lite）上搜索。
      - `max_tokens` 和 `temperature` 作为 `generationConfig.maxOutputTokens` / `generationConfig.temperature` 透传。在计划上，`max_tokens` 变为 `generation_config.max_output_tokens`；`temperature` 不发送，因为 Interactions API 没有该字段。
      - 在分派前将 `limit` 和 `num_search_results` 合并在一起。
      - 输出可能包括 `answer`、`sources`、`citations`、`searchQueries`、`usage`、`model`。
   - **Anthropic** — `packages/coding-agent/src/web/search/providers/anthropic.ts`
      - 可用性：所选模型 provider 的凭据，或当该 provider 为 `anthropic` 时的 `ANTHROPIC_SEARCH_API_KEY`。先尝试搜索专用密钥，注册表凭据可用于认证重试。端点和配置的请求头来自所选模型；没有 `ANTHROPIC_SEARCH_BASE_URL` 覆盖。
      - 模型：所选的 `web` 候选。
      - 查询：启用 web-search 工具的 Claude Messages API。
      - `max_tokens` 透传。`temperature` 仅对支持采样参数的模型透传；对 Opus 4.7+、Sonnet 5+ 和 Fable/Mythos 5+ 省略，因为这些 API 拒绝采样参数。
      - `num_search_results ?? limit` 在本地对解析出的来源设上限；不发送上游结果数量字段。
      - 输出可能包括 `answer`、`sources`、`citations`、`searchQueries`、`usage.searchRequests`、`model`、`requestId`。
   - **Codex** — `packages/coding-agent/src/web/search/providers/codex.ts`
      - 可用性：`agent.db` 中 `openai-codex` 的 OAuth 凭据，或在没有存储行时环境中的 `OPENAI_CODEX_OAUTH_TOKEN`；刷新在搜索期间惰性进行。这使用 ChatGPT/Codex OAuth，而非 OpenAI API 计费。自定义模型注册表端点可以改用配置的 API-key/命令凭据，但官方 OAuth/env 凭据会被自定义端点拒绝。
      - 查询：流式调用 Codex Responses 端点，使用 hosted `web_search`、`search_context_size: "high"`，并在候选 thinking 级别已设置时使用 `reasoning.effort`。Google 风格指令会在查询中重新发出。
      - 模型：所选的 `web` 候选。没有 `web_search_call` 的完成会被拒绝，而不会作为已搜索内容呈现。
      - 忽略 `recency`、`max_tokens` 和 `temperature`。`num_search_results ?? limit` 在本地对解析出的来源进行切片。
      - 输出可能包括 `answer`、`sources`、`usage`、`model`、`requestId`。如果流没有 `url_citation` 注解，适配器回退到答案中的 markdown 链接和裸 URL。
   - **OpenAI API** — `packages/coding-agent/src/web/search/providers/openai.ts`
      - 可用性：所选模型 provider 的非 OAuth 凭据。它使用模型注册表解析器并明确拒绝 OAuth；它不会借用 `openai-codex` 凭据。
      - 查询：向所选模型的 Responses 端点（`<model.baseUrl>/responses`；标准 OpenAI base URL 是 `https://api.openai.com/v1`）发送非流式 JSON POST，使用 hosted `web_search`。`reasoning.effort` 来自候选的 thinking 级别（当设置时）；目录中的 Pro 别名还会发送 `reasoning.mode`。
      - 模型：`openai-responses` API 上声明此 grounding 的目录 `openai` 类 GPT-5+ 模型，包括兼容代理主机。没有目录 grounding 的模型不是 `web` 候选。
      - 除非响应包含实际的 `web_search_call`，否则生成的答案会被拒绝。`usage.searchRequests` 计算 `search` 动作，不包括 `open_page` 或 `find_in_page`，没有时省略。
      - `site:` 主机映射到 `filters.allowed_domains`；其他指令在查询中重新发出。`max_tokens` 作为 `max_output_tokens` 透传。忽略 `recency` 和 `temperature`。
      - `providers.openaiExternalWebAccess: false` 为工具添加 `external_web_access: false`：OpenAI 只搜索其缓存索引，而不进行实时页面抓取；医疗配置只搜索其临床索引。默认 `true` 时省略该字段。
      - `num_search_results ?? limit` 在本地硬性限制解析出的来源/引用（默认 `10`，最大 `100`）；答案引用的 URL 会先被收集，因此它们会在仅被查询的来源之前保留在限制内。HTTP 失败报告 OpenAI 结构化的 `type`/`code`/`param`，绝不报告自由格式错误消息（它可能回显被掩码的密钥）。
      - 输出可能包括 `answer`、`sources`、`citations`、`searchQueries`、`usage`、`model`、`requestId`、`authMode: "api_key"`。
   - **OpenRouter** — `packages/coding-agent/src/web/search/providers/openrouter.ts`
      - 可用性：所选模型 provider 的凭据。
      - 查询：POST `<model.baseUrl>/chat/completions`，使用 `plugins: [{ id: "web", max_results }]`。`num_search_results` 设置 `max_results`（默认 `5`）；不使用 `limit`、`recency`、`max_tokens` 和 `temperature`。
      - 将答案和 URL 引用注解解析为来源/引用。没有来源/引用的 grounded 响应会被编排器拒绝。
   - **xAI** — `packages/coding-agent/src/web/search/providers/xai.ts`
      - 可用性：所选模型的 provider（`xai`、`xai-oauth` 或兼容主机）的凭据。角色候选选择 provider；此适配器不会独立地优先选择 OAuth 而非 API-key 模型。
      - 查询：使用所选 `web` 候选的模型 id、`tools: [{ type: "web_search", ... }, { type: "x_search", ... }]` 和 reasoning effort `low` POST Responses API；Grok 根据每个查询决定搜索网页、X 帖子，或两者。支持自定义模型注册表端点，但官方 xAI OAuth 凭据会被自定义端点拒绝。
      - 仅限于 `x.com`/`twitter.com` 的 `site:`，或 `from:<handle>` 词项，只发送 `x_search`；不含 X 主机的 `site:`，或裸的 `-site:x.com`/`-site:twitter.com`，只发送 `web_search`。最多五个剩余的 `site:` 或 `-site:` 主机映射为互斥的 `web_search` `allowed_domains` / `excluded_domains` 过滤器（允许列表胜出）；路径限制保留给中心过滤。
      - `from:<handle>` 和 `site:x.com/<handle>` 成为 `x_search` 的 `allowed_x_handles`；`-from:<handle>` 和 `-site:x.com/<handle>` 成为 `excluded_x_handles`（允许列表胜出；各自最多 20 个）。`from:` 词项也保留在查询文本中。
      - `after:`/`before:` 成为 `x_search` 的 `from_date`/`to_date`（包含开始、不包含结束，与指令一致），也作为提示保留在查询文本中，因为 `web_search` 没有日期字段。如果两个边界都未给出，`recency` 将 `from_date` 设为现在减去一天/周/月/年（UTC）。
      - 请求不携带 `search_parameters`（已弃用的 Live Search 字段现在返回 410）。
      - `max_tokens` 和 `temperature` 透传。`num_search_results`（或 `limit`）仅通过 `clampNumResults(...)` 在本地对解析出的来源/引用设上限，默认 `10`，最大 `30`；它不会作为上游搜索数量参数发送。
      - 输出可能包括 `answer`、`sources`、`citations`、`usage`、`model`、`requestId`、`authMode: "api_key" | "oauth"`。
   - **Z.AI** — `packages/coding-agent/src/web/search/providers/zai.ts`
      - 可用性：`zai` 的环境或 `agent.db` 凭据。
      - 查询：针对 `https://api.z.ai/api/mcp/web_search_prime/mcp` 的 JSON-RPC `tools/call`，远程 MCP 工具 `web_search_prime`。
      - Provider 内的回退链：先尝试 `{query,count}`，然后 `{search_query,count}`，当前面的尝试因参数形状错误失败时，再尝试 `{search_query, search_engine:"search-prime", count}`。
      - `limit` 和 `num_search_results` 在分派前合并。
      - 输出可能包括解析出的自由文本 `answer`、`sources`、`requestId`。
   - **Exa** — `packages/coding-agent/src/web/search/providers/exa.ts`
      - 可用性：除非 `exa.enabled=false`，否则可用。`EXA_API_KEY` 或 `exa` 的存储凭据选择 API；否则搜索使用公共 MCP，它算作无密钥。已配置但解析失败的凭据会报错，而不是降级到 MCP。
      - 查询：使用解析出的 Exa API key POST `https://api.exa.ai/search`，否则针对 `https://mcp.exa.ai/mcp` 进行 JSON-RPC `tools/call`，远程 MCP 工具 `web_search_exa`。有密钥时，`exa.searchMode` 选择请求：`lite`（默认）发送 `type: "lite"`，每个结果的 `contents.highlights` 上限为 500 字符；`full` 发送 `type: "auto"`，带逐结果的 `contents.summary`，Exa 按页面计费。
      - `limit` 和 `num_search_results` 在分派前合并。
      - 输出：`sources`（摘要来自 highlights，否则为 summary 或 text）、`requestId`，并在 `full` 模式下生成由最多 3 个结果摘要合成的 `answer`。
   - **TinyFish** — `packages/coding-agent/src/web/search/providers/tinyfish.ts`
      - 可用性：`TINYFISH_API_KEY` 或 `tinyfish` 的 `agent.db` 凭据。
      - 查询：GET `https://api.search.tinyfish.ai`，带 `X-API-Key` 和 `query`；`recency` 映射为 `recency_minutes`。
      - `limit` / `num_search_results`：合并，截断到 `1..20`，默认 `10`；每页发送 `num_results=min(count,10)`，从 `page=0` 分页到最多 `page=10`，在页面较短或唯一 URL 足够时停止，然后在本地切片。`lang:it-it` 映射为 `language=it`、`location=IT`。输出 `sources`、`authMode: "api_key"`。
   - **Keenable** — `packages/coding-agent/src/web/search/providers/keenable.ts`
      - 可用性：自动链仅在存在 `KEENABLE_API_KEY` 或已配置/存储的 `keenable` 凭据时接纳它。显式选择 `web/keenable` 总会运行：无密钥时调用无密钥公共端点（按 IP 限流，无账号）。已配置但解析失败的凭据会报错，而不是降级到公共端点。
      - 查询：使用 `X-API-Key` POST `https://api.keenable.ai/v1/search`，或在没有密钥可解析时使用 `X-Keenable-Title: oh-my-pi` POST `https://api.keenable.ai/v1/search/public`。请求体 `{ query, max_results }`；单个 `site:` 主机映射到 `site`，`after:`/`before:` 映射到 `published_after`/`published_before`，`recency` 变为相对的 `published_after`（`1d`、`7d`、`1mo`、`1y`），除非查询已有 `after:` 边界。保留带引号的短语；其他指令留给后置过滤器。仅含指令的查询会将其约束值（site 主机、`intitle:` 词）作为关键词搜索；仅含日期的查询会被拒绝。
      - `limit` / `num_search_results`：`params.numSearchResults ?? params.limit`，截断到 `1..50`，默认 `10`。
      - 输出：`sources`（摘要来自 `snippet`，`published_at` 作为 `publishedDate`），`authMode: "api_key"` 或 `"anonymous"`。
   - **Sofya** — `packages/coding-agent/src/web/search/providers/sofya.ts`
      - 可用性：`SOFYA_API_KEY` 或已配置/存储的 `sofya` 凭据。
      - 查询：使用 bearer auth POST `https://sofya.co/v1/search`。请求体 `{ query, search_depth: "snippets", max_results }`；`site:` / `-site:` 主机映射到 `include_domains` / `exclude_domains`（各自最多 10 个；更多排除留给后置过滤器），`after:`/`before:` 映射为包含式 `freshness` 范围 `YYYY-MM-DD:YYYY-MM-DD`，结束于 `before:` 前一天（开放一侧延伸到 `1970-01-01` 或今天），否则 `recency` 作为 `freshness` 透传。保留带引号的短语和 `-` 排除；其他指令留给后置过滤器。仅含指令的查询会将其约束值作为关键词搜索；仅含日期的查询会被拒绝。
      - `limit` / `num_search_results`：`params.numSearchResults ?? params.limit`，截断到 `1..20`，默认 `10`。
      - 输出：`sources`（摘要来自 `description`，否则来自 `content`；`published_date` 作为 `publishedDate`），当 Sofya 重写查询时 `searchQueries` 带 Sofya 的 `relaxed_query` 或 `altered_query`，`authMode: "api_key"`。
   - **Jina** — `packages/coding-agent/src/web/search/providers/jina.ts`
      - 可用性：`JINA_API_KEY` 或已配置/存储的 `jina` 凭据。
      - 查询：GET `https://s.jina.ai/<encoded query>?count=<count>`，带 bearer auth 和 JSON/no-content 请求头。单个 `site:` 主机映射到 `X-Site`；多个站点保留在内联中。
      - 忽略 `recency`、`max_tokens` 和 `temperature`。
      - `num_search_results ?? limit` 截断到 `1..20`，默认 `5`，并对解析出的来源设上限。
      - 输出：仅 `sources`。
   - **Kagi** — `packages/coding-agent/src/web/search/providers/kagi.ts`、`packages/coding-agent/src/web/kagi.ts`
      - 可用性：`kagi` 的环境或 `agent.db` 凭据。
      - 查询：POST `https://kagi.com/api/v1/search`，带 `Authorization: Bearer <key>` 和 JSON 请求体 `{ query, workflow: "search", limit, filters?: { after } }`。`recency` 映射为 `filters.after`，格式为 UTC `YYYY-MM-DD` 字符串（`day`/`week`/`month`/`year`）。
      - `limit` 和 `num_search_results` 在分派前合并，截断到 `1..40`，默认 `10`。
      - 输出：`sources`（连接 `data.search` + `data.video` + `data.news` + `data.infobox`，video/news/infobox 结果在标题中打标签）、`relatedQuestions`（`data.adjacent_question` + `data.related_search` `props.question`）、`answer`（`data.direct_answer[0].snippet ?? title`）、`requestId`（`meta.trace`）。
   - **Tavily** — `packages/coding-agent/src/web/search/providers/tavily.ts`
      - 可用性：`TAVILY_API_KEY` 或通过 AuthStorage 的已配置/存储 `tavily` 凭据。
      - 查询：POST `https://api.tavily.com/search`。
      - `recency` 映射为 `time_range`，而不收窄到新闻。查询域/日期过滤器映射到原生字段；绝对日期优先于 recency。空的时间过滤响应会在不带时间过滤器的情况下重试一次。
      - `num_search_results ?? limit` 截断到 `1..20`，默认 `5`。
      - 输出：`answer`、`sources`、`requestId`、`authMode: "api_key"`。
   - **Firecrawl** — `packages/coding-agent/src/web/search/providers/firecrawl.ts`
      - 可用性：始终可用；没有配置凭据或自托管端点时使用无密钥模式。已配置但针对托管 API 解析失败的凭据会报错，而不是降级到无密钥模式。
      - 查询：POST `https://api.firecrawl.dev/v2/search`，带 `sources: [{ type: "web" }]`。端点由 `packages/coding-agent/src/web/firecrawl.ts` 中的共享解析器构建，它应用 `FIRECRAWL_BASE_URL`（别名 `FIRECRAWL_API_URL`）自托管覆盖。Google 风格运算符被格式化进查询；`recency` 和解析出的绝对日期映射到 `tbs`。
      - `limit` / `num_search_results`：合并并截断到 `1..100`，默认 `10`；输出 `sources`、`requestId` 以及 `authMode: "api_key" | "keyless"`。
      - 共享客户端还暴露 `/scrape` 作为 `providers.fetch` reader 后端，需要 Firecrawl 凭据；进程内 `local` 引擎（`renderHtml`/`Reader`）是默认后端。API 参考：[docs.firecrawl.dev](https://docs.firecrawl.dev)。
   - **Brave** — `packages/coding-agent/src/web/search/providers/brave.ts`
      - 可用性：`BRAVE_API_KEY` 或已配置/存储的 `brave` 凭据。
      - 查询：GET `https://api.search.brave.com/res/v1/web/search`，带 `count`、`extra_snippets=true` 和 recency `freshness=pd|pw|pm|py`。绝对日期边界覆盖 recency；安全搜索默认为 `moderate`。公共工具路径不会将 `lang:` 映射到 Brave 的可选语言/国家字段。
      - `limit` / `num_search_results`：`params.numSearchResults ?? params.limit`，截断到 `1..20`，默认 `10`。
      - 输出：`sources`、`requestId`。
   - **DeepSeek** — `packages/coding-agent/src/web/search/providers/deepseek.ts`
      - 可用性：`DEEPSEEK_API_KEY` 或已配置/存储的 `deepseek` 凭据（与 DeepSeek 聊天模型相同的密钥）。
      - 查询：POST `https://api.deepseek.com/v1/tools/search`，带 `{ query, count }` 和 `Authorization: Bearer <key>`。指令被重写为 DeepSeek 的运算符集合：带引号的短语、`-term`、用 `OR` 连接的 `site:` 主机、`-site:`、`lang:`（主 subtag）以及 `after:`/`before:`。除非查询已有该日期，否则 `recency` 变为 `after:` 日期。超过 128 字符（API 限制）的查询会在请求前失败。
      - `limit` / `num_search_results`：`params.numSearchResults ?? params.limit`，截断到 `1..50`，默认 `10`。
      - 输出：`sources`（摘要为面向模型的 `summary`，回退到 `snippet`）、`authMode: "api_key"`。对每个成功的非空请求计费。
   - **Kimi** — `packages/coding-agent/src/web/search/providers/kimi.ts`
      - 可用性：`MOONSHOT_SEARCH_API_KEY`、`KIMI_SEARCH_API_KEY` 或 `kimi-code` / `kimi-code-global` 的 `agent.db` 凭据。`MOONSHOT_API_KEY` 和存储的 `moonshot` 凭据被有意拒绝，因为 Open Platform 密钥不能认证 Kimi Code 搜索服务。
      - 查询：POST 到 `MOONSHOT_SEARCH_BASE_URL` / `KIMI_SEARCH_BASE_URL` / 凭据的区域默认值（环境变量密钥和 `kimi-code` 为 `https://api.kimi.com/coding/v1/search`，`kimi-code-global` 为 `https://api.kimi.ai/coding/v1/search`），带 `text_query`、`limit`、`enable_page_crawling`、`timeout_seconds: 30`。
      - `limit` / `num_search_results`：`params.numSearchResults ?? params.limit`，截断到 `1..20`，默认 `10`。
      - 输出：`sources`、`requestId`。
   - **Parallel** — `packages/coding-agent/src/web/search/providers/parallel.ts`、`packages/coding-agent/src/web/parallel.ts`
      - 可用性：始终可用并位于自动链第一位，配置了凭据时使用认证搜索，否则使用无凭据 MCP。已配置但解析失败的凭据会报错，而不是降级到 MCP。
      - 查询：认证请求 POST `https://api.parallel.ai/v1/search`，带 `objective`、一个必需搜索查询、`mode:"fast"` 和 `max_chars_total:100000`。域过滤器和 `after:`/recency 映射到 `advanced_settings.source_policy`；显式 `after:` 胜出。无密钥请求在 `https://mcp.parallel.ai/mcp` 调用 `web_search`，仅带 `objective` 和 `search_queries`，保留查询运算符和由 recency 派生的日期提示；不发送会话或模型标识符。客户端标识为 `omp/<version>`。
      - 尽管名称如此，这里没有 provider fan-out；当前适配器总是发送单元素 `search_queries` 数组。
      - `limit` 和 `num_search_results` 在分派前合并，截断到 `1..40`，默认 `10`。
      - 输出：`sources`、`requestId`。
   - **Synthetic** — `packages/coding-agent/src/web/search/providers/synthetic.ts`
      - 可用性：`synthetic` 的环境或 `agent.db` 凭据。
      - 查询：POST `https://api.synthetic.new/v2/search`，带 `{ query }`。
      - 忽略 `recency`、`max_tokens` 和 `temperature`。
      - `limit` 和 `num_search_results` 在分派前合并。
      - 输出：仅 `sources`。
   - **Ollama** — `packages/coding-agent/src/web/search/providers/ollama.ts`
      - 可用性：`OLLAMA_CLOUD_API_KEY` 环境变量或 `ollama-cloud` 的 `agent.db` 凭据。
      - 查询：POST `https://ollama.com/api/web_search`，带 `{ query, max_results }`、`Authorization: Bearer <key>`。
      - 忽略 `recency`、`max_tokens` 和 `temperature`。
      - `limit` 和 `num_search_results` 在分派前合并，截断到 `1..10`，默认 `5`。
      - 输出：仅 `sources`。
   - **SearXNG** — `packages/coding-agent/src/web/search/providers/searxng.ts`
      - 可用性：来自 `searxng.endpoint` 设置或 `SEARXNG_ENDPOINT` 环境变量的端点。
      - 查询：GET `<endpoint>/search?format=json&q=...`；设置可以选择类别、语言、引擎和安全搜索（`0`、`1`、`2`）。引擎快捷方式通过 `/config` 解析；`lang:` 覆盖配置的语言，外部 bangs 在分派前被剥离。
      - 认证优先级：Basic auth（`searxng.basicUsername` / `searxng.basicPassword` 或对应环境变量）优先于 bearer token（`searxng.token` / `SEARXNG_TOKEN`）。Basic 凭据按 RFC 7617 限制验证。
      - `recency` 映射为 `time_range`；`week` 降级为 `month`，因为 SearXNG 不支持 week。
      - `limit` 和 `num_search_results` 在分派前合并，截断到 `1..20`，默认 `10`。
      - 输出：`sources`，可选的 `answer` 来自实例的答案记录，`relatedQuestions` 来自 `suggestions`。空来源列表且上游引擎失败时抛出 provider 错误。
   - **DuckDuckGo** — `packages/coding-agent/src/web/search/providers/duckduckgo.ts`
      - 可用性：始终可用；无 API key。
      - 查询：POST 无 JS 的 HTML 前端 `https://html.duckduckgo.com/html/`，带 `q`、locale `kl`（默认 `us-en`；已识别的 `lang:` locales 覆盖它）以及可选 recency `df=d|w|m|y`；解包 DuckDuckGo 重定向 URL。此路径不会升级到 Chromium。
      - `recency` 映射为 `df`；`day|week|month|year` 之外的值被忽略。
      - `limit` / `num_search_results`：合并并截断到 `1..20`，默认 `10`；输出仅暴露 `sources`（DuckDuckGo 的 HTML 页面不返回独立摘要）。
      - 当 DuckDuckGo 对数据中心或共享出口 IP 限流时，会提供机器人检测挑战（HTTP 200/202，带 `anomaly-modal` 正文）。适配器检测到此情况并抛出 `SearchProviderError`，以便编排器以清晰原因落到下一个已配置的 provider。
   - **Startpage** — `packages/coding-agent/src/web/search/providers/startpage.ts`
      - 可用性：始终可用；无 API key。它代理 Google 的索引，GET 首页获取 `sc` 反机器人表单令牌，然后 POST `/sp/search`（带无令牌 GET 回退）。`recency` 映射为 `with_date=d|w|m|y`。
      - 机器人/挑战或同意页面会抛出带 provider 标记的 `SearchProviderError`（429），以便链继续推进。
   - **Google / Ecosia / Mojeek** — `providers/google.ts`、`providers/ecosia.ts`、`providers/mojeek.ts`
      - 可用性：始终可用；无 API key。`browserFetch`（`providers/browser-page.ts`）先尝试带浏览器 profile 的普通 fetch，并将 fetch 失败、非 2xx 状态和挑战正文升级到共享的 stealth 无头浏览器（`acquireBrowser`）；注入的 `params.fetch`（测试）永不升级。
      - Google：通过首页预置 cookie，然后加载渲染后的 SERP；`recency` 映射为 `tbs=qdr:*`。Ecosia 位于 Cloudflare 之后（因此使用浏览器）；其自然结果是 Google 支持的；`recency` 在服务器端是 no-op 并被静默忽略。Mojeek 面临 ALTCHA proof-of-work 墙，浏览器路径会自动求解；`recency` 映射为 `since=day|week|month|year`。
      - 挑战页面（Google `unusual traffic`、Ecosia Firewall、Mojeek ALTCHA/robot 403）抛出带 provider 标记的 `SearchProviderError`（429）。
   - **Hacker News** — `packages/coding-agent/src/web/search/providers/hackernews.ts`
      - 可用性：始终可用；无 API key。不在默认链中；仅 HN 查询会路由到它（见 **Hacker News-only queries**）。
      - 查询：GET HN Search API（`https://hn.algolia.com/api/v1/search`，按相关性排名）一次带 `tags=story`，一次带 `tags=comment`。带引号的短语和 `-exclusions` 保留在 `query` 中（`advancedSyntax=true`）；`OR` 备选作为关键词发送并列在 `optionalWords` 中；`intitle:`/`intext:`/`inurl:` 值变为普通关键词。没有关键词的查询会为 stories 发送空 `query`，只列出日期范围内得分最高的 stories。
      - `after:`/`before:` 成为 `created_at_i` 上的 `numericFilters`（包含开始、不包含结束）；如果两者都未给出，`recency` 将下界设为 1/7/30/365 天前当天的 UTC 开始时间。
      - `limit` / `num_search_results`：合并并截断到 `1..30`，默认 `10`，作为每种类型的 `hitsPerPage` 发送。Stories 在前并占一半名额，comments 占其余；任一种类会回填另一种的不足。
      - 输出：仅 `sources`。每个来源链接到 HN 条目页面（`https://news.ycombinator.com/item?id=…`），绝不链接到 story 提交的链接。Story 摘要携带分数、评论数、提交者、提交的链接以及任何文本正文；comment 来源标题为 `Comment by <author> on: <story title>`，摘要为评论文本。
   - **Public Web** — `packages/coding-agent/src/web/search/providers/public.ts`
      - 可用性：仅限显式选择（`isAvailable()` 为 `false`；`isExplicitlyAvailable()` 为 `true`）。
      - 查询：fan-out 到五个无凭据引擎（`startpage`、`google`、`duckduckgo`、`ecosia`、`mojeek`），然后合并。URL 按规范键去重（主机去掉 `www.`、规范化尾部斜杠、保留查询、移除 fragment），按跨引擎共识排名，然后按每个引擎的最佳排名；最长的摘要胜出。
      - 截止时间竞速：在所有引擎全部完成、5 秒软截止时间且至少一个成功、或 30 秒硬上限中最早者返回；落后的请求被中止。单个引擎失败被容忍；只有当所有引擎都失败时才失败。

## 副作用

- 网络
   - 通过 HTTPS 调用一个或多个外部搜索 provider，直到一个成功或全部失败。
   - Provider 特定的传输包括 JSON POST（包括 OpenAI Responses）、JSON GET、SSE 流（Perplexity OAuth/API、Gemini、Codex）以及基于 HTTP 的 JSON-RPC（Z.AI）。
- 子进程 / 原生绑定
   - 大多数 HTTP/API 适配器不会启动任何东西。Google、Ecosia 和 Mojeek 先尝试普通 fetch，但失败的、非 2xx 或受挑战的生产响应可能获取项目共享的、由 broker 拥有的无头 Chromium。没有 CLI worker 入口的宿主（例如嵌入式 SDK 宿主）则改为启动进程本地 Chromium。
   - 此回退可以启动 Chromium 进程并创建其浏览器 profile 生命周期。首次使用浏览器时，它还可能将 Chromium 下载到 omp Puppeteer 缓存中，除非系统 Chromium 或 `PUPPETEER_EXECUTABLE_PATH` 可用。搜索适配器本身不使用原生绑定。
- 会话状态（转录、记忆、作业、检查点、注册表）
   - 使用 `packages/coding-agent/src/web/search/provider.ts` 中的模块全局 provider 实例缓存。
   - `packages/coding-agent/src/tools/index.ts` 通过 `cfgWebSearchEnabled.get(session.settings)`（`web_search.enabled`，定义在 `packages/coding-agent/src/tools/settings.ts`）门控工具可用性。
- 后台工作 / 取消
   - 许多 provider 适配器接受 `AbortSignal`；`WebSearchTool.execute()` 将工具调用信号传入 `executeSearch()`，后者将其作为 `params.signal` 转发给 provider，并在回退期间重新抛出取消。

## 限制与上限

- 默认链长度：11 个选择器（`packages/catalog/src/compat/rules/runtime/behavior.kdl` 中的 `web` 角色默认值）。
- `formatForLLM()` 将来源摘要和引用文本截断至 240 字符（`packages/coding-agent/src/web/search/index.ts`）。
- `formatForLLM()` 最多发出 3 个搜索查询，每个截断至 120 字符（`packages/coding-agent/src/web/search/index.ts`）。
- Brave 结果数量：默认 `10`，最大 `20`（`packages/coding-agent/src/web/search/providers/brave.ts` 中的 `DEFAULT_NUM_RESULTS`、`MAX_NUM_RESULTS`）。
- DeepSeek 结果数量：默认 `10`，最大 `50`；查询长度最大 `128` 字符（`packages/coding-agent/src/web/search/providers/deepseek.ts`）。
- Keenable 结果数量：默认 `10`，最大 `50`（`packages/coding-agent/src/web/search/providers/keenable.ts`）。
- Sofya 结果数量：默认 `10`，最大 `20`（`packages/coding-agent/src/web/search/providers/sofya.ts`）。
- TinyFish 数量：默认 `10`，最大 `20`；每页最多发送 `10` 个结果，抓取页面 `0..10` 直到唯一来源足够或页面较短。
- Jina 数量：默认 `5`，最大 `20`；OpenRouter 插件广度：默认 `5`。
- DuckDuckGo 结果数量：默认 `10`，最大 `20`（`packages/coding-agent/src/web/search/providers/duckduckgo.ts`）。
- Startpage / Google / Ecosia / Mojeek 结果数量：默认 `10`，最大 `20`（其 `providers/*.ts` 模块）。
- Public Web 结果数量：默认 `15`，最大 `30`；fan-out 软截止 `5s`，硬上限 `30s`（`packages/coding-agent/src/web/search/providers/public.ts`）。
- Tavily 结果数量：默认 `5`，最大 `20`（`packages/coding-agent/src/web/search/providers/tavily.ts`）。
- Firecrawl 结果数量：默认 `10`，最大 `100`（`packages/coding-agent/src/web/search/providers/firecrawl.ts`）。
- Kimi 结果数量：默认 `10`，最大 `20`；请求超时字段固定为 `30` 秒（`packages/coding-agent/src/web/search/providers/kimi.ts`）。
- Parallel 结果数量：默认 `10`，最大 `40`；所有结果的摘录预算 `100_000` 字符（`packages/coding-agent/src/web/search/providers/parallel.ts`、`packages/coding-agent/src/web/parallel.ts`）。
- Kagi 结果数量：默认 `10`，最大 `40`（`packages/coding-agent/src/web/search/providers/kagi.ts`）。
- SearXNG 结果数量：默认 `10`，最大 `20`（`packages/coding-agent/src/web/search/providers/searxng.ts`）。
- OpenAI API 本地来源/引用上限：优先 `num_search_results` 再 `limit`，默认 `10`，最大 `100`；该数量不会发送到上游（`packages/coding-agent/src/web/search/providers/openai.ts`）。
- xAI 本地来源/引用上限：优先 `num_search_results` 再 `limit`，省略/无效/零 => 默认 `10`，最大 `30`；该数量不会发送到上游（`packages/coding-agent/src/web/search/providers/xai.ts`）。
- Perplexity API-key 模式默认值：`max_tokens = 8192`，`temperature = 0.2`，`num_search_results = 20`（`packages/coding-agent/src/web/search/providers/perplexity.ts`）。
- Anthropic 默认值：当 provider 省略 `max_tokens` 时为 `DEFAULT_MAX_TOKENS = 4096`（`packages/coding-agent/src/web/search/providers/anthropic.ts`）。
- Gemini HTTP 重试：最多 `3` 次重试，指数基础延迟 `1000` ms，每次重试延迟封顶为 `5 * 60 * 1000` ms；传输中止信号限制尝试和延迟。

## 错误

- 工具级无候选情况返回普通工具结果，内容为 `Error: No web search model configured.`（或 `No web search model matches selector "<model>".`，或当该设置跳过所有候选时的 `providers.webKeyless` 消息）；它不会抛出。
- 工具级全部失败情况也返回普通工具结果，内容为 `Error: ...`；消息是单个归一化后的 provider 错误，或所有失败 provider 的分号分隔摘要。
- Provider 适配器通常对 HTTP 或协议失败抛出 `SearchProviderError(provider, message, status)`。
- 可用性因 provider 而异：大多数带凭据的适配器检查 AuthStorage，而无密钥引擎和显式选择的 Perplexity/Public Web 有单独的准入规则。
- 各 provider 值得注意的失败：
   - Anthropic：缺少凭据抛出普通 `Error`；`formatSearchProviderFailure()` 会将 `404` 重新映射为特殊的最终消息。
   - Perplexity：没有可准入的认证方式会抛出 `SearchProviderError("perplexity", ..., 401)`；ask-stream 的 `error_code` 事件也会成为 provider 错误。
   - Gemini：认证刷新和 HTTP 重试是内部的；耗尽的失败通过共享的 provider 失败处理暴露。
   - Codex 和 Gemini 在 `200` 后 HTTP 响应没有正文时都会失败。
   - Z.AI 将畸形的 SSE/JSON-RPC payload 视为 provider 错误，并且仅在请求变体之间重试参数形状失败。
   - SearXNG 的 `findAuth()` 在 Basic auth 字段不完整或无效时，可能在任何 HTTP 调用之前抛出配置错误。

## 注释

- 面向模型的 schema 从不暴露模型；仅在 `providers.webSearchProviderChoice` 开启时暴露 `provider`，选择列表在工具首次读取 schema 时构建，然后为提示缓存保持稳定。CLI 调用者通过 `SearchQueryParams.model` 固定目录选择器。
- `executeSearch()` 在链到达时惰性加载 provider 模块。Provider 实例按 id 缓存（`packages/coding-agent/src/web/search/provider.ts`），通过 `getSearchProviderLabel()` 请求标签不会触发导入。
- 大多数 provider 将 `limit` 和 `num_search_results` 视为同一个数字，因为适配器传递 `params.numSearchResults ?? params.limit`。Perplexity 保留两者概念。TinyFish 将合并值用作本地上限，序列化每页的 `num_results`，并在需要更多结果时分页。xAI 仅用它来限制解析出的来源/引用（默认 `10`，最大 `30`）。
- `recency` 在 Brave、DeepSeek、Perplexity、Parallel、Tavily、SearXNG、Kagi、TinyFish、Keenable、Sofya、Firecrawl、DuckDuckGo、Startpage、Google、Mojeek、Hacker News（`created_at_i` 下界）以及 xAI（当未给出 `after:`/`before:` 边界时用于 `x_search` 的 `from_date`）中有原生或引擎查询映射。Ecosia 忽略它。Public Web 将请求转发给其引擎。
- `packages/coding-agent/src/web/search/provider-types.ts` 中的 `SEARCH_PROVIDER_LABELS` 是每个搜索实现（引擎和 grounding）的 id→标签注册表；provider id、`SearchResponse` 和转录渲染器都从它派生。选择本身只存在于 `web` 模型角色中。
- 无凭据的抓取器闭合自动链：Startpage 和 DuckDuckGo 位于浏览器支持的 Ecosia、Google 和 Mojeek 路径之前；`public` 列在最后且从不自动选择。
- `/login exa` 将粘贴的密钥存入 AuthStorage；Exa 在未认证的 `https://mcp.exa.ai/mcp` 回退之前解析存储或环境凭据。
