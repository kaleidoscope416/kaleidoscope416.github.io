---
title: "github"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/github'
published: true
---

> 分发 GitHub CLI 操作，用于仓库、仓库文件、pull request、搜索以及 Actions 运行监视。

## 来源

- 入口：`packages/coding-agent/src/tools/gh.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/github.md`
- 关键协作者：
   - `packages/coding-agent/src/tools/gh-format.ts` — 缩短 commit SHA 并格式化摘要字段。
   - `packages/coding-agent/src/tools/details/github.ts` / `packages/coding-agent/src/ui/tools/github.tsx` — 结果类型与 TUI 渲染，尤其是 `run_watch` 的实时/结果视图。
   - `packages/coding-agent/src/tools/gh-view.ts` — 仓库摘要以及带缓存的 issue/PR 视图获取器。
   - `packages/coding-agent/src/tools/gh-search.ts` — 日期限定符、搜索校验与搜索操作。
   - `packages/coding-agent/src/tools/gh-pr-checkout.ts` — PR 创建/更新/检出/推送操作。
   - `packages/coding-agent/src/tools/gh-run-watch.ts` — Actions 轮询与失败 job 日志。
   - `packages/coding-agent/src/tools/github-cache.ts` — 按凭据隔离的 issue/PR/diff 缓存与失效处理。
   - `packages/coding-agent/src/utils/github.ts` — `gh` 进程包装器（`github.run/json/text()`）、非交互式环境、命令截止时间、有界输出捕获。
   - `packages/coding-agent/src/tools/gh-common.ts` — 共享辅助函数、当前仓库解析、结果构建。
   - `packages/coding-agent/src/utils/repo-lock.ts` — 按仓库的写操作串行化（`withRepoLock`）。
   - `@oh-my-pi/pi-natives/vcs` — git 操作（`vcs.git()` / `vcs.requireGit()`：branch/worktree/config/push）。
   - `packages/utils/src/dirs.ts` — 专用 PR worktree 的基础目录。
   - `packages/coding-agent/src/sdk.ts` — 会话 artifact 分配钩子。
   - `packages/coding-agent/src/session/artifacts.ts` — 会话的 `local://` 根目录下 spill 文件名格式 `<id>.log`。

## 可用性与审批

- `github.enabled` 默认为 `false`；使用前请在 **Settings → Tools** 中启用 GitHub CLI 工具。
- 该工具可被发现且使用严格 schema，仅当 `PATH` 上存在 `gh` 时才会创建。CLI 在执行操作时会检查身份验证。
- `repo_view`、`file_read`、每个 `search_*` 操作以及 `run_watch` 请求读审批。`pr_create`、`pr_update`、`pr_checkout` 和 `pr_push` 请求执行审批。

## 输入

| 字段            | 类型                                                                                                                                                                               | 必填 | 描述                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `op`             | `"repo_view" \| "file_read" \| "pr_create" \| "pr_update" \| "pr_checkout" \| "pr_push" \| "search_issues" \| "search_prs" \| "search_code" \| "search_commits" \| "search_repos" \| "run_watch"` | 是      | 分发选择器。`GithubTool.execute()` 仅根据此字段进行 switch 分支。 |
| `repo`           | `string`                                                                                                                                                                           | 否       | `[host/]owner/repo` 覆盖项。仅当主机前缀与 `gh` 的默认主机（github.com，或在设置了 `GH_HOST` 时为其值）匹配时，主机前缀才可省略；位于任何其他主机的仓库——包括当 `GH_HOST` 指定企业实例时的 github.com——必须带主机限定，否则 `gh` 会将请求发送到其默认主机。当标识符参数已是完整 GitHub URL 时忽略此项。对于 `search_issues`/`search_prs`/`search_code`/`search_commits`，省略时默认为当前检出的仓库（当查询中已包含 `repo:`/`org:`/`user:`/`owner:` 限定符或当前仓库解析失败时跳过）。实践经验上，当 `gh` 无法从当前检出推断仓库上下文时必填。 |
| `branch`         | `string`                                                                                                                                                                           | 否       | 用于 `repo_view`、`file_read`、`pr_push` 和 `run_watch`。`file_read` 省略该 ref 以使用仓库的默认分支。对于不带 `run` 的 `run_watch`，显式 branch 会选择该分支的 GitHub head；省略 branch 则在验证检出与 `repo` 匹配后监视本地 HEAD。提供 `run` 时忽略。`pr_push` 回退到当前分支。                                                                                                                                                                                                                                                                                                                                                      |
| `path`           | `string`                                                                                                                                                                           | 否       | 用于 `file_read`。相对于仓库的文件或目录路径（省略或 `"."` 列出根目录树）；可选 `:start-end`、`:start-` 或 `:-N` 行范围后缀；拒绝前导 `/`。 |
| `pr`             | `string \| string[]`                                                                                                                                                               | 否       | 用于 `pr_checkout` 和 `pr_update`。PR 编号、`#number`、分支名或 GitHub PR URL。仅 `pr_checkout` 支持数组形式。省略对 `pr_checkout` 意味着当前分支的 PR。 |
| `force`          | `boolean`                                                                                                                                                                          | 否       | 仅用于 `pr_checkout`。默认为 `false`；仅当不存在匹配的 worktree 时，才允许重置已有的 `pr-<number>` 分支。复用的 worktree 不会被重置。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `forceWithLease` | `boolean`                                                                                                                                                                          | 否       | 仅用于 `pr_push`；透传给 git push。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `title`          | `string`                                                                                                                                                                           | 否       | 用于 `pr_create`（除非 `fill` 为 `true`，否则必填）和 `pr_update`。 |
| `body`           | `string`                                                                                                                                                                           | 否       | 用于 `pr_create`（与 `fill` 互斥）和 `pr_update`。空 body 会变成 `--body ""` 以抑制交互式编辑器。非空 body 写入临时文件并作为 `--body-file` 传入。 |
| `base`           | `string`                                                                                                                                                                           | 否       | 用于 `pr_create` 和 `pr_update`；作为 `--base` 传入。 |
| `head`           | `string`                                                                                                                                                                           | 否       | 仅用于 `pr_create`；作为 `--head` 传入。对于用户拥有的 fork PR 且不在该分支上时，传入 `<fork-owner>:<branch>`。 |
| `draft`          | `boolean`                                                                                                                                                                          | 否       | 用于 `pr_create`（默认 `false`）和 `pr_update`（`false` 运行 `gh pr ready`；`true` 运行 `gh pr ready --undo`）。 |
| `fill`           | `boolean`                                                                                                                                                                          | 否       | 仅用于 `pr_create`。默认 `false`。与 `title` 和 `body` 互斥。 |
| `reviewer`       | `string[]`                                                                                                                                                                         | 否       | 用于 `pr_create`（`--reviewer`）和 `pr_update`（`--add-reviewer`）。 |
| `assignee`       | `string[]`                                                                                                                                                                         | 否       | 用于 `pr_create`（`--assignee`）和 `pr_update`（`--add-assignee`）。 |
| `label`          | `string[]`                                                                                                                                                                         | 否       | 用于 `pr_create`（`--label`）和 `pr_update`（`--add-label`）。 |
| `state`          | `"open" \| "closed"`                                                                                                                                                               | 否       | 仅用于 `pr_update`（`"open"` 在编辑/ready 之前运行 `gh pr reopen`；`"closed"` 最后运行 `gh pr close`）。 |
| `query`          | `string`                                                                                                                                                                           | 否       | 用于所有 `search_*` 操作。`search_code` 要求非空 query；其他搜索在添加 repo/type 限定符之前，要求非空 query 或至少一个有效的 `since` / `until` 日期限定符。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `since`          | `string`                                                                                                                                                                           | 否       | `search_issues`、`search_prs`、`search_commits` 和 `search_repos` 的下界日期。接受相对时长（`3d`、`12h`、`2w`、`2mo`、`1y`）、`YYYY-MM-DD` 或 ISO 日期时间。对 `search_code` 拒绝。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `until`          | `string`                                                                                                                                                                           | 否       | `search_issues`、`search_prs`、`search_commits` 和 `search_repos` 的上界日期。格式同 `since`。对 `search_code` 拒绝。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `dateField`      | `"created" \| "updated"`                                                                                                                                                           | 否       | issue/PR/repo 搜索的日期限定字段。默认 `created`；repo 搜索将 `updated` 映射为 GitHub 的 `pushed:` 限定符。commit 搜索忽略此字段，它始终使用 `committer-date:`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `limit`          | `number`                                                                                                                                                                           | 否       | 用于所有 `search_*` 操作。默认 `10`，向下取整，限制在 `50` 以内，且必须 `> 0`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `run`            | `string`                                                                                                                                                                           | 否       | 仅用于 `run_watch`。必须是数字 run ID 或完整的 GitHub Actions run URL。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `tail`           | `number`                                                                                                                                                                           | 否       | 仅用于 `run_watch`。默认 `15`，向下取整，限制在 `200` 以内，且必须 `> 0`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## 输出

大多数操作返回由 `packages/coding-agent/src/tools/gh-common.ts` 中的 `buildTextResult()` 构建的文本结果；`file_read` 也可以返回图像附件。

- `content`：一个文本块，支持图像读取时则为文本块加一个图像块。多项操作以空行和 `---` 分隔符连接各节。
- `sourceUrl`：当已知规范 URL 时，为仓库/文件/PR/run 结果设置。
- `details`：供 TUI 渲染器使用的可选结构化元数据。
   - 常见字段：`artifactId`、`repo`、`branch`、`worktreePath`、`remote`、`remoteBranch`、`headSha`、`runId`、`runIds`、`status`、`conclusion`、`failedJobs`。
   - `pr_checkout` 添加 `checkouts: GhPrCheckoutSummary[]`，包括 `reused` 和可选 `clonedWith`。
   - `run_watch` 添加 `watch: GhRunWatchViewDetails`，用于驱动 `packages/coding-agent/src/ui/tools/github.tsx` 中的自定义实时/结果渲染器。
- Artifact 尾注：当存在 `artifactId` 时，文本正文会追加一行类似 `Full failed-job logs: local://<id>.log` 的内容。
   - `run_watch` 仅当每个失败 job 都有完整日志捕获时使用 `Full failed-job logs`；当部分日志缺失或捕获被截断时使用 `Partial failed-job logs`；当没有任何日志内容时使用 `Failed-job log diagnostics`。不可用的条目会指出失败的 job 并说明获取失败的原因。
   - Artifact 通过 `session.allocateOutputArtifact("github")` 分配；捕获的日志与诊断会保存为会话 `local://` 根目录下的 spill 文件 `<id>.log`（`local://<id>.log`）；没有会话文件的会话则 spill 到 `$TMPDIR/omp-local/<sessionId>` 下。

- `run_watch` 是唯一的流式操作。它在轮询期间发出 `onUpdate` 快照，随后返回一个最终文本结果。空搜索结果以及未找到任何 run 的 commit 监视会标记为 `useless: true`。

## 流程

1. `GithubTool.createIf()` 仅当 `github.available()` 在 `PATH` 上找到 `gh` 时才暴露该工具。
2. `GithubTool.execute()` 将分发包装在 `untilAborted()` 中，并根据 `params.op` 进行 switch 分支。
3. 在 `gh.ts`、`gh-view.ts`、`gh-search.ts`、`gh-pr-checkout.ts` 或 `gh-run-watch.ts` 中选定的实现会规范化其可选字符串、数组、布尔值和数值上限。
4. CLI 执行经过 `packages/coding-agent/src/utils/github.ts` 中的 `github.run/json/text()`：
   - 在非交互式环境下用 `Bun.spawn()` 启动 `gh ...`，带有 5 分钟截止时间（`GH_COMMAND_TIMEOUT_MS`）和 8 MiB 捕获输出上限；
   - 除非 `trimOutput: false`，否则修剪 stdout/stderr；
   - 将常见的身份验证/仓库上下文失败映射为面向工具的 `ToolError` 消息；
   - `json()` 拒绝空或无效的 JSON。
   - 当前检出的解析运行 `gh repo view --json url -q .url`。没有 `gh repo set-default` 时，`gh` 会将 `upstream`/`github` remote 排在 `origin` 之上；当 `origin` 不是该选中项的 GitHub fork（通过 `gh repo view <origin-url> --json url,parent` 检查）时，`origin` 胜出，因此从无关 upstream 合并的检出仍会读取自己的 PR 和 issue。`repoFromUrl()` 仅当主机等于 `gh` 的默认主机（`GH_HOST` 或 github.com）时才丢弃主机。其他主机保持带限定，包括当 `GH_HOST` 指向别处时的 github.com 检出。按仓库限定的 `gh api` 调用使用裸端点 slug 加 `--hostname`；搜索限定符同样使用 `repo:owner/repo` 加 `--hostname`。
   - 完整 URL 中指定的主机（`pr://<host>/…` 读取、PR/issue/run URL 参数）会按原样保留，包括 `github.com`，因此 `GH_HOST` 无法重定向该请求。缓存行会丢弃指定 `gh` 默认主机的名称前缀——正常情况下 `github.com/owner/repo` 和 `owner/repo` 共享同一行，而在 `GH_HOST` 下，显式的 `github.com/` 形式保留自己的行，因为此时裸形式意味着所配置的实例。
5. 读取类操作（`repo_view`、`file_read`、`search_*`）获取仓库数据并返回文本、图像附件或格式化摘要。`file_read` 使用 JSON contents API，解码 base64 文件字节，并返回支持的图像或严格 UTF-8 文本；二进制文件以及不含字节的响应会得到解释性文本。单 issue 和单 PR 视图通过 `issue://` / `pr://` 内部 URL scheme 及其 SQLite 缓存解析。
6. PR diff 使用 `pr://<N>/diff`（更改的文件）、`pr://<N>/diff/<i>`（单个文件，从 1 开始索引）或 `pr://<N>/diff/all`（完整统一 diff）——参见 [read](/notes/omp/tools/read/)。所有变体共享 `pr-diff` 缓存行；全新获取通常运行 `gh pr diff`，对于超大聚合 diff 则回退到 files API。
   一个退出码为 0 且包含 `git push` 的 `bash` 命令会丢弃每个被推送仓库的实时 `pr`/`pr-diff` 行，因此下一次未固定版本的读取会获取新的 head。目标遵循 git 规则：位置参数 remote/URL（优先于 `--repo`）、`git -C`，然后是 `branch.<name>.pushRemote`、`remote.pushDefault`、`branch.<name>.remote`、唯一的 remote、`origin`；`remote.<name>.pushurl` 优先于 fetch URL。dry run 和非零退出保留缓存。issue 行、其他仓库以及保留的 `?at=` 快照不受影响。任何缓存失效也会阻止进行中的获取存储其失效前的结果。
7. `pr_checkout` 先解析 PR 元数据，然后在任何 git 修改之前进入 `withRepoLock()`（`packages/coding-agent/src/utils/repo-lock.ts`），以便对同一主仓库的并行检出调用不会在共享 `.git` 状态上发生竞争。
8. `pr_push` 从 git 分支配置回读 PR head 元数据，推导 refspec，使用 `repository.push()`（`@oh-my-pi/pi-natives/vcs`）推送，然后通过 `invalidateAllForNumber()` 使被推送 PR 的缓存 `pr://` 行失效，以便下一次 `pr://` 读取能反映此次推送。
9. `pr_create` 调用一次 shell，然后尽力只获取所创建 PR 的摘要元数据。`pr_update` 对每个请求的更改运行一条 `gh pr` 命令，然后尽力获取相同的摘要元数据。
10.   `run_watch` 选择 run 模式（提供了 `run`）或 commit 模式（省略 `run`），在第一分钟每 3 秒、之后每 15 秒轮询 GitHub Actions API，发出流式更新，并可能在返回前保存完整的失败日志 artifact。
11.   最终文本经过 `toolResult().text(...)`；如果 `session.allocateOutputArtifact()` 返回槽位，失败日志文本会用 `Bun.write()` 持久化。

## 模式 / 变体

### `repo_view`

| 方面          | 值                                                                                                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op`                                                                                                                                                                                                                  |
| 可选字段 | `repo`, `branch`                                                                                                                                                                                                      |
| `gh` 命令    | `gh repo view [<repo>] [--branch <branch>] --json <GH_REPO_FIELDS>`                                                                                                                                                   |
| 批处理        | 无                                                                                                                                                                                                                  |
| 输出          | `# <owner/repo>` 标题、描述、URL、默认分支、请求的分支、可见性、权限、主要语言、stars、forks、归档/fork 标记、更新时间戳、主页、topics。`sourceUrl = data.url`。 |

如果省略 `repo`，则使用 `gh` 的仓库解析。

### `file_read`

| 方面          | 值 |
| --------------- | ----- |
| 必填字段 | `op` |
| 可选字段 | `repo`, `branch`, `path` |
| `gh` 命令    | `gh api [--hostname <host>] /repos/<owner/repo>/contents[/<encoded-path>] --method GET -H "Accept: application/vnd.github+json" -H "Accept-Encoding: identity" [-f ref=<branch>]` |
| 批处理        | 无 |
| 输出          | 文件：base64 解码后的 UTF-8 文本（带编号的 `N\|line` 行；当行范围缩窄内容时附加 `[Showing lines A-B of N]` 提示），或文本加支持的图像附件。二进制/非 UTF-8 字节以及不含文件字节的 API 响应则改为生成解释性文本。目录：`# Directory <path>/ in <repo>` 列表，每条目一行 `- [dir\|file\|submodule\|symlink] <name>`。`sourceUrl` 使用 API `html_url`，回退到有效主机的 `blob/<branch-or-HEAD>/<encoded-path>` URL（目录为 `tree/...`）；`details` 包含解析后的 `repo` 和可选 `branch`。 |

`repo` 默认为当前检出的 GitHub 仓库。省略 `branch` 会向 GitHub 请求该仓库的默认分支。每个路径段独立进行 URL 编码。拒绝绝对路径。省略、空或 `"."` 路径会列出仓库根目录；目录路径会列出该目录。Contents API 最多返回 1,000 个目录条目，因此 1,000 条目的列表会被标记为可能不完整。

`:start-end`、`:start-`（到文件末尾）或 `:-N`（最后 N 行）后缀选择文本文件的 1-based 行；逆序范围或 `:-0` 会在任何请求之前被拒绝，起始超出末尾的范围会报告文件的行数，对目录使用范围会被拒绝。裸 `:N` 不是范围，因此像 `build:2024` 这样的名称保持字面意义。当范围形状后缀之前的路径无法解析时，整个路径（例如字面名为 `test:1-2` 的文件）会先尝试一次，然后才报告原始错误。API 错误会标明请求的 repo、revision 和 path，而不猜测 404 是表示资源缺失还是访问被拒绝。文本解码保留空白。图像使用 `images.noAutoResize` 以及活动模型的 WebP 兼容处理。面向模型的提示词要求对仓库托管的文件使用此操作，而不是 `curl`、`wget` 或 `raw.githubusercontent.com` URL。

单 issue 和单 PR 读取位于 `issue://<N>` / `pr://<N>` URL scheme 中（参见 `docs/tools/read.md`）。它们共享 `~/.omp/cache/github-cache.db`（可通过 `OMP_GITHUB_CACHE_DB` 覆盖）以及 `github.cache.softTtlSec` / `github.cache.hardTtlSec` / `github.cache.enabled` 设置。缓存保留渲染后的 Markdown 以及 `gh` 返回的原始 JSON 载荷，包括私有正文、评论、审查以及启用评论时的审查评论；行按本地 GitHub 凭据指纹隔离。根级和按仓库限定的读取（`issue://`、`pr://owner/repo`）会发出实时 `gh issue list` / `gh pr list` 用于浏览；查询参数 `state`、`limit`、`author`、`label` 透传给 `gh`（`issue://` 接受 `state=open|closed|all`；`pr://` 还接受 `merged`）。PR diff 在 `pr://<N>/diff[/…]` 下使用同一缓存：列表、完整 diff 和各文件切片共享一行 `pr-diff`，以 repo 和 PR 编号为键。


### `pr_create`

| 方面          | 值                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op` 加上 `fill=true` 或 `title` 之一                                                                                                                                   |
| 可选字段 | `repo`, `title`, `body`, `base`, `head`, `draft`, `fill`, `reviewer[]`, `assignee[]`, `label[]`                                                                           |
| `gh` 命令    | `gh pr create ...`，标志由提供的字段组装                                                                                                              |
| 批处理        | 无                                                                                                                                                                      |
| 输出          | `# Created Pull Request ...` 摘要，包含 URL、状态、draft 标记、base/head、作者、创建时间和标签。不回显 body。`sourceUrl` 为所创建 PR 的 URL。 |

分支：

- `fill && (title || body !== undefined)` 会抛出。
- 非空 `body` 写入 `os.tmpdir()` 下名为 `gh-pr-body-*` 的临时目录，作为 `--body-file` 传入，然后在 `finally` 中删除。
- 创建之后，工具解析返回的 URL，并尽力运行 `gh pr view <number> --repo <repo> --json <GH_PR_CREATE_FIELDS>`，仅请求上述摘要字段，而不请求 body、文件或审查。查找失败仍会返回创建 URL 和可用的输入元数据。
- `github` 的创建和更新结果在 dispatch 渲染器参数中保留除 `body` 之外的每个参数。完整校验后的 body 仍原样传给 `gh`；原始工具调用输入保留在历史中。显式读取 `pr://<N>` 以获取 body。
- 当 `gh pr create` 因未限定的 `head` 而失败并报 `Head ref must be a branch` 或 `Head sha can't be blank`，且 `origin` remote（通过 `gh repo view <origin-url>` 解析）不是目标仓库时，错误会附加一条提示，建议用 `head="<origin-owner>:<branch>"` 重试。

### `pr_update`

| 方面          | 值 |
| --------------- | ----- |
| 必填字段 | `op`、`pr`（一个 PR 编号、`#number`、分支名或 PR URL）加上至少一项非空更改 |
| 可选字段 | `repo`, `title`, `body`, `base`, `reviewer[]`, `assignee[]`, `label[]`, `draft`, `state` |
| `gh` 命令    | 按顺序，仅在被请求时执行：`gh pr reopen`、`gh pr edit`（`--title`、`--base`、`--body-file`、`--add-reviewer`、`--add-assignee`、`--add-label`）、`gh pr ready [--undo]`、`gh pr close` |
| 批处理        | 无 |
| 输出          | `# Updated Pull Request #<n>: <title>` 摘要，包含来自尽力执行的 `gh pr view` 的 URL、状态、draft 标记、base/head 和标签。`sourceUrl` 为 PR URL。 |

分支：

- 数组形式的 `pr` 或以 `-` 开头的 `pr` 会被拒绝。仓库与 `repo` 不同的 PR URL 会被拒绝。
- 空白的 `title`/`body`/`base` 会像省略字段一样被忽略，因此空 body 永远不会清除描述；没有任何剩余更改的调用会被拒绝。
- 没有 `repo` 或 PR URL 时，仓库会从检出重新解析（而不是使用记忆化的默认值）。分支标识符会在任何写入之前用 `gh pr view <branch> --json number,url` 解析为其 PR URL，因此每一步都针对同一个 PR。
- `state: "open"` 会先重新打开，因为 `gh pr ready` 拒绝已关闭的 PR；`state: "closed"` 最后关闭。
- 当后续步骤失败时，错误会列出已应用的步骤。任何尝试过的写入都会通过 `invalidateAllForNumber()` 使该 PR 缓存的 `pr://` 行及其 `#` 自动补全条目失效。

### `pr_checkout`

| 方面          | 值                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 可选字段 | `repo`, `pr`, `force`                                                                                                                                                                                                                                                                                                                                                                                                |
| `gh` 命令    | 对每个请求的 PR：`gh pr view [<pr>] [--repo <repo>] --json <GH_PR_CHECKOUT_FIELDS>`；跨仓库 PR 还可能调用 `gh repo view <headRepository> --json <GH_REPO_CLONE_FIELDS>`。                                                                                                                                                                                                                               |
| 批处理        | 是。`pr` 可以是 `string[]`；每个 PR 并行解析，但 git 修改按主仓库由 `withRepoLock()` 串行化。                                                                                                                                                                                                                                                                                 |
| 输出          | 单个 PR：checkout/worktree 摘要加上 `details.repo`、`details.branch`、`details.worktreePath`、`details.remote`、`details.remoteBranch`、`details.checkouts`。批量：`# <n> Pull Request Worktrees (...)` 加上每个 PR 一节以及聚合的 `details.checkouts`。发生部分失败时，标题变为 `# <n>/<total> Pull Request Worktrees checked out (<k> failed)`，末尾附 `## Failed` 列表。 |

Worktree 与元数据行为：

- 本地分支名始终为 `pr-<number>`。
- Worktree 路径为 `getWorktreeDir("<number>-<repo-hash>")` = `path.join(getWorktreesDir(), "<number>-<repo-hash>")`，其中 `<number>` 是 PR 编号，`<repo-hash>` 是 `hashPath(primaryRepoRoot)`（主仓库根目录的 7 位十六进制摘要）。`getWorktreesDir()` 按以下顺序解析基础目录：有效的 `OMP_WORKTREE_DIR`、生效的 `worktree.base` 设置、然后是基于 profile/XDG 的数据根默认值（通常为 `~/.omp/wt`）。两个覆盖项都会展开前导 `~`，且必须解析为绝对路径；无效的相对值会被忽略并继续向下解析。当结果路径已在 git 中注册或存在于磁盘上时，`resolveAvailableWorktreePath()` 会追加 `-2`/`-3`… 后缀。
- 现有 worktree 的检测通过 `repository.worktrees()`（`@oh-my-pi/pi-natives/vcs`）中的分支 ref `refs/heads/pr-<number>` 进行。
- 在选定未使用路径后，新 worktree 的创建调用 `repository.worktreeAdd(finalWorktreePath, localBranch, { detach: false, clone, backend }, signal)`。`clone` 遵循 `worktree.clone`（默认 `true`）；`backend` 遵循 `isolation.backend`（默认 `"auto"`）。克隆失败会回退到普通检出并发出警告；成功的克隆元数据会显示为 `clonedWith`。
- 对于同仓库 PR，remote 为 `origin`。对于跨仓库 PR，工具会解析 head 仓库的克隆 URL，在可能时复用 URL 相同的现有 remote，或创建 `fork-<owner>` / `fork-<owner>-<n>`。
- 分支推送元数据通过 `git config` 持久化在仓库共享的 `.git/config` 中，键如下：
   - `branch.pr-<number>.remote`
   - `branch.pr-<number>.merge`
   - `branch.pr-<number>.pushRemote`
   - `branch.pr-<number>.ompPrHeadRef`
   - `branch.pr-<number>.ompPrUrl`
   - `branch.pr-<number>.ompPrIsCrossRepository`
   - `branch.pr-<number>.ompPrMaintainerCanModify`
- 当没有匹配的 worktree 时，位于不同 commit 的现有 `refs/heads/pr-<number>` 会失败，除非 `force=true`，此时分支会重置到获取到的 head。
- 已有的匹配 worktree 会以 `reused: true` 复用；会 fetch remote 并刷新推送元数据，但其本地分支不会被重置，即使 `force=true` 也是如此。

### `pr_push`

| 方面          | 值                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op`                                                                                                                                                            |
| 可选字段 | `branch`, `forceWithLease`                                                                                                                                      |
| `gh` 命令    | 无。此路径使用 git，而非 `gh`。                                                                                                                             |
| 批处理        | 无                                                                                                                                                            |
| 输出          | `# Pushed Pull Request Branch` 摘要，包含本地分支、remote、remote 分支、remote URL、PR URL 和 force-with-lease 标记。已知时 `sourceUrl = prUrl`。 |

推送目标解析读取由 `pr_checkout` 写入的 `branch.<name>.ompPrHeadRef`、`pushRemote`/`remote`、`ompPrUrl`、`ompPrMaintainerCanModify` 和 `ompPrIsCrossRepository` git-config 键。如果当前检出的分支与目标分支匹配，源 ref 为 `HEAD`；否则推送 `refs/heads/<branch>`。refspec 为 `HEAD:refs/heads/<headRef>` 或 `refs/heads/<branch>:refs/heads/<headRef>`。

### `search_issues`

| 方面          | 值                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op` 加上非空 `query` 或有效的 `since` / `until` 边界                                                                           |
| 可选字段 | `repo`, `query`, `limit`, `since`, `until`, `dateField`                                                                                      |
| `gh` 命令    | `gh api -X GET /search/issues -f q="<query> [date qualifier] [repo:<repo>] is:issue" -F per_page=<limit>`                                    |
| 批处理        | 无                                                                                                                                         |
| 输出          | `# GitHub issues search`、回显的 query、可选 repo、结果计数，然后每个 issue 一条项目符号，包含 repo/state/author/labels/timestamps/URL。 |

省略时，`repo` 通过 `resolveSearchRepoScope()` 默认为当前检出的 `owner/repo`。当组合后的查询已包含前导 `repo:`/`org:`/`user:`/`owner:` 限定符，或 `gh repo view` 无法解析当前检出（例如在 github remote 之外）时，会抑制该默认值。

### `search_prs`

| 方面          | 值                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| 必填字段 | `op` 加上非空 `query` 或有效的 `since` / `until` 边界                                     |
| 可选字段 | `repo`, `query`, `limit`, `since`, `until`, `dateField`                                                |
| `gh` 命令    | `gh api -X GET /search/issues -f q="<query> [date qualifier] [repo:<repo>] is:pr" -F per_page=<limit>` |
| 批处理        | 无                                                                                                   |
| 输出          | 与 `search_issues` 形态相同，但标记为 pull request。                                               |

`repo` 的默认值与 `search_issues` 中一样，为当前检出的 `owner/repo`。

### `search_code`

| 方面          | 值                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op`, `query`                                                                                                                                                                                     |
| 可选字段 | `repo`, `limit`                                                                                                                                                                                   |
| `gh` 命令    | `gh api -X GET /search/code -f q="<query> [repo:<repo>]" -F per_page=<limit> -H "Accept: application/vnd.github.text-match+json"`                                                                 |
| 批处理        | 无                                                                                                                                                                                              |
| 输出          | `# GitHub code search`、结果计数，然后每个匹配一条项目符号，包含 path、repo、缩短后的 API 结果 `sha`（标记为 `Commit`）、URL，以及存在时的第一条规范化文本匹配片段行。 |

`repo` 的默认值与 `search_issues` 中一样，为当前检出的 `owner/repo`。此操作显式拒绝 `since` 和 `until`，因为 GitHub 代码搜索没有受支持的日期限定符。

### `search_commits`

| 方面          | 值                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 必填字段 | `op` 加上非空 `query` 或有效的 `since` / `until` 边界                                                                   |
| 可选字段 | `repo`, `query`, `limit`, `since`, `until`, `dateField`（接受但忽略；commit 搜索使用 `committer-date`）                 |
| `gh` 命令    | `gh api -X GET /search/commits -f q="<query> [committer-date qualifier] [repo:<repo>]" -F per_page=<limit>`                          |
| 批处理        | 无                                                                                                                                 |
| 输出          | `# GitHub commits search`、结果计数，然后每个 commit 一条项目符号：短 SHA + commit 消息首行、repo、作者、日期、URL。 |

`repo` 的默认值与 `search_issues` 中一样，为当前检出的 `owner/repo`。

### `search_repos`

| 方面          | 值                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op` 加上非空 `query` 或有效的 `since` / `until` 边界                                                                                                                          |
| 可选字段 | `query`, `limit`, `since`, `until`, `dateField`                                                                                                                                             |
| `gh` 命令    | `gh api -X GET /search/repositories -f q="<query> [date qualifier]" -F per_page=<limit>`                                                                                                    |
| 批处理        | 无                                                                                                                                                                                        |
| 输出          | `# GitHub repositories search`、结果计数，然后每个 repo 一条项目符号，包含描述首行、语言、stars、forks、open issues、可见性、归档/fork 标记、更新时间、URL。 |

此操作故意不使用 `repo`。没有非空 query 或有效日期边界时，本地校验会抛出 `query is required (or pass since/until to filter by date)`。相同的范围前校验也适用于 issue、PR 和 commit 搜索。

### `run_watch`

| 方面          | 值                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 必填字段 | `op`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 可选字段 | `repo`, `branch`, `run`, `tail`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `gh` 命令    | 仓库解析：当 `repo` 与 run URL 仓库都缺失时运行 `gh repo view --json url -q .url`。单 run 模式使用 `gh api --method GET /repos/<repo>/actions/runs/<runId>` 和 `gh api --method GET /repos/<repo>/actions/runs/<runId>/jobs`。Commit 模式使用 `gh api --method GET /repos/<repo>/branches/<branch>`、`gh api --method GET /repos/<repo>/actions/runs`、`gh api --method GET /repos/<repo>/actions/runs/<runId>/jobs`，以及对失败 job 使用 `gh api /repos/<repo>/actions/jobs/<jobId>/logs --allow-escape-sequences`。 |
| 批处理        | 仅在 commit 模式下有隐式批处理：同一 commit 的所有 workflow run 一起跟踪。                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 输出          | 通过 `onUpdate` 发出流式快照，然后给出最终文本报告。当 artifact 分配成功时，设置 `details.artifactId` 并根据已捕获日志的可用情况追加标记为完整日志、部分日志或诊断的 artifact 引用。                                                                                                                                                                                                                                                                                   |

监视流程：

- `run` 解析接受十进制 run ID 或完整 run URL。当两者都提供时，URL 的仓库必须与显式 `repo` 匹配。
- 省略 `run` 时，显式 `branch` 通过 GitHub branches API 解析 head。没有 `branch` 时，当前检出必须与解析出的仓库匹配；工具监视其本地 HEAD，而不是隐式读取远程分支。
- 运行结论 `success`、`neutral` 和 `skipped` 均计为成功。已完成的单个 run 立即返回；只有 commit 模式会执行额外的确认轮询。
- 轮询间隔在监视的前 `60` 秒（`RUN_WATCH_FAST_WINDOW_MS`）为 `3` 秒（`RUN_WATCH_INTERVAL_DEFAULT`），之后为 `15` 秒（`RUN_WATCH_INTERVAL_SLOW`）。被限流的轮询错误以慢速间隔退避，并最多连续重试 `5` 次失败（`RUN_WATCH_MAX_POLL_FAILURES`）。Commit 模式若始终没有 run 出现，会在 `90` 秒（`RUN_WATCH_NO_RUNS_GIVE_UP_MS`）后以清晰消息放弃。
- 失败宽限期固定为 5 秒（`RUN_WATCH_GRACE_DEFAULT`）。当完成前出现任何失败 job 时，工具会发出一条提示，等待一次，重新获取状态，然后收集日志以包含并发失败。
- 失败 job 日志通过 `github.run()`（而非 `json()`）以 `gh api /repos/<repo>/actions/jobs/<jobId>/logs --allow-escape-sequences` 获取；当较旧的 `gh` 将该标志视为未知而拒绝时，会在不携带该标志的情况下重试一次。捕获的日志经过 `sanitizeText()`，剥离 ANSI 转义序列和控制字符。非零退出或净化后的输出为空时留下 `available: false`，而不会使整个监视失败。每个不可用条目保留截断到 512 个 UTF-8 字节的原因，包括失败命令的退出状态和 stderr。
- 内联结果仅包含每个失败 job 的最后 `tail` 行捕获日志。保存的 artifact 包含捕获的日志（`mode: "full"`）并标识任何没有日志的 job，附上相同的失败原因。子进程捕获的结构化截断标志会将超过 8 MiB 的日志在 artifact 标签和内容中标记为部分。
- 在 commit 模式下，成功会被特意双重检查：一旦所有已知 run 都成功，工具会再等待一个轮询间隔，且仅当 run ID 集合未变化时才成功。这避免了在同一 commit 的较晚 workflow run 出现之前就返回。
- `details.watch` 驱动 `packages/coding-agent/src/ui/tools/github.tsx` 中的专用渲染器；不可用日志的原因会被净化并扁平化为一行显示。非监视结果使用回退的摘要渲染器。
- Job 快照保留同一 jobs API 调用返回的有序步骤（编号、名称、状态、结论、时间戳）；不会发出额外的步骤请求。尚未运行的步骤上的 GitHub 零日期时间戳会在摄取时丢弃。`details.watch` 为实时和已完成的 run/commit 监视投影步骤时长。文本结果只指出每个失败 job 的失败步骤。
- 折叠的 job 视图显示当前步骤进度或失败步骤。**Ctrl+O** 展开卡片以显示每个报告的步骤及其状态和时长。Tern Surface Protocol 视图使用原生键控的 job 披露项和步骤列表；原生披露点击以及现有 tool-card 展开状态仍然可用。没有步骤数据的结果保留仅含 job 的视图。

## 副作用

- 文件系统
   - `pr_create` 可能在 `os.tmpdir()` 下创建名为 `gh-pr-body-*` 的临时目录，写入 `body.md`，然后在 `finally` 中删除该目录。
   - `pr_checkout` 可能在按 `OMP_WORKTREE_DIR`、然后是 `worktree.base`、然后是 profile/XDG 感知默认值（通常为 `~/.omp/wt`）选定的基础目录下创建名为 `<pr-number>-<repo-hash>` 的 worktree 目录，并在那里添加 git worktree。
   - `run_watch` 可能写入一个包含捕获的失败 job 日志和/或获取诊断的会话 artifact。
- 网络
   - 除 `pr_push` 外，每个操作都会调用 `gh`，再由其与 GitHub API 通信。
   - `pr_push` 使用 git 网络传输到配置的 remote。
- 子进程 / 原生绑定
   - 所有 `gh` 调用都使用 `Bun.spawn(["gh", ...args])`。
   - `pr_checkout` 和 `pr_push` 通过 `@oh-my-pi/pi-natives/vcs`（`vcs.requireGit()`）调用 git 操作。检出修改使用进程内 `withRepoLock()`；`pr_push` 不获取该锁。
- 会话状态（transcript、memory、jobs、checkpoints、registries）
   - 当失败 job 日志被持久化时，`run_watch` 使用 `session.allocateOutputArtifact()`。
   - 返回的 `details` 对象携带供渲染器/UI 使用的 run/checkouts 元数据。
- 用户可见提示 / 交互式 UI
   - 通过强制使用 `--body-file` 或 `--body ""`，`pr_create` 会抑制 `gh` 交互式编辑器回退。
   - `packages/coding-agent/src/ui/tools/github.tsx` 中的 `githubPresenter` 提供紧凑标题和自定义实时监视视图。
- 后台工作 / 取消
   - `run_watch` 循环直到成功/失败，并在轮询之间使用 `scheduler.wait()`。
   - `GithubTool.execute()` 包装在 `untilAborted()` 中；`github.run()` 将中止信号转发到 `Bun.spawn()`。

## 限制与上限

- 搜索结果默认值：`10`（`packages/coding-agent/src/tools/gh-search.ts` 中的 `SEARCH_LIMIT_DEFAULT`）。
- 搜索结果最大值：`50`（`SEARCH_LIMIT_MAX`）。
- `pr://` 视图内的 PR 文件预览：仅前 `50` 个文件（`gh-search.ts` 中的 `FILE_PREVIEW_LIMIT`）。对于被 GitHub 的 20,000 行限制拒绝的聚合 diff，`pr://<N>/diff` 获取器会回退到分页 files API（每页 `100` 个文件，最多 `3000` 个文件）；二进制或单个超大的补丁仍会列出，并带有不可用补丁标记。
- Run-watch 轮询间隔：前 `60s` 为 `3s`，之后为 `15s`（`RUN_WATCH_INTERVAL_DEFAULT`、`RUN_WATCH_FAST_WINDOW_MS`、`RUN_WATCH_INTERVAL_SLOW`）；commit 模式下没有 run 时在 `90s` 后放弃（`RUN_WATCH_NO_RUNS_GIVE_UP_MS`）；最多容忍 `5` 次连续被限流的轮询失败（`RUN_WATCH_MAX_POLL_FAILURES`）。
- Run-watch 失败宽限期：`5s`（`RUN_WATCH_GRACE_DEFAULT`）。
- Run-watch 失败日志 tail 默认值：`15` 行（`RUN_WATCH_TAIL_DEFAULT`）。
- Run-watch 失败日志 tail 最大值：`200` 行（`RUN_WATCH_TAIL_MAX`）。
- PR 审查评论页大小：`100`（`REVIEW_COMMENTS_PAGE_SIZE`）。
- Actions job 页大小：`100`（`RUN_JOBS_PAGE_SIZE`）。
- 搜索和 tail 的数值输入使用 `Math.floor()` 向下取整，限制在最大值以内，并在非有限或 `<= 0` 时拒绝。
- `pr_checkout` 的批量 fan-out 在工具代码中不受限制；所有请求的 PR 都用 `Promise.allSettled()` 启动，以便单独失败会作为部分结果浮现，而不会中止整批。

## 错误

- 当 `gh` 未安装时，完全跳过工具创建。
- 如果执行时缺少 `gh`，`github.run()` 抛出 `ToolError("GitHub CLI (gh) is not installed...")`。
- `github.text()/json()` 将常见失败映射为面向模型的错误消息：
   - 未通过身份验证 → `GitHub CLI is not authenticated. Run \`gh auth login\`.`
   - 没有显式 `repo` 且缺少仓库上下文 → `GitHub repository context is unavailable. Pass \`repo\` explicitly or run the tool inside a GitHub checkout.`
   - 否则为 stderr/stdout 文本，或回退为 `GitHub CLI command failed: gh ...`
- `json()` 在 stdout 为空或 JSON 无效时也会抛出。
- 本地校验错误会抛出 `ToolError`，包括：
   - 缺少各操作的必填字段（`pr_update` 的 `pr`、`search_code` 的 `query`、其他搜索的 query/日期边界、`fill=true` 之外的 `title`）
   - 无效的数值 `limit` / `tail`
   - 无效的 `since` / `until` 日期边界
   - 无效的 `run` 格式
   - `fill` 与 `title` 或 `body` 组合
   - 检出、推送或监视时缺少 git 仓库 / 分支 / HEAD 上下文
   - 对没有 `ompPrHeadRef` 元数据的分支执行 `pr_push`
   - 没有匹配 worktree 时，位于不同 commit 的现有 PR 分支且未提供 `force`，或耗尽 100 个 worktree 路径候选
   - 以 `-` 开头的 PR 标识符
   - `file_read` 的绝对路径（前导 `/`）、格式错误或指向目录的行范围，或既不是文件也不是目录的 contents API 响应
   - 当前检出与请求的仓库不匹配时的 `run_watch`（无 `branch` / `run`）
- `run_watch` 对失败 job 日志获取做特殊处理：缺少日志内容不会导致监视失败；它会将该日志标记为 `available: false`，并打印 `Log tail unavailable.` / `Full log unavailable.` 及有界原因。Artifact 标签在两种监视模式下都会区分完整、部分和不可用日志。
- `pr_create` 仅吞掉创建后尽力的 `gh pr view` 刷新；创建步骤本身仍会正常失败。

## 备注

- 当标识符参数已经是完整 GitHub URL 时，`appendRepoFlag()` 会故意跳过 `--repo`；这使 `gh` 能从 URL 推导 repo/number。
- `normalizePrIdentifierList()` 也接受 `reviewer`、`assignee` 和 `label` 数组；该辅助函数的名字比其调用方更宽泛。
- `pr_push` 依赖该本地分支先前已运行过 `pr_checkout`；不存在其他元数据来源。
- `pr_checkout` 将推送元数据存储在分支配置中，而不是 worktree 目录中。复用同一个 `pr-<number>` 分支会复用这些配置键。
- 检出写操作串行化是进程内的，并以主仓库根目录为键，而不是当前 worktree 路径，因为 git worktree 共享 `.git/config`、`packed-refs`、commit-graph 和 worktree 元数据文件。
- `search_repos` 是唯一从不转发 `repo` 的搜索操作；仓库范围必须表达在查询本身中。
- `run_watch` 在 commit 模式下的成功意味着「所有观察到的 run 都成功，且一个轮询间隔后未出现额外的 run」，而不仅仅是「最近一次轮询看起来是绿的」。
- 除非结果视图被展开，TUI 渲染器会折叠步骤细节和失败日志预览；底层文本结果包含每个失败 job 的失败步骤、相同的 tail 日志行以及任何 artifact 引用。
