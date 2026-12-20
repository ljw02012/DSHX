# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- Bundled DSH upgraded from 0.2.2-rc.1 to 0.3.0-rc.2; 61 active runtime patches and specialized patches are re-anchored to rc.2, with the host manifest covering 255 items.
- Node runtime pinned: Node 24.22.3 is locked, with Node runtime gates, install layout, preparation stamp and APK source-byte digest gate.
- rc.2 adaptations: bridge authentication, WebServer admission, task notifications, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings and RuntimeTrial; bundled plugins and mcp-version-negotiation adapted; new user-only skill approval patch.
- **Not verified / not accepted**: full validation of the real rc.2 runtime archive and test fixtures has not been completed; no Android/device/APK build was run; Schedule/SQLite cross-version data compatibility and legacy recovery are unverified. This build is not released and has not passed full acceptance.
