---
title: "dsm"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/dsm'
published: true
---

> 从 eval 打开、检查、编辑和脚本化二进制分析数据库（通过 idalib 使用 IDA Pro、通过 PyGhidra 使用 Ghidra，或通过其 Python API 使用 Binary Ninja）。数据库由 omp 守护进程托管，并由每个 omp 进程共享。

`dsm` 是 eval 的 prelude 命名空间，而不是独立工具：它作为全局对象存在于 JavaScript 和 Python 单元中，面向模型的文档位于 `help://eval/dsm`。没有 `ida`、`ghidra` 或 `binja` 工具或命令。

## 源码

- Eval prelude（宿主侧、action 分派、批准、引用所有权）：`packages/coding-agent/src/disasm/prelude-definition.ts`
- 内核侧门面：`packages/coding-agent/src/disasm/prelude.js`、`packages/coding-agent/src/disasm/prelude.py`
- 面向模型的文档：`packages/coding-agent/src/prompts/tools/dsm.md`（`help://eval/dsm`）、`packages/coding-agent/src/prompts/tools/dsm-guidance.md`（系统提示词指引）
- 关键协作者：
   - `packages/coding-agent/src/disasm/settings.ts` — `disassembler.backend`、`disassembler.maxOpen`、`disassembler.idleCloseSec`
   - `packages/coding-agent/src/disasm/active.ts` — `cfgDisasmBackend`：解析生效的后端（或 none）
   - `packages/coding-agent/src/disasm/backend.ts` — 各后端契约（`DISASM_BACKENDS`）：存储目录、数据库命名、worker 脚本、中断机制
   - `packages/coding-agent/src/disasm/store.ts` — 可执行文件探测、通用 Mach-O slice 选择、数据库位置
   - `packages/coding-agent/src/disasm/metadata.ts` — 用于裸 `read` 的磁盘 Mach-O/ELF/PE 元数据
   - `packages/coding-agent/src/disasm/client.ts` — omp 侧访问：打开/附加守护进程单元、转发 NDJSON 请求
   - `packages/coding-agent/src/daemon/modules/disasm.ts` — `disasm` 守护进程模块：每个已打开数据库一个单元、引用租约、LRU 逐出、空闲关闭
   - `packages/coding-agent/src/disasm/supervisor.ts` — `DisasmWorker`：后端 Python worker、请求队列、中断、自动保存
   - `packages/coding-agent/src/ida/` — IDA 安装检测、解释器发现、`ida.python` / `ida.installDir`、`worker.py`
   - `packages/coding-agent/src/ghidra/` — Ghidra/JDK/PyGhidra 发现与配置、`ghidra.installDir` / `ghidra.python`、`worker.py`
   - `packages/coding-agent/src/binja/` — Binary Ninja 安装检测、解释器发现、`binja.installDir` / `binja.python`、`worker.py`
   - `packages/coding-agent/src/tools/read-binary.ts` — `read` 元数据与显式分析视图
   - `packages/coding-agent/src/tools/tool-timeouts.ts` — `dsm` 执行超时钳制

## 可用性

- `disassembler.backend`（默认 `auto`，可选 `ida`、`ghidra`、`binja`、`none`）选择后端。`cfgDisasmBackend` 按如下方式解析它：
   - `auto`：找到附带 idalib 的安装时使用 IDA，否则在宿主受支持时使用 Ghidra，否则 none。从不选择 Binary Ninja：安装本身不能表明其许可证是否允许无头使用。
   - `ida`：仅在找到安装时使用 IDA；否则 none。
   - `ghidra`：宿主受支持（macOS/Linux x64/arm64、Windows x64）时使用 Ghidra；否则 none。
   - `binja`：仅在找到安装时使用 Binary Ninja；否则 none。需主动选择：`auto` 不会选择它。
   - `none`：禁用分析。
- 解析出后端后，`sdk.ts` 会向 eval 添加 `dsm` prelude（仅当 `eval` 工具处于活动状态）。后端为 none 时，`dsm` 不存在，`read` 分析选择器失败，而裸可执行文件读取仍返回元数据。
- IDA 安装查找：已设置 `ida.installDir` 时使用它（具有权威性），否则使用 `$IDADIR`、`ida-config.json` 中的 `Paths.ida-install-dir`，否则使用标准安装位置。`ida.python` 覆盖解释器，该解释器必须能够导入 `ida_domain` 和 `idapro`。
- Ghidra 安装查找：`ghidra.installDir`（Ghidra 12+），否则 `$GHIDRA_INSTALL_DIR`，否则 Homebrew 前缀，否则是在 omp 数据目录下托管下载的 Ghidra 12.2。JDK 25+ 来自 `JAVA_HOME` 或托管下载的 Temurin JDK 25。`ghidra.python` 覆盖解释器（必须能导入 `pyghidra`）；否则从安装自带的 wheels 构建托管 venv。配置是惰性的：在首次分析时进行，裸读取时绝不进行。
- Binary Ninja 安装查找：已设置 `binja.installDir` 时使用它（具有权威性；核心库目录或 macOS `.app` 包），否则 `$BN_INSTALL_DIR`、Binary Ninja 用户文件夹中的 `lastrun` 文件，否则默认安装位置。`binja.python` 覆盖解释器；否则使用安装 API 目录下第一个能够导入 `binaryninja` 的 Python 3。无头使用需要允许它的许可证。`BN_LICENSE` 从不传递给 worker：它们读取用户文件夹中的 `license.dat`（已设置时使用 `$BN_USER_DIRECTORY`）。worker 中禁用用户与仓库插件。
- 批准层级：`list`、`get`、`view` → 读；`exec` → 执行；其他每个操作 → 写。

## API

每次调用都返回一个 promise。JavaScript 与 Python 暴露相同的方法；Python 使用 `set_type` / `make_function` 以及关键字选项。

| 调用                                   | 说明                                                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dsm.open(path)`                       | 为可执行文件、`<bin>:@<arch>` 通用 slice、现有 IDA `.i64`/`.idb` 或 Binary Ninja `.bndb`，或可移植的 `db.handle()` 字符串打开（或创建）数据库。返回句柄。 |
| `dsm.list()`                           | 当前后端每个已打开数据库的描述符，带可移植的 `handle` 字符串与实时引用计数。                                                 |
| `dsm.get(id?)`                         | 附加到已打开的数据库；仅当恰好打开一个时才可省略 `id`。                                                                               |
| `db.view(view = "overview")`           | 使用 `read` 后缀语法渲染的视图：`overview`、`<func\|0xaddr>`（伪代码）、`<func>:asm`、`imports`、`exports`、`strings`、`xrefs:<func\|0xaddr>`。       |
| `db.exec(code, { timeout })`           | 在后端 worker 中运行 Python。返回 `{ output, value, error }`。                                                                 |
| `db.rename(target, name)`              | 重命名符号/地址。                                                                                                                                              |
| `db.comment(target, text, { repeatable })` | 设置注释。                                                                                                                                                    |
| `db.setType(target, decl)`             | 应用 C 声明（IDA）或原型/类型表达式（Ghidra、Binary Ninja）。                                                                                      |
| `db.makeFunction(target)`              | 在地址处创建函数。                                                                                                                                      |
| `db.save()`                            | 立即保存。                                                                                                                                                             |
| `db.close({ save = true })`            | 释放此句柄的引用；最终释放会关闭数据库。                                                                                              |
| `db.handle()`                          | 绑定到该存活数据库实例的可移植字符串，用于传递给子代理。                                                                                  |

句柄暴露 `id`、`backend`、`ref`、`path` 和 `info`。目标接受符号名、`0x` 字符串或整数地址。保留视图名优先于同名符号；对这些请使用地址。

## 读取集成

- 裸 `read <binary>`（ELF/PE/Mach-O，包含无扩展名）以及裸 `read <db>.i64`/`.idb`/`.bndb` 仅返回磁盘元数据。它们从不打开数据库或配置后端。页脚列出显式分析选择器并指向 `help://eval/dsm`，或说明分析已禁用。
- 分析选择器（`bin:overview`、`bin:<func|0xaddr>`、`bin:<func>:asm`、`:imports`、`:exports`、`:strings`、`:xrefs:<func|0xaddr>`）通过与 `dsm.open` 相同的守护进程单元打开数据库。见 [`read`](/notes/omp/tools/read/#executables-and-disassembler-databases)。

## 流程

1. `dsm.open` 解析路径（或解析句柄），定位数据库，并调用 `acquireDatabase`。它附加到以 `<backend>:<id>` 为键的运行中 `disasm` 守护进程单元，或请求守护进程启动一个，然后等待打开完成。一旦分析开始，打开操作不可取消；超出等待时间的打开会以 `<Backend> is still analyzing … Retry later` 失败，而进行中的 Ghidra 安装会以 `Ghidra is still being installed (…); it continues in the background. Retry later.` 失败。
2. 每个已打开数据库都是一个全局作用域守护进程单元，由 `omp ps` 列为 `omp.ida.<id>` / `omp.ghidra.<id>`，托管一个长期存活的 Python worker。所有 omp 进程共享它。
3. 每次 `open` 或 `get` 都获取独立的引用租约。`close()` 仅释放该租约；最终释放会关闭数据库。被保留的引用会固定数据库，使其不被空闲关闭和 LRU 逐出。
4. 打开超过 `disassembler.maxOpen`（默认 4，跨所有后端）会逐出最近最少使用的未引用空闲数据库。
5. 请求按数据库串行化。结构化编辑、视图与 `save` 使用 120 秒请求超时；`exec` 默认 120 秒，由 `clampTimeout("dsm", …)` 钳制（正的 `tools.maxTimeout` 上限，然后 `1..3600`）。超时或中止会中断正在运行的请求（Unix 上对 IDA 与 Binary Ninja 使用 SIGINT，对 Ghidra 以及 Windows 上使用中断帧）；在 5 秒内未应答的 worker 会被杀死。

## `exec` 命名空间

Python，按数据库持久并在代理间共享（不按句柄）；空闲关闭后重新打开会重置它。每个后端都预加载：

- `resolve(t)`、`func(t)`、`name_of(ea)`
- `pseudocode(t)`、`asm(t)` → str
- `xrefs_to(t)`、`xrefs_from(t)` → dict；`callers(t)`、`callees(t)` → 名称
- `functions(pattern)`、`strings(pattern)`、`imports(pattern)` → 元组；可选的不区分大小写正则
- `hexdump(t, size=64)`、`read_bytes(t, size)`
- `rename(t, name)`、`comment(t, text, repeatable=False)`、`set_type(t, decl)`、`make_function(t)`

IDA 还额外预加载 `db`（ida_domain `Database`）、`ida_domain`、`ida_*` 模块、`idautils` 以及 `help_ida()`。Ghidra 还额外预加载 `program` / `currentProgram`、`project`、`flat`、`monitor`、`pyghidra`、`jpype` 以及 `help_ghidra()`；当反编译器不可用时，其伪代码会回退到反汇编。Binary Ninja 还额外预加载 `bv`（`BinaryView`）、`binaryninja`、`wait_analysis()` 以及 `help_binja()`；对于 Binary Ninja 跳过的函数，其伪代码会回退到反汇编并说明原因。Binary Ninja 的 `exec` 代码使用 `wait_analysis()` 等待分析，绝不使用 `bv.update_analysis_and_wait()`（不可中断）或 `bv.abort_analysis()`（会让已打开数据库分析不足）。

## 副作用

- 可执行文件在代理目录（`getAgentDir()`）下的受管理数据库中分析：IDA 为 `idbs/<sha16>-<name>[.<arch>]/`，Ghidra 为 `ghidra-projects/<sha16>-<name>[.<arch>]/`，Binary Ninja 为 `bndbs/<sha16>-<name>[.<arch>]/`。源二进制文件从不被修改。IDA `.i64`/`.idb` 与 Binary Ninja `.bndb` 文件原地打开；Ghidra 项目路径不原地打开。数据库文件只能在拥有它的后端下打开。
- 通用 Mach-O：仅暂存选中的 slice。默认 slice 匹配宿主 CPU（否则第一个）；`:@<arch>` 选择另一个。每个 slice 获得自己的数据库。
- 脏数据库在空闲约 10 秒后自动保存；`save()` 会强制保存。`close()` 默认请求保存；最终释放会尊重任何所有者的保存请求，因此仅当每个已释放引用都选择 `save: false` 时未保存的变更才会被丢弃。有序的 `omp ps stop` 会保存；崩溃、强制杀死或无响应 worker 的杀死会丢失自上次保存以来的变更。
- Ghidra `exec` 的数据库变更在出错或中断时回滚（Python 变量不回滚）。IDA 在 `exec` 失败之前所做的变更保留。Binary Ninja 在 `exec` 失败或中断时会还原已记录撤销的变更；自动层级变更（`define_auto_symbol`）与元数据（`bv.store_metadata`）保留，Python 变量也保留。
- `exec` 被视为可能的编辑：在其之后进行的保存式关闭即使代码只做读取也可能重写数据库文件。对必须保持逐字节相同的文件进行只读工作后，请以 `save: false` 关闭。
- 未引用的数据库空闲 `disassembler.idleCloseSec`（默认 900，`0` = 从不）后会被保存并关闭。
- 会话拥有的引用在会话销毁以及对话或后端变更时会被保存并释放；可恢复子代理会保留其引用直到显式关闭或销毁。

## 错误

- `dsm is disabled in the current session.` / `Disassembler backend changed; reopen with dsm.open(path or handle).`
- `Not an executable or supported database: <path>`
- `no <arch> slice; available: …`
- `Database reference is closed or expired; reopen with dsm.open(path or handle).`
- `dsm handle has expired; the original database is no longer open. Ask its owner for a live handle.`
- `<Label> database <id> is in use by another process`
- `<Label> worker for <id> exited (<code>)…` — worker 已死亡；见 `omp ps logs`。
- `<Label> databases require disassembler.backend=<id> with <Label> installed. Read the bare database path for metadata.` — 对由另一个后端拥有的数据库文件（`.i64`/`.idb` → `ida`，`.bndb` → `binja`）使用 `read` 分析选择器。
- `<Label> database <path> cannot be opened with the active <Label> backend; set disassembler.backend to <id>.` — 对由另一个后端拥有的数据库文件使用 `dsm.open`。
