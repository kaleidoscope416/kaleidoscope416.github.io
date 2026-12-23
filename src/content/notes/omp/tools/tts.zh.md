---
title: "tts"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/tts'
published: true
---

> 使用语音模型角色从文本生成语音音频文件，并写入 `output_path`。

## 源码

- 入口：`packages/coding-agent/src/tools/tts.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/tts.md`
- 语音角色选择：`packages/coding-agent/src/config/model-resolver.ts`，角色默认链位于 `packages/catalog/src/compat/rules/runtime/behavior.kdl`（`roleDefaultModels()`）
- 云端传输：`packages/ai/src/speech/`
- 本地语音目录：`packages/coding-agent/src/tts/models.ts`
- 本地 worker 客户端：`packages/coding-agent/src/tts/tts-client.ts`
- 会话注入：`packages/coding-agent/src/sdk.ts`（`speechgen.enabled`）

当 `speechgen.enabled=true`（默认 `false`）时，SDK 会注册此写入批准的自定义工具，除非工具注册受限或已注册同名工具。实时设置变更会添加或移除 SDK 拥有的条目。该工具具有 `strict=false`。

## 输入

| 字段          | 类型             | 必需 | 描述                                                                                                                                                 |
| ------------- | ---------------- | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`        | `string`         |   是 | 要合成的文本。必须为 `1..15000` 个 JavaScript 字符串字符。                                                                                              |
| `voice_id`    | `string`         |   否 | 云端语音 id。省略时：使用模型配置的 `voice`，否则使用 xAI 的 `eve`；没有其中任一的 OpenAI 兼容语音不发送 voice。本地合成改用 `tts.localVoice`。           |
| `language`    | `string`         |   否 | xAI 的语音语言；省略时发送 `auto`（自动检测）。本地和 OpenAI 兼容语音会忽略它。                                                                       |
| `output_path` | `string`         |   是 | 相对于会话 cwd 解析的目标。大小写不敏感的 `.wav` 请求 WAV；任何其他后缀请求 MP3。                                                                     |
| `sample_rate` | `number.integer` |   否 | xAI 采样率覆盖。本地和 OpenAI 兼容语音会忽略它。                                                                                                       |
| `bit_rate`    | `number.integer` |   否 | xAI MP3 比特率覆盖。WAV 以及本地和 OpenAI 兼容语音会忽略它。                                                                                           |

## 输出

- 成功返回一个文本块和 `details = { bytes, voiceId, codec, backend }`。
   - 云端：`Saved <bytes> bytes to <path> (model=<provider>/<model>, voice=<voice>, codec=<codec>).`
   - 本地：指明实际 WAV 路径、`<model>/<voice>`、采样率以及任何容器替换。
   - `backend` 为 `"local-inference"`、`"xai-tts"` 或 `"openai-speech"`。
- 无匹配语音模型、缺失 key/HTTP 失败耗尽，或本地 worker 返回 `null` 响应时，返回 `isError: true`，包含一个文本块且没有 `details`。
- 其他异常、调用方取消和传输超时会向上传播。

## 流程

1. 解析 cwd、目标和请求的编解码器。
2. 构建可用的 `tts` 类模型池，并解析 `modelRoles.speech` 以及 `retry.fallbackChains.speech`。当不存在显式配置时，优先级列表为 `local/phonon-31m`、`xai/grok-tts`、`xai-oauth/grok-tts`。
3. 对于 MP3，仅重新排序非显式候选，使云端模型排在本地模型之前。显式的主/回退槽位保持其位置。WAV 保留解析后的链顺序。
4. 依次尝试候选：
   - `local-inference` 以选定的模型 id、`tts.localVoice` 和 `tts.localSpeed` 调用本地 worker，编码 PCM16 WAV，并写入。逐调用的 voice、language、sample rate 和 bit rate 会被忽略。
   - `xai-tts` 通过模型注册表凭据解析器调用所选模型的 `<baseUrl>/tts`。它发送 text、voice 和 `language`（调用方未给出时为 `auto`），并且仅在 WAV 或非默认 sample/MP3 bit rate 需要时才发送显式 `output_format`。
   - `openai-speech` 以 `{ model, input, response_format, voice? }` 调用所选模型的 `<baseUrl>/audio/speech`；voice 依次为 `voice_id`、模型配置的 `voice`、省略。这包括 DeepInfra 等兼容 provider，而不仅仅是 OpenAI。
   - 若云端模型的 `speechFormats` 缺少请求的编解码器，则会请求另一种（MP3 ↔ WAV），结果写入具有该扩展名的同级路径；两种都不返回的模型会被记为失败并跳过。
5. 缺失 API key 和 provider HTTP 错误会推进到下一个候选。本地 `null` 响应会立即返回其错误；其他失败不会触发回退。

## 模式 / 变体

- 本地：Phonon 31M 设备端推理（原生 omp-natives 运行时，仅英文，24 kHz）；始终为 WAV/PCM16。模型权重（约 68 MB）在本地推理运行前可能需要下载。
- xAI：Grok Voice 云端合成；MP3 或 WAV。
- OpenAI 兼容语音：所选云端模型和端点；MP3 或 WAV。
- 旧版 `providers.tts` 值（`local`、`xai`、`deepinfra`）在设置加载时迁移为语音角色选择器。`providers.tts` 和 `tts.localModel` 被移除；本地模型选择现在来自语音角色。

## 副作用

- 文件系统：写入目标；当链到达本地（或仅 WAV 的云端模型）且目标非 WAV 时，写入同级 `.wav`；当仅 MP3 的云端模型服务 `.wav` 目标时，写入同级 `.mp3`。
- 网络：云端合成调用所选端点；本地模型加载可能下载/缓存权重。
- 会话状态：读取 cwd、模型注册表、会话 id、语音角色设置、`tts.localVoice` 和 `tts.localSpeed`。
- 取消：云端请求将调用方信号与 60 秒超时组合；本地合成接收调用方信号。
- 流式：单次；无 `onUpdate` 进度。

## 限制与上限

- 文本限制：每个后端均为 `1..15_000` 个 JavaScript 字符串字符。
- xAI 默认值：voice `eve`、采样率 `24000`、MP3 比特率 `128000`。
- 内置 xAI 语音：`ara`、`eve`、`leo`、`rex`、`sal`；接受自定义语音 id。
- 默认本地模型：`local/phonon-31m`（`gradium/phonon-31m-en`，固定修订版本，q8 GGUF 64.5 MB + 12 个语音嵌入）。
- 默认本地语音：`harper`；设置目录还包含 `hadley`、`delia`、`everly`、`easton`、`preston`、`miles`、`trevor`、`maeve`、`bryony`、`edwin` 和 `hugh`。语速（`tts.localSpeed`）被限制在 `0.8`–`1.3`。

## 错误

- 候选链为空：`No available speech model matches the speech role.`
- 所有可重试候选均失败：`Speech synthesis failed for every candidate: <provider/model>: <error>; ...`。
- 云端 HTTP 错误包含状态码以及最多前 300 个字符的 provider 详情。
- 本地 worker `null` 响应会报告模型 id 以及可能的 worker/模型下载问题。
- 调用方取消、云端超时、文件系统写入错误、不支持的语音 API 以及本地 worker 抛出的失败会向上传播，而不会成为回退结果。

## 备注

- 未捆绑本地 MP3 编码器。本地请求 `speech.mp3` 会写入 `speech.wav` 并报告替换。
- 没有逐调用的模型选择器。请配置语音角色和回退链；本地语音选择仍是一个设置。
- 除非 `speech.cloud` 开启，`speech.enabled`（vocalizer）保持在本地 Phonon 上。开启后，角色链中排在首位的显式配置云端模型会以 WAV 逐段朗读（`speechFormats` 缺少 `wav` 的模型会被跳过）。失败的模型会在剩余话语中被丢弃；因缺失 key、408/425/429 以外的 4xx，或音频不是可解码 WAV 而失败的模型会被跳过五分钟。云端段使用模型配置的 `voice` 和 provider 的默认语速；`speech.voice` 和 `speech.speed` 仅适用于本地合成。来自采样率不同的回退模型的音频会被重采样为话语的初始采样率，且当链中所有模型都失败时会记录警告。
