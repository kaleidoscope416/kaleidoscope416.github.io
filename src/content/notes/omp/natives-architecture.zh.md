---
title: "Natives 架构"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/natives-architecture'
published: true
---

`@oh-my-pi/pi-natives` 结合了 JavaScript ESM loader 与 Rust Node-API addon：

1. **包/loader 层** 选择、加载并校验正确的 `.node` addon，然后暴露生成的命名 ESM 导出。
2. **Rust N-API 层** 实现这些导出，并提供 napi-rs 生成的 TypeScript 声明。

## 权威文件

- `packages/natives/package.json`
- `packages/natives/native/index.js` 和 `index.d.ts`
- `packages/natives/native/loader-state.js` 和 `loader-state.d.ts`
- `packages/natives/native/desktop.js` 和 `desktop.d.ts`
- `packages/natives/native/clipboard.js` 和 `clipboard.d.ts`
- `packages/natives/native/path.js` 和 `path.d.ts`
- `packages/natives/native/vcs.js` 和 `vcs.d.ts`
- `packages/natives/native/desktop-adapter.js`
- `packages/natives/native/version-sentinel.js`
- `packages/natives/native/embedded-addon.js`
- `packages/natives/scripts/build-bindings.ts`
- `packages/natives/scripts/embed-native.ts`
- `packages/natives/scripts/gen-enums.ts`
- `packages/natives/scripts/gen-npm-packages.ts`
- `scripts/bazel-natives.ts`
- `crates/natives/src/lib.rs` 及其模块

## 包入口

该包导出五个入口：

| 导入                             | 运行时                | 类型                    | 加载行为                                                                                |
| -------------------------------- | --------------------- | ----------------------- | --------------------------------------------------------------------------------------- |
| `@oh-my-pi/pi-natives`           | `native/index.js`     | `native/index.d.ts`     | 立即加载 addon，然后绑定每个生成的类/函数和枚举对象。                                   |
| `@oh-my-pi/pi-natives/desktop`   | `native/desktop.js`   | `native/desktop.d.ts`   | 暴露 `createDesktopSession(options)`、`desktopEscapeStops(key)`、`forgetDesktopEscapeStops(key)`、`closeDesktopEventTaps()` 和 `desktopWindowRoster()`；addon 加载推迟到调用时。 |
| `@oh-my-pi/pi-natives/clipboard` | `native/clipboard.js` | `native/clipboard.d.ts` | 暴露惰性的 `copyToClipboard` 和 `readImageFromClipboard` 包装器。                        |

其他惰性入口是 `@oh-my-pi/pi-natives/path`（`native/path.js` / `path.d.ts`）和 `@oh-my-pi/pi-natives/vcs`（`native/vcs.js` / `vcs.d.ts`）。path 包装器仅在 Windows 路径操作时加载，其他环境原样返回输入。VCS 包装器在第一次由原生实现的操作时记忆化绑定；其错误谓词和 watch 辅助函数可以在不加载 addon 的情况下导入。

没有 `packages/natives/src` 包装层。大多数根导出直接绑定 N-API 值；`DesktopSession` 经过 `desktop-adapter.js`，该适配器原样返回当前类，否则替换为一个在构造时抛错的 `UnsupportedDesktopSession` 类。因此过时 addon 错误被推迟到 `new DesktopSession()`，没有旧 ABI 模拟，使非桌面根导入保持可用。惰性子路径将加载推迟到需要原生功能时。

当前根能力包括：

- 搜索、glob、工作区扫描、AST 匹配/编辑、代码摘要、语法高亮、文本布局、token 计数和结构化 diff；
- shell、PTY、进程、文件锁、隔离和工作 profile 原语；
- 桌面捕获/输入/无障碍、剪贴板、音频捕获/回放、实时 WebRTC、设备检查、SIXEL、snapcompact 渲染和向量排序；
- PDF 检查/Markdown 转换、SVG 光栅化、Mermaid 终端渲染、macOS 拼写服务、单词预测以及进程内 Git/Jujutsu 操作；
- 流式编辑会话和共享编辑状态、原生 OAuth 回调注册，以及 Apple Foundation Models 桥接。

## Loader 与分发

`native/index.js` 调用 `loader-state.js` 中的 `loadNative()`。平台标签是 `${process.platform}-${process.arch}`。支持的标签有：

- `linux-x64`
- `linux-arm64`
- `darwin-x64`
- `darwin-arm64`
- `win32-x64`
- `win32-arm64`

每个平台发布一个名为 `pi_natives.<platform>-<arch>.node` 的 addon。x64 addon 以 x86-64-v2 为最低要求构建；热路径在运行时通过 Rust 代码内部的 CPU 特性检测选择 AVX2 及更新的扩展。

Loader 只探测 `pi_natives.<platform>-<arch>.node`。

发布的核心包包含 loader JS、声明和元数据，但不含 `.node` 文件。发布流程生成 `@oh-my-pi/pi-natives-<platform>-<arch>` 可选依赖叶子包，并以相同版本注入核心 manifest。`gen-npm-packages.ts` 中的 `LEAF_TARGETS` 是权威发布目标列表。

### 候选所有权与顺序

对于正常安装的包，平台叶子包先于核心包的 `native/` 目录和 `process.execPath` 目录被探测。工作区开发跳过叶子解析，以便本地制品优先。

编译模式通过已填充的内嵌 manifest、`PI_COMPILED` 或 `import.meta.url` 中的 Bun 内嵌标记来检测。它先探测版本化缓存和旧版用户数据目录，再探测包/可执行文件位置。`getNativesDir()` 首先遵循 `PI_NATIVES_DIR`（去空白、展开 `~` 并规范化；空值或相对值被忽略），然后仅在 `$XDG_DATA_HOME/omp` 已存在时使用 `$XDG_DATA_HOME/omp/natives`；否则为 `~/.omp/natives`。

已填充的 manifest 引用一个 `<addon>.node.zst` zstd 帧加上 addon 的内容哈希。解压只接受基名文件名，将缺失或大小不符的文件原子式解压到 `<getNativesDir()>/<version>/embedded-<hash>/`，校验其大小，之后清理其他构建的 `embedded-<hash>` 目录。在 Windows 的 `node_modules` 安装上，loader 改为将该叶子/核心 addon 暂存到该版本化目录，这样运行中的进程不会锁定 Bun 在更新时必须替换的副本。

addon 成功加载后，loader 会尽力删除以较旧的 `major.minor.patch` 发布命名的缓存目录，其修改时间至少为十分钟前，且同一用户没有仍在运行的进程使用它们。准备过程会刷新该时间戳以保护并发的解压/暂存。当前、未来、预发布、非版本、最近活跃和正在使用的目录会被保留。

## 加载校验与运行时初始化

安装和编译候选通常必须通过 `__piNativesBuildVersion()` 或旧版发布哨兵报告 `package.json#version`。没有发布标识的哨兵之前 addon 也可以通过一个狭窄的兼容性检查（token 计数、shell 执行、文本宽度和旧版桌面方法），前提是磁盘文件不带预期的当前 stamp。版本不是编译进去的：`scripts/stamp-native-version.ts` 在链接后把它写入固定的占位槽，在支持 stamp 的 `scripts/bazel-natives.ts` 安装、本地 Cargo 绑定构建和 Nix 包构建（`nix/package.nix`）中都会执行，因此发布版本提升不需要重新编译 addon crate。工作区加载跳过该检查。Loader 不校验完整的符号列表。

在 `require(...)` 和版本校验之后，loader 在存在 `__ompInstallTokioRuntime()` 时调用它。Rust 有意避免在 `#[module_init]` 期间创建 worker 线程，此时动态加载器锁被持有。加载后的 hook 安装受限的 Windows Tokio/Rayon 池；没有该 hook 的旧 addon 使用 napi-rs 默认值。Hook 失败是尽力而为的，仅在启用时出现在启动标记中。

设置 `PI_DEBUG_STARTUP` 会在 addon 加载、解压和运行时安装周围向 stderr 发出同步 `[startup]` 标记。

## Rust 模块归属

`crates/natives/src/lib.rs` 注册当前模块：

- 平台/运行时：`appearance`、`clipboard`、`crash_handler`、`desktop`、`devicecheck`、`file_lock`、`oauth_callback`、`power`、`prof`、`ps`、`pty`、`shell`、`spelling`、`vcs`；
- 媒体/实时/模型：`applefm`、`audio`、`live`、`predict`、`sixel`、`snapcompact`、`svg`；
- 代码/数据：`ast`、`block`、`diff`、`edit`、`fd`、`glob`、`grep`、`highlight`、`html`、`keys`、`mermaid`、`pdf`、`summary`、`text`、`tokens`、`utok`、`vectors`、`workspace`；
- 隔离/任务支持：`iso`、`task`，外加 N-API 边界/转换辅助（`js`、crate 私有的 `utils`、仅测试用的 `testing`）；
- 从 `omp_ast::language` 再导出的语言元数据。

Rust `#[napi]` 函数、类、对象和枚举生成声明表面。默认的 snake_case Rust 名称变成 camelCase JavaScript 名称。

## 所有权边界

- **包/脚本** 拥有二进制选择、可选叶子解析、内嵌解压、Windows 暂存、桌面 ABI 校验、声明和显式 ESM 导出。
- **`omp-natives` 及支持 crate** 拥有算法、原生资源、平台行为、取消和 N-API 转换。
- **消费者** 拥有更高级的工具策略、渲染、制品以及未编码在原语中的面向用户回退。

关于支持 crate 的映射，见 [`native-crates.md`](/notes/omp/native-crates/)。关于精确的 loader 诊断，见 [`natives-addon-loader-runtime.md`](/notes/omp/natives-addon-loader-runtime/)。

## 运行时流程

1. 消费者导入急切根入口或某个惰性子路径。
2. `loadNative()` 计算模式、平台、唯一的 addon 文件名以及有序候选。
3. 内嵌解压或 Windows 暂存可能把一个缓存候选放在最前。
4. 按顺序 require 候选；安装/编译加载会做发布 stamp 校验。
5. 可选的加载后运行时 hook 运行，然后尽力清理过时的缓存版本。
6. 根绑定生成的命名导出；惰性子路径通过包装器调用选定的绑定。
7. 调用方调用 N-API 函数/类；napi-rs 执行参数和结果转换。
