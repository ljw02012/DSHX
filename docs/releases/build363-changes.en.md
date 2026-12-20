# DSHX 0.3.3-20261220.1409-dsh0.3.0-rc.4 / build363

- Sign-in hardening: the delayed popup from the native OAuth recipe now calls `window.DshxNativeBridge.openExternal(url)` directly, opening the system browser through the WebView native message bridge instead of relying on `window.location.assign` interception; any non-local main-frame HTTP(S) navigation is also handed to the system browser. Copy-link continues to use the native clipboard with a “Copied” toast.
- Boot animation and speed: the launch screen uses a DSHX-specific MD3 Expressive intro (springy new icon, bold DSHX wordmark and tagline, tonal glow) and drops the legacy HARNESS line art; minimum splash time is cut from 1200ms to 800ms and exit from 600ms to 450ms with a tighter stagger.
- About cleanup: removed the QQ group constant, opener and `about_qq` layout/binding; only the GitHub repository and issue tracker remain.
- Runtime efficiency: startup update checks stay skipped during cold install/maintenance; the same `com.dshx.android` package and test certificate allow build362 to be updated in place with data preserved.
- Version: versionCode 363 / `0.3.3-20261220.1409-dsh0.3.0-rc.4`. **Not verified / not accepted**: device OAuth return and full unit tests were not run; the local test signature is not an official release.
