---
title: "security_scan"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/security_scan'
published: true
---

> 规划设计并运行 OMP 原生安全审查，校验已存储的发现项，并与 Codex Security 云端扫描进行显式交互。

## 可用性与前置条件

- `security.enabled` 默认为 `false`。禁用时，`security_scan` 会被从可用工具集中省略，且 `security://` 读取会以启用提示失败。可在 **设置 → 工具 → 安全** 中启用，或设置 `security.enabled = true`。
- 该工具可被发现，使用严格 schema，并被归类为 `exec`。
- 原生 `preflight` 需要 Git 仓库、处于活动状态的模型，以及会话模型/认证注册表。它在可用时会选择一个已存储的 OAuth 凭据。若没有，则只接受在 provider 元数据中显式声明的、由 provider 拥有的认证 API：目前为 Amazon Bedrock（`bedrock-converse-stream`）和 Bedrock Mantle（`openai-responses`）。仅支持普通 API key 的 provider 不被接受。
- 若存在多个 OAuth 账户且均未处于活动状态，请传入 `credential_id`；唯一账户会被自动选中。不可变计划会固定该凭据行以及记录在案的账户/工作区身份。执行和 token 刷新始终在该行上进行，而不会轮换到其他账户。
- 云端操作需要 `openai-codex` ChatGPT OAuth 凭据。它们调用 ChatGPT 的 Codex Security 云端控制平面，而非公共 OpenAI API，且绝不会作为原生扫描的回退方案。

## 源码

- 公共工具与 schema：`packages/coding-agent/src/tools/security-scan.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/security-scan.md`
- 原生规划与新鲜度校验：`packages/coding-agent/src/security/preflight.ts`
- OAuth 选择与 provider 拥有的认证边界：`packages/coding-agent/src/security/auth.ts`
- 后台执行：`packages/coding-agent/src/security/coordinator.ts`
- 仅用于扫描的发布工具：`packages/coding-agent/src/security/publication.ts`
- 规范存储与输出文件：`packages/coding-agent/src/security/store.ts`
- 云端客户端/导入：`packages/coding-agent/src/security/cloud.ts`
- 只读资源：`packages/coding-agent/src/internal-urls/security-protocol.ts`

## 输入

| 字段                     | 类型                                                                                                                               | 使用者                                 | 描述                                                                                                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `action`                 | `"preflight" \| "start" \| "status" \| "cancel" \| "validate" \| "cloud_scans" \| "cloud_start" \| "cloud_status" \| "cloud_pull"` | 所有操作                               | 必需的调度选择器。                                                                                                                                                                                          |
| `plan_id`                | `string`                                                                                                                           | `start`                                | 由 `preflight` 返回的计划 ID。                                                                                                                                                                              |
| `operation_id`           | `string`                                                                                                                           | `status`、`cancel`                     | 由 `start` 返回的操作 ID。                                                                                                                                                                                  |
| `target_kind`            | `"repository" \| "scoped_path" \| "ref_diff" \| "working_tree"`                                                                    | `preflight`                            | 默认为 `repository`。                                                                                                                                                                                       |
| `include_paths`          | `string[]`                                                                                                                         | `preflight`                            | 包含在不可变范围中的仓库相对路径。对于 `scoped_path`，至少需要一个非空值。                                                                                                                                  |
| `exclude_paths`          | `string[]`                                                                                                                         | `preflight`                            | 从范围中移除的仓库相对路径。排除优先于包含。                                                                                                                                                                |
| `base_revision`          | `string`                                                                                                                           | 使用 `ref_diff` 的 `preflight`         | 与 `head_revision` 一起必需；在 preflight 期间解析为提交。                                                                                                                                                  |
| `head_revision`          | `string`                                                                                                                           | 使用 `ref_diff` 的 `preflight`         | 与 `base_revision` 一起必需；在 preflight 期间解析为提交。                                                                                                                                                  |
| `knowledge_base_paths`   | `string[]`                                                                                                                         | `preflight`                            | 相对于仓库根目录解析、规范化，并按 SHA-256 和大小固定的文件。                                                                                                                                               |
| `output_root`            | `string`                                                                                                                           | `preflight`                            | 可选的外部结果目录。它必须位于仓库之外、已规范化、非符号链接，且为空，除非 `archive_existing=true`。                                                                                                        |
| `archive_existing`       | `boolean`                                                                                                                          | `preflight`                            | 默认为 `false`。允许在执行开始时将非空输出目录重命名为 `<output_root>.archive-<scan-id>`。                                                                                                                  |
| `credential_id`          | 正整数                                                                                                                             | 原生 `preflight`；所有云端操作      | 固定一个已存储的 OAuth 凭据。原生扫描会为活动模型 provider 选择它；云端操作会为 `openai-codex` 选择它。显式指定的不可用 id 会失败，而不是使用 provider 拥有的认证。                                         |
| `scan_id`                | `string`                                                                                                                           | `validate`                             | 包含该发现项的已存储扫描。                                                                                                                                                                                  |
| `finding_id`             | `string`                                                                                                                           | `validate`                             | 要更新的已存储发现项。                                                                                                                                                                                      |
| `validation_status`      | `"unvalidated" \| "validated" \| "rejected" \| "partial" \| "error"`                                                               | `validate`                             | 新的校验状态。                                                                                                                                                                                              |
| `validation_summary`     | `string`                                                                                                                           | `validate`                             | 必需的、非空的校验说明。                                                                                                                                                                                    |
| `validation_evidence`    | `{label: string, explanation: string}[]`                                                                                            | `validate`                             | 可选证据，作为校验证据追加；label 必须非空。                                                                                                                                                                |
| `cloud_configuration_id` | `string`                                                                                                                           | `cloud_status`、`cloud_pull`           | Codex Security 云端配置 ID。                                                                                                                                                                                |
| `repository_id`          | `string`                                                                                                                           | `cloud_start`                          | 必需的云端仓库标识符。                                                                                                                                                                                      |
| `repository_url`         | `string`                                                                                                                           | `cloud_start`                          | 必需的云端仓库 URL。                                                                                                                                                                                        |
| `environment_id`         | `string`                                                                                                                           | `cloud_start`                          | 必需的云端环境标识符。                                                                                                                                                                                      |
| `lookback_days`          | 正整数或 `"all"`                                                                                                                    | `cloud_start`                          | 默认为 `30`；`"all"` 发送不受限制的回溯。                                                                                                                                                                   |

不读取这些字段的操作会忽略未使用的可选字段。

## 输出与执行模型

每个操作返回一个文本内容块，外加包含 `action` 以及下文所述操作专属对象的结构化 `details`。工具本身不流式传输部分参数或进度更新。`start` 会立即返回一个操作；当作业管理器可用时，OMP 作业会报告进度，否则协调器会运行其本地后台 promise。使用 `status` 获取持久化的操作状态。

## 操作参考

### `preflight`

`preflight` 会解析并持久化一个不可变计划，然后返回：

```text
Security plan <plan-id> is ready. Fingerprint: <fingerprint>. Start it with action=start and plan_id=<plan-id>.
```

`details` 为 `{ action: "preflight", plan: { id, fingerprint } }`。

该计划固定以下内容：

- 规范化的仓库根目录及归一化的 include/exclude 范围；
- 目标快照；
- 解析后的 ref-diff 修订版本与 diff 摘要（适用时）；
- 活动的 provider/model（规划 API 也支持 thinking level，但公共工具不会传入）；
- 确切的 OAuth 凭据及记录在案的账户/工作区身份，或受支持的 provider 拥有的 provider/API 边界；
- 知识库文件身份；
- 输出策略；
- 安全设置快照以及协调器提示词/工作流的指纹。

对于 `repository`、`scoped_path` 和 `working_tree`，目标摘要涵盖范围内已跟踪和未跟踪文件的路径与内容、可执行位、符号链接目标，以及当前 HEAD（或 `unborn`）。`ref_diff` 则改为对解析后的 base/head 提交及其原始树 diff 取指纹。范围路径必须是仓库相对路径，必须存在且解析后位于仓库内部，并经过归一化、去重和排序。

如果省略 `output_root`，preflight 会在项目的 OMP 安全状态目录下分配一个私有的唯一目录。调用方提供的输出目录若不存在，会在 preflight 期间创建；其父目录必须已具有规范身份。非空目录要求 `archive_existing=true`。

### `start`

`start` 加载已存储的计划，并从当前目标、安全设置、知识库、输出策略和工作流重新计算其指纹。不匹配时会以如下内容失败：

```text
Security scan plan is stale: expected <old>, got <new>. Run security preflight again.
```

成功时，它在注册后台工作后立即返回：

```text
Security scan <scan-id> started as <operation-id>.
```

`details.operation` 包含 `operationId`、`planId`、`scanId`、`phase`、时间戳、`findingCount`，以及在可用时的 `jobId`、`sessionFile` 或 `error`。

操作阶段为：

```text
queued → preparing → reviewing → publishing → completed
```

终止替代状态为 `partial`、`cancelled` 和 `failed`。协调器会创建一个受限、自动批准的扫描会话，其中使用只读仓库检查工具、只读 LSP，且仅允许 `security-reviewer` 任务 worker。扩展发现、MCP 和 IRC 被禁用。模型回退和账户轮换被禁用。

对于 `ref_diff`，执行会在固定的 head 修订版本上创建一个分离的临时 worktree，并将固定 diff 提供给审查会话；清理时会移除该 worktree。其他目标类型则直接审查仓库根目录。

### `status`

需要 `operation_id`。它返回：

```text
Security scan <scan-id>: <phase>; <count> finding(s).
```

完整的操作快照位于 `details.operation`。终止操作会跨会话从项目存储中恢复。进程重启会将持久化的 `running` 或 `planned` 扫描标记为 `failed`，附带 `Security scan was interrupted by a process restart`，并清理 ref-diff 目标 worktree。未知 ID 会抛出 `Unknown security operation: <id>`。

### `cancel`

需要 `operation_id`。运行中的异步作业通过作业管理器取消；否则协调器会中止其本地控制器和扫描会话。结果是以下之一：

```text
Cancellation requested for <operation-id>.
No running operation <operation-id>.
```

`details.cancelled` 报告请求是否被接受；操作存在时还会包含 `details.operation`。已终止和未知操作都返回 `false`。

### `validate`

需要 `scan_id`、`finding_id`、`validation_status` 和非空的 `validation_summary`。它会更新规范存储中的发现项，并可选地追加生成的校验证据记录：

```text
Finding <finding-id> validation is now <status>.
```

`details.finding` 包含发现项 ID 和校验状态。缺少扫描/发现项或必需字段时会失败，而不会创建新的发现项。

### `cloud_scans`

列出所选 ChatGPT 账户可见的所有分页配置。每一行包含配置 ID、当前步骤、仓库 ID、环境 ID 和仓库 URL。若不存在任何配置，工具会如此说明。结构化配置在 `details.cloudConfigurations` 中返回。

### `cloud_start`

需要 `repository_id`、`repository_url` 和 `environment_id`。它创建一个启用的 Codex Security 云端扫描配置，并消耗该账户独立的云端扫描配额。`lookback_days` 默认为 `30`。

文本会标识该配置和仓库。`details.cloudScan` 包含 `{ id, repositoryUrl }`。

### `cloud_status`

需要 `cloud_configuration_id`。它报告当前步骤以及已完成/待处理的提交数量。`details.cloudStats` 还包含失败的提交、按严重性统计的发现项数量，以及服务暴露的最近扫描提交/时间戳。

### `cloud_pull`

需要 `cloud_configuration_id`。它获取配置、状态以及所有归属的发现项详情，将其转换为 OMP 的规范 schema，生成报告和 SARIF，并持久化一个已完成的导入扫描。

除非当前项目具有 `origin` 远程仓库且其归一化仓库身份与云端配置 URL 匹配，否则导入会闭合失败（fail closed）。云端覆盖情况记录为 `unknown`，因为发现项 API 不暴露覆盖回执。`details.importedScan` 包含新扫描 ID 和发现项数量。

## 原生发布与持久化

`security_publish` 是一个内部的、严格、写入层级工具，仅在受限的原生扫描会话内部可用；它不是普通调用方操作。协调器要求扫描代理调用它一次，并传入：

- 去重后的发现项，包含规则、标题、摘要、严重性、置信度、类别、至少一个范围内位置，可选证据/修复建议/CWE，以及校验状态；
- 如实说明覆盖完整性、已审查面、排除项、延后工作和未决问题；
- 最终的 Markdown 报告。

发布会把引用的发现项和证据位置与已审查树（对于 `ref_diff`，是固定的 head worktree）中的真实文件及行数进行核对。路径缺失/不可读或行数越界的发现项会被扣留，并在 `details.droppedFindings` 中报告。有依据的路径必须是仓库相对路径且在范围内。具有相同规范指纹的重复发现项会被去重。第二次成功的发布调用会失败。若扫描会话结束而未发布，扫描会持久化为 `partial`；即使后续指标/输出刷新失败，成功的发布仍保持 `completed`。

规范状态是私有的，按项目键控，位于 OMP 的安全状态根目录下。已完成的原生输出目录包含：

- `scan.json` — 公共扫描清单，最后写入作为提交标记；
- `findings.json`；
- `report.md`；
- `results.sarif`；
- `provenance.json` — 已脱敏的私有元数据。

在非 Windows 平台上，目录会加固为模式 `0700`，文件为 `0600`。

## 读取结果

`security://` 命名空间是只读且按项目作用域的；读取会反映当前存储状态：

| URL                                                | 结果                                                  |
| -------------------------------------------------- | ----------------------------------------------------- |
| `security://`                                      | 命名空间索引。                                        |
| `security://scans`                                 | 已存储扫描列表。                                      |
| `security://scans/<scan-id>`                       | 扫描摘要及子资源索引。                                |
| `security://scans/<scan-id>/manifest`              | 公共清单 JSON，包含计划。                            |
| `security://scans/<scan-id>/findings`              | 发现项列表。                                          |
| `security://scans/<scan-id>/findings/<finding-id>` | 渲染后的发现项、位置、证据与修复建议。                |
| `security://scans/<scan-id>/coverage`              | 覆盖情况 JSON。                                       |
| `security://scans/<scan-id>/report`                | Markdown 报告（存在时）。                             |
| `security://scans/<scan-id>/sarif`                 | SARIF JSON（存在时）。                                |
| `security://scans/<scan-id>/provenance`            | 已脱敏的来源 JSON。                                   |

请使用 `security_scan` 操作或显式安全命令进行变更；URI 读取绝不会校验、导入、取消或以其他方式修改状态。

## 示例

规划并启动仓库扫描：

```json
{ "action": "preflight", "target_kind": "repository", "exclude_paths": ["vendor", "dist"] }
```

```json
{ "action": "start", "plan_id": "secplan_<id>" }
```

规划一个精确修订版本 diff 并使用外部输出目录：

```json
{
	"action": "preflight",
	"target_kind": "ref_diff",
	"base_revision": "origin/main",
	"head_revision": "HEAD",
	"output_root": "/tmp/omp-security-review"
}
```

校验一个发现项：

```json
{
	"action": "validate",
	"scan_id": "secscan_<id>",
	"finding_id": "secfinding_<id>",
	"validation_status": "validated",
	"validation_summary": "Reproduced with an untrusted archive entry.",
	"validation_evidence": [{ "label": "Reproduction", "explanation": "The entry writes outside the extraction root." }]
}
```

显式启动并在稍后导入云端扫描：

```json
{
	"action": "cloud_start",
	"repository_id": "repo_<id>",
	"repository_url": "https://github.com/owner/repo",
	"environment_id": "env_<id>",
	"lookback_days": 30,
	"credential_id": 7
}
```

```json
{ "action": "cloud_pull", "cloud_configuration_id": "scan_<id>", "credential_id": 7 }
```

## 错误与约束

- 每个操作首先重新检查 `security.enabled`；禁用时直接执行会抛出 `Security is disabled. Enable security.enabled before using security_scan.`
- 操作专属的必需 ID、云端仓库字段和校验摘要会被修剪并拒绝空白值。ref 修订版本和路径数组则由规划校验处理。ArkType 会拒绝无效枚举值、非正的 credential/lookback ID 以及格式错误的校验证据。
- 原生扫描会拒绝缺失的 Git 上下文、未知 ref、逃逸或不存在的范围路径、无效的知识库文件、不安全的输出目录、未知/过期的计划、不可用的固定模型、OAuth 身份变更以及不可用的固定凭据。
- 云端请求在 HTTP 401 时会强制刷新并重试一次，然后失败。其他非成功响应会报告状态码和端点。
- `cloud_pull` 在导入前核实仓库身份和配置归属。
- 取消是协作式的。未发布的操作会在后台运行处理中止并持久化其终止包之后达到终止状态 `cancelled`；已发布的结果保持 `completed`。
