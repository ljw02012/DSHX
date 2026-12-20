# DSHA 0.3.0-20261216.0755-dsh0.3.0-rc.2 / build359

- Bundled DSH upgraded from 0.2.2-rc.1 to 0.3.0-rc.2; 61 active runtime patches and specialized patches are re-anchored to rc.2, with the host manifest covering 255 items.
- Node runtime pinned: Node 24.22.3 is locked, with Node runtime gates, install layout, preparation stamp and APK source-byte digest gate.
- rc.2 adaptations: bridge authentication, WebServer admission, task notifications, status-overlay, launch-target, fs-search-scope, conversation-stop, profile-settings and RuntimeTrial; bundled plugins and mcp-version-negotiation adapted; new user-only skill approval patch.
- Fixed the LAN settings write-back contract used during first-run environment preparation: `RuntimeTools` now accepts only the bundled `0.3.0-rc.2` and requires all five contract anchors; `DshVersionPolicy` now recognizes rc.2, avoiding `LAN_SETTINGS_VERSION` failures when the version or anchors did not match.
- **Not verified / not accepted; local test-signed prerelease**: full validation of the real rc.2 runtime archive and test fixtures, cross-version data compatibility and legacy recovery is still incomplete; the APK was built locally with `verifyWebLanguages` skipped because four languages still lack rc.2 copy, and device acceptance is still pending. This package is not an official release and has not passed full acceptance.
