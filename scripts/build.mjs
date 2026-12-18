#!/usr/bin/env node
// Builds the site's generated parts from AutoCapCut's own code, so every name,
// sound, preview and the edit-file rules match the app:
//   - assets/sounds/*.wav, all-sounds-in-order.wav, autocapcut-sounds.zip
//   - assets/previews/{styles,overlays,transitions}/*.jpg (moving ones as frame strips)
//   - assets/edit-file-rules.txt
//   - the lists inside the pages (between <!-- @name --> and <!-- /@name -->)
//   - the shared header and footer on every page
// Run from this folder: node scripts/build.mjs [path-to-capcut-autoeditor]
// (default: ../capcut-autoeditor next to this folder).
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = resolve(process.argv[2] || join(site, "..", "capcut-autoeditor"));
const appMod = (p) => import(pathToFileURL(join(app, p)).href);

const { createCanvas, loadImage } = await appMod("node_modules/@napi-rs/canvas/index.js");
const { SOUNDS, SOUND_NAMES, SR, soundBytes } = await appMod("lib/sfx.js");
const { DOC_TRANSITIONS } = await appMod("lib/docbuild.js");
const { transitionFrame, itemFrame } = await appMod("lib/graphics.js");
const { LAYER_STYLES } = await appMod("lib/styles.js");
const { stickerFile } = await appMod("lib/sticker.js");
const { resolveItem } = await appMod("lib/docitems.js");
const { editFileRules } = await appMod("lib/rulesdoc.js");
const { OVERLAYS, overlayFrame } = await appMod("lib/overlays.js");

const A = join(site, "assets");
const tmp = join(tmpdir(), "autocapcut-site-build");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const fresh = (dir) => { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); return dir; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const secs = (d) => `${(+d.toFixed(2)).toString()} s`;
const jpg = (canvas) => canvas.toBuffer("image/jpeg", 82);

// ---------- Sounds ----------
const soundDir = fresh(join(A, "sounds"));
const files = [];
for (const n of SOUND_NAMES) {
  const bytes = soundBytes(n);
  writeFileSync(join(soundDir, `${n}.wav`), bytes);
  files.push({ name: `${n}.wav`, data: bytes });
}
// All sounds in a row, 0.6 s apart.
const pcm = (b) => { const a = new Int16Array((b.length - 44) / 2); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(44 + i * 2); return a; };
const gap = new Int16Array(Math.round(0.6 * SR));
const parts = SOUND_NAMES.flatMap((n) => [pcm(soundBytes(n)), gap]);
const total = parts.reduce((s, p) => s + p.length, 0);
const demo = Buffer.alloc(44 + total * 2);
demo.write("RIFF", 0); demo.writeUInt32LE(36 + total * 2, 4); demo.write("WAVE", 8);
demo.write("fmt ", 12); demo.writeUInt32LE(16, 16); demo.writeUInt16LE(1, 20); demo.writeUInt16LE(1, 22);
demo.writeUInt32LE(SR, 24); demo.writeUInt32LE(SR * 2, 28); demo.writeUInt16LE(2, 32); demo.writeUInt16LE(16, 34);
demo.write("data", 36); demo.writeUInt32LE(total * 2, 40);
let o = 44;
for (const p of parts) for (const v of p) { demo.writeInt16LE(v, o); o += 2; }
writeFileSync(join(soundDir, "all-sounds-in-order.wav"), demo);
writeFileSync(join(soundDir, "autocapcut-sounds.zip"), zip(files));

// ---------- Transitions: A, the transition, B, as a looping strip ----------
const TW = 320, TH = 180;
const pic = (bg, fg, letter) => {
  const c = createCanvas(TW, TH), g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, TW, TH);
  g.fillStyle = fg; g.font = "bold 100px Georgia"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(letter, TW / 2, TH / 2 + 6);
  return c;
};
const picA = pic("#2f7f7a", "#f1e9d8", "A"), picB = pic("#1f2a44", "#e3b23c", "B");
const HOLD = 4, STEPS = 14;
const trDir = fresh(join(A, "previews", "transitions"));
for (const k of Object.keys(DOC_TRANSITIONS)) {
  const us = [...Array(HOLD).fill(0), ...Array.from({ length: STEPS }, (_, i) => (i + 0.5) / STEPS), ...Array(HOLD).fill(1)];
  const strip = createCanvas(us.length * TW, TH), g = strip.getContext("2d");
  for (const [i, u] of us.entries()) {
    g.drawImage(u < 0.5 ? picA : picB, i * TW, 0);
    if (u > 0 && u < 1) g.drawImage(await loadImage(readFileSync(transitionFrame(k, u, TW, TH, tmp))), i * TW, 0);
  }
  writeFileSync(join(trDir, `${k}.jpg`), jpg(strip));
  DOC_TRANSITIONS[k].__frames = us.length;
}

// ---------- Overlays: over one picture; moving ones as a looping strip ----------
const OW = 480, OH = 270, MAX_FRAMES = 20;
const scene = createCanvas(OW, OH), sp = scene.getContext("2d");
const sky = sp.createLinearGradient(0, 0, 0, OH);
sky.addColorStop(0, "#8fb3c9"); sky.addColorStop(1, "#e9d9b8");
sp.fillStyle = sky; sp.fillRect(0, 0, OW, OH);
sp.fillStyle = "#4b6b5a"; sp.beginPath(); sp.moveTo(0, OH * 0.7); sp.quadraticCurveTo(OW * 0.3, OH * 0.5, OW * 0.6, OH * 0.68); sp.quadraticCurveTo(OW * 0.85, OH * 0.8, OW, OH * 0.62); sp.lineTo(OW, OH); sp.lineTo(0, OH); sp.fill();
sp.fillStyle = "#2f3b4a"; sp.fillRect(OW * 0.42, OH * 0.38, OW * 0.16, OH * 0.34);
sp.fillStyle = "#b5432f"; sp.beginPath(); sp.moveTo(OW * 0.4, OH * 0.4); sp.lineTo(OW * 0.5, OH * 0.27); sp.lineTo(OW * 0.6, OH * 0.4); sp.fill();
const ovDir = fresh(join(A, "previews", "overlays"));
const ovInfo = {};
for (const [name, O] of Object.entries(OVERLAYS)) {
  const step = Math.max(1, Math.ceil(O.frames / MAX_FRAMES));
  const idx = []; for (let i = 0; i < O.frames; i += step) idx.push(i);
  const strip = createCanvas(idx.length * OW, OH), g = strip.getContext("2d");
  for (const [j, i] of idx.entries()) {
    g.drawImage(scene, j * OW, 0);
    g.drawImage(await loadImage(readFileSync(overlayFrame(name, i, OW, OH, tmp))), j * OW, 0);
  }
  writeFileSync(join(ovDir, `${name}.jpg`), jpg(strip));
  ovInfo[name] = { frames: idx.length, seconds: O.frames > 1 && O.fps ? O.frames / O.fps : 0 };
}

// ---------- Styles: the same layers in each style ----------
const SW = 960, SH = 540;
const items = [
  { text: "The Box", style: "title", y: -0.78 },
  { text: "Ships were loaded BY HAND", style: "caption", y: 0.78, mark: { words: "BY HAND", at: 0 }, underline: { words: "Ships", at: 0 } },
  { text: "1956", style: "label", x: -0.72, y: -0.42 },
  { count: [0, 5.83], decimals: 2, before: "$", x: 0.5, y: -0.3, dur: 0.1 },
  { circle: [0.5, -0.3, 0.27, 0.3], dur: 0.1 },
  { bar: 1, length: 0.32, thick: 0.06, x: 0.18, y: 0.32, dur: 0.1 },
  { pin: "HOUSTON", x: -0.62, y: 0.12 },
  { line: [[-0.62, 0.12], [-0.3, 0.45], [0.05, 0.32]], dur: 0.1 },
].map((R) => resolveItem({ ...R, at: 0, enter: "cut" }, { start: 0, end: 10 }, (v) => v).item);
const STYLE_BG = { paper: ["#e9e1cf", "#ddd3bd"], "case-file": ["#3a332b", "#2b251f"], "hand-drawn": ["#f6f3ec", "#ece7dc"], archive: ["#cbbd9c", "#b9a985"], newsroom: ["#2c3a4d", "#17202c"], cinematic: ["#2a2f36", "#0f1114"] };
const crate = createCanvas(220, 170), cg = crate.getContext("2d");
cg.fillStyle = "#9a6a3c"; cg.fillRect(10, 10, 200, 150);
cg.strokeStyle = "#6b4523"; cg.lineWidth = 10; cg.strokeRect(15, 15, 190, 140);
cg.beginPath(); cg.moveTo(15, 15); cg.lineTo(205, 155); cg.moveTo(205, 15); cg.lineTo(15, 155); cg.stroke();
const cratePath = join(tmp, "crate.png");
writeFileSync(cratePath, crate.toBuffer("image/png"));
const stDir = fresh(join(A, "previews", "styles"));
for (const [name, S] of Object.entries(LAYER_STYLES)) {
  const c = createCanvas(SW, SH), g = c.getContext("2d");
  const [c0, c1] = STYLE_BG[name] || ["#2a2f36", "#0f1114"];
  const grad = g.createLinearGradient(0, 0, SW, SH);
  grad.addColorStop(0, c0); grad.addColorStop(1, c1);
  g.fillStyle = grad; g.fillRect(0, 0, SW, SH);
  const st = stickerFile({ path: cratePath, width: 220, height: 170 }, tmp, S.sticker);
  const sk = await loadImage(readFileSync(st.path)), sw = SW * 0.17, sh = sw * st.height / st.width;
  g.drawImage(sk, SW * 0.24 - sw / 2, SH * 0.5 - sh / 2 - SH * 0.08, sw, sh);
  for (const it of items) g.drawImage(await loadImage(readFileSync(itemFrame(it, 5, SW, SH, tmp, S))), 0, 0);
  writeFileSync(join(stDir, `${name}.jpg`), jpg(c));
}

// ---------- Edit-file rules ----------
const rules = editFileRules();
writeFileSync(join(A, "edit-file-rules.txt"), rules);

// ---------- Lists inside the pages ----------
const DL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14"/></svg>`;
const PLAY = `<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><svg class="i-stop" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>`;
const blocks = {
  sounds: SOUND_NAMES.map((n) => {
    const S = SOUNDS[n];
    const notes = [S.trim ? "Cut to the length of the motion." : "", S.lead ? "Ends on its moment." : ""].filter(Boolean).join(" ");
    return `<div class="sound" data-name="${esc(n)}">
  <button class="play" type="button" data-src="assets/sounds/${esc(n)}.wav" aria-label="Play ${esc(n)}">${PLAY}</button>
  <div class="sound__body"><div class="sound__top"><code class="name">${esc(n)}</code><span class="len">${secs(S.dur)}</span></div>
  <p>${esc(S.about)}${notes ? ` <span class="note">${esc(notes)}</span>` : ""}</p></div>
  <button class="copy icon" type="button" data-copy="${esc(n)}" aria-label="Copy the name ${esc(n)}">Copy</button>
  <a class="icon dl" href="assets/sounds/${esc(n)}.wav" download aria-label="Download ${esc(n)}.wav">${DL}</a>
</div>`;
  }).join("\n"),
  transitions: Object.entries(DOC_TRANSITIONS).map(([k, t]) => `<article class="tile">
  <div class="anim" style="--n:${t.__frames};--d:${(t.__frames / 9).toFixed(2)}s;background-image:url(assets/previews/transitions/${esc(k)}.jpg)" role="img" aria-label="${esc(k)} transition preview"></div>
  <div class="tile__body"><div class="tile__top"><code class="name">${esc(k)}</code><button class="copy" type="button" data-copy="${esc(k)}">Copy</button></div>
  <p>${esc(t.about)}</p>
  <div class="meta"><span>${secs(t.dur)}</span><span>Sound: ${t.sound ? `<code>${esc(t.sound)}</code>` : "none"}</span></div></div>
</article>`).join("\n"),
  overlays: Object.entries(OVERLAYS).map(([k, v]) => {
    const f = ovInfo[k], moving = f.frames > 1;
    const style = moving ? `--n:${f.frames};--d:${Math.max(0.6, f.seconds).toFixed(2)}s;` : "";
    return `<article class="tile">
  <div class="${moving ? "anim" : "still"}" style="${style}background-image:url(assets/previews/overlays/${esc(k)}.jpg)" role="img" aria-label="${esc(k)} overlay preview"></div>
  <div class="tile__body"><div class="tile__top"><code class="name">${esc(k)}</code><button class="copy" type="button" data-copy="${esc(k)}">Copy</button></div>
  <p>${esc(v.about)}</p>
  <div class="meta"><span>${moving ? "Moves" : "Still"}</span></div></div>
</article>`;
  }).join("\n"),
  styles: Object.entries(LAYER_STYLES).map(([k, v]) => `<article class="tile tile--wide">
  <img class="still-img" src="assets/previews/styles/${esc(k)}.jpg" alt="The same layers drawn in the ${esc(k)} style" loading="lazy" width="960" height="540" />
  <div class="tile__body"><div class="tile__top"><code class="name">${esc(k)}</code><button class="copy" type="button" data-copy="${esc(k)}">Copy</button></div>
  <p>${esc(v.about)}</p></div>
</article>`).join("\n"),
  rules: `<pre id="rulesText" class="rules">${esc(rules)}</pre>`,
  "count-sounds": String(SOUND_NAMES.length),
  "count-transitions": String(Object.keys(DOC_TRANSITIONS).length),
  "count-overlays": String(Object.keys(OVERLAYS).length),
  "count-styles": String(Object.keys(LAYER_STYLES).length),
};

// ---------- Shared header and footer ----------
const NAV = [
  ["index.html", "Home"], ["examples.html", "Examples"], ["guide.html", "Guide"], ["edit-file.html", "Edit file"],
  ["sounds.html", "Sounds"], ["transitions.html", "Transitions"], ["overlays.html", "Overlays"], ["styles.html", "Styles"],
];
const DISCORD = "https://discord.gg/5sxVBf3kx8";
const DISCORD_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.317 4.369a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.211.375-.445.865-.608 1.249a18.3 18.3 0 0 0-5.487 0 12.6 12.6 0 0 0-.617-1.25.077.077 0 0 0-.079-.036A19.7 19.7 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.08.08 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.8 19.8 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.028ZM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.211 0 2.176 1.096 2.157 2.42 0 1.333-.955 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.42 2.157-2.42 1.211 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.419-2.157 2.419Z"/></svg>`;
const header = (page) => `<header class="top">
  <div class="wrap nav">
    <a class="brand" href="index.html"><img src="assets/icon.png" alt="" width="30" height="30" /><span><b>TryAIToday AutoCapCut</b><small>Flow to CapCut, in one click</small></span></a>
    <button class="menu" type="button" aria-label="Open the menu" aria-expanded="false"><span></span><span></span><span></span></button>
    <nav class="links" aria-label="Site">
      ${NAV.map(([href, label]) => `<a href="${href}"${href === page ? ' aria-current="page"' : ""}>${label}</a>`).join("\n      ")}
      <a class="discord" href="${DISCORD}" target="_blank" rel="noopener" aria-label="Join our Discord">${DISCORD_SVG}</a>
      <a class="btn btn-metal btn-sm" href="index.html#download">Download</a>
    </nav>
  </div>
</header>`;
const footer = `<footer class="foot">
  <div class="wrap foot__row">
    <nav aria-label="Footer">
      <a href="examples.html">Examples</a><a href="guide.html">Guide</a><a href="edit-file.html">Edit file rules</a><a href="sounds.html">Sounds</a>
      <a href="index.html#pricing">Pricing</a><a href="refund.html">Refund</a><a href="privacy.html">Privacy</a>
      <a href="index.html#terms">Terms</a><a href="${DISCORD}" target="_blank" rel="noopener">Discord</a><a href="mailto:codewithsiddique@gmail.com">Contact</a>
    </nav>
    <div class="c">© 2026 TryAIToday AutoCapCut</div>
  </div>
  <div class="wrap disc">Not affiliated with, endorsed by, or sponsored by ByteDance, CapCut or Google. CapCut is a trademark of its owner; Google Flow is a trademark of Google LLC.</div>
</footer>`;

const fill = (html, name, content) => {
  const re = new RegExp(`(<!-- @${name} -->)[\\s\\S]*?(<!-- /@${name} -->)`, "g");
  return html.replace(re, (_, a, b) => `${a}\n${content}\n${b}`);
};
let pages = 0;
for (const f of readdirSync(site).filter((x) => x.endsWith(".html"))) {
  let html = readFileSync(join(site, f), "utf8");
  html = fill(html, "header", header(f));
  html = fill(html, "footer", footer);
  for (const [k, v] of Object.entries(blocks)) {
    html = k.startsWith("count-")
      ? html.replace(new RegExp(`(<!-- @${k} -->)[^<]*(<!-- /@${k} -->)`, "g"), `$1${v}$2`)
      : fill(html, k, v);
  }
  writeFileSync(join(site, f), html);
  pages++;
}

// App icon for the header and the tab.
writeFileSync(join(A, "icon.png"), readFileSync(join(app, "assets", "icon-512.png")));
rmSync(tmp, { recursive: true, force: true });
console.log(`Built ${pages} pages: ${SOUND_NAMES.length} sounds, ${Object.keys(DOC_TRANSITIONS).length} transitions, ${Object.keys(OVERLAYS).length} overlays, ${Object.keys(LAYER_STYLES).length} styles, rules ${rules.length} characters.`);

// A zip with stored (uncompressed) entries; WAV barely compresses anyway.
function zip(entries) {
  const crcTable = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc32 = (buf) => { let c = -1; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const local = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name), crc = crc32(e.data), size = e.data.length;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(0, 8);
    h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5921, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(size, 18); h.writeUInt32LE(size, 22);
    h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    local.push(h, name, e.data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0, 8); c.writeUInt16LE(0, 10);
    c.writeUInt16LE(0, 12); c.writeUInt16LE(0x5921, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(size, 20); c.writeUInt32LE(size, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + size;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}
