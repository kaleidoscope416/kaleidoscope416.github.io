---
title: "SQLite 块"
pubDate: 2026-12-22
lang: 'zh'
translationOf: "tern/scripts/sqlite"
published: true
---

`sqlite` 命令用于打开数据库，并驱动其结构、浏览、执行和 Pragma 各区域、单元格与绘图侧栏，以及数据库对话框和工具。可以用它来复现数据库工作流、检查查询结果，或在无需逐一点击窗口的情况下捕获一个 SQLite 块。

## 数据库与视图

| 命令 | 作用 |
| --- | --- |
| `sqlite fixture <name> [ro]` | 从已提交的 SQL fixture 构建一个全新数据库，并在焦点窗格旁边打开它。 |
| `sqlite open <path> [ro]` | 打开一个数据库或项目文件。 |
| `sqlite new <path>` | 在焦点窗格旁边创建一个数据库，并替换该路径下已有的文件。 |
| `sqlite memory` | 打开一个内存数据库。 |
| `sqlite area structure\|browse\|execute\|pragmas` | 显示指定区域。 |
| `sqlite sheet cell\|plot\|schema\|off` | 显示某个侧栏，或将其关闭。 |
| `sqlite log on\|off` | 显示或隐藏 SQL 日志。 |
| `sqlite write` | 写入待处理的数据库更改。 |
| `sqlite revert` | 在还原待处理更改前先询问。 |
| `sqlite undo` | 撤销上一个可撤销的数据库操作。 |
| `sqlite exec <sql>` | 在一个可撤销的保存点中执行 SQL 语句。 |
| `sqlite close` | 通过关闭守卫关闭获得焦点的 SQLite 块。 |

除四个打开类命令外，这些命令都需要一个获得焦点的 SQLite 块；否则会以
`no SQLite block has focus` 失败。`exec` 需要一个可写数据库。数据库错误可能出现在
块内而不是以命令失败回复的形式出现：打开或执行 SQL 后请检查其状态。

`ro` 以只读方式打开。fixture 来自
`app/tern/goldens/fixtures/sqlite/<name>.sql`；每次调用都会用一份全新副本替换其临时
数据库。`new` 同样会替换已有文件：请使用可丢弃的路径。还原以及带未保存更改的关闭
可能要求确认；请用宿主的 `dialog button <n>` 命令作答。

SQLite 命令会实时等待，直到窗口中的**每一个 SQLite 块**都完成打开并且没有待处理任务，
然后把应用时间推进 300 ms 以供绘制。如果工作始终不结束，共享的 20 秒超时会使命令失败。
确认对话框不算未完成的数据库任务，因此下一行脚本可以应答它。这些并非仅限无头模式的
命令；脚本运行器在原生构建中可用，浏览器构建中没有。打开默认应用或系统文件选择器
需要相应的系统集成；无头运行会改为记录这些请求。

`tern ctl state` 将 SQLite 状态存放在 `sqlite_blocks` 中：其 `blocks[]` 包含
`id`、`name`、`path`、`memory`、`project`、`phase`、`dirty`、`can_undo`、`read_only`、
`busy`、`area`、`sheet`、`log`、`schema_seq` 和 `data_seq`。`sqlite_blocks.recent` 列出
最近使用的路径及其只读标志；`sqlite_blocks.asking` 统计待处理的数据库提问。下文中，
`block` 指 `sqlite_blocks.blocks[]` 中的一个条目。

## 结构

| 命令 | 作用 |
| --- | --- |
| `sqlite structure [sheet] open <name>` | 在结构区域展开一个模式或对象。 |
| `sqlite structure [sheet] fold <name>` | 在结构区域折叠一个模式或对象。 |
| `sqlite structure [sheet] select <name>[/<field>]` | 选中列表中的一行。 |
| `sqlite structure [sheet] pick <name>[/<field>]` | 在选中集合中切换一行的选中状态。 |
| `sqlite structure [sheet] menu` | 打开当前行的上下文菜单。 |
| `sqlite structure [sheet] browse` | 浏览选中的表或视图。 |
| `sqlite structure [sheet] modify` | 打开选中对象的编辑器。 |
| `sqlite structure [sheet] delete` | 通过确认流程删除选中的对象。 |
| `sqlite structure [sheet] copy-create` | 复制选中对象的 CREATE SQL。 |
| `sqlite structure [sheet] copy-name` | 复制选中的名称。 |
| `sqlite structure [sheet] copy-drop` | 按当前 drop 选项复制文本。 |
| `sqlite structure [sheet] refresh` | 重新加载模式。 |
| `sqlite structure [sheet] counts` | 切换行数显示。 |
| `sqlite structure [sheet] unfold-all` | 展开整个列表。 |
| `sqlite structure [sheet] fold-all` | 折叠整个列表。 |
| `sqlite structure [sheet] menu-key` | 执行列表的键盘菜单操作。 |
| `sqlite structure [sheet] drop-sql <sql>` | 运行拖放到结构区域上的 SQL 文本。 |

要以 Schema 侧栏为目标，请把 `sheet` 放在动作**之前**。解析器也接受把它放在 `open`、
`fold` 和 `drop-sql` 之前，但这三个动作仍然作用于结构区域。可以接受不带模式限定的
对象名，也可以接受带模式限定的名称。字段行必须已经可见：请先展开其所属对象。
缺少行、`menu` 时选中为空，或动作不可用都会使命令失败。`pick` 切换的是成员资格，
而不是总是添加。

检查 `block.structure.area` 和 `.sheet` 以获取 `open`、`shut`、`selected`、`picked`
和 `rows`。`.objects` 列出模式对象，`.counts` 包含计数状态和行数，`.tools` 保存工具
状态。

## 浏览

| 命令 | 作用 |
| --- | --- |
| `sqlite browse table <name>` | 显示一个表或视图。 |
| `sqlite browse select <row>:<column> [<row>:<column>]` | 选中一个单元格或矩形范围。 |
| `sqlite browse rows <first> <last>` | 选中一段闭区间内的整条记录。 |
| `sqlite browse edit <row>:<column> [<text>]` | 打开行内编辑器，可选地携带替换文本。 |
| `sqlite browse commit` | 提交打开的行内编辑器。 |
| `sqlite browse set <row>:<column> [<text>]` | 直接写入一个单元格；省略文本即为空。 |
| `sqlite browse key <id>` | 执行一个浏览键盘动作。 |
| `sqlite browse copy [headers\|sql]` | 复制选中内容，默认为纯文本。 |
| `sqlite browse paste [<text>]` | 将以制表符/换行分隔的文本粘贴进网格。 |
| `sqlite browse find <text> [case] [whole] [regex]` | 打开查找并进行搜索。 |
| `sqlite browse replace <replacement> [all]` | 替换当前匹配，或替换当前查找搜索的全部匹配。 |
| `sqlite browse menu <row>:<column>` | 选中一个单元格并打开其上下文菜单。 |
| `sqlite browse menu row <n>` | 选中一条记录并打开其表头菜单。 |
| `sqlite browse tab new\|close\|<n>` | 创建、关闭或选中一个数据浏览器标签页。 |
| `sqlite browse goto <n>` | 滚动到某条记录。 |
| `sqlite browse jump <row>:<column>` | 跟随该单元格的外键链接。 |

行号、数字列号和浏览标签页都是 1 起始；作为行号或标签页编号的 `0` 会被当作 `1` 处理。
列可以是其名称、1 起始的数据列编号，或代表前置列的 `rowid`。表名可以带模式限定。
`edit`、`set` 和 `paste` 中的文本接受 `\t` 和 `\n`。包含空格的查找文本需要加引号；
其标志可以以任意顺序出现。`replace` 只接受替换文本，不接受新的搜索词。缺少表、缺少
列、未知的动作 ID，以及复制空的选中内容都会使命令失败。

下面的每个动作 ID 都可以在 `sqlite browse key` 之后使用：

| 命令 | 作用 |
| --- | --- |
| `refresh` | 重新读取行。 |
| `previous_table`, `next_table` | 浏览上一个或下一个表，可循环回绕。 |
| `new_tab`, `rename_tab`, `close_tab` | 创建一个数据浏览器标签页、请求重命名，或关闭标签页。 |
| `new_record` | 使用默认值插入一条记录。 |
| `insert_values` | 打开添加记录。 |
| `delete_records`, `duplicate_record` | 删除或复制选中的记录。 |
| `copy_above` | 以上方单元格的值开始编辑。 |
| `set_null`, `clear_cells` | 将选中的单元格设为 NULL 或空。 |
| `delete` | 删除整条选中的记录；否则清空选中的单元格。 |
| `cut`, `copy_headers`, `copy_sql` | 剪切或复制选中内容。 |
| `select_all` | 加载并选中每一个单元格。 |
| `edit_cell` | 在单元格侧栏中打开当前单元格。 |
| `find`, `replace` | 打开查找或查找与替换。 |
| `find_next`, `find_previous` | 在匹配项之间移动。 |
| `replace_next`, `replace_all` | 用查找栏替换一个或所有匹配项。 |
| `adjust_rows` | 切换更高、自动换行的行。 |
| `first_page`, `previous_page`, `next_page`, `last_page` | 在分页之间导航。 |
| `goto_row` | 请求输入一个记录号。 |

下一张表中的列 ID 同样可以在 `key` 之后使用。列设置、过滤器和格式属于浏览功能的
一部分，而不是一个独立的命令前缀：

| 命令 | 作用 |
| --- | --- |
| `sqlite browse filter <column> [<text>]` | 设置或清除一个列过滤器。 |
| `sqlite browse global [<text>]` | 设置或清除全局过滤器。 |
| `sqlite browse sort <column> [add]` | 循环切换该列的排序方式；`add` 保留其他排序列。 |
| `sqlite browse hide <column>` | 隐藏一列。 |
| `sqlite browse show-all` | 显示每一个隐藏列。 |
| `sqlite browse rowid [on\|off]` | 显示 rowid 列；使用 `off` 则将其隐藏。 |
| `sqlite browse freeze <column>\|off` | 冻结到某列为止；或解除冻结。 |
| `sqlite browse width <column> <px>` | 以像素设置列宽。 |
| `sqlite browse format <column> [<preset-or-expression>]` | 设置一个显示预设，或打开自定义表达式编辑器并检查该表达式。 |
| `sqlite browse format-dialog <column>` | 打开显示格式对话框。 |
| `sqlite browse condformat <column> [<filter>]` | 根据一个过滤器添加条件格式。 |
| `sqlite browse condformats <column>` | 打开条件格式管理器。 |
| `sqlite browse condformats-add` | 在管理器中按下添加。 |
| `sqlite browse condformats-save` | 保存管理器中的更改。 |
| `sqlite browse fmt bold\|italic\|underline\|left\|center\|right\|justify\|clear` | 更改选中内容的格式。 |
| `sqlite browse fmt fg\|bg [<hex>]` | 设置前景色或背景色。 |
| `sqlite browse fmt font [<name>]` | 设置格式化字体。 |
| `sqlite browse fmt size <n>` | 设置格式化字号。 |
| `sqlite browse select-col <column>` | 选中一整列。 |
| `sqlite browse findcol [<text>]` | 打开列搜索并查找一个名称。 |
| `sqlite browse findcol-next`, `sqlite browse findcol-prev` | 在匹配的列之间移动。 |
| `sqlite browse unlock [<column>[,<column>...]]` | 为编辑视图检查一个伪主键；空列表将其锁定。 |
| `sqlite browse lock` | 锁定视图编辑。 |
| `sqlite browse encoding [all] [<name>]` | 设置本表或所有表的文本编码。 |
| `sqlite browse saveview [<name>]` | 为经过过滤和排序的查询创建一个视图。 |
| `sqlite browse header-menu <column>` | 打开列头菜单。 |
| `sqlite browse filter-menu <column>` | 打开过滤字段的菜单。 |
| `sqlite browse filter-help` | 打开过滤器语法帮助。 |

`width` 接受 0 到 65535 之间的无符号整数。`rowid` 默认为开；只有 `off` 会将其隐藏。
`format ... default` 会移除已存储的显示格式。预设键区分大小写：`decimal`、
`exponent`、`hexblob`、`hex`、`octal`、`round`、`appleDate`、`javaEpoch`、
`dotNetTicks`、`julian`、`epoch`、`epochLocalTime`、`webkitEpoch`、
`webkitEpochLocalTime`、`winDate`、`ddmmyyyyDate`、`lower`、`upper`、`guid`、
`geomToSVG` 和 `json`。其他文本会作为自定义表达式处理。显示格式需要数据列，
不能用于 `rowid`。

这些列动作 ID 也可以直接作为 `sqlite browse <id>` 运行（不带参数），或通过
`sqlite browse key <id>` 运行：

| 命令 | 作用 |
| --- | --- |
| `clear_filters`, `clear_sorting` | 清除过滤器或排序顺序。 |
| `focus_filter`, `global_filter` | 聚焦当前列的过滤器或全局过滤器。 |
| `find_column` | 打开列搜索。 |
| `show_rowid`, `freeze_columns` | 切换 rowid 可见性，或围绕当前列进行冻结。 |
| `hide_columns`, `show_all_columns` | 隐藏选中列或显示所有列。 |
| `select_column` | 选中当前列。 |
| `unlock_view` | 打开伪主键提示，或锁定一个已解锁的视图。 |
| `display_format`, `cond_formats` | 打开当前列的格式对话框。 |
| `encoding_all` | 为所有表请求一种编码。 |
| `copy_column_name` | 复制当前列的名称。 |
| `format_toolbar` | 切换格式工具栏。 |
| `bold`, `italic`, `underline` | 切换选中内容的文本样式。 |
| `align_left`, `align_center`, `align_right`, `align_justify` | 设置选中内容的对齐方式。 |
| `clear_format` | 清除选中内容的格式。 |
| `save_as_view` | 请求输入一个视图名。 |
| `export_csv`, `export_json` | 为经过过滤和排序的行打开导出。 |
| `sqlite browse key encoding` | 请求本表的编码；直接的 `encoding` 是上文中的设置命令。 |

当前不可用的直接列动作会以 `can't run now` 失败；编辑仍然遵循网格的只读与选中规则。
检查 `block.browse` 以获取 `tabs`、`current`、`table`、`sql`、`count`、`loaded`、
`selection`、`cell`、`editing`、`find` 和 `error`。`.columns` 包含 `filters`、
`global`、`where`、`sort`、`hidden`、`frozen`、`show_rowid`、`widths`、
`display_formats`、`cond_formats`、`row_id_formats`、`encoding`、`pseudo_pk`、
`editable`、`toolbar`、`find_column`、`dialog` 和 `cond_editor`。

```text
ready
sqlite fixture sample
sqlite area browse
sqlite browse table tracks
sqlite browse filter milliseconds 200000~400000
sqlite browse filter name e
sqlite browse global o
sqlite browse sort price
sqlite browse sort name add
sqlite browse freeze name
sqlite browse condformat price >1
sqlite browse select 2:5
shot sqlite-browse-filters
```

## 执行

| 命令 | 作用 |
| --- | --- |
| `sqlite execute new [<title>]` | 创建一个 SQL 标签页。 |
| `sqlite execute text [<text>]` | 替换当前标签页的 SQL，并把光标留在末尾。 |
| `sqlite execute type <text>` | 在光标处输入文本，像真实键入一样触发补全。 |
| `sqlite execute caret <n>` | 把光标放到一个字节偏移处。 |
| `sqlite execute select <from> <to>` | 选中一个字节范围。 |
| `sqlite execute run` | 执行全部 SQL，或执行选中部分。 |
| `sqlite execute line` | 执行光标所在行的语句。 |
| `sqlite execute stop` | 停止执行。 |
| `sqlite execute tab <n>` | 选中一个 SQL 标签页。 |
| `sqlite execute close` | 关闭当前标签页，必要时先询问。 |
| `sqlite execute rename <title>` | 重命名当前标签页。 |
| `sqlite execute duplicate` | 复制当前标签页。 |
| `sqlite execute move <from> <to>` | 重新排列 SQL 标签页。 |
| `sqlite execute complete` | 在光标处打开补全。 |
| `sqlite execute accept` | 插入选中的补全项。 |
| `sqlite execute pick <n>` | 选中一个补全行。 |
| `sqlite execute open <path>` | 把一个 SQL 文件打开到标签页中。 |
| `sqlite execute save <path>` | 将当前标签页的 SQL 保存到文件。 |
| `sqlite execute view <name>` | 将结果的查询保存为视图。 |
| `sqlite execute cell <row> <column>` | 选中一个结果单元格。 |
| `sqlite execute copy [plain\|headers\|sql]` | 复制选中的结果，默认为纯文本。 |
| `sqlite execute tiling on\|off` | 把结果放在编辑器旁边，或放在其下方。 |
| `sqlite execute zoom in\|out\|reset` | 更改编辑器的缩放。 |
| `sqlite execute focus editor\|results` | 移动键盘焦点。 |
| `sqlite execute chord <id>` | 执行一个执行区键盘动作。 |
| `sqlite execute log-source user\|app\|error` | 选择 SQL 日志的来源。 |
| `sqlite execute log-find <query>` | 在打开的 SQL 日志中搜索。 |

与浏览区不同，标签页、补全行、结果行和结果列都是 **0 起始**。光标与选中偏移以字节
计数。`text` 和 `type` 接受 `\n` 和 `\t`。所有执行命令都要求一个已打开的数据库；需要
当前 SQL 标签页的命令在没有标签页时会失败。未知的标签页、在没有选中结果的情况下复制，
或在已关闭的 SQL 日志中搜索，也都会失败。查询失败会显示在标签页的消息和诊断中。与其
他 SQLite 命令一样，执行会等待任务结束；顺序执行中的一行 `stop` 无法中断一行仍在
等待的 `run`。

| 命令 | 作用 |
| --- | --- |
| `execute`, `execute_line`, `stop` | 执行全部/选中的 SQL，执行当前行，或停止。 |
| `new_tab`, `open_file` | 创建一个标签页，或请求选择 SQL 文件。 |
| `save_file`, `save_file_as` | 保存 SQL，必要时请求一个路径。 |
| `close_tab`, `rename_tab`, `duplicate_tab` | 关闭标签页、请求重命名，或复制标签页。 |
| `next_tab`, `previous_tab` | 切换当前 SQL 标签页。 |
| `focus_editor`, `focus_results` | 移动焦点。 |
| `complete` | 打开补全。 |
| `zoom_in`, `zoom_out`, `zoom_reset` | 更改编辑器缩放。 |
| `copy_with_headers`, `copy_as_sql` | 复制选中的结果。 |
| `export_csv`, `export_json` | 打开结果导出。 |
| `save_as_view` | 请求输入一个视图名。 |
| `toggle_tiling` | 切换结果是否放在编辑器旁边。 |

检查 `block.execute.tabs[]` 以获取 SQL 文本、文件、修改状态、光标、消息、错误、结果
和诊断；`.current`、`.running`、`.zoom`、`.completion` 和 `.log` 描述该区域的其他
部分。`block.log` 报告日志是否打开。平铺是一个已保存的偏好设置，没有专用的状态
字段。

```text
ready
sqlite fixture sample
sqlite area execute
sqlite execute text SELECT a.title, ar.name AS artist, a.released\nFROM albums a\nJOIN artists ar ON ar.id = a.artist_id\nORDER BY a.released;
sqlite execute run
sqlite execute cell 0 0
sqlite execute tiling on
sqlite log on
shot sqlite-execute-tiled
sqlite execute log-find albums
shot sqlite-execute-log-find
```

## Pragma

| 命令 | 作用 |
| --- | --- |
| `sqlite pragmas set <name> <value>` | 在表单中编辑一个 pragma。 |
| `sqlite pragmas save` | 应用已编辑的 pragma 值。 |
| `sqlite pragmas reset` | 放弃表单中的编辑。 |
| `sqlite pragmas refresh` | 重新读取 pragma 值。 |

`set` 需要一个可写数据库，以及一个表单中提供的名称：`page_size`、`auto_vacuum`、
`max_page_count`、`temp_store`、`secure_delete`、`journal_mode`、`journal_size_limit`、
`wal_autocheckpoint`、`synchronous`、`locking_mode`、`fullfsync`、
`checkpoint_fullfsync`、`foreign_keys`、`recursive_triggers`、
`ignore_check_constraints`、`case_sensitive_like`、`automatic_index` 或
`user_version`。

选择值接受其存储值或显示的标签，不区分大小写：

- `auto_vacuum`: `0`/`None`、`1`/`Full`、`2`/`Incremental`。
- `journal_mode`: `Delete`、`Truncate`、`Persist`、`Memory`、`WAL`、`Off`。
- `locking_mode`: `Normal`、`Exclusive`。
- `page_size`: `512`、`1024`、`2048`、`4096`、`8192`、`16384`、`32768`、
  `65536`，或它们的标签（从 `512 bytes`、`1 KiB` 到 `64 KiB`）。
- `synchronous`: `0`/`Off`、`1`/`Normal`、`2`/`Full`、`3`/`Extra`。
- `temp_store`: `0`/`Default`、`1`/`File`、`2`/`Memory`。

复选框值只有在恰为 `1`、`on` 或 `true` 这几个词时才是开；其他任何内容都表示关。
数字形式的值会交给表单进行校验。`fullfsync` 和 `checkpoint_fullfsync` 影响的是
macOS 的同步行为。检查 `block.pragmas.values`、`.edits`、`.read`、`.reading` 和
`.error`。

## 单元格

| 命令 | 作用 |
| --- | --- |
| `sqlite cell load <table> <rowid> <column>` | 从 `main` 中的一个表加载单元格，并打开编辑单元格侧栏。 |
| `sqlite cell mode text\|rtl\|binary\|image\|json\|xml\|svg\|evaluation` | 更改编辑器模式。 |
| `sqlite cell type [<text>]` | 替换文本编辑器的内容。 |
| `sqlite cell hex-goto <offset>` | 移动十六进制光标；接受十进制和 `0x` 十六进制。 |
| `sqlite cell hex-type <digits>` | 向二进制编辑器键入十六进制数字。 |
| `sqlite cell apply` | 应用缓冲的值。 |
| `sqlite cell null` | 将缓冲区设为 NULL。 |
| `sqlite cell discard` | 放弃缓冲的编辑。 |
| `sqlite cell import <path>` | 将文件内容导入缓冲区。 |
| `sqlite cell import-ref <path>` | 导入一个文件引用。 |
| `sqlite cell export <path>` | 导出单元格内容。 |
| `sqlite cell export-dump <path>` | 导出十六进制/ASCII 转储。 |
| `sqlite cell external` | 写出一个临时文件，在其默认应用中打开它，并监视更改。 |
| `sqlite cell external-apply` | 读回外部文件，应用它并删除该文件。 |
| `sqlite cell external-cancel` | 停止监视并删除临时文件。 |
| `sqlite cell open-default` | 在其默认应用中打开该值的 URL 或已有文件。 |
| `sqlite cell copy-hex` | 复制一个十六进制/ASCII 表示。 |
| `sqlite cell auto-switch on\|off` | 设置自动模式选择。 |
| `sqlite cell wrap on\|off` | 设置编辑器自动换行。 |
| `sqlite cell format on\|off` | 设置结构化文本格式化。 |
| `sqlite cell sort-keys on\|off` | 设置 JSON 键排序。 |
| `sqlite cell overwrite on\|off` | 设置二进制覆盖模式。 |

除 `load` 外，每个命令都需要一个已加载的单元格。rowid 是实际的带符号数据库 rowid，
而不是显示的浏览行号。`type` 需要可编辑的文本模式；`hex-type` 需要可编辑的二进制
模式。应用时可能就无效的结构化文本或待处理的编辑进行询问；请用 `dialog button <n>`
应答随之出现的系统对话框。外部文件更改按应用时间每秒检查一次；`external` 不会等待
另一个应用完成编辑。当没有监视任何文件时，外部的应用/取消操作不会有任何效果。

检查 `block.cell.cell` 以获取来源、表、行、列、键和值类别；`.mode`、`.read_only`、
`.why`、`.modified`、`.null`、`.text`、`.invalid`、`.diagnostics`、`.hex`、
`.overwrite`、`.evaluating`、`.external` 和 `.asking` 描述编辑器。状态文本限制为
4000 个字符。四个编辑器偏好设置没有专用的状态字段。

## 绘图

| 命令 | 作用 |
| --- | --- |
| `sqlite plot x <column>` | 设置 X 列；`Row #` 使用行号。 |
| `sqlite plot y1\|y2 <column>` | 在左轴或右轴上切换一列。 |
| `sqlite plot color y1\|y2 <hex> <column>` | 设置一个系列的颜色。 |
| `sqlite plot line <style>` | 设置线型。 |
| `sqlite plot point <shape>` | 设置点形状。 |
| `sqlite plot legend on\|off` | 设置图例可见性。 |
| `sqlite plot stacked on\|off` | 设置堆叠柱状。 |
| `sqlite plot fixed on\|off` | 设置固定数字格式。 |
| `sqlite plot log-x on\|off` | 设置 X 轴对数缩放。 |
| `sqlite plot log-y on\|off` | 设置 Y 轴对数缩放。 |
| `sqlite plot load-all` | 为绘图加载所有源行。 |
| `sqlite plot hover <row>` | 显示某个源行的第一个有限点的读数。 |
| `sqlite plot pick <row>` | 在网格中选中该点的源行。 |
| `sqlite plot zoom <percent>` | 缩放当前范围；低于 100 为放大。 |
| `sqlite plot reset` | 重置绘图缩放。 |
| `sqlite plot save <path>` | 写出一个图像文件，按扩展名选择格式。 |
| `sqlite plot copy` | 复制绘图图像。 |

在选择一个浏览表或执行结果之后，用 `sqlite sheet plot` 打开绘图。列名必须存在于
绘图中。`hover` 和 `pick` 的源行号是 **0 起始**的；没有已绘制有限点的行会失败。
`zoom` 需要一个正整数百分比。无效的颜色、样式和形状在解析阶段就会失败。

样式（不区分大小写）：`None`、`Line`、`StepLeft`、`StepRight`、`StepCenter`、
`Impulse`。形状（不区分大小写）：`None`、`Cross`、`Plus`、`Circle`、`Disc`、
`Square`、`Diamond`、`Star`、`Triangle`、`TriangleInverted`、`CrossSquare`、
`PlusSquare`、`CrossCircle`、`PlusCircle`、`Peace`。`Dot` 不是脚本中可选择的形状。
默认样式为线型加 Disc 标记，除非偏好设置另有指定。保存支持 PNG、BMP、JPG/JPEG、
SVG 和 PDF；未知或缺失的扩展名会追加 `.png`。

检查 `block.plot.source`、`.columns`、`.x`、`.y1`、`.y2`、`.options`、`.rows`、
`.loaded`、`.total`、`.bars`、`.sorted`、`.x_type`、`.drawn`、`.x_ticks`、
`.zoomed`、`.selected`、`.line`、`.point` 和 `.hover`。

## 对话框

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs create-table` | 打开创建表。 |
| `sqlite dialogs edit-table <name>` | 打开编辑表。 |
| `sqlite dialogs create-index [<table>]` | 打开创建索引，可选地针对某个表。 |
| `sqlite dialogs edit-index <name>` | 打开编辑索引。 |
| `sqlite dialogs add-record <table>` | 打开添加记录。 |
| `sqlite dialogs import-csv <path>...` | 为一个或多个文件打开 CSV 导入。 |
| `sqlite dialogs import-csv-text <text>` | 为剪贴板式文本打开 CSV 导入。 |
| `sqlite dialogs import-sql <path> [new <database-path>]` | 将一个 SQL 文件导入本数据库或一个新数据库。 |
| `sqlite dialogs export-csv [<table>...]` | 打开 CSV 导出。 |
| `sqlite dialogs export-json [<table>...]` | 打开 JSON 导出。 |
| `sqlite dialogs export-query csv\|json <sql>` | 为一个 SQL 查询打开导出。 |
| `sqlite dialogs export-sql [<table>...]` | 打开 SQL 导出。 |
| `sqlite dialogs accept [<path>]` | 按下已打开对话框的主操作；导出时使用提供的目标路径，而不是询问。 |
| `sqlite dialogs cancel` | 关闭已打开的对话框。 |

`sqlite dialogs` 之后的其他单词都会转发给当前打开的对话框。下面的表都使用同一个
前缀；它们不是嵌套在 `edit-table`、`import-csv` 等之下。错误对话框中的命令、缺少
的对象、超出范围的行号和缺少的对话框都会失败。对话框行号是 1 起始的，且必须存在。
该区域的布尔参数接受 `on|yes|true` 或 `off|no|false`。

包含空格的路径、名称、CSV 文本和 SQL 都需要加引号；打开类命令把它们各自作为一个
参数。省略导出表列表会打开选择器，而不是要求脚本中提供列表。Accept 可能因校验错误
或数据库错误而让对话框保持打开；导入时可能就已存在的表进行询问。发送应答之前请先
检查对话框。

### 创建和编辑表

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs name [<name>]` | 设置表名。 |
| `sqlite dialogs schema <name>` | 选择一个可用的模式。 |
| `sqlite dialogs without-rowid on\|off` | 设置 WITHOUT ROWID。 |
| `sqlite dialogs strict on\|off` | 设置 STRICT 模式。 |
| `sqlite dialogs conflict none\|rollback\|abort\|fail\|ignore\|replace` | 设置主键冲突动作。 |
| `sqlite dialogs tab fields\|constraints` | 显示字段或表约束。 |
| `sqlite dialogs add-field` | 添加一个字段。 |
| `sqlite dialogs remove-field <n>` | 移除一个字段。 |
| `sqlite dialogs move-field <n> up\|down\|top\|bottom` | 重新排列一个字段。 |
| `sqlite dialogs select <n>` | 选中一个字段行。 |
| `sqlite dialogs field <n> name\|type\|default\|check\|collation [<text>]` | 编辑一个字段属性。 |
| `sqlite dialogs field <n> nn\|pk\|ai\|unique on\|off` | 设置非空、主键、自增或唯一。 |
| `sqlite dialogs field <n> fk [none\|<table> [<column> [<clauses>...]]]` | 清除或设置一个行内外键目标。 |
| `sqlite dialogs add-pk` | 添加一个主键约束。 |
| `sqlite dialogs add-unique` | 添加一个唯一约束。 |
| `sqlite dialogs add-fk` | 添加一个外键约束。 |
| `sqlite dialogs add-check` | 添加一个 CHECK 约束。 |
| `sqlite dialogs key <n> columns <column>[,<column>...]` | 设置一个键的列。 |
| `sqlite dialogs key <n> kind pk\|unique` | 更改一个键的类型；除 `pk` 外的任何词都选择 unique。 |
| `sqlite dialogs key\|fk\|check <n> name [<text>]` | 为一个约束命名。 |
| `sqlite dialogs fk <n> columns <column>[,<column>...]` | 设置外键源列。 |
| `sqlite dialogs fk <n> references [none\|<table> [<column> [<clauses>...]]]` | 清除或设置外键目标。 |
| `sqlite dialogs check <n> expr [<expression>]` | 设置一个 CHECK 表达式。 |
| `sqlite dialogs remove-key\|remove-fk\|remove-check <n>` | 移除该类型的一个约束。 |
| `sqlite dialogs popover key\|fk-columns\|fk\|field-fk <n>` | 在已显示的一行上打开列或外键选择器。 |
| `sqlite dialogs columns <column>[,<column>...]` | 在已打开的列选择器中应用列。 |

键、外键和 CHECK 的约束编号是各自独立的。空的列列表参数会清空该列表。省略外键目标
即清除它。在目标列之后可以使用 `ON DELETE CASCADE` 之类的子句。选择器行必须在当前
标签页上已显示。只有 `constraints` 选择约束标签页；其他单词都选择字段。重复字段、
无效的主键安排以及对被引用列的禁止更改可能立即失败；无效的表定义也会在 accept 时
被报告。

### 创建和编辑索引

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs name [<name>]` | 设置索引名。 |
| `sqlite dialogs table [<name>]` | 选择一个提供的表。 |
| `sqlite dialogs unique on\|off` | 设置唯一性。 |
| `sqlite dialogs where [<expression>]` | 设置或清除部分索引条件。 |
| `sqlite dialogs add <column>` | 添加一个可用的表列。 |
| `sqlite dialogs add-expr [<expression>]` | 添加一个表达式行。 |
| `sqlite dialogs remove <n>` | 移除一个索引行。 |
| `sqlite dialogs order <n> asc\|desc\|none` | 设置或清除一行的排序顺序；空字符串同样清除它。 |
| `sqlite dialogs expr <n> [<expression>]` | 编辑一个表达式行。 |
| `sqlite dialogs up\|down <n>` | 重新排列一行。 |

表和列的匹配接受不区分大小写的名称。`expr` 对普通列行会失败。Accept 需要有效的
名称、表和索引内容。

### 添加记录

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs value <n> [<text>]` | 设置一列的值；空文本恢复其默认值。 |
| `sqlite dialogs null <n>` | 将一列设为 NULL。 |
| `sqlite dialogs empty <n>` | 设置一个显式的空字符串。 |
| `sqlite dialogs default <n>` | 恢复一列的默认值。 |
| `sqlite dialogs restore` | 恢复全部默认值。 |

生成列不能被赋值。约束失败会让对话框保持打开，以便修正其值并再次 accept。

### CSV 导入

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs header\|trim\|separate\|no-types\|local\|fail-missing\|ignore-defaults\|sanitize on\|off` | 设置对应的导入选项。 |
| `sqlite dialogs advanced on\|off` | 显示或隐藏高级选项。 |
| `sqlite dialogs separator comma\|semicolon\|tab\|pipe\|<character>` | 设置字段分隔符。 |
| `sqlite dialogs separator other <character>` | 使用自定义分隔符。 |
| `sqlite dialogs separator code <n>` | 使用字符编码；0 表示无分隔符。 |
| `sqlite dialogs quote double\|single\|none\|<character>` | 设置引号字符。 |
| `sqlite dialogs quote other <character>` | 使用自定义引号字符。 |
| `sqlite dialogs quote code <n>` | 使用字符编码；0 表示无。 |
| `sqlite dialogs encoding <name>` | 选择 UTF-8、UTF-16、ISO-8859-1 或其他命名编码。 |
| `sqlite dialogs conflict abort\|ignore\|replace` | 设置冲突记录的处理方式。 |
| `sqlite dialogs table <name>` | 设置目标名称，或在分表模式下设置当前文件的名称。 |
| `sqlite dialogs file <n>` | 选择一个文件用于预览。 |
| `sqlite dialogs file <n> table <name>` | 设置某一个文件的目标表。 |
| `sqlite dialogs file <n> on\|off` | 包含或排除一个文件。 |
| `sqlite dialogs all on\|off` | 包含或排除每一个文件。 |
| `sqlite dialogs match-similar` | 选中结构相似的文件。 |
| `sqlite dialogs answer yes\|no\|all\|cancel` | 回答当前的已存在表提问。 |

字面分隔符和引号必须是一个字符。字符编码是无符号十进制数。自定义的 `other` 值可以
为空，表示无。错误的编码名称会体现在预览中。`answer` 在没有待处理提问时会失败；
`all` 对其余所有提问都回答是。

### CSV 和 JSON 导出

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs select <name> on\|off` | 包含或排除一个列出的表。 |
| `sqlite dialogs all`, `sqlite dialogs none` | 选中所有表，或不选任何表。 |
| `sqlite dialogs header on\|off` | 设置 CSV 列头。 |
| `sqlite dialogs separator ,\|;\|tab` | 设置 CSV 分隔符。 |
| `sqlite dialogs separator "\|"` | 使用字面竖线作为 CSV 分隔符。 |
| `sqlite dialogs separator other [<character>]` | 设置自定义 CSV 分隔符。 |
| `sqlite dialogs quote "\|'\|none` | 设置 CSV 引号字符；字面双引号要作为脚本字符串加引号。 |
| `sqlite dialogs quote other [<character>]` | 设置自定义 CSV 引号。 |
| `sqlite dialogs newline crlf\|lf` | 设置 CSV 换行符。 |
| `sqlite dialogs newline other [<text>]` | 设置自定义 CSV 换行符。 |
| `sqlite dialogs pretty on\|off` | 设置 JSON 美化输出。 |

CSV 控件在 JSON 导出中会失败，`pretty` 在 CSV 中会失败。查询导出没有表选择器，
因此 `select`、`all` 和 `none` 在那里会失败。

### SQL 导出

| 命令 | 作用 |
| --- | --- |
| `sqlite dialogs select <name> on\|off` | 包含或排除一个列出的表。 |
| `sqlite dialogs all`, `sqlite dialogs none` | 选中所有表，或不选任何表。 |
| `sqlite dialogs what everything\|schema\|data` | 选择转储的内容。 |
| `sqlite dialogs column-names on\|off` | 在 INSERT 语句中包含列名。 |
| `sqlite dialogs multi-row on\|off` | 将记录合并进多行 INSERT 语句。 |
| `sqlite dialogs keep-original on\|off` | 保留原始 CREATE SQL。 |
| `sqlite dialogs keep-schema on\|off` | 保留原始模式名。 |

`block.dialogs.open` 标识对话框；`.dialog` 包含其字段、选项、预览、选中内容和校验
状态。`.job` 报告进度，`.popover` 描述一个已打开的选择器。对于导入，请在发送应答
之前检查对话框的提问和剩余文件。

## 工具

| 命令 | 作用 |
| --- | --- |
| `sqlite tools compact` | 打开压缩对话框。 |
| `sqlite tools integrity` | 运行完整完整性检查。 |
| `sqlite tools quick-check` | 运行快速完整性检查。 |
| `sqlite tools fk-check` | 检查外键。 |
| `sqlite tools optimize` | 运行 SQLite 优化。 |
| `sqlite tools row-counts` | 在一个新执行标签页中运行表和视图行数的查询。 |
| `sqlite tools save-project` | 保存项目，必要时请求一个路径。 |
| `sqlite tools save-all` | 保存数据库和项目。 |
| `sqlite tools close-project` | 关闭关联的项目。 |
| `sqlite tools detach-menu` | 分离唯一已附加的数据库；当存在多个时打开一个菜单。 |
| `sqlite tools save-project-as-dialog` | 请求一个新的项目目标路径。 |
| `sqlite tools save-database-as-dialog` | 请求一个数据库副本目标路径。 |
| `sqlite tools pick <schema> on\|off` | 在压缩中设置一个模式复选框。 |
| `sqlite tools alias <name>` | 设置附加对话框的别名。 |
| `sqlite tools ok` | 运行已打开的压缩或附加对话框。 |
| `sqlite tools cancel` | 关闭工具对话框。 |
| `sqlite tools load-extension <path>` | 加载一个 SQLite 扩展。 |
| `sqlite tools attach <path>` | 为该数据库文件打开附加；`:memory:` 附加一个内存数据库。 |
| `sqlite tools detach <name>` | 分离一个数据库别名。 |
| `sqlite tools open-project <path>` | 打开一个项目文件。 |
| `sqlite tools save-project-as <path>` | 将项目保存到一个路径，必要时补充项目扩展名。 |
| `sqlite tools save-database-as <path>` | 将数据库复制到一个新文件。 |
| `sqlite tools drop select\|insert\|names` | 选择分离模式对象时生成的文本。 |
| `sqlite tools drop qualified\|quoted` | 在生成的 drop 文本中切换模式限定或带引号的名称。 |

压缩需要一个可写数据库。检查、优化和行数统计需要一个已打开的数据库。项目保存需要
一个已打开且由文件支持的数据库；关闭项目需要一个已关联的项目文件。存在未写入更改
时，另存数据库不可用。不可用的操作会以 `can't run now` 失败。`pick`、`alias` 和
`ok` 在缺少对应对话框时会失败。工具的 `pick` 只接受 `on` 或 `off`，与数据库对话框
的布尔别名不同。没有工具对话框时，`cancel` 是无害的。

检查 `block.structure.tools.tasks`、`.compact` 和 `.attach` 以获取工作与对话框；
`.compact` 列出压缩所提供的所有模式，而不仅是已勾选的那些。`block.project`、
`.path`、`.dirty` 和 `.structure.objects` 反映项目、文件和附加操作。检查、优化和
`row-counts` 会打开执行标签页；请检查 `block.execute.tabs[].results` 获取其输出。
Drop 文本偏好设置没有专用的状态字段。

## 另请参阅

- [脚本](/notes/tern/scripts/)：运行、计时、fixture 与共享语法。
- [宿主命令](/notes/tern/scripts/harness/)：确认对话框、输入与捕获。
- [控制命令](/notes/tern/scripts/control/)：检查状态、树与布局。
- [文件窗格](/notes/tern/scripts/files/)：从列表中打开数据库文件。
- [调试](/notes/tern/guides/debugging/)：用脚本驱动一个窗口。
