---
title: "Live Audio"
pubDate: 2026-12-22
lang: 'en'
published: true
---

A voice conversation needs a microphone and a speaker next to the person
talking. When your program runs on another machine than the Tern its user
looks through (`tern remote`), that Tern can host the call's media: the
WebRTC peer, the microphone and the speaker run there, while your program
keeps the signaling and the conversation. omp's `/live` works this way.

The microphone and speaker always move together. Tern opens the devices its
user picked in Settings › Agents › Live voice (the system's defaults until
then). The peer's offer carries one Opus audio track and an `oai-events` data
channel. Tern ignores what arrives on that channel, since your program reads
the conversation's events another way.

## Feature

List `live-audio` in your `hello`'s `features`. A Tern that can route live
audio lists `live-audio` in its reply, and only then do the messages below
apply. Without it, run the media yourself.

```text
→ ESC _ tsp;q;{"q":"hello","v":[1],"app":"omp","features":["live-audio"]} ESC \
← ESC _ tsp;r;{"r":"hello",…,"features":[…,"live-audio"]} ESC \
← ESC _ tsp;e;{"ev":"audio-endpoints","endpoints":[{"id":"12","label":"can@macbook"}],"active":"12"} ESC \
```

Unlike other events, the live audio events reach you whether or not a surface
of yours is open: the `hello` asked for them.

## Endpoints

```json
{"ev":"audio-endpoints","endpoints":[{"id":"12","label":"can@macbook"}],"active":"12"}
```

`endpoints` lists the Terns on other machines that show your pane and can host
audio: a desktop Tern recent enough to. A Tern on the machine your program
runs on is never listed, as it shares your program's devices.

| Field | Meaning |
| --- | --- |
| `id` | The endpoint, for `live-offer`. It names that Tern's connection: it is good until it disconnects, and a Tern that reconnects is a new endpoint. |
| `label` | Who it is, to show in a picker: the user and machine the connecting Tern runs as (`can@macbook`) when it started in a Tern pane, else the login or SSH key that connected. |
| `active` | The endpoint whose user typed into your pane last, when that user is on another machine; absent otherwise. Default to it: it is likely who asked for the call. |

Tern sends `audio-endpoints` right after the reply to your `hello`, and again
whenever the list or `active` changes.

## Calls

A call is one media connection, named by a `call` token of yours, unique per
connection. Moving a call to another endpoint is a new `call`.

```text
→ {"q":"live-offer","call":"c1","endpoint":"12"}   ← {"r":"live-offer","call":"c1","sdp":"v=0…"}
→ {"q":"live-answer","call":"c1","sdp":"v=0…"}     ← {"r":"live-answer","call":"c1"}
→ {"q":"live-mute","call":"c1","muted":true}       ← {"r":"live-mute","call":"c1"}
→ {"q":"live-close","call":"c1"}                   ← {"r":"live-close","call":"c1"}
```

| Query | What the endpoint does |
| --- | --- |
| `live-offer` | Opens the microphone and speaker, starts its peer, and answers with the peer's SDP offer in `sdp`. The call now belongs to that endpoint. |
| `live-answer` | Applies the remote SDP answer `sdp`. |
| `live-mute` | Stops (`muted:true`) or resumes sending the microphone. |
| `live-close` | Stops the microphone and closes the peer and the speaker. |

Every query is answered with an `r` of the same name carrying its `call`, and
`error` when it failed (no `sdp` then). Every query but `live-offer` goes to
the endpoint that took the call; a query for a call no endpoint holds (never
offered, or already ended) fails with an error, except `live-close`, which
always answers plainly. A `live-offer` naming no current endpoint, or a
`call` already offered, fails. A query without its `call` (or a `live-answer`
without `sdp`, a `live-mute` without `muted`) gets an `error` event instead.

## Levels and end

```json
{"ev":"live-levels","call":"c1","input":0.12,"output":0.4}
{"ev":"live-ended","call":"c1","error":"the viewer hosting the call disconnected"}
```

`live-levels` reports the RMS level of the call's microphone (`input`) and
speaker (`output`), each in `[0, 1]`, at most 20 times a second while they
change: draw a meter with them.

`live-ended` says a call ended on its own, with why in `error`: its peer
failed, or the endpoint disconnected. Queries the call still waited on are
answered with an error first. A call you closed ends without it. Once your
program is gone (the shell's prompt) or its pane closes, Tern stops its
calls.

A call stays with its endpoint while that Tern's user switches to another
tab or window: only `audio-endpoints` follows what each Tern shows, so such
an endpoint is no longer offered for a new call.
