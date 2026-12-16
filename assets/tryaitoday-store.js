/* TryAIToday store: the bundle button for every TryAIToday website.
 *
 * Use: copy this file into the site (e.g. assets/tryaitoday-store.js), load it
 * with <script src="assets/tryaitoday-store.js" defer></script>, and give any
 * button the bundle it sells:
 *   <button type="button" class="btn btn-metal" data-store-bundle="flow-autocapcut">Get the bundle</button>
 * A click asks the buyer to sign in with Google (the account that gets
 * Lifetime), then sends them to the Dodo checkout. When Dodo sends them back
 * to the same page, the result is shown.
 * The master copy lives in the TryAIToday-Store project (web/).
 */
(() => {
  const API = "https://us-central1-tryaitoday-automator.cloudfunctions.net/store";
  const CLIENT_ID = "16600556886-54kuiallu7k9tfg8tckf372u8fqimb23.apps.googleusercontent.com";
  const APP_NAMES = { "flow-automator": "Flow Automator", "autocapcut": "AutoCapCut" };
  // Where each app is installed, for buyers who don't have it yet.
  const APP_LINKS = {
    "flow-automator": { url: "https://chromewebstore.google.com/detail/bcmmekkamenpjoogmegiffgemlgikbgf", where: "the Chrome Web Store" },
    "autocapcut": { url: "https://codewithsiddique-04.github.io/TryAiToday-AutoCapCut-LandingPage/#download", where: "the AutoCapCut website" },
  };
  // Free extras that come with a bundle. The Claude Connector's download and setup steps are in
  // the page's own #claude section when it has one, else on the AutoCapCut website.
  const EXTRAS = {
    "claude-connector": { label: "Get the free Claude Connector", url: "https://codewithsiddique-04.github.io/TryAiToday-AutoCapCut-LandingPage/#claude", section: "claude" },
  };
  const BUNDLES = {
    "flow-autocapcut": { name: "TryAIToday Bundle", price: "$12", apps: ["flow-automator", "autocapcut"], extras: ["claude-connector"] },
  };

  // "Get Flow Automator ↗", one link per app, then the bundle's free extras.
  const extraLink = (x) => {
    const e = EXTRAS[x];
    if (!e) return "";
    if (e.section && document.getElementById(e.section)) return `<a class="get free" href="#${e.section}" data-close>${e.label} →</a>`;
    return `<a class="get free" href="${e.url}" target="_blank" rel="noopener">${e.label} ↗</a>`;
  };
  const getLinks = (ids, extras = []) => ids.filter((a) => APP_LINKS[a]).map((a) =>
    `<a class="get" href="${APP_LINKS[a].url}" target="_blank" rel="noopener">Get ${APP_NAMES[a] || a} ↗</a>`).join("") + extras.map(extraLink).join("");

  const names = (ids) => {
    const n = ids.map((a) => APP_NAMES[a] || a);
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0] || "";
  };

  const css = `
.tat-store{margin:auto;border:1px solid var(--line,#2a2a30);border-radius:18px;padding:0;background:var(--surface,#16161a);color:var(--silver,#e7e8ec);
  width:min(420px,calc(100vw - 32px));box-shadow:0 30px 80px -20px rgba(0,0,0,.7);font-size:15px;line-height:1.55;font-family:inherit}
.tat-store::backdrop{background:rgba(6,6,8,.72);backdrop-filter:blur(3px)}
.tat-store .in{padding:26px 24px 22px;position:relative;text-align:center}
.tat-store h3{margin:0 0 8px;font-size:19px;color:var(--silver-bright,#f6f7f9);letter-spacing:-.2px}
.tat-store p{margin:0 0 14px;color:var(--muted,#8b8b94);font-size:14px}
.tat-store p b{color:var(--silver,#e7e8ec)}
.tat-store .gbtn{display:flex;justify-content:center;min-height:44px;margin:18px 0 12px}
.tat-store .msg{min-height:0;font-size:13.5px;color:var(--silver,#e7e8ec);margin:4px 0 0}
.tat-store .msg.err{color:#d99488}
.tat-store .fine{font-size:12px;color:var(--muted-dim,#6b6b74);margin:12px 0 0}
.tat-store .x{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:10px;border:1px solid transparent;background:none;
  color:var(--muted,#8b8b94);font-size:20px;line-height:1;cursor:pointer}
.tat-store .x:hover{color:var(--silver-bright,#f6f7f9);border-color:var(--line,#2a2a30)}
.tat-store .ok{display:inline-block;margin-top:6px;padding:10px 22px;border-radius:12px;border:1px solid var(--line,#2a2a30);
  background:var(--raised,#1d1d22);color:var(--silver,#e7e8ec);font-weight:700;cursor:pointer}
.tat-store .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:4px}
.tat-store .acts .ok{margin-top:0}
.tat-store .ok.other{background:none;color:var(--muted,#8b8b94);font-weight:600}
.tat-store .ok.other:hover{color:var(--silver-bright,#f6f7f9)}
.tat-store .gets{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;margin:-4px 0 14px}
.tat-store .get{font-size:13px;font-weight:700;color:var(--silver-bright,#f6f7f9);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--muted-dim,#6b6b74)}
.tat-store .get:hover{text-decoration-color:var(--silver-bright,#f6f7f9)}
.tat-store .get.free{flex-basis:100%;color:#9fd8b4;text-decoration-color:rgba(159,216,180,.5)}
.tat-store .get.free:hover{text-decoration-color:#9fd8b4}`;

  let dialog, gsiLoading, current;

  function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }

  function ensureDialog() {
    if (dialog) return dialog;
    const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);
    dialog = el(`<dialog class="tat-store" aria-labelledby="tat-store-title"><div class="in">
      <button type="button" class="x" aria-label="Close">×</button>
      <h3 id="tat-store-title"></h3><div class="body"></div></div></dialog>`);
    dialog.querySelector(".x").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    document.body.appendChild(dialog);
    return dialog;
  }

  function show(title, bodyHtml) {
    const d = ensureDialog();
    d.querySelector("#tat-store-title").textContent = title;
    d.querySelector(".body").innerHTML = bodyHtml;
    d.querySelectorAll("[data-close]").forEach((a) => a.addEventListener("click", () => d.close())); // a link to this page's own section
    if (!d.open) d.showModal();
    return d;
  }

  function message(text, isError) {
    const m = dialog && dialog.querySelector(".msg");
    if (!m) return;
    m.textContent = text;
    m.classList.toggle("err", !!isError);
  }

  function loadGsi() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    if (gsiLoading) return gsiLoading;
    gsiLoading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => resolve(); s.onerror = () => { gsiLoading = null; reject(new Error("gsi")); };
      document.head.appendChild(s);
    });
    return gsiLoading;
  }

  // The bundle being bought, kept for the page Dodo sends the buyer back to.
  const sessionBundle = () => { try { return sessionStorage.getItem("tatStoreBundle") || ""; } catch { return ""; } };

  async function onCredential(resp) {
    const bundleId = current;
    try { sessionStorage.setItem("tatStoreBundle", bundleId); } catch { /* storage off */ }
    message("Opening the secure checkout…");
    let j = {};
    try {
      const r = await fetch(`${API}/checkout`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: resp && resp.credential, bundle: bundleId, returnUrl: location.origin + location.pathname }),
      });
      j = await r.json().catch(() => ({}));
    } catch { j = { reason: "network" }; }
    if (j.ok && j.url) { location.href = j.url; return; }
    if (j.reason === "owns_all" || j.reason === "owns_some") return alreadyOwned(bundleId, j);
    if (j.reason === "signin_failed") return message("Google sign-in didn't work. Please try again.", true);
    message("Checkout isn't available right now. Please try again in a few minutes.", true);
  }

  // The signed-in account already owns an app of the bundle: nothing to pay
  // here, so the sign-in and the price make way for what to do instead.
  function alreadyOwned(bundleId, j) {
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const who = j.email ? ` with <b>${esc(j.email)}</b>` : "";
    const text = j.reason === "owns_all"
      ? `You already have Lifetime in ${names(j.owned || [])}${who}. There is nothing more to buy.`
      : `You already have Lifetime in ${names(j.owned || [])}${who}, so the bundle isn't needed. Get ${names(j.missing || [])} on its own inside the app.`;
    show("You already have Lifetime", `<p>${text}</p>
      <div class="acts"><button type="button" class="ok">OK</button><button type="button" class="ok other">Use another Google account</button></div>`);
    dialog.querySelector(".ok:not(.other)").addEventListener("click", () => dialog.close());
    dialog.querySelector(".other").addEventListener("click", () => open(bundleId));
  }

  async function open(bundleId) {
    const b = BUNDLES[bundleId];
    if (!b) return;
    current = bundleId;
    const d = show(`Get the ${b.name}`, `
      <p>Sign in with the Google account you use in <b>${names(b.apps)}</b>. Lifetime unlocks in each app for that account.</p>
      <p style="margin:-4px 0 6px;font-size:12.5px">Don't have them yet? Install them before or after paying:</p>
      <div class="gets">${getLinks(b.apps, b.extras)}</div>
      <div class="gbtn"></div>
      <div class="msg" role="status" aria-live="polite"></div>
      <div class="fine">Then pay ${b.price} once on Dodo Payments' secure checkout.</div>`);
    try {
      await loadGsi();
      google.accounts.id.initialize({ client_id: CLIENT_ID, callback: onCredential, auto_select: false, cancel_on_tap_outside: true, context: "signin" });
      const slot = d.querySelector(".gbtn");
      google.accounts.id.renderButton(slot, { type: "standard", theme: "filled_black", size: "large", text: "continue_with", shape: "pill", width: 280 });
    } catch {
      message("Google sign-in couldn't load. Check your connection, or allow accounts.google.com, and try again.", true);
    }
  }

  // Back from Dodo: ?payment_id=…&status=…, only for a bundle checkout started
  // on this page (the site's other checkouts may return here too).
  function showReturn() {
    const q = new URLSearchParams(location.search);
    const status = q.get("status");
    const started = sessionBundle();
    if (!q.get("payment_id") || !status || !BUNDLES[started]) return;
    try { sessionStorage.removeItem("tatStoreBundle"); } catch { /* storage off */ }
    history.replaceState(null, "", location.pathname + location.hash);
    if (status === "succeeded") {
      const { apps, extras } = BUNDLES[started];
      show("Payment received", `<p>Open each app and sign in with the same Google account you used here. Lifetime unlocks in a few seconds.</p>
        <p>Don't have them yet? Install them here:</p>
        <div class="gets">${getLinks(apps, extras)}</div>
        <button type="button" class="ok">OK</button>`);
    } else {
      show("Payment didn't go through", `<p>Nothing was charged. You can try again, with another card if needed.</p>
        <button type="button" class="ok">OK</button>`);
    }
    dialog.querySelector(".ok").addEventListener("click", () => dialog.close());
  }

  function init() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest && e.target.closest("[data-store-bundle]");
      if (!btn) return;
      e.preventDefault();
      open(btn.getAttribute("data-store-bundle"));
    });
    showReturn();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
