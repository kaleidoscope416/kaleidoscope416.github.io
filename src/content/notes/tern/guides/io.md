---
title: "Files, Processes, and Storage"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Both halves share the same I/O API: synchronous file access, a small
key-value store, child processes and HTTP requests with callbacks, timers,
JSON, the environment and the log. Each call acts on the machine its
context runs on: the host half's on the machine whose panes it serves, the
window half's on the machine showing the window.

```lua
tern.process.run({ "git", "rev-parse", "--abbrev-ref", "HEAD" }, { cwd = "/srv/api" }, function(result, cx)
	if result.status == 0 and cx then
		cx:toast("info", "Branch", (string.gsub(result.stdout, "%s+$", "")))
	end
end)
```

## Which machine, which thread

| | Host half | Window half |
| --- | --- | --- |
| Machine | Where the panes run (the session daemon's machine, a remote host for its panes). | The machine showing the window, also for panes of remote hosts. |
| Thread | The plugin's worker thread. | The window's UI thread. |
| Budget per call | 2 s of Lua time. | 50 ms of Lua time (4 ms in chrome formatters and `available`). |
| Callback `cx` | None. | A fresh window `cx`. |

`tern.fs` and `tern.kv` are synchronous: the call returns when the disk does.
That time is native, so it doesn't count against the calling handler's Lua
budget, only against its wall limit of ten budgets; in the window half it is
still the UI thread's, and the window draws nothing meanwhile. Reading a
small config file is fine; walking a tree, reading a large file or touching
a network file system belongs in a process, or in the host half. Never block
the UI thread: `tern.fs.read` without `max_bytes` on a FIFO, or on a file
whose mount stopped answering, waits until data comes, and no budget can
interrupt it, so the window hangs; pass `max_bytes` for anything that may
not be a regular file.

## Files: `tern.fs`

| Function | Does |
| --- | --- |
| `tern.fs.read(path) -> string` | The file's bytes as a Lua string. |
| `tern.fs.write(path, text)` | Writes `text`, replacing the file (not atomically). |
| `tern.fs.list(path) -> {string}` | Entry names of a directory, sorted. |
| `tern.fs.exists(path) -> boolean` | Whether the path exists. Never raises. |
| `tern.fs.mkdir(path)` | Creates a directory and its parents. |
| `tern.fs.remove(path)` | Removes a file, a symbolic link itself, or a directory with everything in it. |

Relative paths resolve against the plugin's directory (`tern.plugin.dir`), so
`tern.fs.read("templates/row.txt")` reads a file shipped with the plugin.
Absolute paths go anywhere the user can. Failures raise with the verb and
path: `tern.fs.read /etc/nope: No such file or directory (os error 2)`.
Wrap calls that may fail in `pcall`.

Don't write into the plugin directory. Tern watches it and reloads the
plugin on every change there, and `tern plugin install --force` replaces it.
Write state to `tern.plugin.data` instead.

## Storage: `tern.kv`

`tern.kv.get(key)` and `tern.kv.set(key, value)` keep JSON values by string
key in `<data>/kv.json`, where `<data>` is `tern.plugin.data`
(`<state>/plugin-data/<id>/`, created at load). `set` with `nil` (or
`tern.json.null`) deletes the key.

```lua
local runs = (tern.kv.get("runs") or 0) + 1
tern.kv.set("runs", runs)
tern.kv.set("last", { line = "cargo test", status = 0 })
```

Every `set` rewrites the whole file through a temporary file and a rename, so
a reader never sees half a file. Values follow the [JSON
rules](#json-ternjson): no functions, no cycles, and an empty table stored
as `{}` comes back as an empty object unless it was tagged an array.

The file is the plugin's on its machine, and both halves of a plugin, and
the window halves of every window, use the same one. Each VM keeps the map
in memory and reads the file again whenever it changed on disk (its
modification time or length differs), so a `get` sees what any half last
set, and a `set` updates the current file rather than writing back a stale
copy. Two VMs setting at the same moment still race: the later rename wins.
The store is meant for small state: every `set` serializes all of it.

An absent file is an empty store. Read failures and invalid JSON raise an
error instead of returning missing keys or overwriting the file. A failed
reload preserves the last successful cache and retries on the next call.
Failed writes remove their temporary files.

## Secrets: `tern.secrets`

`kv.json` is a plain file any program running as you can read. Window halves
keep credentials (API keys, OAuth tokens) in the system keychain instead,
with `tern.secrets.get(name)` and `tern.secrets.set(name, value)`; a `nil`
value deletes. Each plugin sees only its own secrets. The keychain can block
on an unlock prompt, so both calls run off the UI thread and return
awaitables:

```lua
tern.secrets.set("api.token", token):next(function(_, err, cx)
	if err then cx:toast("error", "Keychain", err) end
end)
```

Host halves don't have it. See [              ](/notes/tern/reference/api-window/#ternsecrets).

## Processes: `tern.process.run`

```text
tern.process.run(argv, opts?, callback)
tern.process.run(argv, opts?) -> Awaitable<ProcessResult>
```

Runs a program off the calling thread and calls `callback(result, cx?)` on
the owning thread when it exits. Without a callback it returns an
[awaitable](/notes/tern/reference/api-shared/#awaitables-and-ternsleep) instead:
`:next(function(result, err, cx) … end)` runs when it exits.

| Argument | Meaning |
| --- | --- |
| `argv` | The program and its arguments, `{program, arg, …}`. No shell: write `{"sh", "-c", line}` for pipes and globs. The program is looked up on the `PATH` of the context's process. |
| `opts.cwd` | Working directory. Relative paths resolve against the plugin directory, which is also the default. |
| `opts.env` | Variables added to the inherited environment. |
| `opts.stdin` | Text written to the process's stdin, which then closes. Without it, stdin closes at once. |
| `opts.timeout_ms` | Kills the process after this many milliseconds. |
| `callback` | Optional. `fn(result, cx?)`; without it the call returns an awaitable. |

Every process also gets `TERN_PLUGIN_DATA`, the plugin's data directory. A
window half's processes also get `TERN_WINDOW_KEY`, the key of the plugin's
window (`cx:window_key()`), so `tern ls`, `tern split` and the other
`tern …` commands they run work on that window instead of the first one.
Their `TERN_PANE` and `TERN_PANE_SOCKET` are empty: a pane Tern itself was
started from doesn't take those commands to that pane's window.

The result:

| Field | Meaning |
| --- | --- |
| `status` | Exit code; `-1` when the process was killed (timeout) or ended by a signal. |
| `stdout` | Captured standard output, at most 16 MiB (the rest is read and dropped). |
| `stderr` | Captured standard error, at most 16 MiB. |
| `timed_out` | `true` when `timeout_ms` elapsed and the process was killed. |

A program that can't start raises at the call: `tern.process.run nope: No
such file or directory (os error 2)`. An empty `argv` raises too. Bad
argument shapes raise `tern.process.run(argv, opts?, cb): bad arguments`.

The process starts on the calling thread before `tern.process.run` returns;
only the waiting and reading happen elsewhere. Starting is usually quick,
but in the window half a slow start (a large environment, an antivirus
scan on Windows) holds the UI thread for that long. It counts against the
call's wall limit, not its Lua budget.

The callback runs on the context's own thread like any handler, with that
context's budget, as hook `process` (an awaitable's `:next` callback as hook
`await`): window callbacks get a fresh `cx` and 50 ms; host callbacks get no
`cx` and 2 s.

A process outlives a reload. The callback of a VM that a reload dropped
never runs; the process runs on (its `timeout_ms` too), and when it ends
the plugin's new VM hears it as the
[               event](/notes/tern/reference/events/#unload-and-process_exit)
with its pid, status and the last 64 KiB of each stream. On Unix the same
holds across a daemon upgrade in place: the new daemon takes the host
half's processes over. A plugin that supervises a program should stop it
in a `tern.on("unload")` handler, or it starts a second copy after every
reload.

On iOS there are no processes: `tern.process.run` raises `tern.process is not
available on iOS`. Check `tern.runtime.os` when a window half should also
work on iPad.

## Long-running children: `tern.process.spawn`

```text
tern.process.spawn(argv, opts?) -> Child
```

Starts a program and returns its handle at once. Use it for a program that
runs on and talks as it goes: a language server, an agent, a `tail -f`, a
build whose lines you show as they come. Its output reaches your callbacks
while it runs, and you write to its stdin whenever you like.

A child that speaks line-delimited JSON (one message per line each way) is
the common case. Lines are the default `split`, so each `stdout` call gets
one whole message:

```lua
local agent
local waiting = {} -- request id → what to do with the answer
local next_id = 0

local function start()
	agent = tern.process.spawn({ "my-agent", "--jsonl" }, {
		stdout = function(line, cx)
			local ok, msg = pcall(tern.json.decode, line)
			if not ok then
				tern.log.warn("agent said", line)
				return
			end
			local done = waiting[msg.id]
			waiting[msg.id] = nil
			if done then
				done(msg, cx)
			end
		end,
		stderr = function(line)
			tern.log.debug("agent", line)
		end,
		exit = function(r)
			tern.log.warn("agent ended with " .. r.status)
			agent = nil
		end,
	})
end

local function ask(question, done)
	next_id += 1
	waiting[next_id] = done
	agent:write(tern.json.encode({ id = next_id, ask = question }) .. "\n")
end

start()
ask("status", function(msg, cx)
	tern.log.info("agent is " .. tostring(msg.state))
end)

tern.on("unload", function()
	-- Ask it to finish its input, then end it; the reloaded plugin starts
	-- a fresh one.
	if agent then
		agent:close_stdin()
		agent:kill()
	end
end)
```

`write` returns at once: what you write is queued and reaches the child in
order, so a burst of writes never holds the context's thread. End every
message with `"\n"`: a child that reads lines waits for it.

| Option | Meaning |
| --- | --- |
| `opts.cwd`, `opts.env` | As for `tern.process.run`; the child also gets `TERN_PLUGIN_DATA` (and `TERN_WINDOW_KEY` in a window half). |
| `opts.split` | `"lines"` (the default) calls `stdout` and `stderr` with each complete line, without its `\n` or `\r\n`, and with what is left unterminated when the stream ends. `"chunks"` calls them with the bytes of each read. A line longer than 16 MiB comes in pieces of 16 MiB. |
| `opts.stdout` | `fn(data, cx?)`, called for each line or chunk of standard output. Without it the output is read and dropped. |
| `opts.stderr` | `fn(data, cx?)`, the same for standard error. Without it `exit` gets its last 64 KiB. |
| `opts.exit` | `fn(result, cx?)`, called once after the last of the output: `result.pid`, `result.status` (exit code, `-1` when a signal ended it) and `result.stderr` (the last 64 KiB of standard error when there is no `stderr` callback, else empty). |

The handle:

| Member | Does |
| --- | --- |
| `child.pid` | The process id. |
| `child:write(data)` | Queues `data` for stdin, in order, and returns at once. Raises once stdin was closed or the child ended. |
| `child:close_stdin()` | Closes stdin after what was queued: the child reads the end of its input. |
| `child:kill(signal?)` | `"terminate"` (SIGTERM, the default), `"interrupt"` (SIGINT, ⌃C) or `"kill"` (SIGKILL). On Windows each ends the process at once. No effect once it ended. |

The callbacks run like `run`'s, on the context's thread as hook `process`,
in the order the output arrived. At most 16 MiB of output waits for them:
past that Tern stops reading, so the child's writes block until your
callbacks catch up. A paused `process` hook holds the output back the same
way. Stdin stays open until `close_stdin` or the VM's end, so a child that
reads to the end of its input (`cat`, `sort`) ends only after
`close_stdin`.

When the VM goes (a reload, the plugin turned off, a daemon upgrade in
place), the child's stdin closes after what was queued, its callbacks go
with the VM, and it runs on: its output is read and dropped, and its end
reaches the plugin's new VM as a
[               event](/notes/tern/reference/events/#unload-and-process_exit).
A child that ends at the end of its input stops by itself then; any other
keeps running beside the copy your reloaded plugin starts. Stop the
children you supervise in a `tern.on("unload")` handler with
`child:kill()`, as above. `unload` doesn't run when the daemon upgrades in
place: the new daemon takes the children over, and only their ends reach
the new VM.

`tern.process.spawn` raises where `run` does (an empty `argv`, a program
that can't start, iOS), on a bad `split` or `kill` signal, and in Carly's
`lua` tool.

## Network: `tern.fetch`

```text
tern.fetch(url, opts?, callback)
tern.fetch(url, opts?) -> Awaitable<FetchResult>
```

Sends one HTTP request off the calling thread and calls
`callback(result, cx?)` on the owning thread when the whole response has
arrived or the request failed; without a callback it returns an awaitable.
Use it to talk to web APIs, webhooks and local servers without starting
`curl`. Unlike processes it works on iOS, so a window half on iPad reaches
the network this way.

The request leaves from the context's machine: a host half fetches from the
session daemon's machine (a remote host's plugins fetch from that host), a
window half from the machine showing the window.

```lua
tern.fetch("https://api.github.com/repos/neovim/neovim/releases/latest", {
	headers = { Accept = "application/vnd.github+json" },
	timeout_ms = 10000,
}, function(r, cx)
	if r.error then
		tern.log.warn("release check failed", r.error)
	elseif r.status == 200 then
		cx:toast("info", "Neovim " .. tern.json.decode(r.body).tag_name)
	end
end)
```

(A window entry; in a host entry `cx` is `nil`.) `opts` takes `method`
(default `"GET"`), `headers`, `body` and `timeout_ms` (default 30 s, for the
whole exchange):

```lua
tern.fetch("https://hooks.example.com/build", {
	method = "POST",
	headers = { ["Content-Type"] = "application/json" },
	body = tern.json.encode({ status = "done" }),
}, function(r)
	if r.error or r.status >= 300 then
		tern.log.warn("webhook failed", r.error or r.status)
	end
end)
```

Check the result in this order:

- `error` is set when no whole response arrived: no such host, connection
  refused, TLS failure, timeout, too many redirects, a body over 16 MiB.
  `status` is then `0`, `headers` empty and `body` `""`. Show the text;
  don't parse it.
- `timed_out` is `true` when the timeout ended the request (`error` is set
  too).
- Otherwise `status` is whatever the server answered. A 404 or 500 is a
  response, not an error: check it.

Network failures never raise. Only a malformed call does: bad argument
shapes, a URL that isn't absolute `http://` or `https://`, or a malformed
URL, method or header. The URL must already be percent-encoded. Redirects
are followed (up to 10), HTTPS certificates are checked against the
system's trust store, and the proxy variables of the context's process are
honored. See [Shared API](/notes/tern/reference/api-shared/#network) for every
detail.

The callback runs like a process callback, as hook `fetch`: window callbacks
get a fresh `cx` and 50 ms; host callbacks get no `cx` and 2 s. The
callbacks of a VM that was dropped by a reload never run; the request itself
still runs to its end.

### Streaming responses

For a response that never ends whole (server-sent events, a log tail, a
model answering token by token), pass `opts.stream`: it is called with each
piece of the body as it arrives, `stream(chunk, head, cx?)`, `head` being
the response's status and headers (the same table every call), and the
result then comes with an empty `body`. A chunk is whatever one read got:
it can end in the middle of a line or of a UTF-8 character, so keep what
is left over for the next one. Return `false` from it to stop the request
(no call follows, and the result's `error` is `"stopped"`). Raise
`timeout_ms`, which still bounds the whole exchange.

```lua
tern.fetch("https://llm.example.com/v1/answer", {
	method = "POST",
	body = tern.json.encode({ prompt = "hi", stream = true }),
	timeout_ms = 5 * 60 * 1000,
	stream = function(chunk, head, cx)
		if head.status ~= 200 then
			return false
		end
		-- append `chunk` to what the user sees
	end,
}, function(r, cx)
	if r.error and r.error ~= "stopped" then
		tern.log.warn("answer failed", r.error)
	end
end)
```

At most 16 MiB of the body waits for `stream`; past that the request stops
reading until your calls catch up. A streaming request holds one of the 16
request threads until it ends, and a reload stops it. `stream` is not
available in Carly's `lua` tool. See
[Streaming a response](/notes/tern/reference/api-shared/#streaming-a-response).

## Timers and time

`tern.timer(ms, fn)` calls `fn` once, `ms` milliseconds from now (negative
counts as 0), and returns a handle whose `cancel()` drops the timer; cancel
does nothing once it fired. In the window half `fn` receives a fresh `cx`.
For a repeating timer, re-arm from the callback:

```lua
local function tick(cx: WindowCx?)
	if cx then
		cx:toast("info", "Still here")
	end
	tern.timer(60000, tick)
end
tern.timer(60000, tick)
```

All of a plugin's timer callbacks run as hook `timer`, all its process
callbacks (`spawn`'s output and ends included) as hook `process`, and all
its fetch callbacks as hook `fetch`.
A hook that runs over budget pauses (5 s, longer for repeated trips), so
one slow timer callback holds every timer callback of that plugin until the
pause ends; the timers that came due meanwhile then run, each once. A
spawned child's output waits for a paused `process` hook, in order. Timers
die with their VM on reload.

`tern.now()` returns monotonic milliseconds, fractional, counted from the
first call in the process. Use it for durations; it is no wall clock, and
host and window halves (separate processes, often) don't share an origin.

## JSON: `tern.json`

| Function | Does |
| --- | --- |
| `tern.json.encode(value, pretty?) -> string` | Encodes a Lua value; `pretty` indents. |
| `tern.json.decode(text) -> any` | Decodes JSON text; raises `tern.json.decode: …` on bad input. |
| `tern.json.array(t?) -> t` | Tags `t` (or a new table) as an array. |
| `tern.json.null` | A value that stands for JSON `null`. |

Encoding rules:

- A table whose keys are exactly `1..n` (n > 0) is an array; any other
  non-empty table is an object. Integer and number keys of an object become
  strings.
- An empty table encodes as `{}` unless it is array-tagged; then `[]`. Tag a
  list that may be empty with `tern.json.array`.
- Object keys come out sorted, so the same table always encodes the same
  text.
- Whole numbers within ±2^53 encode as integers. NaN and infinities,
  functions, userdata, keys other than strings and numbers, and nesting
  deeper than 128 (cycles) raise.
- `nil` can't sit in a table; use `tern.json.null` for a `null` array item or
  member.

Decoding rules: arrays come back array-tagged (re-encoding keeps `[]`), a
`null` array item is `tern.json.null`, and a `null` object member is left out
of the table.

```lua
local doc = tern.json.decode('{"tags": [], "owner": null}')
-- doc.tags is an empty, array-tagged table; doc.owner is nil
tern.json.encode(doc) --> {"tags":[]}
```

## Environment and logging

`tern.getenv(name)` reads the environment of the context's process: the
session daemon (or the window running panes without one) for the host half,
the Tern app for the window half. An app started from the Dock or a desktop
launcher may have a smaller environment than your shell; don't count on
`PATH` additions from shell profiles.

`tern.log.debug|info|warn|error(...)` writes to Tern's log with target
`tern::plugin` and the field `plugin = <id>`; the arguments go through
`tostring` and join with tabs. Global `print` is `tern.log.info`. The log
records only warnings and errors from this target unless `STENCIL_LOG` asks
for more; see [Debugging](/notes/tern/guides/debugging/#logs).

## Never block the UI thread

A window handler runs on the UI thread, and the window doesn't draw until it
returns. The 50 ms budget stops a runaway handler, but a handler that takes
30 ms on every keystroke-adjacent event is already a visible stutter.

- Run programs with `tern.process.run`, or `tern.process.spawn` for one
  that streams; never spin waiting for a file to appear.
- Keep `tern.fs` calls in window handlers to small local files; a path on a
  network mount can stall for seconds.
- Spread work over `tern.timer` callbacks, or move it to the host half, whose
  worker thread stalls only itself.
- Cache what formatters need: they run while the window draws, under 4 ms.

## See also

- [Runtime, Budgets, and JIT](/notes/tern/concepts/runtime/): budgets and what a
  trip pauses.
- [Shared API](/notes/tern/reference/api-shared/): exact signatures.
- [Trust and Security](/notes/tern/concepts/security/): what file and process access
  means for users.
- [Long-Running Commands](/notes/tern/examples/longrun/): processes and timers in a
  complete plugin.
