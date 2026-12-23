---
title: "find"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/find'
published: true
---

> 语义 grep：描述你要找的内容，获取实现该行为的文件和行范围，每个都带有校准后的相关性分数。在 UI 中显示为 `Find`。

## 源码

- 入口：`packages/coding-agent/src/tools/jfind/index.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/find.md`
- 关键协作模块：
   - `packages/coding-agent/src/tools/jfind/cascade.ts` — 搜索策略及其有界并行请求调度器
   - `packages/coding-agent/src/tools/jfind/keywords.ts` — 查询 → 词法关键词（引号短语、停用词移除、廉价词干化）
   - `packages/coding-agent/src/tools/jfind/lexical.ts` — 原生 grep 关键词索引、IDF 权重、文件评分
   - `packages/coding-agent/src/tools/jfind/tree.ts` — 可用文件列表（拒绝列表、凭据过滤器）和带标签的树渲染
   - `packages/coding-agent/src/tools/jfind/passages.ts` — 字节有界窗口、素描、热度范围合并
   - `packages/coding-agent/src/tools/jfind/questions.ts` — 三种判断请求形态；问题文本在 `packages/coding-agent/src/prompts/judge/find.json`
   - `packages/coding-agent/src/judgment/index.ts` — 解析回答每个问题的 `judge` 模型角色
   - `packages/coding-agent/src/ui/tools/find.tsx` — transcript 渲染器（分数仪表、超链接范围、实时阶段进度）；`packages/coding-agent/src/tools/details/find.ts` — `FindToolDetails` 类型

该级联遵循 [jegrep](https://github.com/can1357/jegrep) 的语义搜索策略：词法预排名、文件名判断、段落素描，然后是完整段落验证。

## CLI

`omp find "<query>" [path] [-k keyword]... [--hidden] [--json] [-q]` 从 shell 运行同一级联（`packages/coding-agent/src/cli/find-cli.ts`）：进度输出到 stderr，排名摘要（或带命中与统计的 JSON）输出到 stdout。主机目录范围提供用于解析 `judge` 角色的设置/扩展；文件/URL 范围使用调用方的 cwd。命中在 cwd 内是 cwd 相对路径，在 cwd 外是绝对路径，或者为内部 URL。对于无效的查询/根、无法完整搜索的指定文件，或当所有判断请求都失败时，退出码为 1。

## 输入

| 字段            | 类型       | 必填 | 描述                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | ---------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `query`         | `string`   | 是   | 要定位的行为或概念的平实语言描述。引号短语在词法阶段按整体匹配。仅含空白的查询会被拒绝。                                                                                                                                                                                                                                                              |
| `grep_keywords` | `string[]` | 是   | 用于词法预排名的额外标识符或术语，是对从 `query` 派生词的补充。当想不出具体词时传 `[]`。                                                                                                                                                                                                                                                                                                                              |
| `path`          | `string`   | 否   | 要搜索的目录或单个文件：主机路径或内部 URL（`omp://` 表示所有 harness 文档，`omp://<file>.md` 表示单个文档，`skill://<name>`、`local://notes`）。路径相对于会话 cwd 解析（`~` 展开，裸 `/` 表示工作区根）。省略或空字符串默认为 cwd。缺失路径会被拒绝。URL 上的尾部 `:start-end` 选择器也会被拒绝——`find` 判断整个文件。 |

内部 URL 会就地搜索：原生列表和词法扫描以及文件读取都通过会话的 URL 文件系统（`InternalUrlFilesystem`，位于调用的审批层级：`read`，或当 `path` 指定 `ssh://` 时为 `exec`，与 `grep` 相同）进行，它正是 bash 工具使用的同一个文件系统。虚拟文档不需要本地文件，基于文件的 scheme 会解析到其宿主文件。URL 范围下的命中是 URL（`omp://tools/read.md`）。可直接用 `read` 打开它们，包括使用 `:start-end` 选择器（`read omp://tools/read.md:50-100`）。隐藏文件会被排除，除非该文件被指定为范围。主机命中路径在会话 cwd 内是 cwd 相对路径，在 cwd 外是绝对路径，而不是相对于所搜索目录的路径，因此 `read` 和超链接无需知道范围即可解析。

`find.enabled` 默认为 `auto`。当 `judge` 角色的第一个可用候选是原生 judge（例如 TypeSafe Jev 或 OpenAI Decisions）时，它会启用 `find`。提示式的端侧和聊天 judge 不符合 `auto` 条件。`on` 无论 judge 如何都会启用 `find`，`off` 禁用它。启用后，它是一个必备（顶层）工具，而绝不会作为工具命令挂载。

`find.hitThreshold`（大于 0、最大 1 的数字；未设置时保持 `0.20`）设置 τ，即文件被报告为命中之前需要达到的已验证段落概率，它同时也是所列出范围的下限。它适用于该工具和 `omp find`。默认值适合 TypeSafe Jev。决策模型校准方式不同，如果 judge 的概率在无关段落上偏高，则需要更高的 τ 以保持相同精度。

`find.timeoutMs`（毫秒，整数，从 `1000` 到 `600000`；默认 `20000`）设置关键词扫描和 judge 请求的截止时间。缓慢或串行的 judge 可能需要更长的预算。该设置不影响 `omp find`。

当实现位置未知时，先使用 `find`。已知字面量、正则或符号时使用 `grep`，已知名称时使用 `glob`。划定已知子系统的范围并批量提出相关问题。低于约 `0.4` 的分数是弱证据：在得出不存在结论之前，扩大描述或使用 `grep`。该工具没有隐藏文件选项；CLI 的 `--hidden` 不是工具参数。

## 输出

- 单个文本块，最强命中在前：
   - 标头 `N hit(s) for "query" (τ 0.20), strongest first`
   - 每个命中：`path  score  N lines judged[, partial]`，然后最多三行 `path:start-end  p  snippet` 行（最强范围在前）
   - 页脚包含 `listed`、`judged`、读取的文件和发送的字节、请求数量（当成功响应留下没有可用答案的问题时额外显示 `N unanswered`）、输入 token、成本，以及墙钟/API 时间
   - 当有任何失败时：`failures:` 后跟最多五条不同的、带阶段前缀的失败消息
- 无命中：`no hits for "query" (τ 0.20)` 加页脚；结果标记为 `useless`。
- 部分 judge 请求失败：标头后跟一行 `partial: F of R judge requests failed; unjudged files may still match`。
- 如果验证达到截止时间，结果会报告已验证多少个段落，并保留目前找到的命中。如果没有命中，`find` 会列出它读取的文件中的任何字面关键词匹配。这些行未被排名，也不是已验证命中。
- 所有 judge 请求都失败（例如未配置 judge，或提供方拒绝该账户）：标头显示 `find unavailable for "query": all R judge requests failed, nothing was judged. This is not evidence of absence; use grep.`，且结果为错误。`omp find` 打印相同状态并以 1 退出。
- 当 `path` 缩小搜索范围时，标头显示 `N hit(s) for "query" in <dir>/ …`，渲染器显示 `in <dir>/`。
- `details`：`query`、`keywords`（使用的词法关键词）、`threshold`、`hits`（`rel` 为可读主机路径或 URL，`nameScore`、`contentScore`、合并后的 `ranges` 含 `start`/`end`/`p`/`snippet`、`linesSeen`、`truncated`）、`coverage`（`complete`、`partial` 或 `unavailable`；失败的请求或中断的阶段可使覆盖率变为部分）、`stats`（`failed` 统计失败的 judge 请求，`unanswered` 统计不可用的答案）、`timeout`（当总截止时间中断判断时设置）、`elapsedMs`、`cwd`（超链接基址），以及 `scopePath`（`path` 的显示形式，搜索 cwd 时不存在）。
- 流式输出：阶段进度（`lexical scan`、`filename ranking 64/128`、`verifying 8 passages in 5 files`、…）通过 `onUpdate` 发出，并在调用运行期间显示在 transcript 标头中。

## 流程

1. **词法扫描。** `listFiles()` 遍历根（感知 gitignore，无隐藏文件），并丢弃构建输出、锁文件、二进制扩展名、凭据文件和空文件。链接的常规文件使用其目标的大小，而不会被误认为空文件；悬空链接被排除。显式 `skill://` 范围还会随循环检测下降到包含的目录链接，保留技能 URL；主机范围不下降到目录链接。指定文件绕过隐藏文件排除，但仍必须通过凭据/二进制/空文件过滤器。`grepIndex()` 为所有关键词运行一次原生 grep 并统计匹配行上每个关键词的出现次数。两者并发运行。`idf()` 为稀有关键词赋予更高权重（钳制到 `[0.5, 6]`）；`fileScore()` 按加权对数频率加上路径中关键词的奖励对每个文件排名。指定文件跳过词法扫描：它是唯一候选，词法排名无法拒绝它，而且该扫描会在读取限制拒绝之前第二次读取该文件。
2. **文件名排名。** 启用 Spotlight 时，`find` 在一个请求中按路径顺序发送可用文件名。如果列表过大，则发送能容纳的最强词法候选。未启用 Spotlight 或 Spotlight 失败时，judge 以 64 为一批对前 128 个词法候选排名。指定文件跳过文件名排名。
3. **段落评分。** 读取二十个文件（最强的两个词法候选无条件读取，其余按名称分数再按词法排名）：每个最多 4 MB，切成带 `L<n>| ` 标签的 8 KB 整行窗口，保留 24 个评分最高的窗口（当没有关键词匹配时在文件中均匀分布）。每个窗口成为其关键词最密集的逐字行的 384 字节素描；素描跨文件每 46 个打包进一个请求并接受判断。指定文件跳过素描阶段，仅从其窗口判断：它要么完整验证，要么被拒绝，绝不抽样。
4. **验证。** `find` 以最多三个为一批（来自同一文件）验证最多 40 个完整段落。分数达到 0.45 或更高的素描符合条件。如果素描没有答案，它仍符合条件，但不会取代更高分。`find` 按最强素描对每批排名，并在所有文件中优先发送排名最高的批次。只有已验证段落才产生范围。接触或重叠的正范围（≥ τ = 0.20）会被合并，保留最大概率。当文件的最佳已验证段落达到 τ 时，该文件就是命中。

每个判断阶段都通过调度器排出，进入下一阶段前最多 16 个请求在途，因此关键路径是三个相互依赖的波次。

`find.verifyModel`（默认未设置）接受一个模型角色值，例如 `openrouter/liquid/d1-ultra` 或 `nace/drex-max-v1.1`。只有验证使用它；文件名和素描路由仍使用 `judge`。该选择器针对 judge 角色的候选解析，先作为显式候选尝试，然后在无重复的情况下尝试 `judge` 链，遵循相同的回退规则：在第一个原生候选之后只保留原生尾部、存在已配置回退时的尝试超时，以及冷却。匹配不到任何内容的选择器会记录警告，并由普通 `judge` 链进行验证；空或仅含空白的值视为未设置。推荐使用原生决策模型，因为 τ 假定概率已校准。页脚统计和覆盖率跨越两个 judge，而 `find.enabled: auto` 仍仅以 `judge` 为门控。`omp find` 从与 judge 角色相同的项目设置中读取该设置。较慢的验证器会使该工具 20 秒的部分超时更可能发生。

## 副作用

- 文件系统：读取最多 20 个候选文件（每个 4 MB）；指定文件读取至其整文件预算（320 KB）；从不写入。
- 网络：通过会话的 judge 角色发起判断请求；使用情况在结果页脚中汇总。
- 取消：工具中止信号会停止原生扫描和进行中的判断。

## 限制与上限

- Spotlight 文件名排名：一个请求，保守地按 1,048,576 个渲染 token 定尺寸。Spotlight 最多获得该工具剩余墙钟预算的一半，因此超时仍为 judge 留出时间。judge 文件名排名：最多 128 个候选。读取的文件：20；每文件窗口：24；窗口大小：8 KB；素描：384 B；验证段落：40；素描截止值 0.45；命中阈值 0.20，或 `find.hitThreshold`（`packages/coding-agent/src/tools/jfind/cascade.ts`）。
- 关键词扫描最多获得剩余工具预算的四分之一（最多 30 秒）。文件名 judge 最多获得剩余时间的三分之一，素描评分最多获得剩余时间的一半。验证可以使用所有剩余时间。如果某阶段达到其限制，`find` 会保留它收到的关键词计数或分数，并报告部分覆盖。目录列表仍必须完成。
- `find.timeoutMs` 不会停止文件读取。缓慢的读取可能使调用超过截止时间，并导致验证没有时间。`omp find` CLI 没有总体或每次排名的截止时间，但其原生关键词扫描仍有 30 秒限制。
- 超过 4 MB 的文件仅由词法阶段扫描到原生 grep 上限，并只读取到 4 MB（截断到最后一行完整的行）。
- 指定文件要么完整判断，要么被拒绝：它最多可容纳 320 KB（40 个 8 KB 段落），且任何一行不得超过 8 KB 段落限制。超过任一限制的文件会以错误拒绝，而不是部分搜索，因此 `find` 绝不会对没有读取的文件报告“无命中”。

## 错误

- 对于空 `query`、不存在（`Path not found: …`）或既非文件也非目录的 `path`、URL `:start-end` 选择器，或没有模型注册表的会话，返回 `ToolError`。
- 对于无法完整判断的指定文件返回 `ToolError`（`find cannot judge the whole explicit file: …`）：文件超过 320 KB 整文件预算、包含超过 40 个段落，或有一行超过 8 KB 段落限制。CLI 打印该消息并以 1 退出。
- Judge 失败不会被抛出：失败的请求使其条目未被判断（文件名和验证），或将它们作为未知继续传递（素描评分，因此中断绝不会剪枝）。失败会在页脚中列出；只有当所有请求都失败时结果才变为错误。
- 如果总截止时间在初始扫描期间到期，工具报告错误。如果它在扫描之后、验证开始之前到期，结果会指明被中断的阶段，并列出已读取文件中的任何字面匹配。调用方取消总是停止搜索。

## 说明

- 分数是来自 judge 的绝对是/否概率，因此跨调用和批次可比较。
- 关键词提取会转为小写，丢弃短于三个字节的 token、停用词和纯数字，并在词干至少保留四个字符时对 `-ing`/`-ed`/`-es`/`-s` 做词干化。
- 目录文件夹从不被判断；向 judge 展示的树仅为结构，这就是文件名批次携带 `criteria.folder` 以与参考请求形态保持一致的原因。
- 词法扫描通过原生 `glob()` 列出树，因此当检出下有 ovnfs 时，为其服务的 ovnfs 守护进程会应答列表，而不是遍历其 NFS 挂载（`crates/xfs/src/ovnfs.rs`），任何守护进程失败都会回退到原生遍历。
