---
title: "Browser Eval 预置模块"
pubDate: 2026-12-23
lang: 'zh'
translationOf: 'omp/tools/browser'
published: true
---

Eval 的 `browser` 门面可以打开、复用、脚本化操作和关闭具名的 Chromium、Electron、CDP、relay、Tern 或 cmux 标签页。静态 URL 请使用 [`read`](/notes/omp/tools/read/)；需要认证状态、执行 JavaScript 或交互时使用 `browser`。

## 源码

- 宿主门面：`packages/coding-agent/src/tools/browser.ts`
- JavaScript/Python 门面：`packages/coding-agent/src/tools/browser/prelude.{js,py}`
- 面向模型的提示词：`packages/coding-agent/src/prompts/tools/browser.md`
- 面向模型的核心部分，在首次使用后作为隐藏消息发送：`packages/coding-agent/src/prompts/tools/browser-core.md`
- 标签页生命周期：`packages/coding-agent/src/tools/browser/tab-supervisor.ts`
- 浏览器 worker 与内部标签页 API：`packages/coding-agent/src/tools/browser/tab-worker.ts`
- 浏览器注册表与启动模式：`packages/coding-agent/src/tools/browser/{registry,launch,attach}.ts`
- Relay：`packages/coding-agent/src/tools/browser/relay/`
- Cmux 后端：`packages/coding-agent/src/tools/browser/cmux/`
- Tern 后端：`packages/coding-agent/src/tools/browser/tern/`
- WebKit 后端（宿主进程、发现）：`packages/coding-agent/src/tools/browser/webkit/`
- 公共辅助类型与选项：`packages/coding-agent/src/tools/browser/tab-worker.ts` 中的 `TabApi` 接口
- 浏览器设置：`packages/coding-agent/src/tools/browser/settings.ts`

预置模块仅在 Eval 和 `browser.enabled` 均启用时存在（`browser.enabled` 默认为 `true`）。它不是 AgentTool。将其关闭后，提及 `@browser`（或在 `@int:` 下选择 **Browser**）会插入 `help://eval/browser`；发送该提示会为会话开启浏览器，而不会写入配置。
所有浏览器宿主操作都会请求 exec 级审批，包括检查类辅助方法。

对话首次调用浏览器预置模块后，会话会在下一个投递点发送一段简短的浏览器指南核心内容，形式是一条隐藏的类型化消息：在工具批次之后，或与后台任务的结果一同发送。`firstCallDocumentation` 属性提供核心内容；Eval 描述保留其单行的浏览器条目，完整指南仍可在 `help://eval/browser` 阅读。核心内容提到的每个辅助方法、选项和参数都必须同时出现在完整指南中（`packages/coding-agent/test/tools/browser-prelude-documentation.test.ts`）。

只有类型化的指南消息才算投递。压缩、回退或 shake 导致指南被丢弃或缩短时，会在下一个投递点再次发送；保留完整指南的恢复会话不会重复发送。新对话开始时没有待投递的指南，直到它调用预置模块。

指南永远不会进入 Eval stdout、输出 sink、产物溢出或 Spotlight 整形。页面和脚本文本无法通过模仿指南来声称已投递或绕过输出限制。

Advisor 缺少这个隐藏消息通道，因此首次使用前会继续阅读完整主题。约束首次浏览器动作的安全规则，包括 Linux X11 聚焦、借用会话导航和页面完整性规则，留在调用前的指引中，而不是延迟发送的指南里。

没有 `read` 的会话已经内联完整文档，不会收到单独的首次调用指南。

## JavaScript API

```js
const tab = await browser.open({
	name: "main",
	url: "https://example.com",
	wait_until: "load",
});

const observation = await tab.observe();
await tab.id(observation.elements[0].id).click();
const title = await tab.title();

const length = await tab.run(async ({ tab }, suffix) => ((await tab.title()) + suffix).length, {
	args: ["!"],
	timeout: 30,
});

await tab.close();
```

- `browser.open(options?) -> Promise<BrowserTab>` 打开或复用指定名称的标签页并返回其句柄。它的文本是一行内容，写明标签页及其浏览器、实际落到的页面（当它与请求的 `url` 不同，或未提供 `url` 时）以及页面标题，后接任何通知。
- `browser.tab(name = "main") -> BrowserTab` 为该名称创建一个代理；它不会打开标签页，也不会检查该标签页是否存在。
- `browser.tabs() -> Promise<ManagedTabInfo[]>` 列出活跃的受管标签页，包含 `name`、`url`、`title`、`targetId`、`kind` 和 `persist`。
- `browser.close({ name?, all?, kill?, timeout? }) -> Promise<void>` 释放一个或所有受管标签页。
- `tab.close({ kill?, timeout? }) -> Promise<void>` 释放该句柄对应的标签页。

`close` 和 `run` 对 `timeout` 的解析方式与 `open` 相同：以秒为单位，默认 30，受正的 `tools.maxTimeout` 限制，然后钳制到 1–300。没有 `timeout` 的 `run` 以及每次直接辅助方法调用（`tab.evaluate(…)`、`tab.click(…)` 等）默认改用 Eval 单元的 `timeout`（当它更长时；`timeout: 0` 的单元为 300）：浏览器调用运行期间，单元自身的计时器会暂停。`waitFor*` 辅助方法的 `timeout` 以毫秒为单位，且不能超过外层调用的 `timeout`。

在 Chromium 标签页上，超时的调用会失败，且 omp 会在最多 5 秒内尝试将标签页重新附加到新的 worker 而不重新加载其页面，这会重置标签页打开后设置的状态（路由、模拟、init 脚本、元素 id、run 全局变量）。未在截止时间或取消后 750 ms 内停止的 worker 会连同其标签页一起被释放。取消在恢复期间保持有效，并且也会停止停滞的替换 worker。

### 打开选项

| 选项                  | 约定                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                | 受管标签页名称；默认 `"main"`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `url`                 | 将打开或复用的标签页导航到此 URL。在基于 Chromium 的标签页上，超过 `timeout` 的导航会抛出命名了该标签页的错误，并让它停留在已加载的内容上；可通过 `browser.tab(name)` 访问它。彻底失败的导航（连接被拒绝、域名被阻止、证书错误）或被取消的 open 会关闭由该 open 创建的标签页；复用的标签页则保持打开。                                                                                                                                                                                                                                                                                                                                                                                                          |
| `app`                 | 单个字符串：`"relay"`、`"tern"`、`"webkit"`、`"chromium"`、`"own"`、`"auto"`、CDP 端点 URL 或可执行文件路径；后端选择在下方说明。`argv` 为可执行文件路径提供额外的 CLI 参数。`target` 通过精确的目标 id 或大小写不敏感的 URL/标题子字符串选择附加的页面。                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `viewport`            | `{ width, height, scale? }`；`scale` 会成为设备缩放因子。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `wait_until`          | `"load"`、`"domcontentloaded"`、`"networkidle0"` 或 `"networkidle2"`。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `dialogs`             | `"accept"` 或 `"dismiss"` 自动策略。未设置时，alert 和 beforeunload 提示会被接受；confirm 和 prompt 保持挂起。在 Chromium 和 WebKit 标签页上，挂起的对话框会停止页面脚本，因此需要它的调用（读取、操作、`evaluate`、等待页面内容、截图）会立即失败并说明该对话框，直到 `handleDialog` 作出应答；触发对话框的点击或按键会直接返回。                                                                                                                                                                                                                                                                                                                                                                                                          |
| `allowed_domains`     | 精确主机名或 `*.example.com` 模式（包含裸域名）。网络管理器会中止对其它主机的被拦截 HTTP(S)/WS(S) 请求；空列表则请求不受限制。这不是沙箱，原生 webview 的覆盖范围差异见下文。                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `init_scripts`        | 文档启动时的 JavaScript 源码，或相对于 cwd 的源码文件路径。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `downloads`           | 此标签页下载所用的绝对路径或相对于 cwd 的目录；默认每个标签页使用一个临时文件夹。受管或派生启动的 Chromium 中的标签页在使用同一个浏览器时各自保留独立文件夹，其 iframe 发起的下载也包含在内；在那里，没有标签页跟踪的下载会保留 Chromium 的 GUID 文件名。已连接的浏览器还会接收用户自己的下载，因此它们共用一个浏览器级文件夹（最后设置的标签页生效）并使用真实文件名。relay 无法选择 Chrome 的文件夹，因此 relay 标签页拒绝 `downloads`；它从打开那一刻起跟踪下载，并在 Chrome 实际保存的位置报告每个下载。 |
| `user_agent`          | 按标签页覆盖 user-agent。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `insecure`            | 忽略该标签页的无效 HTTPS 证书。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `headed`              | 为此 open 覆盖 `browser.headless`。它不会在 Tern 和 Chromium 之间做选择：在 Tern 窗格内，使用 `app: "own"` 退出 Tern。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `persist`             | 默认 `false`；退出回 settle 冻结和空闲关闭管理。对于 omp 通过 relay 打开的标签页，还会在会话结束后让它在用户的 Chrome 中保持打开。拥有该标签页的会话显式复用它时可以改变此值。                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `timeout`             | 秒；默认 30，受正的 `tools.maxTimeout` 限制，然后钳制到 1–300。首次使用时的 Chromium 安装不计入 open 的截止时间。超时的 open 会指出它卡在哪个步骤：启动或连接浏览器、关闭标签页以重新打开它，或打开标签页。                                                                                                                                                                                                                                                                                                                                                                                                             |

如果 Chrome 在某次 open 的导航期间与 relay 断开，而 omp 重新附加到同一页面，该 open 会返回那个标签页并附带一条恢复通知，而不是关闭它。重复导航前请检查它当前的页面；重新附加不会重新加载页面，也不会重试可能已经生效的输入。
如果重新附加在导航开始前就用尽预算，则该 open 仍然失败，但会通过 `browser.tab(name)` 让恢复的标签页保持可用。

使用 init 脚本、下载目录、user-agent 覆盖或 `insecure: true` 重新打开时会回收现有标签页，以便这些 worker 初始化选项生效。

### 直接标签页辅助方法

直接辅助方法会穿过宿主桥接并返回真正的结构化值。完整的选项类型见 `browser/tab-worker.ts` 中的 `TabApi` 接口。

- 导航：`url`、`title`、`goto`、`back`、`forward`、`reload`、`pushState`（不加载文档的 SPA 导航）。
- 检查：`observe({ includeAll?, viewportOnly?, selector?, compact? })`、`ariaSnapshot(selector?, { depth?, boxes?, interactive?, compact?, urls?, diff? })`、`a11y`、`screenshot`、`diffScreenshot`、`pdf`、`extract(format?, { format?, selector?, outline?, filter? })`（`format` 为 `"markdown"`（默认）或 `"text"`；位置参数 `format` 优先于选项里的 `format`，只传选项对象 `extract({ format?, selector?, outline?, filter? })` 也可以）、`text`、`html`、`value`、`attr`、`count`、`box`、`styles`、`isVisible`、`isEnabled`、`isChecked`。
- 交互：`click`、`dblclick`、`hover`、`focus`、`check`、`uncheck`、`type`、`fill`、`press`、`keyDown`、`keyUp`、`mouseMove`、`mouseDown`、`mouseUp`、`clickAt`、`wheel`、`scroll`、`drag`、`highlight`、`scrollIntoView`、`select`、`uploadFile`。在标签页或 frame 上，`click(selector, { button?, count? })` 会按下另一个鼠标按钮或点击多次，类似下文的 `BrowserElement.click`。`clickAt(x, y, { button?, count?, css? })`、`mouseMove(x, y, { steps?, css? })` 和 `drag` 的 `{ x, y, css? }` 坐标按照从标签页最新视口截图读到的位置取值：视口 CSS 像素，除非该截图被缩放过（见下文关于捕获文本的说明）。
- 等待：`waitFor(selector, { timeout? })`、`waitForSelector(selector, { timeout?, state?: "attached" | "detached" | "visible" | "hidden", visible?: boolean, hidden?: boolean })`、`waitForUrl(stringOrRegExp, { timeout? })`（URL 包含的字符串或匹配该 URL 的 RegExp；其它任何值，包括谓词函数，都会抛出）、`waitForText(text, { timeout?, selector?, exact? })`。在基于 Chromium 的标签页及其 frame 上，未知的 waitForSelector 选项或取值会立即失败；相互冲突的 state 与 visible/hidden 选项，或将 visible 和 hidden 同时设为 true，都会被拒绝。Tern 和 cmux 还不读取 `state`，并会忽略它们不认识的选项：Tern 支持 `visible`/`hidden`，cmux 只支持 `timeout`。
- Frame：`frames()` 列出 frame 树；`frame(selectorOrNameOrUrl)` 返回一个作用域代理，带有 `click`、`fill`、`type`、`press`、`text`、`html`、`value`、`attr`、`count`、`isVisible`、`ariaSnapshot`、`evaluate`、`waitFor`、`waitForSelector` 和 `screenshot`。
- 对话框：`dialog`、`handleDialog`、`setDialogs`。
- 原生窗口（macOS、可见的受管浏览器、派生启动的 Chromium 浏览器和环回 relay）：当某次调用在其标签页上方触发了一个任何页面调用都无法触达的窗口（`<select>` 菜单或颜色/日期选择器、打印、保存、登录、通行密钥或权限面板或气泡）时，其结果会用该窗口的 id 说明这一点：当 computer 工具列出它时为 `computer.window(id)`，否则指向 `computer.screenshot()`。只有标签页自己的浏览器在标签页窗口上方绘制的新窗口才计入，且只有在该浏览器的标签页列表显示该标签页位于该窗口前方时才计入；页面本身无法说明这一点，因为 omp 对它驱动的标签页模拟焦点。relay 的列表标出扩展的活动标签页。Chrome 的 `/json/list` 按每个标签页最后显示的时间排序，或按从未显示时的创建时间排序，因此该标签页必须在其窗口中排在第一位，并且除非它是该窗口中唯一的标签页，否则必须已知曾显示过：在前台打开（受管浏览器打开每个标签页都是如此）；其页面报告的某个浏览器窗口位于屏幕原点之外的某个位置（页面只有在显示时才能得知这一点）；或被观察到超过其窗口中的某个标签页。当该列表无法读取，或一个在标签页窗口后台打开的标签页排在第一时，不会点名任何窗口。派生启动的 Chromium 会在后台打开其标签页，因此只有当用户显示它之后才会点名其窗口；或者对于位于屏幕原点的窗口，当某次调用看到该窗口的另一个标签页在前方、而稍后的调用又看到该 agent 的标签页时，才会点名。几何信息在隔离世界中读取，浏览器的 pid（relay 未知）会将窗口匹配限制在该进程内。已连接（`app.cdp_url`）的浏览器、派生启动的非 Chromium 浏览器应用和远程 relay 被排除。匹配浏览器页面目标（例如 OAuth 弹窗）的普通窗口不是原生对话框；当页面 frame 无法读取时，普通窗口候选会被抑制。存在歧义的重叠、macOS 自有的提示（Touch ID、钥匙串）以及页面自身的 JavaScript 对话框不会被点名。在调用返回后 2 秒内出现的窗口会由下一次调用点名。失败的调用也会带上同样的行；当没有任何窗口出现时，调用不会额外添加内容。
- 模拟：`emulate`、`devices`。
- 剪贴板：`clipboardRead`、`clipboardWrite`、`clipboardCopy`、`clipboardPaste`。
- 存储：`cookies`、`setCookies`、`clearCookies`、`storage`、`setStorage`、`clearStorage`、`saveState`、`loadState`。
- 初始化/下载：`addInitScript`、`removeInitScript`、`initScripts`、`waitForDownload`、`downloads`。`waitForDownload` 会占用标签页直到下载完成，因此等待期间对该标签页的另一次调用会因繁忙而失败；而且在未带 `downloads` 打开的标签页上，首次等待之前开始的下载不会被跟踪。请把等待和触发下载的步骤放在同一个 run 中：`tab.run("const download = tab.waitForDownload(); await tab.click('#export'); return await download;")`。已完成的下载如果其文件不在 omp 所在机器上（例如通过 `app.cdp_url` 访问、运行在另一台机器上的浏览器），等待会失败并给出它查找的路径，该下载也不会出现在 `downloads()` 中。
- 诊断：`console`、`errors`、`clearConsole`、`traceStart`、`traceStop`、`profileStart`、`profileStop`、`metrics`。
- `console({ level?, since?, limit?, clear? })` 和 `errors({ since?, limit?, clear? })` 返回 `{ entries, nextSeq, dropped }`：`entries` 按捕获顺序排列，`nextSeq` 可作为 `since` 传给后续调用以获取之后的条目，`dropped` 统计有界缓冲区淘汰的条目数。本地和开发页面（`file:`、`data:`、`about:`、`blob:`、`localhost` 和 `*.localhost`、`*.local`、环回地址和私有 IP 地址）从加载起就记录控制台消息和未捕获异常。公开站点只有在标签页首次调用 `console()` 或 `errors()` 之后才开始记录，因为浏览器的控制台记录对页面脚本可见，并会将该标签页标记为自动化；从那以后结果会带有 `captureStartedAt`（记录开始时的 Unix 毫秒时间），此前的内容不会被记录。失败的请求在每个页面上从头开始记录。直接从 JavaScript 单元调用时，对结果使用数组方法、`length` 或迭代会抛出 `TypeError`，提示改为读取 `.entries`。
- 录制：`recordStart`、`recordStop`、`recordRestart`、`recording`。
- Web Vitals/React：`vitals`、`reactEnable`、`reactTree`、`reactInspect`、`reactRenders`、`reactSuspense`；在其它 `react*` 辅助方法之前调用 `reactEnable`（它会安装 hook 并重新加载）。
- 网络：`route`、`unroute`、`routes`、`requests`、`request`、`clearRequests`、`harStart`、`harStop`、`allowedDomains`。在所有后端上，`requests` 和 `request` 都会把凭据头的值（`Authorization`、`Cookie`、`Set-Cookie`、`Proxy-Authorization`）列为 `[redacted]`。
- 实验性页面工具：`webmcpList`、`webmcpInvoke`、`webmcpEvents`，仅在 Chromium 标签页上可用。它们通过 DevTools 的 `WebMCP` 域读取页面向 Chrome 原生 WebMCP 注册的工具，包括跨源 iframe；omp 不会为此注入页面脚本。首次调用前不会运行任何内容。当 Chrome 未向页面提供 WebMCP 时（Chrome 147 之前、不安全的上下文，或页面没有 WebMCP 试验许可且 Chrome 启动时未带 `--enable-features=WebMCP`），`webmcpList` 返回 `status: "unavailable"`，其 `reason` 说明启用需要什么，而 `webmcpInvoke` 会抛出该原因；调用需要 Chrome 149 或更新版本。页面提供的工具元数据和结果不可信；发现工具从不授权调用。
- 页面执行：`evaluate(fnOrSource, ...args)`。源码字符串是页面全局表达式，不是函数体；顶层 `return` 无效。需要时使用函数或自调用的 IIFE 字符串。

直接调用 `waitFor` 和 `waitForSelector` 会对解析出的句柄返回布尔值，但超时可能抛出。`tab.id(number)` 和 `tab.ref("e5")` 返回 `BrowserElement` 代理。它们支持 `click`、`dblclick`、`check`、`uncheck`、`highlight`、`type`、`fill`、`press`、`hover`、`focus`、`select`、`uploadFile`、`scrollIntoView`、`boundingBox`、`isVisible`、`isHidden`、`text`、`html`、`value`、`attr`、`styles`、`isEnabled`、`isChecked` 和 `evaluate`。`click({ button, count })` 会按下另一个鼠标按钮或点击多次；cmux 标签页只按一次左键，并拒绝其它按钮和次数（请使用 `dblclick()`）。传给 `BrowserElement.evaluate` 的字符串是一个函数表达式，会以该元素作为第一个参数调用。

在基于 Chromium 的标签页上，成功的 hidden/detached 等待在 `tab.run` 内可以返回 `null`，或通过直接辅助方法返回 `false`；超时会抛出。存在的不可见元素可以返回一个带有 `hidden` 的句柄，frame 等待在完成时返回 `true`。`role/` 选择器从不匹配隐藏元素，因此一旦匹配项变为隐藏，它的 `detached` 等待也会完成。

Chromium 的快照引用等待检查的是实时元素，而不只是引用是否仍在最后一次快照中：隐藏元素仍处于附加状态，而被移除的元素满足 hidden/detached。

选择器接受 CSS 以及 Puppeteer 的 `aria/…`、`text/…`、`xpath/…`、`pierce/…`，外加 `label/…`、`placeholder/…`、`testid/…`、`alt/…`、`title/…` 和 `role/<role>[name="…"]` 查询处理器。在角色名称过滤器中加入带前导空格的 ` exact` 可进行精确匹配；无论哪种方式，名称匹配都不区分大小写。在基于 Chromium 的标签页上，`role/` 会向 Chrome 的无障碍树查询每个元素的角色和名称，因此它接受 Chrome 自有的角色（如 `DescriptionList`），能把 Chrome 归类为布局表的表格用 `role/table` 找到，也能进入开放的 shadow root，并跳过隐藏和 `aria-hidden` 元素。在 Tern 上它使用该套件自身的规则，同样能进入开放的 shadow root（如下文所述，带有原生 DOM 读取的 Tern 会改为询问引擎的无障碍角色和名称），而且它对某个元素 `observe()` 报告的每个角色和名称都能再次选中该元素（在任一后端上，纯文本的 `StaticText` 条目都没有 `role/` 选择器）。仅 Playwright 支持的伪类（如 `:has-text()` 和 `:visible`）会被拒绝。对于 `<select>`，使用 `tab.select(selector, ...choices)` 或 `handle.select(...choices)`，而不是 `fill`：选项混用字符串（先按值精确匹配，再按标签匹配）、`{label: "full text"}`、`{value: "exact value"}` 或 `{index: 0}`；标签可以精确匹配，也可以按折叠空白并修剪后的完整选项文本匹配。

`observe()` 列出可交互元素，并分配由 `tab.id` 使用的数字 id；`includeAll: true` 会增加不可交互的无障碍节点，`viewportOnly: true` 只保留与视口相交的元素（在 cmux 上忽略）。在 JavaScript Eval 中，打印 `tab.observe()` 的结果，或把它留作单元的最后一个值，会在单独的行上显示每个元素（`[id] role states "name" value=…`），状态位于名称和值之前，因此输出的列宽上限会先截断文本；`.elements` 为代码保留数据。`ariaSnapshot()` 分配由 `tab.ref` 使用的 `[ref=eN]` id；`diff: true` 返回带修订信息的完整、未变或差异对象。导航和重新渲染会使句柄失效；请在同一 Eval 单元中重新 observe 并操作。

同样的打印形式也适用于 `tab.run(async ({ tab }) => tab.observe())` 返回的观察结果。如果观察结果在返回后被修改（字段被赋值、元素被添加、定义了 getter，或原型被原地编辑），则会改用普通的 `util.inspect` 输出打印，但仍会显示每个元素。

在基于 Chromium 的标签页上，当页面请求的导航正在途中（刚点击了链接或提交按钮，脚本设置了 `location`）时发出的页面读取、选择器操作、`evaluate` 或对页面内容的等待（`waitFor`、`waitForSelector`、`waitForText`、`waitForUrl`），会先等待新文档提交并完成解析，因此点击以及读取它加载的页面或在该页面上的下一步可以在同一个单元中完成。原始指针输入（`clickAt`、`wheel`、`mouse*`）和事件等待（`waitForNavigation`、`waitForResponse`、`waitForDownload`）会立即运行。从未开始加载的请求最多会让调用等待 5 秒。内置读取若在调用中途因导航丢失其文档，会在新文档上再运行一次；`evaluate` 绝不会运行你的代码两次。

在 Chromium 标签页上，输入辅助方法或导航之后的第一次 `observe()` 或 `ariaSnapshot()` 会等待自上次查看以来这些动作所启动的内容：主 frame 文档、从其中第一个请求开始发起的 fetch 和 XHR 请求，然后等待主文档和子 frame（包括跨源 frame）中 150 ms 内没有 DOM 变化。等待上限为 3 秒，或在调用自身预算更短时取其一半，之后按页面的当前状态读取。如果查看之前没有动作，则不会等待；动作之前已经打开的请求不会被等待；同时发出的查看共享一次等待，包括等待期间发出的动作。清除或溢出可读请求日志不会丢弃待处理的 settle 工作。`browser.open` 或 `goto` 之后的第一次查看会把页面加载启动的请求计入。

### `tab.run(fnOrCode, options?)`

run 接受序列化函数或 JavaScript 函数体字符串，外加 `{ args?, timeout? }`：

```js
const hrefs = await tab.run(async ({ page }) => {
	return await page.$$eval("a", links => links.map(link => link.href));
});

const title = await tab.run("return await tab.title();", { timeout: 10 });
```

函数会把 `{ tab, page, browser, wait, assert }` 作为第一个参数接收。额外的 `args` 紧随其后。既不是数组也不是 `null` 的 `args`，或代码字符串搭配非空 `args`，会在 run 开始前抛出；`null` 表示不传参数。普通数据、函数和 `RegExp` 值会被序列化；函数无法捕获 Eval 单元的闭包。代码字符串使用与全局名称相同的名称，并允许顶层 `await`。代码字符串返回其尾部表达式或顶层 `return`，与 Eval 单元的打印方式相同；以赋值或代码块结尾的字符串不返回任何内容。

内部的 `tab` 是完整的 worker 辅助方法 API。除了直接接口外，它还包括返回句柄的 `waitFor`/`waitForSelector` 以及 run 作用域的 `waitForNavigation`/`waitForResponse`。请在触发导航或响应的动作之前启动相应等待。

run 使用持久化的、每个标签页独立的 JavaScript 运行时，具备普通 Eval 辅助方法以及完整的 Bun/Node 和工具桥接访问权限。这是 API 隔离，不是安全沙箱。原始的 `page.setRequestInterception` 和在 run 中添加的请求监听器会在 run 结束时清理；`tab.route` 处理器会保留到 `unroute` 或标签页关闭。

run 交给 `page.evaluate`、`page.evaluateHandle`、`page.$eval`、`page.$$eval` 和 `page.waitForFunction` 的代码会在页面的主世界中运行，也就是 `tab.evaluate` 运行、页面全局变量和自定义元素成员所在的世界；作为参数传入的元素句柄会被采纳到该世界中。在 Chromium 标签页上，omp 的 stealth 补丁会把其它每次 Puppeteer 求值都放在一个与 DOM 共享、但不与页面脚本共享的隔离世界中运行：`frame.evaluate`、`elementHandle.evaluate`，以及任何其它 `Page` 对象（`tab.page`、`frame.page()`、`browser.pages()`）。选择器也在那里解析，因此请把句柄传给 `page.evaluate(fn, handle)` 以读取页面脚本附加到它上面的内容。非元素值的句柄只在创建它的世界中有效，因此请用 `page.evaluateHandle` 为 `page.evaluate` 创建一个。

返回值保持结构化。只有匹配完整观察结果形状的值才会使用观察结果打印；其它结构化返回值，包括带有 `elements` 数组的对象，保留原生检查。run 内部打印的非空文本（`print`、`console.*`）会在外层 Eval 单元中打印，打印的图像仍是 Eval 输出，而没有任何打印文本的 run 不会产生占位符。

## Python API

Python 暴露相同的句柄和直接方法名称，包括 `browser.tabs()`。`open` 和 `close` 使用关键字参数，而 `browser.tab` 和 `tab.id`/`tab.ref` 会同步创建代理。直接辅助方法的关键字参数会成为末尾的 JavaScript 选项对象。

```python
tab = await browser.open(name="main", url="https://example.com")
observation = await tab.observe(viewportOnly=True)
await tab.id(observation["elements"][0]["id"]).click()
title = await tab.run("return await tab.title();", timeout=30)
await tab.close()
```

Python 的 `tab.run` 只接受 JavaScript 字符串；不接受 Python 可调用对象。

## 浏览器模式

`browser.open` 优先采用显式 `app`：CDP URL、可执行文件路径、`"relay"`、`"tern"`，然后是 `"webkit"`；`"chromium"` 和 `"own"` 也会直接指定浏览器（受管 Chromium；omp 自己的浏览器，跳过已配置的 CDP、Tern 和 cmux）。否则它会依次考虑已配置的 relay（`browser.relay`，由 `PI_BROWSER_RELAY=1|0` 以任一方式覆盖）、已配置的 CDP（`browser.cdpUrl`）、自动 Tern、cmux，然后是 omp 自己的浏览器：在其可用时为无头 WebKit 宿主（见下文），否则为项目共享的受管 Chromium。`app: "auto"` 会跳过 relay（无论它如何启用），并继续按已配置的 CDP、Tern、cmux、omp 自己的浏览器顺序选择；`app: "own"` 直接使用 omp 自己的浏览器，`app: "chromium"` 跳过 WebKit 宿主（改为打开受管 Chromium）。Relay 和 Tern 的环境 kill 开关可以禁用这些模式。

- **WebKit（安装后默认）：** 在 omp 自己的引擎 ABKit（打过补丁的 WPE WebKit）中打开无头 web 视图，其 `ABHost` 可执行文件由 omp 作为子进程启动（每个 omp 进程一个，由其标签页共享；每个标签页是一个视图）。它只在标签页显示在窗口中时才绘制到屏幕（见下文），但页面始终能看到一个可见、有焦点的窗口，没有自动化标记，有按会话生成的 canvas 噪声，以及宿主自行选择的看似合理的屏幕和窗口几何信息（在 macOS 上还有 Safari user agent 和 `window.safari`；`user_agent` 会替换该 agent）。在 macOS 上，它支持 WebGL、WebGPU、视频和音频播放、Web Audio、WebRTC、WebAuthn（没有认证器：请求以已取消结束）、游戏手柄（未连接）和 Web Share（以已取消结束）；声音会被丢弃，摄像头和麦克风请求会被拒绝。它的 TLS 握手、HTTP/2 设置和请求头与 Safari 发送的相同。加密媒体和语音合成不可用。当以下条件全部满足时，open 会在上述优先级末尾选择它：后端已开启（`browser.webkit`，默认 `true`；`PI_BROWSER_WEBKIT=0|1` 可任一方式覆盖）、宿主可执行文件存在，并且该 open 不需要只有 Chromium 才提供的能力（可见标签页，由 `headed: true` 或 `browser.headless = false` 指定，而引擎未随附查看器）。宿主可执行文件来自已安装的引擎，位于 `~/.o2/lib/abkit/ABHost`（Windows 上为 `ABHost.exe`；Tern 运行同一个），除非 `PI_BROWSER_WEBKIT_PATH` 或 `browser.webkitPath` 设置指定了另一个：要么是可执行文件本身（无论文件名是什么都按原样使用），要么是 ABKit 引擎目录，其中以 `ABHost`（Windows 上为 `ABHost.exe`）存放它。当两者都未指定且默认位置没有引擎时，omp 会从构建服务（`https://build.stencil.so`，产品 `abkit`；`PI_BUILD_URL` 覆盖源）下载最新的稳定 ABKit 发行版，用服务返回的大小和 SHA-256 校验归档，把版本记录到引擎的 `VERSION` 文件，在操作系统锁下把其 `abkit/` 目录解包为 `~/.o2/lib/abkit-versions/<version>`，并将 `~/.o2/lib/abkit` 指向它：一个链接（Windows 上是 junction），通过重命名替换。在运行该引擎的进程首次 open 之前，omp 会向构建服务询问最新稳定发行版（最多等待 5 秒），并在引擎的 `VERSION` 缺失或指向较旧发行版时以同样方式更新引擎，而无需等待正在运行的宿主；不再有任何进程从中运行的版本文件夹会在稍后的检查中删除。当另一个 omp 进程正在安装或更新它，或构建服务没有应答时，open 会直接运行已安装引擎而不进行该检查。在 omp 开始保留版本之前以普通文件夹安装的引擎，只有在没有任何进程从中运行时才会被替换（其宿主正是通过该路径寻找辅助文件）。失败的或被推迟的更新会被记录，已安装的引擎继续运行。omp 按其真实路径启动 `ABHost`，引擎目录的链接只解析一次，因此在链接更新后，宿主仍保留其所属版本的辅助文件。较新的发行版和本地构建（`VERSION` 为 `dev`，来自 ABKit 的 `install-engine.sh`）会保留，由另一个应用管理的引擎也会保留：其真实路径向上两级目录中带有该应用的 `manager.json`（Tern 会链接 `~/.o2/lib/abkit` 到 `<its root>/versions/<version>`）。那个应用会更新它；omp 按原样运行。对于 `app: "webkit"` 的 open，以及否则会下载 Chrome for Testing 的 open（没有 `PUPPETEER_EXECUTABLE_PATH`、没有优先使用的系统 Chrome、也没有缓存），它都会这样做，包括无头模式，或在已发布引擎随附查看器的情况下（macOS）。与 Chrome 一样，下载在 open 的截止时间开始之前运行；失败时，`app: "webkit"` 会带着原因失败，而任何其它 open 会继续使用 Chromium 并附上一条说明。可执行文件缺失，或宿主启动失败或无法打开第一个标签页时，会回退到受管 Chromium，且 open 结果会说明原因。`app.webkit: true` 则要求宿主：没有可执行文件可解析时 open 失败，宿主无法启动时失败，带 `headed: true` 且引擎未随附查看器而无法显示其标签页时也失败；它仍会服从 `PI_BROWSER_WEBKIT=0`。`app.webkit: false` 会为该 open 打开受管 Chromium，这是处理引擎无法处理的页面（DRM 保护视频、语音合成）的退路。
  WebKit 标签页拥有的窗口的条件是：其 open 指定了 `headed: true`，或 `browser.headless` 关闭，并且引擎随附查看器程序（宿主旁边的 `ABView`；macOS）。宿主本身保持无窗口：omp 启动查看器并将标签页的视图呈现给它，停止呈现即可隐藏它，因此页面在两种情况下都是同一个页面，也永远看不出差别。`/browser visible` 和 `/browser headless` 会立即显示和隐藏已打开 WebKit 标签页的窗口；关闭窗口会隐藏该标签页；对活跃标签页执行带 `headed` 设置的 open 会显示或隐藏它。窗口会来到前台但不抢占键盘，用户在其中的点击、滚动和输入会作为可信输入发送给页面。omp 不带参数启动宿主（所有 profile 都在内存中，随进程消失），通过其 stdin/stdout 与它通信，在 debug 级别记录其 stderr，并在最后一个标签页关闭时通过关闭其 stdin 停止它（如果两秒后仍未退出，则会杀掉进程树）；omp 已死亡的宿主会自行退出。
  默认的 WebKit 标签页不会在页面世界中运行任何 omp 脚本。宿主的欢迎信息列出 `console` 和 `network`，随后 omp 从引擎自身的事件读取控制台和页面错误日志（`console`、`errors`）以及请求日志（`requests`、`request`、HAR、`waitForResponse`、网络空闲等待）：控制台消息和未捕获异常，以及每次资源加载的 `request` / `response` / `requestFinished` / `requestFailed`。DOM 读取和输入也是原生的，因此页面找不到被包装的内置对象，也没有 omp 全局变量。原生日志的限制：引擎不提供资源类型（omp 从 `Sec-Fetch-Dest` 推导；WebKit 只向潜在可信源发送它，在其它普通 http 上，frame 的文档请求是标记为 `Upgrade-Insecure-Requests` 的那个，对任何其它请求的 HTML 响应是 `fetch`；否则使用响应 MIME 类型；XHR 读作 `fetch`），事件没有时间信息（`ts` 是 omp 读取该事件的时间，也没有 `durationMs`），请求体大小未知（省略 `sizes.requestBody`，HAR 的 `bodySize` 为 -1），响应体大小是响应声明的 `Content-Length`（没有声明时省略），且没有请求体存储：`request(id)` 返回不带 `body` 的记录，`response.text()` 抛出，HAR 没有内容。页面世界代码只由需要它的辅助方法安装，页面从此以后可以检测到它：
  - `route`，以及带 `geolocation`、`locale` 或 `offline` 的 `emulate`：omp 的捕获脚本（包装 `fetch`、`XMLHttpRequest` 和 `console`，添加 `__ompTernCapture`）。它会随最后一次 `unroute` 以及这些模拟被清除后离开文档启动列表；已经运行它的文档会保留包装器直到导航。在它安装期间，引擎的事件仍是日志来源；在脚本报告的内容中，只会添加它自己应答的请求（满足或中止路由、离线），而且这些请求确实有请求体。
  - `vitals`：Web Vitals 观察器（`__ompBrowserVitals`），从首次调用起持续标签页的生命周期；除非 `reload: false`，该调用会重新加载页面一次。
  - `reactEnable`：React DevTools hook，持续标签页的生命周期。
  - `init_scripts`、录制时的光标覆盖层，以及 `evaluate` / `tab.run` 代码自身留下的任何内容。`highlight` 和带注释的截图在显示期间从隔离世界绘制在页面的 DOM 中。
  Tern daemon 既不列出 `console` 也不列出 `network`：其标签页在每个文档中保留捕获和 vitals 脚本，和以前一样。
- **受管 Chromium：** 在项目共享的 Chromium 中创建一个 omp 拥有的页面并应用 stealth 补丁。首次使用时自动安装。`headed` 覆盖默认的隐藏模式。
- **派生启动（`app` 为可执行文件路径）：** 启动或复用启用了 CDP 的浏览器/Electron 可执行文件。`argv` 仅在此处生效；Chromium 家族进程使用 omp 拥有的 profile，除非参数指定了 `--user-data-dir`。
- **已连接（`app` 为 CDP URL）：** 附加到现有的 HTTP CDP 发现端点。某些引擎（如 Lightpanda）会保持每个页面位于创建它的 CDP 连接上。当该端点的目标列表（通过 omp 自己的连接读取）未显示 omp 刚刚创建的页面时，omp 就识别出这种引擎。在那里，列出标签页时绝不会把标签页的页面误认为已关闭，而且在 omp 外部关闭的页面仍会释放其标签页。worker 替换（run 超时、worker 退出、页面会话丢失）无法重新附加到该页面，因为它随旧 worker 的连接关闭了。相反，omp 会在新 worker 上打开一个新页面，沿用该 open 的视口、init 脚本、下载文件夹和 user agent，并再次加载旧页面的 URL。结果会说明该页面的 JavaScript 状态及其连接中的 cookies 和存储已丢失。
- **Relay（`app: "relay"`）：** 通过 omp 扩展驱动用户真正的 Chrome。打开一个不带 `target` 的新名称会创建 omp 自己的后台标签页，不改变用户选中的标签页和窗口焦点；`url` 会让该标签页导航，截图会捕获它而不抬起它。当同一个 relay 上有多个浏览器时，新标签页会在 omp 于该 relay 上最后使用的标签页所属浏览器中打开（对于 `tab.run` 打开的页面，则是它自己标签页所属的浏览器），否则在 relay 标签页列表中显示第一个已选标签页的浏览器中打开（无论其窗口是否最小化），否则在扩展最后连接的浏览器中打开。`target` 通过精确 CDP 目标 id 或 URL/标题子字符串借用现有标签页。重新打开一个已经打开的名称会保留其标签页，无论是借用的还是拥有的。先运行 `omp browser-relay install`，然后在 `chrome://extensions` 中使用 _Load unpacked_。从旧的未固定扩展迁移时，请先移除它；重新加载它不会迁移到固定的 ID。
  omp 在驱动借用的后台 relay 标签页而不选择它时会模拟焦点。如果页面仍然拒绝输入，`fill`、`type` 和 `check` 可能报告不匹配而不是成功。重试前请检查页面；如果站点需要前台标签页，请先在 Chrome 中选择它。
- **多个 relay：** omp 扩展会在用户打开的每个 Chrome profile 中运行，每个都会启动自己的 relay 宿主。`browser.targets()` 列出每个 relay 的页面，每个条目携带其 `relay`（当 `app` 是某个 relay 的 URL 时，只列出该 relay 的页面）；`target` 从拥有该页面的 relay 采纳页面；新标签页会在最近启动的 relay 中打开，除非 `app` 是另一个 relay 的 URL。
- **Tern：** 在 Tern 窗格内，使用原生 WKWebView（而非 Chromium）在窗格上打开一个可见的画中画浏览器。`app: "own"` 会退出 Tern；`headed` 不会在 Tern 和 Chromium 之间选择。`app: "tern"` 要求 Tern。自动选择 Tern 时，如果 Tern 无法承载页面，会回退到 omp 自己的浏览器（在适用时为 WebKit 宿主，否则为受管 Chromium），并给出解释性结果。在其引擎原生读取 DOM 的 Tern 上（其欢迎信息列出 `dom` 操作），`observe`、选择器解析、可操作性检查、元素读取（`text`、`html`、`attr`、`value`、`count`、`boundingBox`、`isVisible`、`isEnabled`、`isChecked`）和等待（`waitFor`、`waitForSelector`、`waitForText`）都在引擎中运行，页面中不注入脚本，并且每次操作都是在引擎解析出的点上发送的可信输入：视图之外的元素会用滚轮滚入，`type` 会点击该元素并在点击放置的光标处输入，`fill` 会点击它、全选并插入文本，`focus` 会点击可编辑控件，`scroll(dx, dy, { selector })` 会在元素上滚动滚轮。此时选择器会跨同进程 frame 并通过开放和关闭的 shadow root 进行匹配，`text/` 和 `waitForText` 不区分大小写，`observe()` 不列出 `StaticText` 条目，元素句柄会指向其节点：它在另一次 `observe()` 后仍指向同一个元素，并在该元素离开页面后停止解析。`select`、`highlight`、带注释的截图、`styles`、`uploadFile`、`ariaSnapshot` 及其引用、`frames`/`frame`、元素 `evaluate`、对不接受文本的元素执行 `focus`，以及对 date/time/color/range 输入执行 `fill`，仍然运行 omp 的页面脚本。
- **Cmux：** 驱动可用的 cmux WKWebView surface。

**从 WSL2 使用 Windows Chrome：** 在 Windows 上安装 omp 扩展和原生宿主，并使用[镜像网络](https://learn.microsoft.com/windows/wsl/networking#mirrored-mode-networking)。当 `browser.relayUrl` 未设置且没有本地 relay 时，新的 `app: "relay"` open 和目标列表会使用 Windows interop 在 WSL 环回上发现端口并验证 relay 的身份。重新打开具名标签页时会先检查它在环回上的绑定实例。如果 Chrome 重启，请在复用其名称前关闭旧句柄。

Windows 自动发现要求 `wslinfo --networking-mode` 报告 `mirrored`；它不需要修改防火墙或面向网络的监听器。WSL2 NAT 无法使用这种传输方式；请改为在 Windows 上使用 omp。

自动 Tern 和 cmux 属于在该终端中绘制的交互式 omp。启动时它会将 `PI_TERMINAL_OWNER_PID` 设为自身的 pid，且它运行的每条命令都会继承该值，因此从这些命令启动的 omp（bash 工具中的 `omp -p`、eval 单元运行的脚本）会看到由另一个进程拥有的窗格，不会从中选择 Tern 或 cmux；其不带 `app` 的 open 最终会使用 omp 自己的浏览器（WebKit 宿主或受管 Chromium），除非先命中它已配置的 relay 或 `browser.cdpUrl`。`app: "tern"`、`target`、`PI_BROWSER_TERN=1` 和 `PI_BROWSER_CMUX=1` 仍会选择它们。

用户自己的 surface 是其所对话会话的默认值。子 agent（`task` 子进程或 eval 的 `agent()`）对不带 `app` 的 open 会跳过 relay、Tern 和 cmux，即使 `browser.relay` 已开启或设置了 `PI_BROWSER_RELAY=1`/`PI_BROWSER_TERN=1`/`PI_BROWSER_CMUX=1`，并会继续使用 `browser.cdpUrl` 或 omp 自己的浏览器（WebKit 宿主或受管 Chromium）。要使用用户的 Chrome，它需要 `app: "relay"`；要采纳现有 Chrome 标签页，请传 `app: "relay", target: "<CDP target id>"`。`app: "tern"` 显式选择 Tern，而仅 `target` 会选择采纳 Tern 浏览器块，而不是 Chrome 标签页（已配置的 CDP 仍优先于仅 target 的 Tern 选择）。`/tan` 克隆会携带其父级的系统提示词，其中描述的是父级的默认值，克隆会保留这些默认值；advisor 共享其所有者的浏览器和默认值。子 agent 重新打开其父级打开的 relay 标签页名称也需要 `app: "relay"`；没有它，open 会因浏览器种类不匹配而失败。

原生 webview 后端不提供完整的 Puppeteer/CDP 能力。Tern 提供 fetch/XHR 和导航响应日志记录，而不是完整的 CDP 子资源覆盖；路由只接受 fetch/XHR 资源类型。CPU/网络节流、timezone/headers/reduced-motion 模拟、CSS 变换后的 frame 输入以及 tracing/profiling 均不受支持；`metrics` 返回导航计时和 DOM 计数，而非完整 CDP 指标。Tern PDF 只接受 `path`；WebKit 宿主由与 Tern 相同的标签页驱动，共享这些限制，并且另外没有 `pdf`，其 color-scheme 模拟是进程级的（最后一次 `emulate({ colorScheme })` 应用于每个 WebKit 标签页）；存储加载只恢复当前源；`webmcp*` 辅助方法会抛出（WKWebView 没有 WebMCP）。请检查后端特定的错误，而不是假定 Chromium 的行为。

标签页名称由运行在 omp 进程同一线程上的 agent 共享（由 `task.workerThreads` 放到 worker 线程上的子 agent 拥有自己的标签页）。打开另一个 agent 的标签页所占用的名称会被拒绝，并指出该 agent 的名称，调用方需改用另一个名称打开自己的标签页；子 agent 仍可打开其父级或更上层祖先打开的标签页，并按原样复用它：如果某次 open 为了在另一个浏览器上或以其它选项重新打开而会关闭它，则该 open 被拒绝。`close({ name })` 和 `browser.tab(name)` 会作用于占用该名称的标签页。在不同浏览器类型之间复用同一个标签页名称会被拒绝，直到现有标签页关闭；只有打开该标签页的 agent 会被告知关闭它。关闭 omp 拥有的 Chromium 页面、WebKit 宿主视图、omp 在 relay 中打开的标签页、Tern 画中画以及拥有的 cmux surface 会真正关闭它们。已连接的页面和借用的 relay 标签页保持打开。派生启动的浏览器进程保持打开，除非 `kill: true` 释放其最后一个受管标签页并终止此进程拥有的应用；复用的进程永远不会被杀掉。omp 派生启动的应用在其最后一个标签页关闭后若仍保持打开，仍归 omp 所有：稍后对同一应用的 `open` 会重新附加到它，并且它会在最后持有它的会话（或子 agent）结束时、通过 `close({ all: true, kill: true })`，或 omp 退出时被终止。

受管 Chromium，以及 omp 从 `app` 可执行文件路径在其自有 profile 上启动的 Chromium，会关闭打印功能，因此页面的 `window.print()` 会立即返回且不打开打印预览；`tab.pdf()` 仍会生成 PDF。任何其它浏览器（relay、`app` CDP URL、omp 附加到的运行中应用，或给定自有 `--user-data-dir` 的可执行文件路径）保留其现有的打印设置；在打印开启的地方，预览会打开并占用页面直到用户取消它或标签页导航离开。

在 Linux 的 X11 下，Chrome 150 及更新版本会在窗口处于非活动状态时，在该窗口显示的标签页中按下鼠标键或触摸时激活其窗口，包括 omp 的 CDP 输入（`ContentsWebView::DidGetUserInteraction` 会在这种按压时为页面的视图请求焦点）。在 relay、已连接的浏览器或任何其它有头 Chrome 中，`click`、`dblclick`、`tap`、`drag`、`mouseDown`、`clickAt`、`check` 或 `uncheck`（除非元素已经具备请求的状态；拒绝变更的操作仍会按压，取消选中原生 radio 不会按压），以及对任何不是 `<input type=file>` 的元素执行 `uploadFile`，因此在目标为用户正处在另一个窗口时显示的标签页时，会将这些操作把 Chrome 带到前台，用户接下来输入的内容会发送到页面；omp 不会把用户的应用放回去。无论以何种方式激活，打开新标签页或弹窗的控件仍可能将 Chrome 带到前台。agent 的浏览器指南会在 Linux 宿主上携带这一说明，并且当 `browser.cdpUrl` 或 `browser.relayUrl` 指向另一台机器时，在其它地方也会携带。按键（`type`、`fill`、`press`）、`focus`、`select`、`hover`、滚轮滚动和截图会让用户的应用留在前台，对窗口未显示的标签页的输入也是如此；GNOME 下的原生 Wayland Chrome 也不会激活。

## 截图与输出

`tab.screenshot({ selector?, fullPage?, silent?, annotate?, format?, quality?, ifChanged?, threshold? })` 返回保存的路径，或在启用变化检测时返回 `{ path?, changed, revision, pixelChangeRatio }`。`format` 是 `png` 或 `jpeg`；整数 `quality`（0–100）要求 JPEG。`threshold` 是 0–1 的变化像素比例，并隐含启用变化检测。未变化的受跟踪捕获不会保存或输出任何内容。

基于 Chromium 的捕获从不激活标签页或抬起其窗口：后台标签页、最小化的窗口或位于其它应用之后的窗口都会在当前位置以其当前内容被捕获，因此用户最前面的应用保持焦点。在 relay 和通过 CDP 附加的浏览器上，这也包括用户后来切换离开的已采纳标签页。

图像保存在 `browser.screenshotDir` 下，未设置时保存在操作系统的临时目录中。如果提供了该目录或显式格式，Chromium 会保存完整分辨率；否则保存缩放后的图像。模型可见的图像以 CSS 像素为单位：在设备缩放大于 1 时拍摄的捕获会被重采样为一个图像像素对应一个 CSS 像素，因此从视口截图读到的位置就是 `clickAt` 接受的位置。只有在传给模型途中本来会被重新缩放时它才会被缩小：最长边超过 2000px（Anthropic 请求携带超过 20 张图像时每张图像允许的最大值）、超过模型宿主传递的边上限（`image-max-edge`）、超过模型自身图像缩放保留的尺寸（`image-tokenization`），或在最低编码质量下仍超过 500 KiB 时。该图像带有 `detail: "original"`，因此 Eval 的显示缩放会保持它不变。较短边小于 200px 的捕获会被放大或填充到该下限。在 Chromium 或 cmux 上，`silent: true` 的捕获按设备像素确定尺寸，因为它的缩放不会被读取。捕获文本是一行：模型看到的尺寸、保留完整尺寸文件时的完整尺寸文件，以及仅在图像不是 CSS 像素时，其位置如何映射。缩放过的 `fullPage` 或 `selector` 捕获会说明从图像坐标到页面或元素相对 CSS 像素的因子。缩放过的视口捕获则给出视口的 CSS 尺寸，并且在标签页下一次视口截图之前，`clickAt`、`mouseMove` 和 `drag` 的 `{ x, y }` 点会被读作该图像上的位置并映射到视口；`css: true`（`clickAt(x, y, { css: true })`、`{ x, y, css: true }`）给出在页面上测量的视口 CSS 像素。`wheel` 和 `scroll` 的增量以及 `tab.run` 内原始的 `page.mouse` 输入始终是 CSS 像素。在 omp 知道视口在该截图之后被调整过的地方（模拟的 Chromium 视口、Tern 或 WebKit 的 `emulate({ viewport })`），旧图像上的位置会抛出并请求新的截图；用户调整窗口大小不会被检测到。除非 `silent: true`，捕获会输出一张 Eval 图像。`annotate: true` 会叠加数字交互元素标签并刷新 `tab.id` 映射。截图选项不接受输出路径；`diffScreenshot(baselinePath, { threshold?, output? })` 接受，且 `pdf({ path?, ... })` 会写入 PDF。

宿主结果详情会把结构化的 `value` 与显示内容分开保存。打印文本受共享内联输出策略限制；超限文本会存为会话产物，并打印被截断的文本。

## 安全与生命周期

Relay 和附加模式作用于真实的已登录会话；站点会把操作归因于用户。请指定目标或创建专用标签页。未经直接授权，绝不要导航用户可见的标签页或采取有后果的操作。

在 macOS 上，当 omp 对 relay 标签页的输入在用户处于另一个应用时打开新标签页或弹窗，Chrome 会把自己变为活动应用；relay 会在接下来的半秒内把用户的应用放回前面，除非用户点击、按住 ⌘/⌃、从 Spotlight 或启动器选择应用、切换到另一个应用，或者 computer 工具拥有桌面。relay 环境中的 `PI_BROWSER_RELAY_KEEP_FRONT=0` 可关闭此行为。

Tern/WebKit 的快速读取（`observe`、`ariaSnapshot`、`extract` 和截图）在其准备和捕获阶段共享一个截止时间：最多 20 秒，受剩余 run 预算限制并预留恢复时间。WebKit 使用原生捕获稳定机制，而不是等待额外的 JavaScript 动画帧。用户取消和有意为之的 `evaluate` 超时不会隔离渲染器。

每个具名标签页只允许一个活动 run；基于 Chromium 的标签页有一个 worker，而 Tern/WebKit/cmux 使用各自的后端。超时或中止的 run 可以回收 worker 并使句柄失效。对渲染器已崩溃（当时或更早空闲时）的 Chromium 标签页的调用会立即失败，并在返回前回收 worker，从而重新加载页面；其错误会说明这一点。无法恢复的页面（加载时再次崩溃，或其重新附加后仍保持崩溃的 relay 标签页）会关闭标签页，worker 在 omp 进程内内联运行的标签页上的任何崩溃也会如此。导航或调整这种标签页大小的 open 会先重新加载它并报告该情况。标签页在 agent 的生命周期内属于打开它的 agent（包括其 advisor），跨 `/new`、`/resume`、fork 和分支保留；`browser.close({ all: true })` 释放调用方 agent 的标签页，不触碰其它 agent 的标签页（父级的、子 agent 的），每个 agent 的标签页会在它结束时关闭。`kill` 永远不会关闭或杀掉 relay/CDP 附加的浏览器。

默认情况下，omp 拥有的受管 Chromium 标签页会在回合 settle 时冻结，并在下次使用时解冻（`browser.freezeOnTurnEnd = true`）。WebKit 和 Tern 标签页不会冻结：它们的页面在空闲时仍继续运行定时器和 `requestAnimationFrame`，因此动画或 WebGL 页面会持续占用 CPU（软件 GL 上会占用多个核心），直到标签页关闭；使用完毕后请用 `browser.close` 关闭这样的标签页。拥有的 Chromium、WebKit 和 Tern 标签页空闲 1,800 秒后会关闭（`browser.idleCloseSec`；`0` 禁用）。`persist: true` 让标签页退出这两项策略，但显式 close 仍会释放它。Relay、已连接、派生启动和 cmux 标签页不会自动冻结或空闲关闭。会话结束时，omp 打开的 relay 标签页会关闭，`persist` 的除外，它们会在用户的 Chrome 中保持打开。

## 常见恢复

- 标签页缺失/已死亡：再次调用 `browser.open`。
- 过期的 id/ref：再次调用 `observe` 或 `ariaSnapshot`，然后重新获取句柄。通过句柄或 `aria-ref` 进行的点击，如果页面已替换该元素，会立即失败；而给 `tab.click`、`dblclick`、`check`、`uncheck`、`uploadFile` 和 `frame.click` 提供选择器时会重新查找它。
- 标签页繁忙：在发出另一个调用前等待活动的辅助方法/run。
- 选择器超时：重新 observe 并使用受支持的选择器。
- WebKit 渲染器无响应：如果快速读取和独立的渲染器探测都超时，后续调用会立即失败。请显式 `await browser.close({ name })`，然后重新打开标签页。其它标签页和用户拥有的 Tern 视图不会被自动终止。
- Relay 不可用：用 omp 扩展打开 Chrome。如果它已打开但仍找不到 relay，请运行 `omp browser-relay install --no-chrome` 注册提供 relay 的原生宿主（无需重启 Chrome），然后重新加载扩展。在未配置好 relay 的机器上，`omp browser-relay install` 会尝试把扩展加载到 Chrome，这可能会重启 Chrome；当找不到 Chrome profile 时它会打印手动步骤。
- 附加目标缺失：检查可用页面并使用精确的 `target`。

`tab.run` 和直接辅助方法针对实时浏览器状态执行。每次改变 UI 的操作之后都要验证实际页面。
