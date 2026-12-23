---
title: "Troubleshooting"
pubDate: 2026-12-22
lang: 'en'
published: true
---

## macOS permissions

macOS asks before programs reach your local network, read some folders or
start quickly. Programs you run in Tern run in Tern Daemon, so both Tern
and Tern Daemon need these permissions. **Set up macOS permissions** (in
the palette, or Settings › General › System › macOS permissions) grants
them in one place:

- **Local Network**: programs in Tern reach machines on your network
  (other computers, OrbStack and multipass VMs, devices). Without it, they
  fail to connect to local addresses.
- **Full Disk Access**: programs read every folder, including ones macOS
  protects.
- **Developer Tools**: new programs start at once.

If **Start at login** is greyed out, Tern's background items are off in
System Settings › General › Login Items & Extensions: turn them on there
first.

## Linux

- **Start at login** (Settings › Sessions › Daemon) writes an autostart
  entry to `~/.config/autostart` (`$XDG_CONFIG_HOME/autostart`). A desktop
  that turned the entry off (`Hidden=true` or
  `X-GNOME-Autostart-enabled=false`) shows the switch off; turn it on again
  in Tern or in your desktop's startup settings.
- **Notifications** go through the desktop's notification service
  (`org.freedesktop.Notifications` on D-Bus). Without a notification daemon
  running, agent and program notifications don't show as system
  notifications.
- **The tray icon** needs a desktop with a status notifier tray, such as
  KDE Plasma.
- **Rendering**: if windows draw slowly or not at all, Settings › Advanced
  › Rendering › Renderer picks another renderer. Drawing on the GPU needs
  Mesa's Vulkan driver.

## Programs ended when the window closed

Settings › Sessions › Daemon says whether the session daemon runs. When it
says **Unavailable**, programs end with the window. Quitting and opening
Tern again, or `tern restart` from a shell, starts Tern again as installed
now. **Restart session daemon** restarts a running daemon as the build you
run now; your programs keep running on macOS and Linux.

## Remote hosts

`tern remote doctor [user@]HOST` checks each step of the connection and
says which one fails, with the fix. See [Remote Hosts and
Phones](remote.md#when-a-host-doesnt-connect).

## Logs

Every Tern process (windows, the session daemon, remote and web servers)
keeps a log, with crashes and their backtraces:

| System | Folder |
| --- | --- |
| macOS | `~/Library/Logs/Tern` |
| Windows | `%LOCALAPPDATA%\Tern\Logs` |
| Linux | `~/.local/state/tern/logs` |

**Open logs and app state** (also Settings › Advanced › Diagnostics) opens
the logs folder in the Files pane, with a snapshot of what Tern shows now
beside it. The `STENCIL_LOG` environment variable sets how much the logs
record. **Open app data folder** opens Tern's state folder.

Settings › Advanced › Diagnostics › Send crash reports sends a stack
trace, recent log lines and system and GPU details to Stencil when Tern
crashes or the desktop interface stops responding during an update. When
sending is off, reports stay in the logs folder.

## Reporting a problem

Include the version (Settings › General) and the log of the process that
misbehaved. **Help & documentation** opens these docs.
