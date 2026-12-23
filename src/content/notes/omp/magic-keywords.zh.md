---
title: "魔法关键词"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/magic-keywords'
published: true
---

魔法关键词是用户提示词中独立出现的散文词，可为该回合添加隐藏的、归属于用户的指令。通知注入默认启用。TUI 在编辑器获得焦点时为识别出的词播放动画，并在已发送消息中显示静态高亮。禁用全局开关会停止编辑器动画和隐藏通知，但保留静态高亮和拼写豁免。识别出的词免于 macOS 拼写自动纠正和拼写错误下划线，因此 `workflowz` 和 `jevify` 永远不会被改写为词典词。

完整列表——触发词、渐变、设置文案、所需工具和通知——位于一张表中，`packages/coding-agent/src/modes/magic-keywords.ts`；其他所有界面（设置、通知注入、编辑器高亮）都从它派生。

## 关键词

| 关键词        | 效果                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ultrathink`  | 添加仔细的多步推理通知。当自动思考激活时，还会为该回合选择当前模型支持的最高推理力度，绕过 `providers.autoThinkingMaxEffort`。                                                                                                                                                                                                                                                                                |
| `chillax`     | 添加简洁推理通知。对于按消息设置力度的模型（Anthropic API 上较新的 Claude 模型），还会从下一个请求开始将思考降至模型支持的最低力度；在回合中途被引导时会放松运行中的回合而不使提示词缓存失效。在自动思考下，它替换该回合的分类（并胜过 `ultrathink`）；固定的级别会保持降低直到变更。它从不提高力度或开启思考。 |
| `orchestrate` | 添加多代理编排契约：界定整个任务范围，并行委派大量独立工作，验证每个阶段，并持续直到请求完成。通知要求 `task` 已启用，且只提及可用的工具。                                                                                                                                                                                                                                                                                     |
| `workflowz`   | 添加以持久 `eval` 内核的 `agent()`、`completion()`、句柄、`wait()` 和 `workpool()` 辅助函数为中心的确定性多子代理工作流契约。它适用于广泛研究、审查、迁移和对抗性覆盖。仅当 `eval` 和 `task` 都处于活动状态时才注入通知。                                                                                                     |
| `jevify`      | 为 `eval` 内核的 `judge()` 辅助函数添加批量分类契约：在加载任何数据之前冻结问题、评分标准、预过滤器和升级阈值，单批判定每个条目，然后只读取 judge 标记的内容。它适用于 commit/PR 审查、日志分类以及任何带 yes/no 或分桶问题的长同质列表。仅当 `eval` 处于活动状态时才注入通知。 |

在提示词正文的任何位置使用该关键词：

```text
ultrathink about the failure modes before changing this API
chillax, the fix is a one-line config change


orchestrate the migration described in docs/plan.md

workflowz an adversarial review of the authentication changes

jevify commit a17c3e0 for changes unrelated to the tui refactor
```

## 匹配规则

匹配是有意设计的，以免源代码和路径意外改变代理行为：

- 使用精确的小写拼写。`Ultrathink`、`Chillax`、`Orchestrate`、`Workflowz` 和 `Jevify` 不会触发。
- 关键词必须是独立的散文词。句子标点和引号可以紧邻它，但字母、数字、下划线、斜杠、反斜杠、连字符、文件扩展名、符号引用和调用语法不匹配。例如 `orchestrate,` 匹配；`orchestrated`、`orchestrate.ts`、`foo::orchestrate` 和 `orchestrate()` 不匹配。
- 围栏代码块（反引号或波浪号）、行内代码段、HTML/XML 注释/标签/元素及其内容均被忽略。
- 一个提示词中所有已启用的关键词都可以添加各自的通知。可见词仍保留在用户消息中；隐藏通知是不显示的自定义消息，归属于用户。
- 匹配使用展开后的提示词，即在斜杠命令和提示词模板展开之后。合成的、代理发起的提示词不会触发通知。
- 该指令仅适用于包含关键词的回合。在固定思考级别上的 `chillax` 是例外：降低后的级别会保持直到变更。

## 配置

打开 `/settings` 并使用 **Interaction → Magic Keywords**，或从 shell 更改设置：

```bash
# Disable every magic keyword
omp config set magicKeywords.enabled false

# Disable one keyword while leaving the others enabled
omp config set magicKeywords.ultrathink false
omp config set magicKeywords.chillax false
omp config set magicKeywords.orchestrate false
omp config set magicKeywords.workflow false
omp config set magicKeywords.jevify false
```

全局开关和五个按关键词开关默认均为 `true`。全局开关门控每个隐藏通知和编辑器动画；按关键词开关仅门控该通知（以及 ultrathink 和 chillax 的思考变更）。静态高亮和拼写豁免仍然保留。`workflowz` 使用设置键 `magicKeywords.workflow`；其通知会根据活动任务批处理、scout 可用性和 Eval 内核工具设置调整。运行 `omp config list` 查看每个设置及其当前值。关于配置 scope、优先级和项目局部覆盖，参见 [设置](/notes/omp/settings/)。
