# DSHX

**DeepSeek Harness for Android — community derivative of DSHA**  
Run the full DeepSeek Harness on an Android phone (arm64, Android 11+) with a bundled Ubuntu environment and a DSH Web UI adapted for touch screens.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/ljw02012/DSHX?sort=date&color=blue)](https://github.com/ljw02012/DSHX/releases)
[![Android](https://img.shields.io/badge/Android-11%2B-3DDC84?logo=android&logoColor=white)](https://github.com/ljw02012/DSHX/releases)
[![arm64](https://img.shields.io/badge/arch-arm64--v8a-lightgrey)](https://github.com/ljw02012/DSHX/releases)

**English** · [简体中文](README-zh.md) · [Changelog](CHANGELOG.md) · [Upstream & attribution](UPSTREAM.md) · [Releases](https://github.com/ljw02012/DSHX/releases) · [Mobile plugin](https://github.com/ljw02012/dsh-plugin-dshx-mobile)

> **DSHX is not the official DSHA app.** It is a community fork/derivative of [DSHA](https://github.com/DSH-APP/DSHA) (which itself descends from [@qiannianhuanxiang](https://github.com/qiannianhuanxiang)'s original DSHA). DSHX keeps the MIT license and upstream credits; it is not affiliated with or endorsed by DSHA or DeepSeek. See [UPSTREAM.md](UPSTREAM.md) for the exact relationship and change list.

## Current build

| Item | Value |
|---|---|
| App | **DSHX** (`com.dshx.android`) |
| Source version | `0.3.6-20261220.1726-dsh0.3.0-rc.4` · build **366** |
| Bundled DSH | 0.3.0-rc.4 · Ubuntu 24.04 arm64 · Node.js 24.22.3 · pnpm 10.34.5 |
| APK | ~555 MiB, Android 11+ (API 30), arm64-v8a |
| Signing | local test certificate SHA-256 `b837214591f2bfdeadbee879ea168ddda12bc57e0c51fcdac32a4281031dfcab` — **local test build, not an official release** |
| UI | refined Material 3; 10 languages (zh / zh-Hant / en / ru / ja / ko / ar / pt / la / fr) |
| Branch | `master` |
| License | MIT (inherited from DSHA; see `LICENSE` and `UPSTREAM.md`) |

Source builds in this repository are **local test-signed prereleases**. The full build and signing pipeline from DSHA is retained under `tools/` and `.github/`; official production signing keys are not included.

## Releases — initial build to current

All releases are published on [GitHub Releases](https://github.com/ljw02012/DSHX/releases). Each release carries the **DSHX APK**, its `.sha256`, the source patch and the Chinese release notes.

| Version | Build | Tag | Highlights |
|---|---:|---|---|
| 0.3.0 | 360 | [v0.3.0](https://github.com/ljw02012/DSHX/releases/tag/v0.3.0) | DSH 0.3.0-rc.4 runtime upgrade; DSHA base build before DSHX rebrand |
| 0.3.1 | 361 | [v0.3.1](https://github.com/ljw02012/DSHX/releases/tag/v0.3.1) | First DSHX-branded build; new icon/About; GitHub Issues instead of QQ; DSHX update feed |
| 0.3.2 | 362 | [v0.3.2](https://github.com/ljw02012/DSHX/releases/tag/v0.3.2) | Independent package `com.dshx.android`; login bridge; first MD3 Expressive pass |
| 0.3.3 | 363 | [v0.3.3](https://github.com/ljw02012/DSHX/releases/tag/v0.3.3) | Native-bridge login fallback; new DSHX boot animation; accessibility/screen-control rename; QQ removed from About |
| 0.3.4 | 364 | [v0.3.4](https://github.com/ljw02012/DSHX/releases/tag/v0.3.4) | Removed third-party `dsh-web-mobile`; wrote DSHX's own lightweight `dshx-mobile`; About page author aaa67; startup badge |
| 0.3.5 | 365 | [v0.3.5](https://github.com/ljw02012/DSHX/releases/tag/v0.3.5) | Aurora-glass experiment, DSHA→DSHX visible plugin copy, About QQ override fixed, mobile plugin gestures/observer performance |
| 0.3.6 | 366 | [v0.3.6](https://github.com/ljw02012/DSHX/releases/tag/v0.3.6) | Reverted glass to **refined Material 3**; DSHX navigation (Workbench→Plugins→Terminal→Settings), M3 bottom-sheet quick actions, two-column settings tiles; `dshx-mobile` 0.2.0 |

Full per-build notes: [CHANGELOG.md](CHANGELOG.md) and `docs/releases/buildNNN-changes.*.md`.

## What changed in DSHX versus DSHA

DSHX reuses DSHA's Android packaging, proot/proroot runtime, offline Ubuntu rootfs pipeline and DSH plugin host — those are **upstream DSHA work** and remain credited in [UPSTREAM.md](UPSTREAM.md). DSHX's own changes include:

- **Brand and identity**: app name `DSHX`, own icon and boot screen; independent package `com.dshx.android`; About page written for DSHX with author **aaa67**. QQ group / DSHA sponsor content and DSHA site links are removed from the app.
- **Refined Material 3 UI**: flat M3 top app bar with DSHX avatar, standard full-width Material 3 navigation bar with labels, tonal cards with 24dp radius + 1dp outline, M3 bottom-sheet quick actions, 2-column settings tile control centre, M3 dialogs and inputs — no neon gradients or glass blur.
- **DSHX navigation logic**: bottom navigation ordered **Workbench (launch) → Plugins → Terminal action → Settings**; top-bar “+” opens a grouped Material 3 bottom sheet (Workbench / DSHX); settings modules are control-centre tiles instead of DSHA's vertical list.
- **Own mobile plugin**: removed DSHA's bundled third-party `dsh-web-mobile` (about 847 KB client plus server routes) and replaced it with DSHX-authored **`dshx-mobile` 0.2.0** — Material 3 drawer/composer/header/right panel, edge-swipe drawer, keyboard avoidance via `visualViewport`, Enter-newline for Lexical, attach button, passive listeners and an observer that disconnects once AppFrame is found. Standalone repo: [dsh-plugin-dshx-mobile](https://github.com/ljw02012/dsh-plugin-dshx-mobile).
- **Plugin copy cleanup**: built-in plugin descriptions that said “DSHA …” now say “DSHX …”; two internal Cordis row ids were renamed to `dshx-*`; protocol constants and `/root/dsha-*` compatibility directories are kept so upgrades and old profiles keep working.
- **Login and About fixes**: OAuth popup routes through the native bridge to the system browser; About dialog no longer shows a QQ group (“反馈与问题 / Issues & feedback”); author `aaa67` is shown in About.
- **Startup and efficiency**: splash minimum 800→520 ms, exit 450→280 ms, shorter entrance stagger; startup update check delayed to 20 s; mobile plugin avoids polling and long-lived subtree observers.

## Install

1. Open [Releases](https://github.com/ljw02012/DSHX/releases) and download `DSHX-…-signed-local-test.apk` plus its `.sha256`.
2. Verify the SHA-256. The APK is signed with the **local test certificate** above; it does not replace an official DSHA install signed with the upstream certificate.
3. Android 11+ / arm64 only. First launch unpacks and verifies the bundled Ubuntu environment; the Web UI starts in the background.
4. Builds with `com.dshx.android` can overwrite each other (build362 and newer) while preserving app data. Installing alongside an official DSHA package is possible only when package names differ; data/grants are not inherited.

## Build from source

The repository keeps the Android Gradle project, tools and test gates. Large pinned runtime/rootfs assets (`dsh-runtime.bin`, `offline-rootfs.bin`, `ubuntu-tools.bin`, pnpm/python/adb/gh archives) are excluded from git per `.gitignore` and must be restored into `app/src/main/assets` before assembling an APK. See [BUILD.md](BUILD.md), [AGENTS.md](AGENTS.md) and [docs/fixed-build-inputs.md](docs/fixed-build-inputs.md).

## Repository map

- `app/` — Android app (Java/XML), boot screen, Material 3 shell, runtime installers, built-in plugins
- `app/src/main/assets/builtin-plugins/dshx-mobile/` — DSHX-authored mobile Web UI plugin (also published independently)
- `tools/` — build gates, asset/runtime descriptor generators, release checks
- `docs/releases/` — per-build notes in 10 languages
- `ci/` — release identity and input locks
- `CHANGELOG.md` — build history
- `UPSTREAM.md` — DSHA fork/attribution details

## Credits and license

- **DSHA** — the Android launcher project this repository is forked from: <https://github.com/DSH-APP/DSHA>
- **Original DSHA author** — [@qiannianhuanxiang](https://github.com/qiannianhuanxiang) and DSHA contributors
- **DeepSeek Harness** — <https://github.com/deepseek-ai/deepseek-harness>
- **DSHX changes** — author **aaa67**, 2026
- License: **MIT** (see [LICENSE](LICENSE)); upstream third-party notices remain in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
