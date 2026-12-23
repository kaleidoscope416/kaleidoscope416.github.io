---
title: "Tern on iPhone, iPad and Android"
pubDate: 2026-12-22
lang: 'en'
published: true
---

Tern on a phone or tablet is a window onto the sessions of your computer:
the terminals, agent chats and tabs run on the computer, and the app shows
and drives them over Tern's remote connection. This page covers getting the
app, pairing it with a computer, and adding hosts by hand.

## Getting the app

Tern ships to mobile with every release (see the release notes), from the
same place as the desktop builds:
[build.stencil.so/tern](https://build.stencil.so/tern).

| Platform | What you get |
| --- | --- |
| iPhone and iPad | A TestFlight beta. The product page links it under iOS; on an iPhone or iPad the page's download button opens it. The invite is [testflight.apple.com/join/YsjtxpR9](https://testflight.apple.com/join/YsjtxpR9). Install Apple's TestFlight app first. |
| Android (arm64) | An APK on the product page. Android installs it once you allow installing apps from your browser. The app does not update itself: install the next release's APK over it. |

## Pairing with your computer

Pairing needs Tern on the computer and the app on the phone, nothing else.

1. On the computer, open the command palette and choose **Connect from
   mobile…**.
2. If remote access is off, the sheet says so: choose **Allow connections
   from your devices**. This installs and starts your own remote service, as
   `tern remote install --user` would.
3. The sheet shows a QR code with the computer's name and a countdown. A
   code works once, for 10 minutes; **New code** replaces it.
4. On the phone, open Tern and tap **Scan the code**, or point the Camera app
   at the code and open the link in Tern.
5. The sheet turns to **Connected** and closes. Your sessions appear on the
   phone.

On a computer without a window (a server you reach over SSH), run
`tern remote pair` in its shell instead: it prints the code in the terminal,
with its link below, under the same rules. Your own remote service must be
running there (`tern remote serve --user`, or `tern remote install --user`).

The code carries the computer's host key, so the phone trusts that computer
without asking, and its addresses on each private network it is on; the
phone connects by whichever answers first. Pairing adds the phone's key to
your `authorized_keys`, so later connections need no code.

## Adding a host by address

On the phone's first screen, **Add a host by address** connects to a host
you name instead of scanning a code.

## Notifications and the Live Activity

A paired computer reaches the phone while Tern is closed there:

- An agent that starts waiting for you (an approval, a question) sends a
  notification. Tap it to open its pane.
- While agents work, the Lock Screen shows a Live Activity with what they
  are doing, one per computer, and **Allow** and **Deny** when one asks for
  approval. On an iPhone (iOS 17.2 or later) it is also in the Dynamic
  Island; on Android it is an ongoing notification, a Live Update on
  Android 16.

**Settings › Agents › Notifications** on the phone chooses what it gets:
**Needs attention** (on), **Turn finished** (off) and **Live Activity**
(on). With the first two off, no computer reaches the phone.

The phone is told only when nothing nearer to you is:

| Where you are | What the phone does |
| --- | --- |
| Tern is in front on the phone | Tern shows everything itself and runs no Live Activity. A wait you leave unanswered for 30 seconds is sent as a notification all the same. |
| At the computer: you touched its keyboard or pointer within the last minute, and Tern has a window open there (macOS and Windows) | Nothing. Tern tells you on the computer. No notification is sent and no Live Activity is started, however long you stay. |
| Away from both | A notification as soon as an agent waits, and a Live Activity while agents work. |

A minute after you stop using the computer, the phone hears about whatever
still waits, and the Live Activity starts if agents are still at work. Come
back, and the phone goes quiet again; a Live Activity that is already
showing stays and keeps up without a sound.

The Live Activity ends when you open Tern on the phone, or three minutes
after the last agent stops. On Linux, Tern cannot tell whether you are at
the computer: its focused window holds a notification back for 30 seconds
instead.
