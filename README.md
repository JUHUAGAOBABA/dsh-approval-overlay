# dsh-approval-overlay

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) **web client plugin** that surfaces pending permission approvals as a small, **draggable floating pill** — visible across every conversation. Clicking the pill **jumps to the conversation that owns the approval**; the actual allow/reject stays on the native approval card.

It never approves or rejects on your behalf: the pill only *notifies* and *navigates*, so there's no risk of a "looks-approved-but-wasn't" authorization.

## Features

- 🧭 **Cross-conversation**: when any session has a pending approval, the pill appears even if you're looking at another conversation.
- 🖱️ **Draggable & position-persistent**: grab the pill and drop it anywhere; the position is saved to `localStorage` and reused next time.
- 🎯 **Click-to-jump**: a click (not a drag) jumps to the owning conversation and dismisses the pill.
- 🏷️ **Clear label**: shows「有权限请求待审批」with the approval reason on hover.
- 🛡️ **Safe**: never auto-approves — the real allow/reject is always the native card.

## How it works

- The host registers a Cordis loader entry via `dsh.bundle.patch` (`cordis.patch.yml`) and the `dsh.client` declaration, so the client-module registry discovers the plugin and serves its browser bundle at `/plugins/dsh-approval-overlay/client.js`.
- The browser bundle mounts an independent React root into `document.body`, subscribes to `ctx.sessions.list`, and reads each session's pending approval carriers (`session.getSnapshot().pending`, `kind === "approval"`).
- Clicking a pill calls `ctx.sessions.open(sessionId)` (falling back to `select`) to switch to the owning conversation.

## Install

Add it to your `~/.dsh/profiles/<profile>` as a profile bundle:

```bash
cd ~/.dsh/profiles/web
pnpm add /path/to/dsh-approval-overlay
```

then add `"dsh-approval-overlay"` to `dsh.profile.bundles` in the profile `package.json`, and restart `dsh web`.

> The browser bundle ships pre-built in `lib/client.js` (the `window.__ModuleLoader__.load` format the DSH client uses), so no build step is required.

## Requirements

- DeepSeek Harness (`dsh web`, web profile)
- Profile `nodeLinker: hoisted` (default)

## Files

| Path | Role |
| --- | --- |
| `lib/index.js` | Host-side placeholder plugin (loader entry only) |
| `lib/client.js` | Browser bundle: the floating pill |
| `cordis.patch.yml` | `dsh.bundle.patch` insert row |
| `scripts/smoke-client.mjs` | Node smoke test (loads the bundle through `window.__ModuleLoader__`, checks the Cordis contract, mounts/unmounts) |

## Verify

```bash
node scripts/smoke-client.mjs
```

Checks that the bundle loads, `exports.inject` uses **service names** (`sessions`, not a package name — a package name there breaks web boot), and `apply()` mounts/unmounts cleanly.

## License

MIT
