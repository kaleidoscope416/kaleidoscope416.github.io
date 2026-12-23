---
title: "generate_image"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/generate_image'
published: true
---

> 生成或编辑图像，并将生成的图像文件写入临时路径。

## 来源

- 入口：`packages/coding-agent/src/tools/image-gen.ts`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/image-gen.md`
- 会话注入：`packages/coding-agent/src/sdk.ts`（`imageGenTool`）
- 提供方传输：`packages/ai/src/images/`
- 图像角色/候选解析：`packages/coding-agent/src/config/model-roles.ts`、`packages/coding-agent/src/config/model-resolver.ts`

该自定义工具仅在 `generate_image.enabled=true`（默认 `false`）且会话的显式工具过滤器（如有）请求 `generate_image` 时注册。切换该设置会在运行中的会话里协调它；同名扩展工具优先。它请求 `write` 审批，为非严格模式，且不发进度更新。

## 输入

| 字段          | 类型                                                            | 必填     | 描述                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------- | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subject`      | `string`                                                        |      是 | 主图像提示词。编辑时，描述期望结果及每张输入图像的角色。                                                                                          |
| `action`       | `string`                                                        |       否 | 主体正在做什么。                                                                                                                                                      |
| `scene`        | `string`                                                        |       否 | 地点或环境。                                                                                                                                                        |
| `composition`  | `string`                                                        |       否 | 相机角度与构图。                                                                                                                                                       |
| `lighting`     | `string`                                                        |       否 | 光照设置。                                                                                                                                                      |
| `style`        | `string`                                                        |       否 | 艺术风格。                                                                                                                                                      |
| `text`         | `string`                                                        |       否 | 要渲染到图像中的文本。保持简短，并在需要时指定可读性。                                                                                                     |
| `changes`      | `string[]`                                                      |       否 | 对输入图像的编辑指令。                                                                                                                                             |
| `aspect_ratio` | `"1:1" \| "3:4" \| "4:3" \| "9:16" \| "16:9" \| "3:2" \| "2:3"` |       否 | 请求的输出宽高比。                                                                                                                                                  |
| `image_size`   | `"1024x1024" \| "1536x1024" \| "1024x1536"`                     |       否 | 请求的输出尺寸（在所选模型传输支持时）。                                                                                                           |
| `input`        | `Array<{ path?: string; data?: string; mime_type?: string }>`   |       否 | 通过本地路径或内联 base64 数据提供的输入图像。                                                                                                                               |
| `model`        | `string`                                                        |       否 | 本次请求的图像模型选择器，例如 `openrouter/google/gemini-nano-banana-3` 或 `xai/grok-imagine-image`。省略时使用配置的 `image` 角色链。 |

## 输出

- 成功且有图像数据：
   - `content[0].type = "text"`
   - `content[0].text` 概述提供方/模型及保存的图像路径，并在提供方返回时包含每张图像报告的大小/质量。
   - `details = { provider, model, imageCount, imagePaths, images, responseText?, usage? }`；每张图像包含 base64 `data` 与 `mimeType`。
   - `model` 是提供方在回显时报告其已运行的图像模型（托管的 OpenAI 传输），否则是选中的目录模型 id。二者不同时，文本同时显示两者，例如 `Model: gpt-image-2-codex (catalog entry openai-codex/gpt-image-2)`。每个 `images[]` 条目可携带提供方报告的 `size` 与 `quality`。
- 模型响应无图像数据时返回 `No image data returned.`、`imageCount: 0`、空的 `imagePaths` / `images`，以及任何可用的响应文本/用量。不返回图像内容块；用 `read` 打开已保存的路径。

## 流程

1. SDK 仅在功能门控与工具过滤器允许时将 `imageGenTool` 作为 `generate_image` 自定义工具注入。
2. 带 `model` 的请求在可用目录中解析该选择器，类型须为 `image`，并仅尝试所选模型。没有 `model` 时，候选顺序为：显式配置的 image-role/fallback 条目、活动模型配置的 `imageModel` 目标（当活动模型支持托管图像时，随后是活动模型本身），然后是非显式的角色链默认值。重复的提供方/模型条目被移除。`retry.fallbackChains.image: []` 从角色链中移除回退选择器，但不抑制活动模型的图像候选。
3. 工具跳过 API 传输不受支持、凭据不可用或托管载体不可用的候选。提供方 HTTP 失败会前进到解析链中的下一个模型；校验、解析、本地 I/O、取消与超时失败不会。
4. 输入图像在找到第一个可用模型后解析一次。`path` 相对于会话 cwd 解析，检查为常规文件，进行大小检查与内容嗅探。内联 `data` 可以是原始 base64（需要 `mime_type`）或 `data:<mime>;base64,...` URL。
5. 所选目录模型的 `api` 决定传输：
   - `openai-images`：OpenAI 兼容的 `/images/generations` 与 `/images/edits` 请求。OpenAI 编辑使用 multipart 上传；xAI 与 xAI OAuth 使用它们自己的 JSON 格式。其他提供方收到 JSON `images: [{ image_url: "data:…" }]`。编辑端点返回 `404` 时，以编辑载荷重试生成端点。
   - `openrouter-images`：OpenRouter 原生 `/images` 端点，而非 chat completions。目录的请求模型 id 直接发送，例如选择器 `openrouter/google/gemini-nano-banana-3` 对应 `google/gemini-nano-banana-3`。
   - `google-generative-ai`：Gemini `:generateContent`，带 `responseModalities: ["IMAGE"]`。
   - `openai-responses`：OpenAI 托管的 Responses 图像生成。
   - `openai-codex-responses`：通过已连接订阅的 ChatGPT/Codex 托管 Responses 图像生成。
   - `antigravity-acp`：一次性 `agy acp` 会话（Antigravity CLI 登录），其唯一工具是 agy 内置的 `generate_image`；参考图像写入临时目录并作为 `ImagePaths` 传递，保存的图像从会话的 brain 目录读回，随后该目录被删除。Google 在服务端选择图像模型（自 2026-12-08 起为 Nano Banana 3）。
   - `factory-droid-agent`：通过 Factory 代理的 Factory Droid 图像模型，与聊天使用相同的客户端身份。GPT Image 模型使用 Factory 的 `/images/generations`，或使用 `/images/edits` 并将参考图像以 JSON 内联；Gemini 3 Pro Image 使用 Factory 的 Gemini 路由，带 `responseModalities: ["TEXT", "IMAGE"]` 及 Factory 的生成或编辑指令。
6. 托管 Responses 传输使用具备目录 `hostedImage` 能力的模型作为载体。所选的支持托管的模型承载其自身请求；否则仅当活动模型具备该能力且同一提供方时优先活动模型，然后是输入成本最低的可用同提供方载体。对于 `openai-responses` 图像类型条目，图像工具指定所选图像模型。对于 Codex 或携带自身图像请求的聊天模型，主机选择图像模型。请求始终选择 `image_generation` 并请求 WebP；两种托管传输都会发送解析后的尺寸。
7. 成功响应中的内联图像保存到临时文件；返回路径及 base64/MIME 图像元数据。无图像数据的响应返回普通的零图像结果，而非 `isError`。

## 模式 / 变体

- 文生图：提供 `subject` 与可选的风格/构图字段，无 `input`。
- 图像编辑：提供一个或多个 `input` 图像加 `changes`，以及标明每张图像角色的 subject。
- 文本渲染：使用 `text`；提示词指示调用方请求清晰、可读、拼写正确的短文本。
- 模型选择：设置 `model` 为本次请求固定一个可用的图像目录模型。省略则使用 `image` 角色及其回退链。

## 副作用

- 文件系统：读取本地输入图像，并将生成的输出图像写入 OS 临时目录下的 `omp-image-<snowflake>.<ext>` 文件。
- 网络：通过所选目录模型的 API 传输发送提示词与可选图像。响应中的 OpenRouter/xAI 图像 URL 会在保存前下载。
- 会话状态：读取活动模型及其图像能力/目标、会话 id、cwd、凭据、`modelRoles.image`、`retry.fallbackChains.image`、模型端点/请求头，以及可选的注入 `fetch`。
- 后台工作 / 取消：提供方调用使用调用方中止信号结合 3 分钟超时。

## 限制与上限

- 本地路径输入上限为 `35 * 1024 * 1024` 字节（`MAX_IMAGE_SIZE`）。内联 base64 输入没有单独的工具级大小上限。
- 路径输入必须存在、为常规文件，并具有受支持的内容嗅探图像类型。每个输入对象必须包含 `path` 或 `data`；两者都存在时 `path` 优先。
- 原始 base64 `data` 需要 `mime_type`；data URL 自带 MIME 类型。
- 请求超时为 `3 * 60 * 1000` ms。
- OpenAI 托管输出请求为 WebP。其他响应文件使用 MIME 推导的扩展名（`png`、`jpg`、`gif` 或 `webp`；未知 MIME 类型回退为 `.png`）。
- schema 接受 `1:1`、`3:4`、`4:3`、`9:16`、`16:9`、`3:2` 与 `2:3`；上游支持取决于所选模型传输。xAI/xAI OAuth 原样接收该比例，默认 `1:1`。
- `image_size` 接受 `1024x1024`、`1536x1024` 与 `1024x1536`。在 xAI 上它们映射为 `1k`、`2k` 与 `2k`；省略默认 `1k`。
- OpenAI 兼容与托管传输优先使用显式 `image_size`；否则 `1:1` 映射为 `1024x1024`，`3:4` / `9:16` 映射为 `1024x1536`，`4:3` / `16:9` 映射为 `1536x1024`。`3:2` / `2:3` 没有推断的 OpenAI 尺寸。OpenRouter 与 Gemini 直接接收请求的比例/尺寸。上游接受度与实际尺寸仍取决于提供方。
- ChatGPT/Codex 订阅后端选择图像模型；工具确实会发送请求的/解析后的尺寸，而非丢弃它。结果在可用时报告后端返回的模型、尺寸与质量。
- xAI/xAI OAuth 编辑请求限制为 3 张输入图像。
- Factory Droid GPT Image 编辑接受 1–16 张 PNG、JPEG 或 WebP 参考图。每个 Factory 参考图上限为 5 MiB。Factory 的 Images 路由不接受尺寸，因此 `aspect_ratio` 与 `image_size` 仅到达其 Gemini 模型。

## 错误

- 解析链中没有可用模型：聚合错误列出尝试过的模型以及因不支持的传输、凭据不可用、凭据无效或托管载体不可用而跳过的候选。
- 无效输入：文件未找到、非常规文件、文件超过 35 MiB、不支持的内容嗅探图像类型、缺少 `path`/`data`、空图像数据，或原始 base64 缺少 `mime_type`。
- 没有可用的同提供方 `hostedImage` 载体的托管图像模型被跳过，原因为 `hosted chat carrier unavailable`；缺少可用凭据的载体被跳过，原因为 `carrier credentials unavailable`。
- 超过三张 xAI/xAI OAuth 编辑参考图：`<provider> image edits accept up to 3 reference images; got <N>`。
- 超过 16 张 Factory Droid 编辑参考图、参考图超过 5 MiB，或 GPT Image 参考图不是 PNG、JPEG 或 WebP，会在发送前被拒绝。
- 无图像的 Factory Droid 响应（例如 Gemini 提示词块）抛出原因并终止链；Factory HTTP 拒绝则像其他提供方一样继续往下。
- 有凭据的模型 HTTP 失败会继续到图像链中的后续候选。若每个候选都失败或被跳过，工具抛出 `AggregateError`，命名尝试过的模型并包含收集到的提供方 HTTP 错误。
- 取消、三分钟超时、格式错误的提供方响应与本地 I/O 错误会直接抛出。

## 注意

- 该工具是自定义工具，而非内置 `AgentTool` 类，因此其根文档放在此处，即使面向模型的提示词位于 `src/prompts/tools/image-gen.md`。
- 多张输入图像应在 `subject` 中命名为 `Image 1`、`Image 2` 等，以便提供方收到无歧义的编辑指令。
