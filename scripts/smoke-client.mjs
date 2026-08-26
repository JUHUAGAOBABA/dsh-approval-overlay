// Smoke test for dsh-approval-overlay lib/client.js.
// Loads the bundle through its real `window.__ModuleLoader__.load` contract,
// asserts the Cordis plugin export shape, runs apply() against a stubbed DOM,
// and verifies that `inject` uses SERVICE names (not package names).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const bundlePath = join(here, "..", "lib", "client.js");
const code = readFileSync(bundlePath, "utf8");

const appends = [];
const styles = [];
globalThis.document = {
	querySelector: () => null,
	head: { appendChild: (el) => { styles.push(el); }, querySelector: () => null },
	body: { appendChild: (el) => { appends.push(el); }, contains: () => true },
	createElement: (tag) => {
		const node = { tag, dataset: {}, attrs: {}, style: {}, textContent: "", parentNode: null, className: "", setAttribute: (k, v) => { node.attrs[k] = v; } };
		return node;
	}
};
const unmounted = { value: false };
globalThis.MutationObserver = class MutationObserver { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} };
const captured = {};
globalThis.window = { __ModuleLoader__: { load: (def) => { captured.def = def; } } };

const fakeReact = {
	Fragment: "fragment",
	createElement: () => ({}),
	useState: (init) => [init, () => {}],
	useEffect: () => {},
	useRef: (init) => ({ current: init }),
	createRef: () => ({})
};
const fakeReactDomClient = { createRoot: () => ({ render: () => {}, unmount: () => { unmounted.value = true; } }) };
const fakeRequire = (id) => {
	if (id === "react") return fakeReact;
	if (id === "react-dom/client") return fakeReactDomClient;
	if (id === "react/jsx-runtime") return { jsx: () => ({}), jsxs: () => ({}) };
	if (id === "react-dom") return fakeReactDomClient;
	throw new Error("unexpected require: " + id);
};

// Execute the bundle (it calls window.__ModuleLoader__.load at top level).
new Function("require", "module", "exports", code)(fakeRequire, {}, {});
const def = captured.def;
if (!def) throw new Error("bundle did not call window.__ModuleLoader__.load()");
if (def.id !== "dsh-approval-overlay") throw new Error("bad module id: " + def.id);

const mod = def.factory(fakeRequire);
console.log("id           :", def.id);
console.log("exports.name :", mod.name);
console.log("exports.inject:", JSON.stringify(mod.inject));
console.log("exports.apply:", typeof mod.apply === "function" ? "function" : mod.apply);

if (mod.name !== "dsh-approval-overlay") throw new Error("name mismatch");
if (typeof mod.apply !== "function") throw new Error("apply not a function");
if (!Array.isArray(mod.inject)) throw new Error("inject not an array");
// CRITICAL regression guard: inject must be SERVICE names, never package names.
for (const s of mod.inject) {
	if (typeof s !== "string" || s.includes("/") || s.includes("@") || s.startsWith("@deepseek-ai")) {
		throw new Error(`inject token "${s}" is not a service name (got a package name) — this breaks web boot`);
	}
}
if (mod.inject.indexOf("sessions") === -1) throw new Error("sessions service not injected");

let cleanupFn = null;
const fakeCtx = {
	sessions: { list: { getSnapshot: () => ({ byId: {}, current: undefined }), subscribe: () => () => {} }, binding: () => ({ session: null }) },
	effect: (fn) => { cleanupFn = fn(); }
};
mod.apply(fakeCtx);
if (typeof cleanupFn !== "function") throw new Error("apply() did not install a cleanup effect");
cleanupFn();
if (!unmounted.value) throw new Error("cleanup did not unmount the overlay root");

console.log("\nSMOKE OK: bundle loads, inject uses service names (safe for web boot), apply() mounts/unmounts cleanly.");
console.log("  css injected:", styles.length, "| body appends:", appends.length);
