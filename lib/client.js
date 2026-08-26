window.__ModuleLoader__.load({
	id: "dsh-approval-overlay",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var React = require("react");
		var ReactDOMClient = require("react-dom/client");

		// ── styles ──────────────────────────────────────────────────────
		var CSS_TAG = "dsh-approval-overlay.module.css";
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css="' + CSS_TAG + '"]') === null) {
			var css =
				".dsh-ao-pill{position:fixed;right:16px;bottom:16px;z-index:2147483200;display:flex;align-items:center;gap:10px;min-width:210px;max-width:min(340px,calc(100vw - 32px));padding:11px 20px;font-size:13px;line-height:20px;color:var(--dsw-alias-state-warn-primary,#8a5a00);background:var(--dsw-alias-state-warn-tertiary,#fff4e0);border:1px solid var(--dsw-alias-state-warn-secondary,#e0a83c);border-radius:999px;box-shadow:var(--dsw-shadow-lv2,0 8px 22px rgba(0,0,0,.2));cursor:grab;user-select:none;white-space:nowrap;overflow:hidden}" +
				".dsh-ao-pill:active{cursor:grabbing}" +
				".dsh-ao-dot{flex:none;width:9px;height:9px;border-radius:50%;background:var(--dsw-alias-state-warn-primary,#e0a83c);animation:dsh-ao-pulse 1.2s ease-in-out infinite}" +
				".dsh-ao-text{overflow:hidden;text-overflow:ellipsis;font-weight:500}" +
				"@keyframes dsh-ao-pulse{0%,100%{opacity:1}50%{opacity:.35}}";
			var style = document.createElement("style");
			style.dataset.plugin = "dsh-approval-overlay";
			style.dataset.pluginCss = CSS_TAG;
			style.textContent = css;
			document.head.appendChild(style);
		}

		// ── persisted drag position ─────────────────────────────────────
		var STORAGE_KEY = "dsh-approval-overlay.pos";
		function loadPos() {
			try {
				var raw = localStorage.getItem(STORAGE_KEY);
				if (raw) {
					var p = JSON.parse(raw);
					if (p && typeof p.x === "number" && typeof p.y === "number") return p;
				}
			} catch (e) {}
			return null;
		}
		function savePos(p) {
			try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (e) {}
		}

		// ── helpers ─────────────────────────────────────────────────────
		function asApproval(item) {
			if (item === null || typeof item !== "object") return null;
			if (item.kind !== "approval") return null;
			var payload = item.payload;
			if (!payload || typeof payload !== "object") return null;
			if (typeof payload.approvalId !== "string" && typeof payload.approvalId !== "number") return null;
			return item;
		}

		function collectPendingApprovals(ctx) {
			var sessions = ctx && ctx.sessions;
			if (!sessions) return [];
			var list = sessions.list;
			var snap = typeof list.getSnapshot === "function" ? list.getSnapshot() : typeof list.getState === "function" ? list.getState() : null;
			var out = [];
			if (!snap || !snap.byId || typeof snap.byId !== "object") return out;
			var ids = Object.keys(snap.byId);
			for (var i = 0; i < ids.length; i++) {
				var sessionId = ids[i];
				var summary = snap.byId[sessionId];
				var marked = summary && (summary.pendingInteraction === "approval" || (summary.pendingInteraction && summary.pendingInteraction.kind === "approval"));
				if (!marked) continue;
				var carriers = livePendingApprovals(sessions, sessionId);
				out.push.apply(out, carriers);
			}
			return out;
		}

		function livePendingApprovals(sessions, sessionId) {
			var binding = typeof sessions.binding === "function" ? sessions.binding(sessionId) : null;
			var session = binding && binding.session;
			if (!session) return [];
			var snapshot = typeof session.getSnapshot === "function" ? session.getSnapshot() : null;
			if (!snapshot) return [];
			var pending = snapshot.pending;
			if (!Array.isArray(pending)) pending = snapshot.interactions;
			if (!Array.isArray(pending)) return [];
			var out = [];
			for (var i = 0; i < pending.length; i++) {
				var item = asApproval(pending[i]);
				if (!item) continue;
				var payload = item.payload || {};
				out.push({
					key: item.key != null ? item.key : ("a:" + payload.approvalId),
					sessionId: item.sessionId || sessionId,
					toolName: payload.toolName,
					reason: payload.reason,
					title: sessionTitle(sessions, item.sessionId || sessionId)
				});
			}
			return out;
		}

		function sessionTitle(sessions, sessionId) {
			try {
				var snap = typeof sessions.list.getSnapshot === "function" ? sessions.list.getSnapshot() : null;
				if (snap && snap.byId && snap.byId[sessionId]) return snap.byId[sessionId].title;
			} catch (e) {}
			return null;
		}

		// ── pill: fixed-position, draggable + persisted, click = jump ──
		function e(type, props) {
			var children = Array.prototype.slice.call(arguments, 2);
			return React.createElement.apply(React, [type, props || {}].concat(children));
		}

		var DRAG_THRESHOLD = 6;

		function ApprovalPill(props) {
			var item = props.item;
			var onRemove = props.onRemove;
			var ctx = props.ctx;
			var dragRef = React.useRef(null);
			var posRef = React.useRef(loadPos()); // last dragged position
			var posState = React.useState(function () { return loadPos(); });
			var pos = posState[0];
			var setPos = posState[1];

			function down(ev) {
				if (ev.button !== 0) return;
				var pill = ev.currentTarget;
				var rect = pill.getBoundingClientRect();
				dragRef.current = { startX: ev.clientX, startY: ev.clientY, left: rect.left, top: rect.top, moved: false };
				var move = function (ev) {
					var d = dragRef.current;
					if (!d) return;
					var dx = ev.clientX - d.startX, dy = ev.clientY - d.startY;
					if (!d.moved && Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD) d.moved = true;
					if (!d.moved) return;
					ev.preventDefault();
					var p = { x: Math.round(d.left + dx), y: Math.round(d.top + dy) };
					posRef.current = p;
					setPos(p);
				};
				var up = function () {
					var d = dragRef.current;
					if (d && !d.moved) {
						// click: jump to the owning conversation + close
						try {
							var fn = typeof ctx.sessions.open === "function" ? ctx.sessions.open : (typeof ctx.sessions.select === "function" ? ctx.sessions.select : null);
							if (fn) fn.call(ctx.sessions, item.sessionId);
							else console.warn("[dsh-approval-overlay] no session-switch API (open/select) found");
						}
						catch (err) { console.warn("[dsh-approval-overlay] switch failed:", err); }
						onRemove(item.key);
					} else if (posRef.current) {
						// dragged: remember the position for next time
						savePos(posRef.current);
					}
					dragRef.current = null;
					window.removeEventListener("pointermove", move);
					window.removeEventListener("pointerup", up);
				};
				window.addEventListener("pointermove", move);
				window.addEventListener("pointerup", up);
			}

			var style = pos
				? { left: pos.x + "px", top: pos.y + "px", right: "auto", bottom: "auto" }
				: {};

			var label = "有权限请求待审批";
			return e("div", { className: "dsh-ao-pill", title: item.reason || item.title || label, "data-approval-key": item.key, style: style, onPointerDown: down },
				e("span", { className: "dsh-ao-dot" }),
				e("span", { className: "dsh-ao-text" }, label)
			);
		}

		function ApprovalOverlay(props) {
			var ctx = props.ctx;
			var store = ctx && ctx.sessions && ctx.sessions.list;
			var listState = React.useState([]);
			var pending = listState[0];
			var setPending = listState[1];

			React.useEffect(function () {
				if (!store || typeof store.subscribe !== "function") return;
				var read = function () { setPending(collectPendingApprovals(ctx)); };
				read();
				var off = store.subscribe(read);
				return function () { if (typeof off === "function") off(); };
			}, [store]);

			if (!pending || pending.length === 0) return null;

			return e(React.Fragment, null,
				pending.map(function (item) {
					return e(ApprovalPill, { key: String(item.key), item: item, ctx: ctx, onRemove: function (k) {
						setPending(pending.filter(function (x) { return x.key !== k; }));
					} });
				})
			);
		}

		// ── plugin ─────────────────────────────────────────────────────
		var name = "dsh-approval-overlay";
		var inject = ["sessions"];

		function apply(ctx) {
			ctx.effect(function () { return mountOverlay(ctx); }, "dsh-approval-overlay: overlay mount");
		}

		function mountOverlay(ctx) {
			var host = document.createElement("div");
			host.setAttribute("data-dsh-approval-overlay-root", "");
			document.body.appendChild(host);
			var root = ReactDOMClient.createRoot(host);
			root.render(React.createElement(ApprovalOverlay, { ctx: ctx }));
			var observer = new MutationObserver(function () {
				if (host !== null && !document.body.contains(host)) document.body.appendChild(host);
			});
			observer.observe(document.body, { childList: true });
			return function () { observer.disconnect(); root.unmount(); if (host && host.parentNode) host.parentNode.removeChild(host); };
		}

		exports.name = name;
		exports.inject = inject;
		exports.apply = apply;
		return module.exports;
	}
});
