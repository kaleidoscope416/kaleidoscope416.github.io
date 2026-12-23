---
title: "Browser Blocks"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Browser commands open web pages beside terminals and focus their address
fields. Use them with `webview` reports to stage a page's title, loading
state and navigation controls in a headless script, without fetching a real
website.

## Opening and addressing

| Command | Does |
| --- | --- |
| `browser open [<address or search>...]` | Opens a browser block beside the focused pane. With no input, opens a blank page with its address field focused. |
| `browser address` | Focuses the focused browser block's address field and selects its text, like ⌘L. |

`open` joins all remaining words with spaces. Quote an address or search
containing spaces for clarity. Leading and trailing whitespace is removed;
blank input opens a blank page. An explicit scheme is kept, dotted host
names gain `https://`, and `localhost` or IP addresses gain `http://`.
Other text becomes a web search.

A browser block opens on the focused pane's host. On a remote host its
pages load through that host: the window's link runs a proxy on this
machine's loopback, and the host connects to each page's server, so the
host's `localhost` and the names and addresses of its networks load as
they would there. The toolbar names the host (`.kit-web-via`). The host's
`access.toml` decides where it connects with `forward`: `"any"` (the
default), `"private"` (the host itself and private networks), `"local"`
(the host itself) or `"off"`, which loads pages from this machine as a
host running an older Tern does. Pages load this way on macOS 14 and later
and on Linux; Windows, iOS, Android and ABKit's separate host process
(ABHost) on macOS load them from this machine, reaching only the host's
`localhost` through the link.

Wherever the window runs (iOS and Android included), a remote host's
`file://` addresses and its `localhost`, `127.0.0.1` and `[::1]` `http://`
addresses load from that host. A file loads with a media type by its
extension, and what it loads by relative address beside it or in folders
under it (styles, scripts, ES modules, images, other pages) comes from the
host too; nothing above the page's folder is served. A `localhost` page
reaches the host's port over the link, WebSockets included, where `forward`
lets the host connect to its own loopback. The address bar keeps showing
the host's address. Addresses a page writes into its own links or scripts
as `http://localhost:…`, and `https://localhost`, still load from this
machine.

Settings › Hosts › Browser blocks › Remote panes reach localhost on picks
the machine: **Remote host** (the default) as above, or this machine, where
a remote pane's pages reach `localhost`, its subdomains, `127.0.0.0/8` and
`[::1]` on the machine the window runs on, while its other addresses and
its `file://` ones still load from the host.

`address` does nothing when the focused pane is not a browser block. Its
parser also accepts and ignores trailing words; they have no effect.
Both commands settle for 450 ms. This is not a real-time page-load wait:
there is no browser readiness command or network timeout in this family.
They are not restricted to desktop builds, but do not run in the web client.

## Reporting a page

Headless runs show a page card rather than a native web view. `webview`
sends the events a native page would report; it does not load a website or
execute its JavaScript. The command also works in a live window.

| Command | Does |
| --- | --- |
| `webview <selector> title <text>` | Reports the page title. |
| `webview <selector> url <text>` | Reports the current address, for example after a redirect. |
| `webview <selector> loading <progress>` | Reports loading progress from `0` to `1`; `1` finishes loading. |
| `webview <selector> failed <message>` | Reports a load failure and ends loading. |
| `webview <selector> history <true\|false> <true\|false>` | Sets whether Back and Forward are available, in that order. |
| `webview <selector> focus <on\|off>` | Reports whether the page has keyboard focus. |
| `webview <selector> new-window <url>` | Reports a request to open another page; ordinarily opens a browser block beside this one. |
| `webview <selector> inspector-page <url>` | Reports the page's Web Inspector as a page at this address (WPE WebKit's inspector server); opens a browser block on it beside this one. |
| `webview <selector> inspector-unavailable <message>` | Reports that the page's Web Inspector cannot open in Tern; shows the message as a toast. |
| `webview <selector> security-key` | Reports that the page asked for a security key or passkey (WebAuthn) and the engine refused it; shows the note under the toolbar offering **Open in default browser**. |
| `webview <selector> media-blocked <hint>` | Reports that the page tried to play audio or video the engine cannot load (WebKitGTK on Linux); shows the hint in a note under the toolbar, with **Open in default browser**. |
| `webview <selector> icon <url>` | Reports the page's icon address; its tab shows it once loaded. A `data:` image shows at once, and headless sessions load nothing else. |

The selector targets the first matching element that has a web view.
For the focused browser block, use `".tn-pane.on .kit-web-page"`; for a
floating browser, use `".tn-pane.pip .kit-web-page"`. A malformed selector or
one with no matching web view fails the command. Text forms require exactly
one argument, so quote titles, messages and URLs containing spaces. Progress
outside `0`–`1`, missing arguments and invalid flags also fail.

Reports are applied without waiting for a real page to load. An empty URL
or `about:blank` report leaves the stored address unchanged. A progress
report below `1` starts or continues loading; starting loading after it has
ended clears the previous error. Title, URL, progress, failure and history
reports update the session's page so other windows of that session see them
too. For a browser driven by browser automation, `new-window` is recorded as
a report instead of opening a block.

## Security keys and passkeys

On macOS, WebKit serves security keys (YubiKey and other FIDO keys) and
passkeys only to browsers Apple has granted its browser public-key-credential
entitlement, which Tern doesn't have. When a page's security key or passkey
request is refused, the browser block shows a note under its toolbar with an
**Open in default browser** button, which opens the page in your system
browser, where you can sign in with the key. The note closes with its ✕
button and goes away when the page loads again. Silent passkey autofill
requests (`mediation: "conditional"`) and requests the page aborts itself
don't show it. Linux and Windows browser blocks don't show the note.

## State and examples

`tern ctl state` reflects the new block through `focused.id`,
`focused.label`, `panes` and the tab's pane count. `focused_element` shows
address-field focus. There is no dedicated browser-page entry in `state`;
use `tern ctl stats` and its `webviews` entries for the reported address,
title and native-page focus. Page errors and navigation controls are visible
in the block itself.

This toolbar scene follows `browser-toolbar.txt` in Tern's goldens:

```text
ready
browser open "example.com"
webview ".tn-pane.on .kit-web-page" url "https://example.com/"
webview ".tn-pane.on .kit-web-page" title "Example Domain"
webview ".tn-pane.on .kit-web-page" history true false
webview ".tn-pane.on .kit-web-page" loading 1
browser address
shot browser-toolbar
```

## See also

- [Harness Commands](/notes/tern/scripts/harness/): page reports, input and screenshots.
- [Control Commands](/notes/tern/scripts/control/): inspecting web views with `stats`.
- [Pictures in Picture](/notes/tern/scripts/pip/): floating browser blocks.
- [Debugging](/notes/tern/guides/debugging/): driving a window from a script.
