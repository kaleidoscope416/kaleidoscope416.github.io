---
title: "gitlab"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/gitlab'
published: true
---

> 分发 GitLab CLI（`glab`）操作，涵盖项目、仓库文件、issue、合并请求、讨论、搜索、worktree 检出/推送，以及 CI 流水线/作业。

## 来源

- 入口：`packages/coding-agent/src/tools/gl.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/gitlab.md`
- 关键协作者：
   - `packages/coding-agent/src/tools/details/gitlab.ts` / `packages/coding-agent/src/ui/tools/gitlab.tsx` — 结果类型和 TUI 展示器（`pipeline_watch` 实时/结果视图、`tool.gl` 图标）。
   - `packages/coding-agent/src/tools/gl-common.ts` — 嵌套组项目/组解析、规范化主机限定 ref 解析、主机信任强制、`glab api` JSON/文本/分页包装器，以及 MR IID 解析。
   - `packages/coding-agent/src/tools/gl-view.ts` — 项目概览、缓存的 MR 概览（`mr://`）和缓存的 issue 视图。
   - `packages/coding-agent/src/tools/gl-mr.ts` — MR 创建（`--push=false`）、更新、讨论列表、note/回复/diff 评论，以及讨论解决。
   - `packages/coding-agent/src/tools/gl-mr-checkout.ts` — 隔离的 git worktree MR 检出和推送。
   - `packages/coding-agent/src/tools/gl-search.ts` — 按项目/组/全局范围搜索 MR、issue、代码、提交和项目。
   - `packages/coding-agent/src/tools/gl-ci.ts` — 流水线列表/查看/监视（包括 trigger/bridge 作业和 fork MR 的 `project_id`）、作业日志/重试，以及 `ci_lint`。
   - `packages/coding-agent/src/tools/github-cache.ts` 和 `packages/coding-agent/src/tools/gh-cache-invalidation.ts` — 共享 SQLite 缓存（schema v5）以及针对 `glab` / `git push` 的 bash 失效机制。
   - `packages/coding-agent/src/internal-urls/mr-protocol.ts` — `mr://` 内部 URL 处理器（列表、单个概览和 `/diff` 切片）。
   - `packages/coding-agent/src/utils/gitlab.ts` — `glab` 进程包装器（`gitlab.run/json/text()`）。

## 可用性与批准

- `gitlab.enabled` 默认 `false`；使用前请在 **Settings → Tools** 中启用 GitLab CLI 工具。
- 该工具可发现且使用严格 schema，并且仅在 `PATH` 上存在 `glab` 时创建。
- 读批准：`repo_view`、`file_read`、`issue_view`、`mr_discussions`、`search_mrs`、`search_issues`、`search_code`、`search_commits`、`search_projects`、`pipeline_list`、`pipeline_view`、`pipeline_watch`、`job_log`。
- 执行批准：`mr_create`、`mr_update`、`mr_checkout`、`mr_push`、`mr_note`、`mr_discussion_resolve`、`job_retry`、`ci_lint`。
- 主机信任防护：当环境中设置了 `GITLAB_TOKEN`、`GITLAB_ACCESS_TOKEN` 或 `OAUTH_TOKEN` 时，请求仅允许发往 `gitlab.com`、`GITLAB_HOST`/`GITLAB_URI`/`GITLAB_URL`/`GL_HOST`、`glab` 的 `config.yml` 中配置的主机，或检出自身所用的 GitLab 主机。

## 操作

- **项目与文件**：`repo_view`、`file_read`（在 `ref` 处读取文件，默认 `HEAD`；当 `path` 省略/为 `.`，或作为目录返回 404 时，会分页列出目录树）、`issue_view`。
- **合并请求**：`mr_create`（始终传递 `--push=false --yes`）、`mr_update`、`mr_checkout`（以主机/项目/IID 为键的隔离 git worktree）、`mr_push`（在验证推送远程与 MR 源项目匹配后推送 worktree 分支）。
- **讨论**：`mr_discussions`（默认隐藏系统 note）、`mr_note`（按 `discussionId` 或至少 8 字符的前缀回复，按 `path` 加可选 `line`/`oldLine` 发起 diff 评论，或普通/内部 note）、`mr_discussion_resolve`。
- **搜索**：`search_mrs`、`search_issues`、`search_code`、`search_commits`、`search_projects`。
- **CI**：`pipeline_list`、`pipeline_view`、`pipeline_watch`（优先当前分支所对应开放 MR 的 head 流水线，忽略 `allow_failure` 作业，包含 trigger/bridge 作业，并将完整/部分跟踪日志溢出到会话产物）、`job_log`、`job_retry`、`ci_lint`。
