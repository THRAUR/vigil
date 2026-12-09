#!/usr/bin/env node
// Renders the README's pictures and the link preview from the website (docs/), with headless Chrome or Edge:
//   docs/assets/social.png   1280×640 link preview for LinkedIn, X and GitHub: the hero, restyled as a card
//   docs/assets/menu.png     Vigil's menu, open over the hero
//   docs/assets/holds.png    the timeline of holds
//   docs/assets/parts.png    how the parts fit together
// Usage: make site-images   (set CHROME=/path/to/browser to pick one)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = pathToFileURL(path.join(root, "docs/index.html")).href;
const out = name => path.join(root, "docs/assets", name);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const exe = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
].find(p => p && fs.existsSync(p));
if (!exe) {
  console.error("This needs Chrome, Edge, Chromium or Brave. Set CHROME=/path/to/browser to use another.");
  process.exit(1);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "vigil-shots-"));
const port = 9300 + Math.floor(Math.random() * 600);
const browser = spawn(exe, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--allow-file-access-from-files", "about:blank",
], { stdio: "ignore" });
const exited = new Promise(resolve => browser.once("exit", resolve));
async function cleanup() {
  browser.kill();
  await Promise.race([exited, sleep(3000)]);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

// A minimal Chrome DevTools Protocol client.
let ws, nextId = 0;
const pending = new Map(), listeners = new Set();
async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find(t => t.type === "page");
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
        ws.onmessage = e => {
          const m = JSON.parse(e.data);
          if (m.id && pending.has(m.id)) {
            const { resolve, reject } = pending.get(m.id);
            pending.delete(m.id);
            m.error ? reject(new Error(m.error.message)) : resolve(m.result);
          } else if (m.method) listeners.forEach(l => l(m));
        };
        return;
      }
    } catch { /* not up yet */ }
    await sleep(150);
  }
  throw new Error("the browser didn't start");
}
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "script error");
  return r.result.value;
};

async function load(url, width, height, scale) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  // Reduced motion: the page shows its final state at once (holds present, sun up, no timeline sweep).
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const loaded = new Promise(resolve => {
    const l = m => { if (m.method === "Page.loadEventFired") { listeners.delete(l); resolve(); } };
    listeners.add(l);
  });
  await send("Page.navigate", { url });
  await loaded;
  await evaluate("document.fonts.ready.then(() => true)");
  await sleep(400);
}

// An element's box in page coordinates, which is what a screenshot clip uses.
const boxOf = selector => evaluate(`(() => {
  const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
  return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
})()`);

async function shoot(name, clip) {
  const { data } = await send("Page.captureScreenshot",
    { format: "png", clip: clip && { ...clip, scale: 1 }, captureBeyondViewport: !!clip });
  fs.writeFileSync(out(name), Buffer.from(data, "base64"));
  console.log("wrote docs/assets/" + name);
}

// The link preview: the hero with its copy swapped for the name, the line and the facts.
const CARD = `
  const style = document.createElement("style");
  style.textContent = \`
    .menubar, .skip, .readout, main > section:not(.hero), .foot, .toast { display: none !important; }
    .hero { height: 640px; min-height: 0 !important; padding: 84px 72px 0 !important; }
    .hero-copy { margin: 0 !important; max-width: 560px; }
    .card-brand { display: flex; align-items: center; gap: 22px; margin-bottom: 34px; }
    .card-brand img { width: 92px; height: 92px; }
    .card-brand span { font: 760 104px/1 var(--display); font-stretch: 82%; letter-spacing: -.035em; }
    .card-line { font: 720 58px/1 var(--display); font-stretch: 84%; letter-spacing: -.025em; margin-bottom: 24px; }
    .card-line b { color: var(--sun); font-weight: inherit; }
    .card-sub { font-size: 24px; line-height: 1.4; color: #D9DCF2; margin-bottom: 26px; }
    .card-meta { font: 18px var(--mono); color: var(--muted); }
    .stage { width: 640px; right: 36px; bottom: 109px; }
  \`;
  document.head.append(style);
  document.querySelector(".hero-copy").innerHTML =
    '<div class="card-brand"><img src="icon.png" alt=""><span>Vigil</span></div>' +
    '<p class="card-line">Lid closed. <b>Still working.</b></p>' +
    '<p class="card-sub">A Mac stays awake with the lid shut for exactly as long as a job needs it, then sleeps again.</p>' +
    '<p class="card-meta">macOS menu-bar app + CLI · Swift · open source</p>';
  document.fonts.ready.then(() => new Promise(r => setTimeout(r, 300))).then(() => true)
`;

try {
  await connect();
  await send("Page.enable");

  await load(site, 1280, 640, 1);
  await evaluate(CARD);
  await shoot("social.png");

  await load(site, 1440, 900, 2);
  // Headless capture skips the blur behind the menu, so make it nearly opaque instead.
  await evaluate(`document.head.insertAdjacentHTML("beforeend", "<style>.menu { background: rgba(36, 38, 58, .97) !important; }</style>");
    document.getElementById('glyph').click(); true`);
  await sleep(300);
  const menu = await evaluate(`(() => { const r = document.getElementById('vmenu').getBoundingClientRect();
    return { x: r.x - 32, y: 0, width: innerWidth - r.x + 32, height: r.bottom + 32 }; })()`);
  await shoot("menu.png", menu);
  await evaluate("document.getElementById('glyph').click(); true");

  await shoot("holds.png", await boxOf("#holds-chart"));
  await shoot("parts.png", await boxOf("#arch-diagram"));
} finally {
  await cleanup();
}
