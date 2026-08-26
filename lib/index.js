// Host side of dsh-approval-overlay.
// This package is a browser-first client plugin: all behavior lives in
// `lib/client.js` (the `dsh.client` bundle). This Node half only registers a
// Cordis loader entry so the client-module registry can discover the package's
// `dsh.client` declaration, serve its bundle at
// `/plugins/dsh-approval-overlay/client.js`, and include it in the
// `window.__DSH_BOOT__` entry graph. It provides no host services.
export const name = "dsh-approval-overlay";
export const inject = [];

export function apply() {
	// no-op: the work is entirely client-side.
}
