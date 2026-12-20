# Upstream, fork relationship and attribution

## Relationship

**DSHX is a community derivative/fork of DSHA, not the official DSHA app.**

- Upstream project: [DSH-APP/DSHA](https://github.com/DSH-APP/DSHA)
- Original DSHA lineage: [@qiannianhuanxiang](https://github.com/qiannianhuanxiang) and DSHA contributors
- DSHX repository: [ljw02012/DSHX](https://github.com/ljw02012/DSHX)
- DSHX author/maintainer: **aaa67**
- License: MIT (inherited from DSHA; copyright and license notices preserved)

This GitHub repository is maintained as a standalone derivative rather than a GitHub “Fork” button copy, because the source bundles DSHX-specific branding, package identity, mobile plugin and release pipeline changes. DSHX is not affiliated with, endorsed by, or sponsored by DSHA or DeepSeek.

DSHX is based on DSHA source current through build366 (`0.3.6-20261220.1726-dsh0.3.0-rc.4`). It retains DSHA's Android launcher architecture: proot/proroot runtime, offline Ubuntu rootfs installation, DSH runtime packaging, plugin host, backup/restore and diagnostic tools.

## What comes from DSHA (upstream)

- Android launcher/runtime architecture, Gradle project and proot/proroot integration
- Offline Ubuntu rootfs and pinned runtime/tool input pipeline
- DSH Web server lifecycle, plugin host and most build/test gates
- Original plugin system, terminal, backup, device channels and diagnostics
- Historical MIT-licensed code and third-party notices in `THIRD_PARTY_NOTICES.md`

## What DSHX changed (downstream)

- Brand: DSHX name, icon, About page (author aaa67) and launcher boot screen; independent package `com.dshx.android` (build362+)
- UI: refined Material 3 shell, DSHX navigation order and bottom-sheet quick actions, two-column settings tiles, M3 dialogs/inputs; no DSHA sponsor/QQ/site links in the app
- Mobile plugin: removed bundled third-party `dsh-web-mobile`; wrote lightweight DSHX `dshx-mobile` (standalone repo: <https://github.com/ljw02012/dsh-plugin-dshx-mobile>)
- Plugin metadata: visible “DSHA” descriptions changed to “DSHX”; two unused-by-code Cordis row ids renamed to `dshx-*`; backward-compatible protocol constants and `/root/dsha-*` paths retained
- OAuth/native bridge fixes, startup timing and update-check deferral, local test signing policy

## License and notices

The repository retains the upstream MIT license text and third-party notices. Upstream names, trademarks and third-party works remain the property of their respective owners. Local test APKs published under DSHX Releases are signed with a local test certificate and are not official DSHA releases.
