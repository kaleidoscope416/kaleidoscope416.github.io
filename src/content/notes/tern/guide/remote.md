---
title: "Remote Hosts and Phones"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Tern can show the sessions of another machine in your window, as if they
ran locally: their shells, agents and files run there. Phones and tablets
work the same way, with your computer as the host.

## Adding a host

**Add remote host…** ⌃⌘N (Ctrl+Shift+Y) sets a machine up over your own
`ssh`, so your `~/.ssh/config`, keys and jump hosts apply. It logs in,
installs Tern there if needed (in your home folder, never with `sudo`),
starts Tern's remote service as your user, adds this device's key to the
host's `authorized_keys` and pins the host's key. The same from a shell:

```sh
tern remote setup [user@]HOST[:SSH-PORT]
```

Tern then connects over UDP port 8376, or through Stencil's relay when that
port can't be reached.

On macOS, nobody needs to sign in at the desktop, and closing SSH or signing
out of the desktop doesn't stop the service. Run **Add remote host…** again
to move an older installation out of the desktop session; its host key stays
the same. By default, a desktop sign-in or another SSH setup starts the
per-user service after a reboot. For unattended startup, opt in below.

## Working with hosts

| Command | Does |
| --- | --- |
| **Switch host…** ⌃⌘H (Ctrl+Shift+J) | Show another host's sessions |
| **Switch host window…** | Show another of the current host's windows here: the sessions its window there runs, or those a window left running |
| **New session on host…** | Start a session there |
| **Disconnect from host…** | Close the connection; the host's programs keep running |
| **Forget saved host…** | Remove a host from the list |
| **Update remote host…** | Update a host running an older Tern (also **Update** on its row in Settings › Hosts, or `tern remote update HOST`): it installs the newest build there, no sign-in needed, and your sessions there carry on |

Connecting opens a session of your own on the host when it kept none for
this window. If the host's other windows run sessions, **Add remote host…**
then offers them: pick one to attach to it instead (the window remembers
the choice), or press Esc to keep the new session. From a shell:

```sh
tern remote windows HOST          # the host's windows and what they run
tern remote attach HOST [WINDOW]  # show one of them in Tern
```

`tern remote attach` picks the window running sessions when there's only
one and asks which otherwise; `1` names the host's first window.

The Files pane works on the host's files; **Files: Upload files to remote
folder…** and **Files: Download to this machine** copy between machines.
In a shell on the host, `tern download PATH` and `tern upload` do the same.

Settings › Hosts lists the hosts you use, the ones in your SSH config, and
the host keys Tern has pinned. **Connection notices** says when a host
can't be reached or drops. **Remote panes reach localhost on** picks whose
`localhost` a remote pane's browser blocks open: the remote host's (the
default) or this machine's. Settings › Sessions › At launch › Reconnect to
remote hosts attaches the hosts the last window used when Tern starts.

## Starting an unattended Mac at boot

To host **your own account** after a reboot *before any login*, run this on
the Mac as yourself. Don't use `sudo`:

```sh
tern remote install --user --at-boot
```

It starts the same service now and adds an `@reboot` entry to your own
crontab. Your host key and authorized clients stay the same. To stop
starting it at boot, remove the Tern `@reboot` line with `crontab -e`.
If this Mac doesn't allow your account to use cron, Tern reports the
failure; the service still runs until reboot. No service can start while
FileVault is waiting for the startup disk to be unlocked.

### Serving several accounts

Only the **system service** needs administrator installation: it logs clients
in as different local users. To use it instead of the per-user host:

```sh
sudo tern remote install --allow "$(id -un)"
sudo launchctl bootstrap system /Library/LaunchDaemons/so.stencil.tern.remote.plist
```

Both services listen on the same port. If you're switching from the per-user
service, first move `so.stencil.tern.remote.plist` and, if present,
`so.stencil.tern.remote-login.plist` out of `~/Library/LaunchAgents/`. Stop
the loaded job with `launchctl bootout user/$(id -u)/so.stencil.tern.remote`
(use `gui` instead of `user` for an older desktop-only install).

The system service has its own access policy and host key. Verify its new
fingerprint against `sudo tern remote host-key` when reconnecting.

## Serving this machine

Turn on **Settings › Hosts › Sharing › Share sessions** to offer this
computer's sessions to your other devices, on macOS, Linux and Windows
alike. To pair a phone, choose **Connect from mobile…** here and scan the
code with Tern on Android or iOS. Another computer connects with **Add
remote host…** ([Adding a host](#adding-a-host)), which needs an SSH server
on this computer (on Windows, the OpenSSH Server optional feature).

From a shell:

- `tern remote install --user` sets up your own remote service and prints
  the host key fingerprint clients are asked to trust.
- `sudo tern remote install` (macOS and Linux) sets up the system service,
  which lets several users log in. It runs Tern as root, so it runs only a
  copy root alone can change: installed from a Tern you could change (in
  `~/.local/bin`, or an app bundle you own), it copies Tern to
  `/usr/local/lib/tern-remote` (Linux) or `/Library/Application Support/Tern`
  (macOS) and runs that copy, which updates itself. Run it again to move an
  older system service onto the copy.
- `tern remote serve --user` runs the service in the foreground. To find
  its outside address, the service asks public STUN servers (Cloudflare,
  Google, Twilio) about every five minutes, keeps the mapping open with up
  to two that answered in between, and asks the router to forward its port
  (NAT-PMP, PCP, UPnP). `--no-stun` and `--no-portmap` turn those off, for
  a host that clients reach on its LAN or VPN address or through the relay.
- `tern remote host-key --user` prints the host key again.
- `tern remote pair` prints a code that pairs a phone with this computer,
  as **Connect from mobile…** shows it, for a computer without a window.
- `tern remote trust HOST[:PORT] SHA256:…`, on the connecting device, pins
  a host's key as `host-key` printed it.
- `tern remote hosts`, `tern remote discover` and `tern remote forget
  ADDRESS` list saved hosts, find hosts nearby and forget one.

### Host keys and endpoint ids

A host proves itself with a post-quantum host key: Ed448 and ML-DSA-44
signatures together. Its **endpoint id** names that key, so a device that
connects by endpoint id (`user@<endpoint id>`, through the relay) needs no
trust prompt. `tern remote host-key` prints it as 66 hex digits starting
with `01`; the same id also reads as 53 lowercase letters and digits, the
form pairing codes carry:

```json
{"endpoint_id":"01…","fingerprint":"SHA256:…"}
```

A host set up with a Tern from before post-quantum keys makes its new key
the next time its service starts, and keeps its old Ed25519 key beside it.
Until January 7, 2027 the old key vouches for the new one: a device that
pinned the old key connects as before, then moves the host to the new key
on its own (its pin, its saved hosts, its endpoint id) without asking. While
the host still has its old key, `tern remote host-key` also prints it as
`legacy_endpoint_id` and `legacy_fingerprint`. From January 7, 2027 old
keys are refused: a device that has not connected since must connect by the
new endpoint id, or pin the new fingerprint with `tern remote trust`.

## Phones and tablets

Tern for iPhone, iPad and Android drives your computer's sessions. On the
computer, **Connect from mobile…** shows a pairing code to scan with the
app; `tern remote pair` prints one in a terminal. See
[Tern on iPhone, iPad and Android](/notes/tern/guides/mobile/) for getting
the app, pairing and adding hosts by address.

A paired computer reaches the phone while the app is closed: an agent that
starts waiting for you sends a notification, and while agents work a Live
Activity (iOS) or an ongoing notification (Android) shows what they do.
Settings › Agents › Notifications › Live Activity turns that off.

## When a host doesn't connect

```sh
tern remote doctor [user@]HOST
```

tests each step between this machine and the host on its own (the address,
your keys, UDP to the port, the relay, the pinned host key and logging in)
and prints `ok`, `warn`, `FAIL` with the fix, or `skip` for each. On the
host, `tern remote doctor --host` checks the service's side.
