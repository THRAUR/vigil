// Vigil's site: a working copy of the app's menu (same wording as Sources/vigil/App/StatusMenu.swift),
// the sky that follows its state, the menu-bar clock, copy buttons and the timeline's sweep.
(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, el = document) => el.querySelector(sel);

  // ---------- Text helpers, ported from VigilCore ----------

  // DurationText.format: "45s", "12m", "1h 5m".
  function duration(seconds) {
    const total = Math.max(0, Math.round(seconds));
    if (total < 60) return `${total}s`;
    const minutes = Math.floor((total + 30) / 60);
    if (minutes < 60) return `${minutes}m`;
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  const ICONS = {
    manual: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 8.2V3.6a.9.9 0 0 1 1.8 0V7.4M7 7.3V2.6a.9.9 0 0 1 1.8 0v4.7M8.8 7.4V3.4a.9.9 0 0 1 1.8 0v4.5M10.6 8.2V5.3a.9.9 0 0 1 1.8 0v4.5c0 2.6-1.8 4.6-4.4 4.6-1.9 0-3-1-3.8-2.5L3 9.3a.95.95 0 0 1 1.6-1l.6.9"/></svg>',
    timed: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="8" cy="9.2" r="5.3"/><path d="M8 9.2 10.2 7M6.5 1.8h3M8 1.8v2.1"/></svg>',
    process: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor"><circle cx="8" cy="8" r="5.2" stroke-width="2.4" stroke-dasharray="2.05 2"/><circle cx="8" cy="8" r="3.6" stroke-width="1.3"/><circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/></svg>',
    session: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M6.5 2.2 7.6 6 11.4 7.1 7.6 8.2 6.5 12 5.4 8.2 1.6 7.1 5.4 6Z"/><path d="M12 9.6l.55 1.85 1.85.55-1.85.55L12 14.4l-.55-1.85-1.85-.55 1.85-.55Z"/></svg>',
  };
  const CHECK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.4 4.8 9 9.8 3.2"/></svg>';
  const CHEV = '<svg viewBox="0 0 8 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 1.5 6 5 2.5 8.5"/></svg>';

  // ---------- State ----------

  const state = {
    holds: [],
    settings: { batteryFloor: 20, thermal: "serious", onlyOnAC: false, lowPower: true, displayOff: true, lidSleep: true, macMini: false, login: true },
  };
  const wantAwake = () => state.holds.length > 0 || state.settings.macMini;
  const findHold = id => state.holds.find(h => h.id === id);

  function headline() {
    return wantAwake() ? "Awake, lid can close" : "Sleeping normally";
  }
  function detailLine() {
    return `SleepDisabled ${wantAwake() ? 1 : 0} · AC 100% · thermal nominal · lid closed`;
  }
  // HoldText.detail
  function holdDetail(h, now) {
    switch (h.kind) {
      case "manual": return "until you release it";
      case "timed": return `${duration((h.expiresAt - now) / 1000)} left`;
      case "process": return `until pid ${h.pid} exits`;
      case "session": return "active now · auto-release after 2h idle";
    }
  }
  function clock(t) {
    return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function addHold(hold, replacing = []) {
    state.holds = state.holds.filter(h => h.id !== hold.id && !replacing.includes(h.id));
    state.holds.push({ createdAt: Date.now(), ...hold });
    changed();
  }
  function release(ids) {
    state.holds = state.holds.filter(h => !ids.includes(h.id));
    changed();
  }

  // ---------- Glyph, sky and readout ----------

  const glyph = $("#glyph");
  const menu = $("#vmenu");
  const chipText = $("#chip-text");
  const hint = $("#hint");

  function changed() {
    const awake = wantAwake();
    root.dataset.state = awake ? "awake" : "asleep";
    const n = state.holds.length;
    chipText.textContent = headline() + (n ? ` · ${n} hold${n === 1 ? "" : "s"}` : "");
    glyph.setAttribute("aria-label", `Vigil menu: ${headline().toLowerCase()}`);
    if (!menu.hidden) build();
  }

  // ---------- The menu ----------

  // `checked` is undefined for plain items, and true or false for items that show a checkmark.
  const item = ({ act = "", title, sub = "", icon = "", checked, disabled = false, bold = false, key = "", chevron = false, live = "" }) => {
    const cls = ["mi", icon ? "" : "noicon", bold ? "bold" : "", chevron ? "has-sub" : ""].filter(Boolean).join(" ");
    const checkable = checked !== undefined;
    const attrs = [
      `class="${cls}"`, `role="${checkable ? "menuitemcheckbox" : "menuitem"}"`, 'tabindex="-1"',
      checkable ? `aria-checked="${checked}"` : "",
      act ? `data-act="${act}"` : "", disabled ? 'aria-disabled="true"' : "", chevron ? 'aria-haspopup="menu" aria-expanded="false"' : "",
    ].filter(Boolean).join(" ");
    return `<div ${attrs}><span class="ck">${checked ? CHECK : ""}</span><span class="ic">${icon}</span>` +
      `<span class="tx"${live ? ` data-live="${live}"` : ""}>${title}</span>` +
      (key ? `<span class="kb">${key}</span>` : "") + (chevron ? `<span class="chev">${CHEV}</span>` : "") +
      (sub ? `<span class="sb"${live ? ` data-live-sub="${live}"` : ""}>${sub}</span>` : "") + "</div>";
  };
  const sep = '<div class="msep" role="separator"></div>';
  const header = t => `<div class="mh" role="presentation">${t}</div>`;
  const submenu = (parent, items) =>
    `<div class="mi-wrap">${parent}<div class="menu submenu" role="menu" hidden>${items.join("")}</div></div>`;

  function build() {
    const s = state.settings, now = Date.now();
    const timer = findHold("menu-timer");
    const parts = [];
    parts.push(item({ title: headline(), disabled: true, bold: true, live: "headline" }));
    parts.push(item({ title: detailLine(), disabled: true, live: "detail" }));
    parts.push(sep);
    parts.push(header(state.holds.length ? `Holding awake (${state.holds.length})` : "No holds"));
    for (const h of state.holds) {
      parts.push(submenu(
        item({ title: h.title, sub: holdDetail(h, now), icon: ICONS[h.kind], chevron: true, live: `hold:${h.id}` }),
        [
          item({ title: `${h.kind} hold from ${h.source}, since ${clock(h.createdAt)}`, disabled: true }),
          item({ title: `id ${h.id}`, disabled: true }),
          sep,
          item({ act: `release:${h.id}`, title: "Release" }),
        ]));
    }
    if (s.macMini) parts.push(item({ title: "Mac mini mode: awake while plugged in", disabled: true }));
    parts.push(sep);
    parts.push(item({ act: "keep", title: "Keep Awake", checked: !!findHold("manual") }));
    const timerItems = [["30 Minutes", 30], ["1 Hour", 60], ["2 Hours", 120], ["4 Hours", 240]]
      .map(([label, m]) => item({ act: `timer:${m}`, title: label }));
    if (timer) timerItems.push(sep, item({ act: "cancel-timer", title: "Cancel Timer" }));
    parts.push(submenu(item({ title: "Keep Awake For", chevron: true, sub: timer ? holdDetail(timer, now) : "", live: timer ? "hold:menu-timer" : "" }), timerItems));
    parts.push(item({ act: "sleep", title: "Let It Sleep", disabled: !state.holds.length }));
    parts.push(sep);
    parts.push(header("Safety"));
    parts.push(submenu(
      item({ title: "Battery Floor", chevron: true, sub: s.batteryFloor ? `sleep at ${s.batteryFloor}% on battery` : "off" }),
      [0, 10, 15, 20, 25, 30, 40, 50].map(p => item({ act: `floor:${p}`, title: p ? `${p}%` : "Off", checked: s.batteryFloor === p }))));
    parts.push(submenu(
      item({ title: "Thermal Cutoff", chevron: true, sub: `now nominal, cut at ${s.thermal}` }),
      [item({ act: "thermal:serious", title: "Serious (recommended)", checked: s.thermal === "serious" }),
       item({ act: "thermal:critical", title: "Critical Only", checked: s.thermal === "critical" })]));
    parts.push(item({ act: "toggle:onlyOnAC", title: "Only While Plugged In", checked: s.onlyOnAC }));
    parts.push(item({ act: "toggle:lowPower", title: "Pause in Low Power Mode", checked: s.lowPower }));
    parts.push(item({ act: "toggle:displayOff", title: "Display Off When Lid Closes", checked: s.displayOff }));
    parts.push(item({ act: "toggle:lidSleep", title: "Sleep When Holds End, Lid Closed", checked: s.lidSleep }));
    parts.push(item({ act: "toggle:macMini", title: "Mac mini Mode (Awake on AC)", checked: s.macMini }));
    parts.push(sep);
    parts.push(item({ act: "toggle:login", title: "Launch at Login", checked: s.login }));
    parts.push(item({ title: "Claude Code hooks: installed", disabled: true }));
    parts.push(item({ act: "log", title: "Open Log" }));
    parts.push(item({ act: "quit", title: "Quit Vigil", key: "⌘Q" }));

    const focused = document.activeElement && menu.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    menu.innerHTML = parts.join("");
    if (focused) menu.querySelector(`[data-act="${CSS.escape(focused)}"]`)?.focus();
  }

  // Once a second while the menu is open (and for the hero readout), refresh countdowns without
  // rebuilding, so hover and focus stay put.
  function tick() {
    const now = Date.now();
    const expired = state.holds.filter(h => h.expiresAt && h.expiresAt <= now).map(h => h.id);
    if (expired.length) { release(expired); return; }
    if (menu.hidden) return;
    for (const h of state.holds) {
      menu.querySelectorAll(`[data-live-sub="hold:${CSS.escape(h.id)}"]`).forEach(el => { el.textContent = holdDetail(h, now); });
    }
  }
  setInterval(tick, 1000);

  const toastEl = $("#toast");
  let toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3600);
  }

  function act(name) {
    const [verb, arg] = name.split(/:(.*)/s);
    const s = state.settings;
    switch (verb) {
      case "keep":
        if (findHold("manual")) release(["manual"]);
        else addHold({ id: "manual", kind: "manual", title: "Keep Awake", source: "menu" }, ["menu-timer"]);
        break;
      case "timer": {
        const minutes = +arg;
        addHold({ id: "menu-timer", kind: "timed", title: `Timer (${duration(minutes * 60)})`, source: "menu",
                  expiresAt: Date.now() + minutes * 60000 }, ["manual"]);
        break;
      }
      case "cancel-timer": release(["menu-timer"]); break;
      case "release": release([arg]); break;
      case "sleep": release(state.holds.map(h => h.id)); break;
      case "floor": s.batteryFloor = +arg; break;
      case "thermal": s.thermal = arg; break;
      case "toggle": s[arg] = !s[arg]; changed(); break;
      case "log": toast("The real log is at ~/Library/Logs/Vigil/vigil.log. It records every change."); break;
      case "quit":
        release(state.holds.map(h => h.id));
        toast("Quitting Vigil releases every hold, so the Mac sleeps normally. (This page keeps its menu.)");
        break;
    }
    changed();
  }

  // ---------- Opening, closing and keyboard ----------

  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const narrow = matchMedia("(max-width: 640px)");

  function openMenu(focusFirst) {
    build();
    menu.hidden = false;
    glyph.setAttribute("aria-expanded", "true");
    hint.classList.add("gone");
    if (focusFirst) focusables(menu)[0]?.focus();
  }
  function closeMenu(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    glyph.setAttribute("aria-expanded", "false");
    if (returnFocus) glyph.focus();
  }
  function closeSubs(except) {
    menu.querySelectorAll(".mi.has-sub.open").forEach(mi => {
      if (mi === except) return;
      mi.classList.remove("open");
      mi.setAttribute("aria-expanded", "false");
      mi.nextElementSibling.hidden = true;
    });
  }
  function openSub(mi, focusFirst) {
    closeSubs(mi);
    mi.classList.add("open");
    mi.setAttribute("aria-expanded", "true");
    const sub = mi.nextElementSibling;
    sub.hidden = false;
    if (focusFirst) focusables(sub)[0]?.focus();
  }
  // Items a keyboard can land on, in this menu level only (not inside its submenus).
  function focusables(level) {
    return [...level.children].flatMap(el =>
      el.classList.contains("mi-wrap") ? [el.firstElementChild] : el.classList.contains("mi") ? [el] : [])
      .filter(el => el.getAttribute("aria-disabled") !== "true");
  }

  glyph.addEventListener("click", () => (menu.hidden ? openMenu(false) : closeMenu(false)));
  glyph.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openMenu(true); }
  });
  document.addEventListener("pointerdown", e => {
    if (!menu.hidden && !menu.contains(e.target) && !glyph.contains(e.target)) closeMenu(false);
  });

  menu.addEventListener("click", e => {
    const mi = e.target.closest(".mi");
    if (!mi || mi.getAttribute("aria-disabled") === "true") return;
    if (mi.classList.contains("has-sub")) {
      mi.classList.contains("open") && !fine.matches ? closeSubs() : openSub(mi, false);
      return;
    }
    const name = mi.dataset.act;
    if (!name) return;
    closeMenu(false);
    act(name);
  });
  menu.addEventListener("pointerover", e => {
    if (!fine.matches || narrow.matches) return;
    const mi = e.target.closest(".mi");
    if (!mi || mi.closest(".submenu")) return;
    if (mi.classList.contains("has-sub")) openSub(mi, false);
    else closeSubs();
  });
  menu.addEventListener("keydown", e => {
    const mi = e.target.closest(".mi");
    if (!mi) return;
    const level = mi.closest(".menu");
    const items = focusables(level);
    const i = items.indexOf(mi);
    const inSub = level.classList.contains("submenu");
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); items[(i + 1) % items.length]?.focus(); break;
      case "ArrowUp": e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); break;
      case "Home": e.preventDefault(); items[0]?.focus(); break;
      case "End": e.preventDefault(); items[items.length - 1]?.focus(); break;
      case "ArrowLeft": case "ArrowRight":
        e.preventDefault();
        if (!inSub && mi.classList.contains("has-sub")) openSub(mi, true);
        else if (inSub) { const parent = level.previousElementSibling; closeSubs(); parent.focus(); }
        break;
      case "Enter": case " ":
        e.preventDefault();
        if (mi.classList.contains("has-sub")) openSub(mi, true);
        else mi.click();
        break;
      case "Escape":
        e.preventDefault();
        if (inSub) { const parent = level.previousElementSibling; closeSubs(); parent.focus(); }
        else closeMenu(true);
        break;
      case "Tab": closeMenu(false); break;
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !menu.hidden && !menu.contains(document.activeElement)) closeMenu(true);
  });

  // ---------- The menu-bar clock ----------

  const clockEl = $("#clock");
  function updateClock() {
    const d = new Date();
    const day = d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
    clockEl.textContent = `${day}  ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // ---------- Copy buttons ----------

  document.querySelectorAll(".cmd").forEach(box => {
    const button = $(".copy", box);
    button.addEventListener("click", async () => {
      const text = box.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const range = document.createRange();
        range.selectNodeContents($("code", box));
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        document.execCommand("copy");
      }
      button.textContent = "Copied";
      button.classList.add("done");
      setTimeout(() => { button.textContent = "Copy"; button.classList.remove("done"); }, 1800);
    });
  });

  // ---------- The timeline's sweep, once, when it scrolls into view ----------

  const chart = $("#holds-chart");
  if (chart && !reduceMotion && "IntersectionObserver" in window) {
    chart.classList.add("anim");
    const io = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) { chart.classList.add("run"); io.disconnect(); }
    }, { threshold: 0.45 });
    io.observe(chart);
  }

  // ---------- The opening: two jobs arrive, and the sun comes up ----------

  const render = { id: "run:4242", kind: "process", title: "blender", source: "vigil run", pid: 4242 };
  const agent = { id: "session:5f3c9a1e-2b7d-4c1a-…", kind: "session", title: "Claude · my-app", source: "claude-hook" };
  changed();
  if (reduceMotion) { addHold(render); addHold(agent); }
  else { setTimeout(() => addHold(render), 900); setTimeout(() => addHold(agent), 2100); }
})();
