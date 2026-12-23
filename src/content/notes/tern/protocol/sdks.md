---
title: "SDKs"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Four libraries speak TSP for you, in Rust, Python, Go and TypeScript. They
live in the [`sdk/`](https://github.com/stencil-hq/tern/tree/main/sdk) folder
of the stencil-hq/tern repository and agree byte for byte on the wire.

Every SDK builds every kind with typed props: [        ](/notes/tern/elements/input/#button),
[       ](/notes/tern/elements/data/#stats), selectable [       ](/notes/tern/elements/data/#table)s with
text, badge, button and sparkline cells, `card` heads with controls, segmented
`tabs`, and the `font` option of `open`. Read [Designing Views](/notes/tern/guides/design/)
before you build an app with them: it says which to reach for, so your program
looks like Tern's own without a stylesheet.

| Language | Package | Builders |
| --- | --- | --- |
| Rust | crate `tern-sdk` ([`rust/`](https://github.com/stencil-hq/tern/tree/main/sdk/rust)) | `ui::card().head("…").child(…)`, handlers as your message type |
| Python | `tern-sdk`, `import tern_sdk` ([`python/`](https://github.com/stencil-hq/tern/tree/main/sdk/python)) | `ui.card(…, head="…")`, handlers as callables |
| Go | `github.com/stencil-hq/tern/sdk/go/tern` ([`go/tern/`](https://github.com/stencil-hq/tern/tree/main/sdk/go/tern)) | `ui.Card{Head: ui.T("…")}`, handlers as funcs |
| TypeScript | `@stencil-hq/tern` ([`typescript/`](https://github.com/stencil-hq/tern/tree/main/sdk/typescript)) | TSX: `<card head="…">`, handlers as props |

The same card, kept in the scrollback in Tern and printed as plain text
anywhere else:

```rust
tern_sdk::print(
	ui::card().head("cargo test").status(ui::Status::Done).child(ui::md("All **42** tests pass.")),
	PrintOptions::new(),
)?;
```

```python
tern_sdk.show(ui.card(ui.md("All **42** tests pass."), head="cargo test", status="done"))
```

```go
tern.Print(ctx, tern.Main(ui.Card{
	Head:     ui.T("cargo test"),
	Status:   ui.Done,
	Children: ui.Nodes(ui.Md{Text: "All **42** tests pass."}),
}), tern.PrintOptions{})
```

```tsx
await print(
   <card head="cargo test" status="done">
      <md>{'All **42** tests pass.'}</md>
   </card>
);
```

## What they do for you

| Protocol part | The SDK |
| --- | --- |
| [Transport](/notes/tern/protocol/transport/) | Frames every message, chunks bodies at the `apc` limit where Tern's parser reads every piece back whole, and encodes blobs, returning the SHA-256 id that names each. Its input parser splits `tsp;r` and `tsp;e` (APC or OSC 877) out of the pty input and passes keys through; text inside a bracketed paste is never read as TSP. |
| [Handshake](/notes/tern/protocol/handshake/) | Puts the tty in raw mode, sends `hello` with DA1, and reports no TSP on `TERN_TSP=0`, without a tty, inside screen or zellij, when DA1 answers first or after a second. Inside tmux it probes only when Tern draws the session, with `hello` alone and the pane's `allow-set-title` off until it stops ([Inside tmux](/notes/tern/protocol/handshake/#inside-tmux)). Keeps `cols`, `dark` and `reduceMotion` current, and exposes `hour12` (false from terminals that don't send it). |
| [Surfaces](/notes/tern/protocol/surfaces/) | Opens, styles and closes surfaces; closing sends the last pending frame, then `x`, undoes its terminal modes and drains input so no reply reaches the shell. |
| [Documents and Frames](/notes/tern/protocol/documents/) | Renders whole views and sends only the difference, with ids derived from keys exactly as Tern's [plugin worker](/notes/tern/guides/blocks/#regions-node-ids-and-keys) derives them: `main.<key or index>…`. Text that grows by a suffix goes out as an `append`. |
| [Input and Events](/notes/tern/protocol/input/) | Decodes keys (legacy xterm, kitty `CSI u`, paste) and routes each event by its surface and node id to the handler on that node; the rest reach your loop. |
| [Flow control](/notes/tern/protocol/operations/#flow-control) | Keeps at most `credits` frames unacknowledged and folds every render made while waiting into one frame. |
| [Debugging](/notes/tern/protocol/operations/#debugging) | `TERN_TSP_RECORD=<file>` records every message as JSONL for `surface-play`. |

Two helpers cover most CLIs: `print` (`show` in Python) draws a static view
in a `flow` surface that stays as command output, and `ask` shows a form and
returns the action that submits it with the form's `values`. `plain` renders
any view as plain text for the fallback.

Each SDK ships the same five examples: `table` (a directory listing with
`print`), `ask` (the form from the [session above](/notes/tern/protocol/#a-whole-session)),
`progress` (a streamed build log in a running card), `chat` (an inline
surface with a docked editor the program drives from keys) and `dashboard`
(a full-screen app in the sans face that puts the
[design guide](/notes/tern/guides/design/)'s recipes together: a head row, a flat
stats strip, tabs over three views, each a full-width selectable table beside
a detail card holding the primary action, a confirm strip and key legend in
the dock, and live updates).

Outside Tern, `plain` writes every kind as text: a `button` as `[Label]`,
`stats` as `label: value (sub)` per tile, and table cells as their text (a
button cell `[Label]`, a sparkline as `▁▂▅` blocks).
