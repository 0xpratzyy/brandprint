/* Brandprint site. No framework, no scroll listeners: IntersectionObserver, ResizeObserver and pointer events only.
   Everything drawn here comes from window.BP: real runs of the skill, one per brand. The colours on the page are
   the selected brand's own, as its kit and its frames measured them. */
(() => {
  "use strict";
  const { brands, cols: COLS, rows: ROWS } = window.BP;
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const clock = (s) => {
    const m = Math.floor(s / 60);
    return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
  };
  const minus = (n) => String(n).replace("-", "−");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
  const inkOn = (hex) => (lum(hex) > 0.5 ? "#111213" : "#F2F3F4");
  const range = (a, b, unit = "") => (a === b ? `${a}${unit}` : `${a} to ${b}${unit}`);
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const live = $("#live");
  const say = (t) => { live.textContent = ""; requestAnimationFrame(() => { live.textContent = t; }); };
  const state = { i: 0, typing: 0, stage: 0 };

  /* ── nav: turns into a glass pill once the page has moved ── */
  const nav = $("#nav");
  new IntersectionObserver(([e]) => nav.classList.toggle("is-stuck", !e.isIntersecting)).observe($("#top-sentinel"));

  // Refs' Black Friday bar: a countdown, and the floating header sits under the bar while it is on screen.
  const rbf = $("#rbf"), docEl = document.documentElement;
  if (rbf && docEl.classList.contains("rbf-on")) {
    const leftEl = $("#rbf-left");
    const fmt = (ms) => {
      const sec = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
      const two = (n) => String(n).padStart(2, "0");
      return d ? `${d}d ${two(h)}h ${two(m)}m` : `${h}h ${two(m)}m ${two(sec % 60)}s`;
    };
    const place = () => docEl.style.setProperty("--rbf-off", `${Math.max(0, rbf.offsetHeight - window.scrollY)}px`);
    const tick = () => {
      const ms = window.BP_BF_END - Date.now();
      if (ms <= 0) { docEl.classList.remove("rbf-on"); docEl.style.removeProperty("--rbf-off"); clearInterval(timer); return; }
      leftEl.textContent = fmt(ms);
    };
    const timer = setInterval(tick, 1000);
    tick(); place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
  }

  /* ── reveal on scroll ── */
  const revealer = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); }
  }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach((n) => revealer.observe(n));

  /* ── a film as colour: COLS x ROWS averages of its frames through time ── */
  function source(film) {
    if (film._src !== undefined) return film._src;
    if (!film.strip) return (film._src = null);
    const bin = atob(film.strip);
    const c = document.createElement("canvas");
    c.width = COLS; c.height = ROWS;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(COLS, ROWS);
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      const s = (x * ROWS + y) * 3, d = (y * COLS + x) * 4;
      img.data[d] = bin.charCodeAt(s); img.data[d + 1] = bin.charCodeAt(s + 1); img.data[d + 2] = bin.charCodeAt(s + 2); img.data[d + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return (film._src = c);
  }
  const shade = (dur) => Math.max(0.28, Math.min(1, 1.05 - dur / 9)).toFixed(2);
  const rounded = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2))); else ctx.rect(x, y, w, h); };

  /* one film as blocks: every shot shows the colours of its own frames, and the gaps are the cuts */
  function paint(canvas, film, w, h, gap, radius) {
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const src = source(film);
    const L = film.length;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    for (const [s, e] of film.shots) {
      const x0 = (s / L) * w;
      const bw = Math.max(1, ((e - s) / L) * w - gap);
      ctx.save();
      rounded(ctx, x0, 0, bw, h, radius);
      ctx.clip();
      if (src) ctx.drawImage(src, (s / L) * COLS, 0, Math.max(0.5, ((e - s) / L) * COLS), ROWS, x0, 0, bw, h);
      else { ctx.fillStyle = `rgba(242,243,244,${shade(e - s)})`; ctx.fillRect(x0, 0, bw, h); }
      ctx.restore();
      if (bw > 3) { rounded(ctx, x0 + 0.5, 0.5, bw - 1, h - 1, radius); ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1; ctx.stroke(); }
    }
  }

  function drawBars(rootEl) {
    const films = rootEl._films;
    if (!films) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    $$(".bar", rootEl).forEach((bar) => {
      const w = bar.clientWidth, h = bar.clientHeight;
      if (!w || !h) return;
      paint($("canvas", bar), films[+bar.dataset.i], Math.round(w * dpr), Math.round(h * dpr), 2 * dpr, 3 * dpr);
    });
    const t = $(".bar-track", rootEl);
    if (t && t.clientWidth) rootEl.style.setProperty("--scan-w", `${t.clientWidth}px`);
  }

  function renderBars(rootEl, films) {
    rootEl._films = films;
    rootEl.classList.remove("is-ready", "is-scan");
    const longest = Math.max(...films.map((f) => f.length));
    const frag = document.createDocumentFragment();
    films.forEach((f, row) => {
      const r = el("div", "bar-row");
      const label = el("div", "bar-label");
      label.append(el("b", null, f.label), document.createTextNode(`${f.length.toFixed(1)} s`));
      const track = el("div", "bar-track");
      const bar = el("div", "bar");
      bar.dataset.i = row;
      bar.dataset.scale = `${(f.length / longest) * 100}%`;
      bar.style.setProperty("--m", `${Math.min(100, (3 / f.length) * 100)}%`);
      bar.style.setProperty("--row", row);
      bar.append(el("canvas"), el("span", "hi"), el("span", "m3"));
      track.append(bar);
      r.append(label, track);
      frag.append(r);
    });
    frag.append(el("span", "scanline"));
    rootEl.replaceChildren(frag);
    drawBars(rootEl);
    if (!rootEl._ro) { rootEl._ro = new ResizeObserver(() => drawBars(rootEl)); rootEl._ro.observe(rootEl); }
  }

  function scan(rootEl) {
    rootEl.classList.remove("is-ready", "is-scan");
    void rootEl.offsetWidth;
    drawBars(rootEl);
    rootEl.classList.add("is-ready");
    if (reduce) return;
    rootEl.classList.add("is-scan");
    clearTimeout(rootEl._scan);
    rootEl._scan = setTimeout(() => rootEl.classList.remove("is-scan"), 2100);
  }

  /* tooltip shared by every print */
  const tip = $("#tip");
  let tipTimer;
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("is-on");
    const w = tip.offsetWidth;
    tip.style.setProperty("--tx", `${Math.max(10, Math.min(innerWidth - w - 10, x - w / 2))}px`);
    tip.style.setProperty("--ty", `${Math.max(10, y - 54)}px`);
  }
  const hideTip = () => tip.classList.remove("is-on");

  function wireBars(rootEl) {
    let on;
    const clear = () => { on && on.classList.remove("is-on"); on = null; hideTip(); };
    const pick = (ev) => {
      const bar = ev.target.closest(".bar");
      if (!bar || !rootEl._films) { clear(); return; }
      const film = rootEl._films[+bar.dataset.i];
      const r = bar.getBoundingClientRect();
      const t = Math.max(0, Math.min(0.9999, (ev.clientX - r.left) / r.width)) * film.length;
      let i = film.shots.findIndex(([s, e]) => t >= s && t < e);
      if (i < 0) i = film.shots.length - 1;
      const [s, e] = film.shots[i];
      const hi = $(".hi", bar);
      if (on !== hi) { on && on.classList.remove("is-on"); on = hi; }
      hi.style.setProperty("--l", `${(s / film.length) * 100}%`);
      hi.style.setProperty("--wd", `${((e - s) / film.length) * 100}%`);
      hi.classList.add("is-on");
      showTip(`shot ${i + 1} <span>of ${film.shots.length}</span> · ${clock(s)} <span>to</span> ${clock(e)} · ${(e - s).toFixed(2)} s`, ev.clientX, r.top);
    };
    rootEl.addEventListener("pointermove", pick);
    rootEl.addEventListener("pointerdown", (ev) => { pick(ev); clearTimeout(tipTimer); if (ev.pointerType !== "mouse") tipTimer = setTimeout(clear, 2400); });
    rootEl.addEventListener("pointerleave", clear);
  }

  /* numbers the page states about a brand, all worked out from its run */
  function facts(b) {
    const f = b.films;
    const cpm = f.map((x) => x.cpm);
    // where the kit found no voice-over, a words-a-minute reading is the speech model hearing music: leave it out
    const silent = /^(none|no)\b/i.test((b.kit.sound && b.kit.sound.vo) || "");
    const wpm = silent ? [] : f.map((x) => x.wpm).filter(Boolean);
    const bed = silent ? [] : f.map((x) => x.bed_below_voice_db).filter((v) => v != null);
    const total = f.reduce((a, x) => a + x.length, 0);
    const hold = f.filter((x) => x.first_cut == null || x.first_cut >= 3).length;
    const insight = hold * 2 >= f.length
      ? `No cut in the first 3 s in <b>${hold} of ${f.length}</b> films.`
      : `<b>${f.length - hold} of ${f.length}</b> films cut inside the first 3 s.`;
    return {
      cpm: range(Math.min(...cpm), Math.max(...cpm)),
      wpm: wpm.length ? range(Math.min(...wpm), Math.max(...wpm)) : null,
      bed: bed.length ? range(Math.min(...bed), Math.max(...bed)) : null,
      shots: f.reduce((a, x) => a + x.shots.length, 0),
      time: `${Math.floor(total / 60)} min ${Math.round(total % 60)} s`,
      insight,
    };
  }
  const rowsInto = (target, rows) => target.replaceChildren(...rows.map(([dt, dd]) => { const d = el("div"); d.append(el("dt", null, dt), el("dd", null, dd)); return d; }));

  /* ── hero: films made in a brand's style, one after the other. The backdrop takes the colours of the film on
        screen (sampled from its own frames). ── */
  const SHOWN = [
    { kind: "fan film", title: "All treats. No tricks.", note: "In Phantom's house style, about its real scam detection.", src: "/films/phantom.mp4", poster: "/films/phantom.jpg", sky: ["#A89EEC", "#382D64", "#CC5A3D"] },
    { kind: "concept film", title: "Eleven Interpreter", note: "Built from an ElevenLabs brand kit. The feature is made up.", src: "/films/eleven.mp4", poster: "/films/eleven.jpg", sky: ["#E38969", "#3B5E46", "#CB9F7F"] },
  ];
  const stage = $("#stage"), film = $("#film");
  const filmTabs = $$("#film-tabs [role=tab]");
  let filmAt = 0, filmWanted = !reduce;
  function showFilm(i, play) {
    filmAt = (i + SHOWN.length) % SHOWN.length;
    const f = SHOWN[filmAt];
    filmTabs.forEach((t, k) => { const on = k === filmAt; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    $("#film-title").textContent = f.title;
    $("#film-note").textContent = f.note;
    $("#film-kind").textContent = f.kind;
    f.sky.forEach((c, k) => root.style.setProperty(`--s${k + 1}`, c));
    $("#sky").dataset.film = filmAt;
    if (!film.src.endsWith(f.src)) { film.poster = f.poster; film.src = f.src; }
    if (play) film.play().catch(() => {});
  }
  const syncStage = () => {
    stage.classList.toggle("is-paused", film.paused);
    $("#film-play").setAttribute("aria-label", film.paused ? "Play the film" : "Pause the film");
  };
  film.addEventListener("play", syncStage);
  film.addEventListener("pause", syncStage);
  film.addEventListener("ended", () => showFilm(filmAt + 1, true));
  const toggleFilm = () => {
    if (film.paused) { filmWanted = true; film.play().catch(() => {}); } else { filmWanted = false; film.pause(); }
  };
  film.addEventListener("click", toggleFilm);
  $("#film-play").addEventListener("click", toggleFilm);
  filmTabs.forEach((t, i) => {
    t.addEventListener("click", () => { filmWanted = true; showFilm(i, true); });
    t.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      ev.preventDefault();
      filmWanted = true;
      showFilm(filmAt + (ev.key === "ArrowRight" ? 1 : -1), true);
      filmTabs[filmAt].focus();
    });
  });
  const sound = $("#film-sound");
  sound.addEventListener("click", () => {
    film.muted = !film.muted;
    sound.setAttribute("aria-pressed", String(!film.muted));
    stage.classList.toggle("has-sound", !film.muted);
    $("#film-sound-label").textContent = film.muted ? "Sound on" : "Sound off";
    if (!film.muted && film.paused) { filmWanted = true; film.play().catch(() => {}); }
  });
  // it plays only while it is on screen, and only if the visitor has not paused it
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && filmWanted) film.play().catch(() => {});
    else if (!e.isIntersecting) film.pause();
  }, { threshold: 0.3 }).observe(stage);
  showFilm(0, false);

  /* a film as one ribbon image: used for the video tiles in the rig */
  function ribbon(film) {
    const c = document.createElement("canvas");
    paint(c, film, 960, 40, 5, 7);
    return c.toDataURL("image/png");
  }
  function hang(target, count) {
    if (!target) return;
    const pool = [];
    const most = Math.max(...brands.map((b) => b.films.length));
    for (let k = 0; k < most; k++) for (const b of brands) if (b.films[k] && b.films[k].strip) pool.push(b.films[k]);
    if (!pool.length) return;
    const frag = document.createDocumentFragment();
    for (let k = 0; k < count; k++) {
      const film = pool[k % pool.length];
      film._ribbon = film._ribbon || ribbon(film);
      const row = el("div", "wall-row");
      const strip = el("i");
      strip.style.backgroundImage = `url(${film._ribbon})`;
      strip.style.setProperty("--dur", `${58 + ((k * 37) % 44)}s`);
      strip.style.setProperty("--dir", k % 2 ? "reverse" : "normal");
      row.append(strip);
      frag.append(row);
    }
    target.replaceChildren(frag);
  }

  /* ── how it works: the rig acts out the selected brand's run ── */
  const rig = $("#rig");
  const rigBars = $("#rig-bars");
  const rigStatus = $("#rig-status");
  let statuses = [];
  function renderRig(b) {
    const fx = facts(b);
    const tiles = $("#tiles");
    const list = b.cands.slice(0, 20);
    tiles.style.setProperty("--cols", list.length > 15 ? 6 : list.length > 8 ? 5 : 4);
    tiles.replaceChildren(...list.map((c, k) => {
      const t = el("div", `tile is-${c.state}`);
      t.style.setProperty("--k", k);
      if (c.why) t.dataset.why = c.why;
      // a video that went on to be measured wears its own colours
      const film = c.id && b.films.find((f) => f.id === c.id);
      if (film && film.strip) {
        film._ribbon = film._ribbon || ribbon(film);
        t.style.backgroundImage = `url(${film._ribbon})`;
        t.classList.add("has-film");
      }
      t.append(el("b", null, c.src), el("u"));
      return t;
    }));
    renderBars(rigBars, b.films);
    $("#sheet-chips").replaceChildren(...b.kit.palette.map((p) => { const c = el("i"); c.style.setProperty("--c", p.hex); return c; }));
    const dropped = Object.entries(b.dropped).map(([why, n]) => `${n} ${why}`).join(" · ");
    statuses = [
      `<b>${b.found}</b> videos found`,
      `<b>${b.kept}</b> readable${dropped ? ` · ${dropped}` : ""} · the <b>${b.films.length}</b> most viewed stay`,
      `<b>${b.films.length}</b> films · <b>${fx.shots}</b> shots · ${fx.time} measured`,
      `kit.md · <b>${b.kit_words.toLocaleString("en")}</b> words · <b>${b.kit.rules.length}</b> rules`,
    ];
    rigStatus.innerHTML = statuses[(state.stage || 1) - 1];
    if (state.stage === 3) scan(rigBars);
  }
  $$(".sheet-toc li").forEach((li, k) => li.style.setProperty("--k", k));
  const steps = $$(".step");
  function setStage(n) {
    if (n === state.stage) return;
    state.stage = n;
    steps.forEach((s) => { const on = +s.dataset.stage === n; s.classList.toggle("is-on", on); s.setAttribute("aria-pressed", on); });
    rig.dataset.stage = n;
    $("#rig-step").textContent = `0${n} / 04`;
    rigStatus.innerHTML = statuses[n - 1] || "";
    if (n === 3) scan(rigBars);
  }
  // the rig plays the four stages by itself while it is on screen; choosing a stage takes over
  let rigAuto = !reduce, rigSeen = false, rigHeld = false;
  steps.forEach((s) => s.addEventListener("click", () => { rigAuto = false; setStage(+s.dataset.stage); }));
  const stepList = $("#stages");
  stepList.addEventListener("pointerenter", () => { rigHeld = true; });
  stepList.addEventListener("pointerleave", () => { rigHeld = false; });
  new IntersectionObserver(([e]) => { rigSeen = e.isIntersecting; if (rigSeen) rig.classList.add("is-live"); }, { threshold: 0.35 }).observe(rig);
  setInterval(() => { if (rigAuto && rigSeen && !rigHeld && !document.hidden) setStage((state.stage % 4) + 1); }, 3400);

  /* ── the kit viewer ── */
  const kitBars = $("#kit-bars");
  wireBars(kitBars);
  const SHOWN_RULES = 6;

  function renderKit(b) {
    const kit = b.kit, films = b.films, fx = facts(b), site = b.site || {};
    $("#kit-lede").innerHTML = `This is what <code class="inline">brandprint ${esc(b.handle)}</code> wrote from ${films.length} public films: ${fx.shots} shots, ${fx.time} of video.`;
    $("#kit-summary").textContent = site.tagline || kit.summary.split(/[:.]\s/)[0];

    // palette: the colours as tall stripes
    $("#stripes").replaceChildren(...kit.palette.map((p, k) => {
      const btn = el("button", "stripe");
      btn.type = "button";
      btn.dataset.copy = p.hex;
      btn.setAttribute("aria-label", `Copy ${p.hex}, ${p.role.split(" (")[0]}`);
      btn.style.setProperty("--c", p.hex);
      btn.style.setProperty("--fg", inkOn(p.hex));
      btn.style.setProperty("--k", k);
      btn.append(el("span", "rl", cap(p.role.split(/\s*[(,;:]/)[0])), el("span", "hx", p.hex));
      return btn;
    }));
    $("#palette-note").textContent = `${kit.palette.length} colours, read from logos, UI and title cards. Select one to copy its hex.`;
    const aside = site.set_aside;
    $("#rejected-wrap").hidden = !aside;
    if (aside) $("#rejected").replaceChildren(...aside.hexes.map((hex) => { const r = el("span", "rej"); const d = el("i"); d.style.setProperty("--c", hex); r.append(d, document.createTextNode(hex)); return r; }));

    // pacing: the cut print and four numbers
    renderBars(kitBars, films);
    $("#kit-insight").innerHTML = `<span class="notch" aria-hidden="true"></span><span>${fx.insight} The mark sits at 3 s.</span>`;
    const means = films.map((f) => f.mean_shot);
    rowsInto($("#pacing-stats"), [
      ["shots measured", String(fx.shots)],
      ["cuts a minute", fx.cpm],
      ["seconds a shot", range(Math.min(...means).toFixed(2), Math.max(...means).toFixed(2))],
      ["of video", fx.time],
    ]);
    const scaleOn = ($("input[name=scale]:checked") || {}).value === "scale";
    $$(".bar", kitBars).forEach((bar) => bar.style.setProperty("--w", scaleOn ? bar.dataset.scale : "100%"));
    if (!$("#p-pacing").hidden) scan(kitBars);

    // type: the measured title card, drawn at scale
    const type = site.type || {};
    const capPx = kit.type && kit.type.cap_px_1080 && kit.type.cap_px_1080.headline;
    rowsInto($("#type-rows"), type.rows || [["Typeface", kit.type.family || "not named"], ["Case", kit.type.case || "not noted"], ["Headline cap height", capPx ? `${capPx} px at 1080p` : "not measured"]]);
    const cards = $("#type-cards");
    cards.classList.toggle("is-one", (type.cards || []).length === 1);
    cards.replaceChildren(...(type.cards || []).map((c) => {
      const fig = el("figure", "tcard");
      const frame = el("div", `frame${c.align === "center" ? " is-center" : ""}${c.grid ? " has-grid" : ""}`);
      frame.style.setProperty("--bg", c.bg);
      frame.style.setProperty("--fg", c.fg);
      frame.style.setProperty("--cap", ((c.cap / 1080) * 100).toFixed(2));
      const line = el("span", "tline");
      const cal = el("span", "caliper");
      cal.setAttribute("aria-hidden", "true");
      cal.append(el("b", null, `${c.cap} px`));
      const text = el("span", `t${c.font === "mono" ? " is-mono" : ""}`, c.text);
      if (c.weight) text.style.fontWeight = c.weight;
      if (c.slant) text.classList.add("is-slant");
      if (c.tracking != null) text.style.letterSpacing = `${c.tracking}em`;
      if (c.text.includes("\n")) line.classList.add("is-multi");
      line.append(cal, text);
      frame.append(line);
      fig.append(frame, el("figcaption", null, "Drawn at scale from the measurement, not a frame from the film."));
      return fig;
    }));

    // sound: loudness per film against the target
    const peaks = films.map((f) => f.peak);
    const steady = films.filter((f) => f.bpm && f.bpm_confidence >= 0.5);
    rowsInto($("#sound-rows"), [
      ["Voice pace", fx.wpm ? `${fx.wpm} words a minute` : "no voice-over"],
      ["Music under voice", fx.bed ? `${fx.bed} dB` : "not measured"],
      ["True peak", `${minus(range(Math.min(...peaks), Math.max(...peaks)))} dBFS`],
      ["Tempo", steady.length ? `${[...new Set(steady.map((f) => f.bpm))].join(", ")} BPM in ${steady.length} of ${films.length}` : "no steady pulse"],
    ]);
    const lufs = films.map((f) => f.lufs);
    const LO = Math.min(-20, Math.floor(Math.min(...lufs)) - 2), HI = Math.max(-8, Math.ceil(Math.max(...lufs)) + 2);
    const meters = $("#meters");
    const target = `${((-14 - LO) / (HI - LO)) * 100}%`;
    meters.replaceChildren(...films.map((f, row) => {
      const m = el("div", "meter");
      const ml = el("div", "ml", f.label);
      const track = el("div", "mtrack");
      track.style.setProperty("--target", target);
      const fill = el("i", "mfill");
      fill.style.setProperty("--v", ((f.lufs - LO) / (HI - LO)).toFixed(3));
      fill.style.setProperty("--row", row);
      track.append(fill);
      m.append(ml, track, el("div", "mv", `${minus(f.lufs.toFixed(1))} LUFS`));
      return m;
    }));
    const scale = el("div", "mscale");
    scale.style.setProperty("--x", target);
    scale.append(el("b", null, "−14 LUFS"));
    meters.append(scale);

    // rules: the first few, the rest one click away
    $("#rules").replaceChildren(...kit.rules.slice(0, SHOWN_RULES).map((rule) => {
      const li = el("li");
      const body = el("span");
      const m = rule.match(/^(Always|Never|Keep|Cut|Set|End|Use|Hold|Open|Show|Make|Put|Start|Lead|Avoid|Let|Do not|Don't|For a \w+)\b(.*)$/);
      if (m) body.append(el("b", null, m[1]), document.createTextNode(m[2]));
      else body.textContent = rule;
      li.append(body);
      return li;
    }));
    const more = kit.rules.length - SHOWN_RULES;
    $("#rules-more").textContent = more > 0 ? `and ${more} more in kit.md, each tied to a measurement.` : "Each rule is tied to a measurement.";
    $("#rules-copy").dataset.copy = kit.rules.map((r, i) => `${i + 1}. ${r}`).join("\n");
    $("#rules-copy .copy-label").textContent = `Copy all ${kit.rules.length} rules`;
    delete $("#rules-copy").dataset.label;
  }

  $$("input[name=scale]").forEach((r) => r.addEventListener("change", () => {
    const toScale = r.value === "scale" && r.checked;
    $$(".bar", kitBars).forEach((bar) => bar.style.setProperty("--w", toScale ? bar.dataset.scale : "100%"));
    setTimeout(() => drawBars(kitBars), 760);
  }));

  // tabs: the lit pill is a second copy of the labels, clipped to the selected tab
  const tabs = $$("#tabs [role=tab]");
  const lit = $("#tabs-lit");
  const scroller = $(".tabs-scroll");
  let active = 0;
  function placeLit() {
    const t = tabs[active];
    const l = t.offsetLeft - 4;
    lit.style.setProperty("--l", `${l}px`);
    lit.style.setProperty("--r", `${l + t.offsetWidth}px`);
  }
  function selectTab(i, focus) {
    active = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => {
      const on = k === active;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      const p = document.getElementById(t.getAttribute("aria-controls"));
      if (on) {
        if (p.hidden) { p.hidden = false; p.classList.remove("is-on"); requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add("is-on"))); }
      } else { p.hidden = true; p.classList.remove("is-on"); }
    });
    placeLit();
    const t = tabs[active];
    if (focus) t.focus({ preventScroll: true });
    scroller.scrollTo({ left: t.offsetLeft - (scroller.clientWidth - t.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
    if (t.id === "t-pacing") setTimeout(() => scan(kitBars), 90);
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => selectTab(i));
    t.addEventListener("keydown", (ev) => {
      const k = ev.key;
      if (k === "ArrowRight") selectTab(active + 1, true);
      else if (k === "ArrowLeft") selectTab(active - 1, true);
      else if (k === "Home") selectTab(0, true);
      else if (k === "End") selectTab(tabs.length - 1, true);
      else return;
      ev.preventDefault();
    });
  });
  placeLit();
  document.fonts && document.fonts.ready.then(placeLit);
  new ResizeObserver(placeLit).observe($("#tabs"));

  /* ── brand switch: one choice drives the whole page ── */
  function setBrand(i) {
    state.i = i;
    const b = brands[i];
    root.style.setProperty("--accent", b.accent_ink);
    root.style.setProperty("--accent-raw", b.accent);
    root.style.setProperty("--on-accent", b.on_accent);
    const m = b.mesh;
    root.style.setProperty("--m1", m[0]);
    root.style.setProperty("--m2", m[1] || m[0]);
    root.style.setProperty("--m3", m[2] || m[1] || m[0]);
    $$("[data-brands] button").forEach((btn) => { const on = +btn.dataset.i === i; btn.setAttribute("aria-selected", on); btn.tabIndex = on ? 0 : -1; });
    $$("[data-handle]").forEach((n) => { n.textContent = b.handle; });
    $$("[data-cmd]").forEach((n) => { n.textContent = `brandprint ${b.handle}`; });
    const prompt = `make a 30 s film for <new feature> in the style of ./brandprint-${b.slug}/kit.md`;
    $("#use-cmd").textContent = prompt;
    $("#use-copy").dataset.copy = prompt;
    renderRig(b);
    renderKit(b);
  }
  $$("[data-brands]").forEach((box) => {
    brands.forEach((b, i) => {
      const btn = el("button");
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.dataset.i = i;
      const dot = el("i");
      dot.style.setProperty("--c", b.accent);
      btn.append(dot, document.createTextNode(b.handle));
      btn.addEventListener("click", () => { if (state.i !== i) setBrand(i); });
      btn.addEventListener("keydown", (ev) => {
        if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
        ev.preventDefault();
        const n = (i + (ev.key === "ArrowRight" ? 1 : brands.length - 1)) % brands.length;
        setBrand(n);
        $$("button", box)[n].focus();
      });
      box.append(btn);
    });
  });
  setBrand(0, true);
  setStage(1);

  /* ── copy buttons ── */
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      const ta = el("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.append(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove();
      return ok;
    }
  }
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-copy]");
    if (!b || !b.dataset.copy) return;
    const ok = await copyText(b.dataset.copy);
    if (!ok) { say("Copy failed. Select the text and copy it by hand."); return; }
    say(`Copied ${b.dataset.copy.length > 40 ? "to the clipboard" : b.dataset.copy}`);
    if (b.classList.contains("copy")) {
      const label = $(".copy-label", b);
      if (label && !b.dataset.label) b.dataset.label = label.textContent;
      b.classList.add("is-done");
      if (label) label.textContent = "Copied";
      clearTimeout(b._t);
      b._t = setTimeout(() => { b.classList.remove("is-done"); if (label) label.textContent = b.dataset.label; }, 1700);
    } else {
      const r = b.getBoundingClientRect();
      showTip(`copied <span>${b.dataset.copy}</span>`, r.left + r.width / 2, r.top);
      clearTimeout(tipTimer);
      tipTimer = setTimeout(hideTip, 1300);
    }
  });

  /* ── ask for a brand: work out what the input is, write the sentence ── */
  (() => {
  const input = $("#brand");
  if (!input) return;                                    // the box is not on the page any more; kept for when it returns
  const kind = $("#kind");
  const err = $("#brand-err");
  const help = $("#brand-help");
  const sayEmpty = $("#say-empty");
  const sayOut = $("#say-out");
  const sayCmd = $("#say-cmd");
  const sayCopy = $("#say-copy");

  function detect(rawValue) {
    const v = rawValue.trim();
    if (!v) return null;
    if (/[<>{}\\^`|"]/.test(v) || v.length > 120) return { error: "That doesn't read as a handle, a link or a name." };
    const low = v.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
    if (v.startsWith("@")) {
      if (/\s/.test(v)) return { error: "A handle has no spaces. Try @linear." };
      if (!/^@[\w.]{1,30}$/.test(v)) return { error: "A handle uses letters, numbers, dots and underscores." };
      return { kind: "Handle", value: v };
    }
    const hosts = [
      [/^(x|twitter)\.com\/\w+/, "X account"],
      [/^(youtube\.com\/(watch|shorts)|youtu\.be\/)/, "YouTube video"],
      [/^youtube\.com\/\S+/, "YouTube channel"],
      [/^tiktok\.com\/@?[\w.]+/, "TikTok account"],
      [/^instagram\.com\/[\w.]+/, "Instagram account"],
      [/^vimeo\.com\/\S+/, "Vimeo channel"],
      [/^linkedin\.com\/\S+/, "LinkedIn page"],
    ];
    for (const [re, label] of hosts) if (re.test(low)) return { kind: label, value: v };
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(low)) return { kind: "Website", value: v };
    if (/^\S+\.\S+$/.test(low) || /:\/\//.test(v)) return { error: "That link looks incomplete. Try linear.app." };
    return { kind: "Brand name", value: v };
  }

  function updateTry() {
    const d = detect(input.value);
    const bad = d && d.error;
    input.setAttribute("aria-invalid", bad ? "true" : "false");
    err.hidden = !bad;
    help.hidden = !!bad;
    if (bad) err.textContent = d.error;
    kind.classList.toggle("is-on", !!(d && d.kind));
    if (d && d.kind && kind.textContent !== d.kind) {
      kind.textContent = d.kind;
      kind.style.animation = "none"; void kind.offsetWidth; kind.style.animation = "";
    }
    if (!d || bad) { sayOut.hidden = true; sayEmpty.hidden = false; return; }
    const cmd = `brandprint ${d.value}`;
    if (sayCmd.textContent !== cmd) {
      sayCmd.textContent = cmd;
      sayCopy.dataset.copy = cmd;
      sayOut.classList.remove("is-new"); void sayOut.offsetWidth; sayOut.classList.add("is-new");
    }
    sayEmpty.hidden = true;
    sayOut.hidden = false;
  }
  input.addEventListener("input", updateTry);
  $$(".chip[data-fill]").forEach((c) => c.addEventListener("click", () => { input.value = c.dataset.fill; updateTry(); }));
  $("#try-form").addEventListener("submit", (ev) => { ev.preventDefault(); if (!sayOut.hidden) sayCopy.click(); });
  })();

  /* ── install: two methods ── */
  const itabs = $$("#install-seg [role=tab]");
  function selectInstall(i, focus) {
    itabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) t.focus();
    });
  }
  itabs.forEach((t, i) => {
    t.addEventListener("click", () => selectInstall(i));
    t.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      ev.preventDefault();
      selectInstall((i + 1) % itabs.length, true);
    });
  });

  /* ── questions: one open at a time ── */
  $$(".faq details").forEach((d) => d.setAttribute("name", "faq"));

  /* ── Refs: real films from the library with their real measurements (refs MCP search_videos, 19 Nov 2026), as on Subtle ── */
  const FROM = "?from=brandprint&utm_source=brandprint&utm_medium=page&utm_campaign=launch";
  const tw = (p) => `https://pbs.twimg.com/${p}?name=small`;
  const FILMS = [
    ["REF-3252", "1981371951894667279", "LTX Studio", tw("amplify_video_thumb/1981371797661765633/img/bhlpvR6Sm3_-YnsN.jpg"), 25, 30.6, 144],
    ["REF-4798", "1782782211399279076", "Perplexity", tw("ext_tw_video_thumb/1782779590324162560/pu/img/33yZVuc2SN61r523.jpg"), 35, 29.6, 145],
    ["REF-1835", "yt-If-SN1yG2kE", "BMW", "https://i.ytimg.com/vi/If-SN1yG2kE/mqdefault.jpg", 43, 33.6, 0],
    ["REF-3204", "1894447062206615868", "Factory", tw("ext_tw_video_thumb/1894438362091581440/pu/img/MxsWlTVSLIeDM0Oi.jpg"), 13, 12.5, 123],
    ["REF-3828", "1840757312912564366", "Wispr Flow", tw("ext_tw_video_thumb/1840737594386391040/pu/img/HGeYQSicgtTWSw3A.jpg"), 17, 10.4, 94],
    ["REF-3758", "2082876358397477109", "Hebbia", tw("media/HOfcte6WQAAhj7I.jpg"), 3, 3.3, 112],
    ["REF-5304", "2115050943557537966", "Bitget Wallet", tw("amplify_video_thumb/2115041643409887232/img/xc1UL-OCPctZsEY5.jpg"), 19, 22, 92],
    ["REF-3418", "1952732150928724043", "Google DeepMind", tw("media/Gxl_qUNX0AE0d1N.jpg"), 25, 10.1, 0],
    ["REF-4968", "1994353194420547837", "Kimi", tw("amplify_video_thumb/1994343511559409664/img/iOCSG4f-Q2Gi7PfD.jpg"), 9, 12, 84],
    ["REF-4806", "1797976337849995414", "Captions", tw("ext_tw_video_thumb/1797974373745278976/pu/img/pmfuO4kgrhQquoCn.jpg"), 19, 32.2, 129],
    ["REF-5386", "2105341653468774723", "Reflect", tw("amplify_video_thumb/2104982548606562304/img/IJq32DJsLsNSDDvY.jpg"), 1, 0, 100],
    ["REF-5796", "2045655599468134649", "Creator", tw("amplify_video_thumb/2045653532036968448/img/yN5IDLgEuR1lb-_j.jpg"), 9, 5.3, 110],
  ];
  function reelRow(films, reverse) {
    const row = el("div", `reel-row${reverse ? " rev" : ""}`);
    const track = el("ul", "reel-track");
    track.setAttribute("role", "list");
    [...films, ...films].forEach(([ref, id, by, thumb, shots, cpm, bpm], i) => {
      const li = el("li");
      const a = el("a");
      a.href = `https://refs.video/v/${id}${FROM}`;
      if (i >= films.length) { li.setAttribute("aria-hidden", "true"); a.tabIndex = -1; }
      const img = el("img");
      img.src = thumb; img.alt = `${by} launch film`; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.width = 280; img.height = 158;
      const meta = el("span", "reel-meta");
      meta.append(el("b", null, by), el("span", null, `${shots} ${shots === 1 ? "shot" : "shots"}${cpm ? ` · ${cpm} cuts/min` : ""}${bpm ? ` · ${bpm} BPM` : ""}`));
      // a cut map: one tick per shot, like the film pages on Refs
      const cuts = el("span", "reel-cuts");
      cuts.setAttribute("aria-hidden", "true");
      for (let k = 0; k < Math.min(shots, 40); k++) cuts.append(el("i"));
      a.append(img, el("span", "reel-ref", ref), meta, cuts);
      li.append(a);
      track.append(li);
    });
    row.append(track);
    return row;
  }
  $("#reel").append(reelRow(FILMS.slice(0, 6)), reelRow(FILMS.slice(6), true));

  /* ── the Refs footer, ported from refs.video as Subtle does: a playhead drifts across the links and lights the clip
        under it; hover, focus or a drag on the ruler takes it over ── */
  (() => {
    const foot = $("#lf");
    const box = $(".lf-lanes", foot), ph = $(".lf-ph", foot), tc = $(".lf-tc", foot), ruler = $("[data-ruler]", foot);
    const DUR = 44, DRIFT = 0.2, REST = 12.5;
    const timecode = (x) => { const t = Math.max(0, Math.round(x)), m = Math.floor((t % 3600) / 60), q = t % 60; return `${m < 10 ? "0" : ""}${m}:${q < 10 ? "0" : ""}${q}`; };
    for (let sec = 0; sec <= DUR; sec++) {
      const t = el("span", `lf-t${sec % 5 === 0 ? " lf-t5" : ""}`);
      t.style.left = `${((sec / DUR) * 100).toFixed(4)}%`;
      t.append(el("i"));
      if (sec % 10 === 0 && sec > 0) t.append(el("b", "lf-num", timecode(sec)));
      ruler.append(t);
    }
    const s = { t: REST, hold: false, drag: false, visible: false, raf: 0, last: 0, w: 1, sec: -1, left: false };
    const clips = $$("[data-clip]", box).map((c) => ({ el: c, a: +c.dataset.a, b: +c.dataset.b, on: false }));
    const draw = () => {
      const x = (s.t / DUR) * s.w;
      ph.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      const sec = Math.floor(s.t);
      if (sec !== s.sec) { s.sec = sec; tc.textContent = timecode(sec); }
      const left = x > s.w - 40;
      if (left !== s.left) { s.left = left; tc.dataset.side = left ? "left" : "right"; }
      for (const c of clips) { const on = s.t >= c.a && s.t < c.b; if (on !== c.on) { c.on = on; c.el.toggleAttribute("data-live", on); } }
    };
    const tick = (now) => { s.raf = 0; if (!s.hold) s.t = (s.t + Math.min(0.1, (now - s.last) / 1000) * DRIFT) % DUR; s.last = now; draw(); if (s.visible && !s.hold) s.raf = requestAnimationFrame(tick); };
    const run = () => { if (!reduce && !s.raf && s.visible && !s.hold) { s.last = performance.now(); s.raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(s.raf); s.raf = 0; };
    let pending = 0;
    const repaint = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; draw(); }); };
    const hold = (on) => { s.hold = on; if (on) stop(); else run(); };
    const seek = (cx) => { const r = box.getBoundingClientRect(); s.t = Math.min(DUR - 0.001, Math.max(0, ((cx - r.left) / r.width) * DUR)); repaint(); };
    box.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" && !s.drag) return; if (!s.hold) hold(true); seek(e.clientX); });
    box.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !s.drag) hold(false); });
    ruler.addEventListener("pointerdown", (e) => { s.drag = true; ruler.setPointerCapture(e.pointerId); hold(true); seek(e.clientX); });
    const up = (e) => { if (!s.drag) return; s.drag = false; ruler.releasePointerCapture(e.pointerId); if (e.pointerType === "touch") hold(false); };
    ruler.addEventListener("pointerup", up);
    ruler.addEventListener("pointercancel", up);
    box.addEventListener("focusin", (e) => { const c = e.target.closest("[data-clip]"); if (!c) return; s.t = +c.dataset.a + 0.01; hold(true); repaint(); });
    box.addEventListener("focusout", (e) => { if (!box.contains(e.relatedTarget)) hold(false); });
    new ResizeObserver(() => { s.w = Math.max(1, box.getBoundingClientRect().width); draw(); }).observe(box);
    new IntersectionObserver((en) => { s.visible = en[0].isIntersecting; if (s.visible) run(); else stop(); }).observe(foot);
  })();

  /* ── dither, as on Subtle: ivory dots on a grid, switched on where a density is above a 4x4 Bayer threshold.
        "radial" grows out of one point (a panel's corner); "band" is densest along its middle row (a separator).
        A slow, low swell moves the threshold, so only the fringe of each field stirs. Runs while on screen. ── */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  function ditherField(c) {
    const o = JSON.parse(c.dataset.dither || "{}");
    const shape = o.shape || "radial";
    const cell = o.cell || 7, dot = o.dot || 2, ax = o.x ?? 0.5, ay = o.y ?? 0.5, reach = o.reach || 0.6, max = o.max || 0.9;
    const ctx = c.getContext("2d");
    let w = 0, h = 0, cols = 0, rows = 0, dpr = 1, seen = false, raf = 0, last = 0;
    const draw = (now) => {
      const t = reduce ? 0 : now / 1000;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = "rgb(242, 243, 244)";
      const s = cell * dpr, d = dot * dpr, off = (s - d) / 2, aspect = w / Math.max(1, h);
      for (let j = 0; j < rows; j++) {
        const v = (j + 0.5) / rows;
        for (let i = 0; i < cols; i++) {
          const u = (i + 0.5) / cols;
          const base = shape === "band"
            ? 1 - (Math.abs(v - 0.5) * 2) / reach
            : 1 - Math.hypot((u - ax) * aspect, v - ay) / (reach * Math.max(1, aspect));
          if (base <= 0) continue;
          const swell = 0.07 * Math.sin(u * 5.1 * aspect + v * 3.7 + t * 0.5) + 0.05 * Math.sin(u * 2.3 * aspect - v * 4.4 - t * 0.36);
          if (Math.min(1, base + swell) * max > BAYER[(j & 3) * 4 + (i & 3)]) ctx.fillRect(i * s + off, j * s + off, d, d);
        }
      }
    };
    const size = () => {
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      cols = Math.max(1, Math.floor(w / cell)); rows = Math.max(1, Math.floor(h / cell));
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      draw(performance.now());
    };
    const loop = (now) => {
      raf = 0;
      if (now - last > 110) { last = now; draw(now); }
      if (seen) raf = requestAnimationFrame(loop);
    };
    new ResizeObserver(size).observe(c);
    new IntersectionObserver(([e]) => {
      seen = e.isIntersecting && !reduce;
      if (seen && !raf) raf = requestAnimationFrame(loop);
    }).observe(c);
  }
  $$("canvas[data-dither]").forEach(ditherField);

  /* ── panel edges catch the pointer's light ── */
  if (canHover) {
    $$(".spot").forEach((p) => p.addEventListener("pointermove", (ev) => {
      const r = p.getBoundingClientRect();
      p.style.setProperty("--px", `${ev.clientX - r.left}px`);
      p.style.setProperty("--py", `${ev.clientY - r.top}px`);
    }));
  }

  /* ── magnetic primary buttons, desktop pointers only ── */
  if (canHover && !reduce) {
    $$(".magnet").forEach((m) => {
      m.addEventListener("pointermove", (ev) => {
        const r = m.getBoundingClientRect();
        m.style.setProperty("--mx", (((ev.clientX - r.left) / r.width - 0.5) * 12).toFixed(1));
        m.style.setProperty("--my", (((ev.clientY - r.top) / r.height - 0.5) * 8).toFixed(1));
      });
      m.addEventListener("pointerleave", () => { m.style.setProperty("--mx", 0); m.style.setProperty("--my", 0); });
    });
  }
})();
