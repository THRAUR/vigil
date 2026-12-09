<p align="center">
  <a href="https://thraur.github.io/vigil/"><img src="docs/assets/social.png" width="100%" alt="Vigil: lid closed, still working. A sun rising behind a closed MacBook on a night sky."></a>
</p>

<p align="center">
  <b>Keep your Mac running with the lid closed, for exactly as long as something needs it.</b><br>
  A native macOS menu-bar app and command-line tool, written in Swift.
</p>

<p align="center">
  <a href="https://github.com/THRAUR/vigil/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/THRAUR/vigil?style=flat-square&color=FFD14D&labelColor=1B1F55"></a>
  <img alt="macOS 27 or later on Apple Silicon" src="https://img.shields.io/badge/macOS-27%2B%20Apple%20Silicon-343B8F?style=flat-square&labelColor=1B1F55">
  <img alt="Swift 6" src="https://img.shields.io/badge/Swift-6-FF8A3D?style=flat-square&labelColor=1B1F55&logo=swift&logoColor=white">
  <img alt="68 unit tests" src="https://img.shields.io/badge/unit%20tests-68-8FD3FF?style=flat-square&labelColor=1B1F55">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-C3CAD6?style=flat-square&labelColor=1B1F55"></a>
</p>

<p align="center">
  <a href="https://thraur.github.io/vigil/"><b>Website</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#use">Use</a> ·
  <a href="#claude-code">Claude Code</a> ·
  <a href="#safety">Safety</a> ·
  <a href="#how-it-works">How it works</a>
</p>

## What it does

Close a MacBook and it goes to sleep. That's usually right, but not when a Claude Code agent is
halfway through a task, a Blender render has hours left, or a big upload is still going.

Vigil keeps the Mac awake with the lid closed while something needs it, and lets it sleep again as
soon as the last job finishes, even inside your bag. It's one native Swift binary of about 1 MB that
uses about 12 MB of memory. It's event-driven, with no polling, so it sits at 0% CPU at rest.

<p align="center">
  <img src="docs/assets/menu.png" width="440" alt="Vigil's menu: awake with the lid closed, holding the Mac for a Blender render and a Claude Code session, with Keep Awake, timers and the safety settings.">
</p>

## Highlights

- **Only while it's needed.** Every job takes a *hold*: a timer, a running command, a Claude Code
  session, or you pressing Keep Awake. The Mac sleeps when the last hold ends.
- **Made for coding agents.** Optional Claude Code hooks hold the Mac awake while a session works,
  and let go when it stops, crashes or goes idle.
- **Never stuck on.** A watchdog, a crash handler, signal handlers and a reset at every boot all
  turn sleep back on. The watchdog reacted 0.16 s after the app was killed.
- **Careful by default.** It steps aside on low battery, when the Mac gets hot, and in Low Power Mode.
- **Small, native and tested.** Swift 6 with AppKit and IOKit, no third-party dependencies, and
  68 unit tests on its core logic.
- **Least privilege.** One sudoers line allows exactly two `pmset` commands and nothing else.

**Requires** an Apple Silicon Mac on macOS 27 or later (that's what it's built and tested on), and
an admin password once, during install.

## Install

```bash
curl -fsSL https://raw.githubusercontent.com/THRAUR/vigil/main/get.sh | bash
```

This downloads the latest release (no Xcode needed) and runs its `install.sh`, which does the
following:

- Copies `Vigil.app` to `~/Applications`, and links the `vigil` command into
  `/opt/homebrew/bin` (or `/usr/local/bin`) if one of those folders exists and is writable.
- Asks for your password **once**, to install two root-owned files:
  - `/etc/sudoers.d/vigil`, which allows exactly
    `<you> ALL=(root) NOPASSWD: /usr/bin/pmset -a disablesleep 0, /usr/bin/pmset -a disablesleep 1`.
    sudo matches the arguments exactly, so no other `pmset` call is allowed.
  - `/Library/LaunchDaemons/local.vigil.bootreset.plist`, which runs `pmset -a disablesleep 0`
    at every boot.
- Starts the watchdog and the app (and sets the app to launch at login), then runs `vigil doctor`.

From source instead (needs Xcode or the Command Line Tools with Swift 6):

```bash
git clone https://github.com/THRAUR/vigil && cd vigil && ./install.sh
```

To uninstall (asks for sudo once; add `--purge` to also delete settings and logs):

```bash
~/Applications/Vigil.app/Contents/Resources/uninstall.sh
```

## Use

The menu bar shows a ☾ moon while the Mac sleeps normally and a ☀︎ sun while Vigil keeps it
awake. The sun gets a small battery badge on battery. A thermometer, battery or pause icon means
something wants the Mac awake but a safety rule paused it. ⚠︎ means the flag can't be set; the
menu says why.

From the menu you can:
- toggle **Keep Awake**, start a **Keep Awake For** timer (30 min to 4 h), or **Let It Sleep**
  (release everything);
- see every hold, with its reason and time left, and release any one of them;
- change the safety settings and launch at login, and open the log.

```bash
vigil status                         # what's holding the Mac awake, and the flag as the system reports it
vigil on / vigil off                 # Keep Awake / Let It Sleep
vigil hold --for 2h --reason render  # a timed hold
vigil hold --pid 4242 --for 6h       # until that process exits (at most 6 h)
vigil run -- blender -b scene.blend -a        # hold exactly while a command runs
vigil release ID | --all             # release one hold (by id or unique prefix), or all
vigil config                         # list settings; vigil config battery-floor 25 changes one
vigil doctor                         # check every piece of the install, changes nothing
vigil log -f                         # follow the log
```

### Claude Code

Claude Code support is optional, and it never changes your settings without asking:

```bash
vigil install-hooks      # shows the ~/.claude/settings.json diff, asks, keeps a backup
vigil uninstall-hooks
```

Each Claude Code session then holds the Mac awake while it works:

| Hook event | What Vigil does |
|---|---|
| UserPromptSubmit | acquires the session's hold |
| PreToolUse | refreshes the hold (it re-creates it if the agent had dropped it, but never if *you* released it) |
| Stop | releases the hold, unless the turn left background tasks running; then it keeps holding until they report back |
| StopFailure, SessionEnd, idle or permission notifications | release the hold (Stop doesn't fire when you press Esc) |

A crashed session also lets go: each hold watches its `claude` process. Holds with no activity for
2 hours are released. Hooks are silent, take about 10 ms, and never start the app, so quitting
Vigil means off.

## Safety

These rules pause the flag even while holds exist. The holds stay, and the flag comes back when
the condition clears.

| Rule | Default |
|---|---|
| Battery floor | on battery, sleep at or below 20% (Off, or 10 to 50%) |
| Thermal cutoff | sleep at `serious` (or only at `critical`); resume after 2 minutes cooler. MacBook Airs are fanless. |
| Low Power Mode | pause while it's on |
| Only while plugged in | off |
| Display off when the lid closes | on (skipped with an external display) |
| Sleep when holds end with the lid closed | on: `pmset sleepnow` after 10 s, because other apps' assertions can otherwise keep a closed Mac awake. This is verified to be necessary. |
| Mac mini mode | off: stay awake whenever plugged in |

**Never stuck on:**
- A watchdog LaunchAgent clears the flag the moment the app dies, or after 90 s without a heartbeat if it hangs.
- The app clears it on quit, on SIGTERM, SIGINT and SIGHUP, and when it starts with nothing to hold.
- A crash handler clears it too.
- The boot-time reset clears it at every boot.

**Recovery:** if the Mac ever refuses to sleep, run `sudo pmset -a disablesleep 0`. Vigil treats
that as "Let it sleep" and doesn't fight it. A reboot also clears it. macOS saves the flag in
`/Library/Preferences/com.apple.PowerManagement.plist`, so it is the boot-time reset that makes the reboot work.

## How it works

On Apple Silicon, only the kernel's `SleepDisabled` flag survives closing the lid; `caffeinate`
and power assertions don't. Vigil sets it with `sudo -n pmset -a disablesleep 1|0` and reads it
back after every write, from both the kernel (IOPMrootDomain) and `pmset -g`. The menu always
shows what the system reports, not what Vigil intended.

**Holds.** The flag is on while at least one hold exists. Holds are keyed, so acquiring the same
key again refreshes it rather than stacking.

<p align="center">
  <img src="docs/assets/holds.png" width="100%" alt="A timeline of one evening: a 30-minute timer, two Claude Code turns and a Blender render overlap, so the Mac stays awake from 20:10 until the render ends at 23:20, through the lid closing at 22:15, then sleeps 10 seconds later.">
</p>

| Kind | Made by | Ends |
|---|---|---|
| manual | Keep Awake, `vigil on` | when you release it |
| timed | timers, `hold --for` | at its deadline (wall clock, so time asleep counts) |
| process | `hold --pid`, `run` | when the process exits |
| session | Claude Code hooks, `acquire --session` | on release, when its process exits, or after 2 h idle |

**One binary, three roles.** The same executable is the menu-bar app, the `vigil` command and the
watchdog, picked by how it's launched. The core logic (holds, safety rules, parsing, hook
settings) lives in `VigilCore`, a Foundation-only module with no UI, which is what the tests cover.

<p align="center">
  <img src="docs/assets/parts.png" width="100%" alt="How the parts fit: the menu bar, the vigil command and the Claude Code hooks talk to the app's engine over a Unix socket; the engine also listens to macOS events, turns sleep off through sudo pmset and reads the kernel flag back; a watchdog and a boot-time reset clear the flag.">
</p>

**Events, not polling.** The app reacts to:
- IOKit power-source and lid notifications;
- NSWorkspace sleep and wake;
- thermal and Low Power Mode notifications;
- process-exit events.

The only clocks are a 30 s heartbeat and a timer for the next deadline. After a crash, launchd
restarts the app, and it restores holds from the same boot.

**Files:**
- `~/Library/Application Support/Vigil/` holds the state, the heartbeat and the socket.
- `~/Library/Logs/Vigil/vigil.log` records every change.
- `~/Library/LaunchAgents/local.vigil*.plist` are the two LaunchAgents.

## Design notes

The hard parts, and how Vigil handles them:

- **Finding a switch that survives the lid.** `caffeinate` and power assertions are ignored once
  an Apple Silicon MacBook's lid closes. The kernel's `SleepDisabled` flag is the one thing that
  works, so Vigil is built around it.
- **Making a sticky switch safe.** That flag stays on until someone turns it off, even across a
  reboot. So Vigil has four separate ways to turn it back off: the watchdog, clean exits, a crash
  handler and the boot reset. The watchdog was tested by killing the app and by freezing it.
- **Trusting the system, not itself.** After every change it reads the flag back from the kernel
  and from `pmset`, and the menu shows what they report.
- **Agents don't always say goodbye.** Claude Code's `Stop` hook doesn't fire when you press Esc,
  so Vigil also listens for failures, session ends and idle prompts, watches the `claude` process,
  and expires holds after 2 idle hours.
- **Other apps can keep a closed Mac awake.** When the last hold ends with the lid closed, Vigil
  puts the Mac to sleep itself after 10 s. Testing showed this step is needed.
- **Asking for as little power as possible.** The only privileged action is two exact `pmset`
  commands, and the installer shows the full rule before asking for a password.

## Develop

```bash
make test         # 68 unit tests: holds, refcounting, safety hysteresis, watchdog, hook policy, settings.json edits
make app          # build.noindex/Vigil.app (ad-hoc signed; .noindex keeps it out of Spotlight)
make release      # dist/Vigil.zip, the release asset that get.sh installs
make icon         # redraw Resources/Vigil.icns from scripts/make-icon.swift
make site-images  # re-render the README's pictures and the link preview from the website in docs/
./install.sh --update   # reinstall the app without touching the privileged parts (no sudo)
```

The website at [thraur.github.io/vigil](https://thraur.github.io/vigil/) is plain HTML, CSS and
JavaScript in `docs/`, served by GitHub Pages. Its menu is a working copy of the app's, using the
same wording.

Test mode runs the app, watchdog, CLI and hooks without sudo or the real flag:

```bash
export VIGIL_HOME=/tmp/vt VIGIL_FAKE_FLAG=/tmp/vt/flag VIGIL_CLAUDE_SETTINGS=/tmp/vt/settings.json
```

The `VIGIL_HOME` path must be short, because Unix socket paths are limited to 104 bytes. To check
lid behaviour on real hardware, run `scripts/lid-test.sh`, close the lid, and read
`~/vigil-lid-test.log` afterwards.

Verified on a MacBook Air M3 running macOS 27.0.1:
- **Lid closed:** 11 minutes on battery with a logger writing every 10 s. The Mac slept 15 s
  after the hold ended.
- **Watchdog:** after `kill -9` of the app it cleared the flag in 0.16 s, and it caught a frozen
  app at 92 s.
- **Timed hold:** ended on time.
- **Claude Code hooks:** a turn acquired its hold and released it.

## Credits

Vigil combines ideas from four MIT-licensed projects:

- [Adrafinil](https://github.com/kageroumado/adrafinil): activity-scoped, refcounted holds and agent hooks.
- [Lidless](https://github.com/nghialuong/Lidless): heartbeat watchdog, pause when hot, low-battery cutoff.
- [Mac mini Mode](https://github.com/Pama-Lee/MacMiniMode): awake on AC, display off with the lid closed, health check.
- [Sleepless](https://github.com/Aboudjem/Sleepless): a sudoers rule limited to two exact commands.

MIT licensed; see [LICENSE](LICENSE).
