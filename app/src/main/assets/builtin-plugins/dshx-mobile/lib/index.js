/**
 * DSHX mobile adaptation (host half).
 *
 * The legacy DSHA mobile plugin carried server routes, response compression
 * and a large client bundle. DSHX replaces it with this small, self-written
 * client-only plugin: the host half only reserves the Cordis row, while the
 * browser half (lib/client.js) adapts the Web UI for touch phones.
 */
export const name = 'dshx-mobile';

export function apply() {
  // Intentionally empty: all adaptation rides the host Web UI and native
  // WebView bridges without custom persistence or background routes.
}
