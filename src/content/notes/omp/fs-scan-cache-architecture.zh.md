---
title: "文件系统目录列举缓存架构契约"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/fs-scan-cache-architecture'
published: true
---

本文档定义由 `crates/xfs` 实现、由暴露给 `packages/coding-agent` 的原生发现 API 使用的共享目录列举缓存。

## 所有权与数据模型

缓存位于 `crates/xfs/src/walk/cache.rs`（`omp_xfs::walk::cache`）。它是进程级的，存储**按目录的列举结果**：从文件系统读取的一个目录的条目，以及该目录忽略文件的 stamp。它不存储按根的条目列表、遍历结果，也不存储最终的 glob、模糊搜索、grep 或 AST 结果。walker（`omp_xfs::walk::walk` / `walk::collect`）在访问每个目录时查询缓存，并仍在每次遍历时应用隐藏/忽略策略、剪枝、过滤、排序和限制，因此配置不同的遍历共享同一批列举结果。

未变化的目录只需一次元数据调用，而不是 open + list + close。

当前原生消费者：

- `crates/natives/src/glob.rs` — 通过 `GlobOptions.cache` 选择性启用
- `crates/natives/src/fd.rs`（`fuzzyFind`）— 通过 `FuzzyFindOptions.cache` 选择性启用
- `crates/natives/src/ast.rs`（`astGrep` / `astEdit` 发现）— 对目录操作数始终请求缓存

`crates/natives/src/grep.rs` 不请求缓存；公开的 `GrepOptions` 没有 cache 字段。

`omp-xfs` 负责遍历、搜索根解析（`omp_xfs::fs::resolve_dir`）和缓存策略；N-API 模块只转换选项和结果。缓存对 `omp-xfs` 私有，不暴露失效 API。

## 有效性规则

有效性依赖内核自身的变更跟踪：添加、删除或重命名条目会改变目录的 mtime 和 ctime，替换目录会改变其 inode。

- 只有当目录的 stamp（device、inode、mtime、ctime）不变时，才复用缓存的列举结果。
- 目录的忽略文件以同样方式重新校验；忽略文件 stamp 改变会丢弃列举结果。
- 目录 stamp 比 50 ms 竞态窗口更新时，该列举结果从不缓存（git 的“racily clean”规则），这样与列举处于同一时间戳刻度内的变更不会被漏掉。此类目录会重新列举。

由于每次复用都会对照实时 stamp 检查，缓存在没有显式失效的情况下也是正确的，因此不存在显式失效机制。没有 TTL，也没有空结果重新校验。

## 资格条件

仅当以下条件全部满足时，目录列举结果才会从缓存读取或写入缓存：

- 遍历运行在原生文件系统上（`Fs::Native`）；provider（`Fs::Provider(omp_vfs::Fs)`，包括 `scheme://` 根和任何 host 注入的 `ShellFilesystem`）从不缓存，即使它们重定向到 host 路径；
- 文件系统报告稳定的 stamp：macOS 上的 APFS；Linux 上的 ext4、XFS、Btrfs、tmpfs、F2FS、ZFS 和 bcachefs；Windows 上的 NTFS 和 ReFS。网络、FUSE、overlay 及其他挂载始终重新列举；
- 遍历使用 `Detail::Minimal`（文件大小和 mtime 会改变而不触碰其目录的 stamp，因此 `Detail::Full` 遍历从不缓存）；
- 遍历的 `walk::Options::cache` 为 `true`。

## 容量与驱逐

缓存分为 64 个分片，位于读写锁之后。它最多保留约 64 MiB 的列举结果（条目负载加上固定的每条目开销估计）。当插入会超出预算时，整个分片会被丢弃。没有后台过期线程。

## 遍历并行性

`walk::walk` 和 `walk::collect` 使用当前 tokio runtime 上的固定长生命周期 worker 池；omp-xfs 没有自己的 runtime。Worker 共享目录队列，并保留其会话和缓冲区。丢弃 future 会设置 halt 标志并中止已注册的任务，包括启动任务。`walk::walk` 返回 `Batch<T> { dir, items }` 的 `Stream`；无界 grep 在这些相同的 worker 上扫描文件后再发送结果。`walk::Tree` 是按条目消耗 tokio coop 预算的串行异步游标。`PI_WALK_WORKERS`（或 `Fs::workers`）设置 worker 数量：

- 正的 `N` 使用 `N` 个 worker；
- 未设置或 `0` 使用按文件系统的默认值：macOS 上 4，Linux 上 8，其他平台和 provider 为 4；
- 结果受可用并行度上限约束。

## 原生快速路径

原生遍历相对父句柄用 `openat` 打开子目录并批量读取列举：macOS 上使用 `__getdirentries64`（带其 EOF 标志），`Detail::Full` 另加 `getattrlistbulk`；Linux 上使用 `getdents64` 加 `statx`；Windows 上使用 `NtQueryDirectoryFile`。原生系统调用在异步 `fs::Session` 方法中内联运行；provider 通过 await 异步 `omp_vfs::Fs` 读取。

## 添加缓存消费者

1. 设置 `walk::Options::cache = true` 并使用 `Detail::Minimal`；没有其他需要配置的内容。
2. 不要添加按调用的 TTL 或新鲜度控制；由 stamp 决定复用。
3. 变更路径可以调用失效辅助函数以提前释放内存；但它们对正确性不是必需的。

## 边界

- 缓存是进程本地的，不会持久化。
- 条目是目录列举结果，不是工具结果。
- 共享仅发生在带稳定 stamp 的原生文件系统上，跨所有启用缓存的遍历，不论根或遍历选项。

## 测量

`crates/xfs/examples/bench.rs`（walk/glob 计时）和 `crates/xfs/examples/search_bench.rs`（内容搜索计时）是计时 harness；分别用 `cargo run --release -p omp-xfs --example bench` / `--example search_bench` 运行它们。两者都不会修改被测的目录树。
