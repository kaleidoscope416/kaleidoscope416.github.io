---
title: "安装 ID"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/install-id'
published: true
---

一个跨会话和 profile 共享的持久化按安装 UUID。它提供稳定的安装身份，用于需要它的提供者兼容协议、账户范围的设备元数据、auth-broker 使用情况报告或去重诊断推送。该 UUID 本身是随机的；它不是从主机名、用户名、硬件或账户数据派生的。

## API

从 `@oh-my-pi/pi-utils`（`packages/utils/src/dirs.ts`）导出：

| 符号                                    | 用途                                                                                                                           |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `getInstallId(): string`                | 返回安装 ID，在首次调用时生成并持久化一个。结果在进程内缓存，持续运行时的生命周期。 |
| `__resetInstallIdCacheForTests(): void` | 清除进程内缓存。仅用于测试——**不得**从生产代码调用。                                                 |

生成的 ID 是小写 UUID v4 值。已持久化的值会被去除首尾空白，随后使用带 `i` 标志的正则 `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` 进行不区分大小写匹配时接受；其大小写被保留。读取检查不约束 UUID 版本或变体。

## 存储

- 路径：`<base-config-root>/install-id` —— 即默认 `~/.omp/install-id`，遵循 `PI_CONFIG_DIR`。解析基于基础配置根（`getBaseConfigRoot()`），与活动 profile 或 XDG data/state/cache 路由无关，因此使用该基础根的每个 profile 共享同一个安装 ID。
- 格式：单行 UUID（末尾 `\n`）。
- 权限：文件以 `0o600` 模式创建。
- 生命周期：独立于 `~/.omp/agent/`。清除 agent 状态（会话、设置、DB）**不会**重新生成安装 ID；只有删除 `install-id` 文件本身才会。

## 生成与生命周期

1. 首次调用 `getInstallId()` 读取文件。如果内容解析为有效 UUID，则缓存并返回该值。
2. 否则辅助函数调用 `crypto.randomUUID()`（Node 的 CSPRNG 支持的 UUID v4）铸造新 ID。
3. 新值通过 `open(O_WRONLY | O_CREAT | O_EXCL, 0o600)` 写入。独占创建保护防止竞争创建者覆盖文件；`EEXIST` 的失败者会重新读取它，并在已是有效 UUID 时采用该值。
4. 如果现有文件包含非空垃圾（UUID 正则未通过），会在独占创建之前 `unlink` 它，以免 `O_EXCL` 被陈旧数据绊倒。
5. 写入失败（只读 FS、权限错误），或 `EEXIST` 后跟不可读/无效值，会被吞掉：新生成的 UUID 仍缓存在内存中，以便进程其余部分看到稳定的值。后续启动会重试。空的现有文件不会被 unlink，因此可能让相继的进程使用不同的内存中 ID。
6. 后续进程内调用返回缓存值而不访问磁盘。首次调用后修改磁盘上的文件在进程重启前无效（或测试调用 `__resetInstallIdCacheForTests`）。

## 消费者

| 消费者                                                                                                      | 用途                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/ai/src/providers/openai-codex-responses.ts`                                                         | 将该值作为 OpenAI Codex 兼容的 `installationId` 发送，同时发送按会话/线程/窗口的 ID。                                                                                                               |
| `packages/ai/src/providers/anthropic-identity.ts` 和 `packages/coding-agent/src/session/session-metadata.ts` | 从安装 ID 派生 Claude 兼容的 `device_id` 元数据，在可用时按 Anthropic 账户 UUID 限定。原始安装 ID 不被用作设备 ID。                                           |
| `packages/ai/src/auth-broker/remote-store.ts`                                                                 | 用于发送给 auth broker 的默认观测使用归因，同时包含主机名和应用名；报告也可以携带来源客户端的身份。                                                |
| `packages/ai/src/providers/pi-native-client.ts` 和 `packages/ai/src/auth-gateway/http.ts`                    | 将 `x-omp-install-id`、`x-omp-hostname` 和 `x-omp-app` 发送到网关用于来源客户端使用归因。缺失时网关回退到自己的安装 ID，且不会将这些头向上游转发。 |
| `packages/ai/src/usage/opencode-go.ts` 和 `packages/catalog/src/provider-models/openai-compat.ts`            | 分别作为 `x-opencode-session` 发送，用于 OpenCode Go 使用情况轮询和 OpenCode 模型发现。                                                                                                                 |
| `packages/coding-agent/src/tools/report-tool-issue.ts`                                                        | 在自动 QA 申诉推送中包含为 `installId`，以便后端关联来自同一安装的报告。                                                                                                    |

新消费者**必须**将该值视为不透明。该辅助函数不贡献 PII，但传输仍可能将其与其他元数据一起发送；每个消费者仍需负责记录并最小化其完整载荷。

## 另见

- [environment-variables.md](/notes/omp/environment-variables/) —— `PI_CONFIG_DIR` 控制 `install-id` 所在位置。
- [config-usage.md](/notes/omp/config-usage/) —— 更广泛的配置根布局。
