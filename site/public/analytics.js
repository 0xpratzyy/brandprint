// PostHog for brandprint.refs.video, in the same project as refs.video and Dolly (676157). Every event carries
// `site: "brandprint"`. It loads after the page has loaded and gone idle, through our own /ingest path (worker.js
// proxies it to PostHog), so it never slows the page and ad blockers don't drop it. The visitor id is a cookie on
// .refs.video, so a person who goes from Brandprint to refs.video stays one person. No session replay.
//
// Named events (all start with brandprint_), on top of PostHog's own pageviews, page leaves and autocaptured clicks:
//   install_copied, say_copied, value_copied      the Copy buttons (install line, "brandprint @linear", hexes/rules)
//   link_clicked {to, where}                       GitHub, refs.video, the Refs banner, Install anchors
//   film_switched, film_played, film_progress, film_completed, film_sound   the hero films
//   how_step, kit_brand, kit_tab, faq_opened       the page's controls
//   section_viewed {section}, scrolled {depth}     how far people get
(function () {
  "use strict";
  var KEY = "phc_umZB9mrvzN4TiBNwwHPEhNHy9mZRooRbEDbFowx8e3JY"; // public project token
  var ON = location.hostname === "brandprint.refs.video"; // not in local previews
  var queue = [];
  var ph = null;

  function track(event, props) {
    if (!ON) return;
    if (ph) ph.capture("brandprint_" + event, props || {});
    else if (queue.length < 80) queue.push(["brandprint_" + event, props || {}]);
  }
  window.bpTrack = track;
  if (!ON) return;

  // ── load PostHog (the official loader stub, pointed at our own /ingest) ──
  function start() {
    /* eslint-disable */
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister identify setPersonProperties reset get_distinct_id get_session_id set_config opt_in_capturing opt_out_capturing has_opted_out_capturing get_property".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    /* eslint-enable */
    window.posthog.init(KEY, {
      api_host: "/ingest",
      ui_host: "https://us.posthog.com",
      persistence: "localStorage+cookie",
      cross_subdomain_cookie: true,
      capture_pageview: false, // sent in loaded(), after the site property is registered
      capture_pageleave: true,
      autocapture: true,
      disable_session_recording: true,
      disable_surveys: true,
      loaded: function (p) {
        // where this visit came from: ?from=x (our own links), else utm_source; first_from is kept for good
        var q = new URLSearchParams(location.search);
        var from = (q.get("from") || q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
        var reg = { site: "brandprint" };
        if (from) reg.from = from;
        p.register(reg);
        if (from) p.register_once({ first_from: from });
        p.capture("$pageview");
        ph = p;
        queue.splice(0).forEach(function (e) { p.capture(e[0], e[1]); });
      },
    });
  }
  function idle() {
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 3000 });
    else setTimeout(start, 1500);
  }
  if (document.readyState === "complete") idle();
  else addEventListener("load", idle, { once: true });

  // ── where on the page something happened ──
  function where(el) {
    if (el.closest("#rbf")) return "banner";
    if (el.closest("#nav")) return "header";
    if (el.closest(".lf")) return "footer";
    var sec = el.closest("section[id], .upsell, header, footer");
    if (!sec) return "page";
    if (sec.classList.contains("upsell")) return "refs_section";
    return sec.id || sec.tagName.toLowerCase();
  }
  function text(el) { return (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60); }

  // ── clicks: copies, links, the page's controls ──
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!(t instanceof Element)) return;

    var c = t.closest("[data-copy]");
    if (c && c.dataset.copy) {
      var v = c.dataset.copy;
      if (/^(git clone|claude plugin)/.test(v)) track("install_copied", { where: where(c), method: v.indexOf("git clone") === 0 ? "clone" : "plugin" });
      else if (/^brandprint\b/.test(v)) track("say_copied", { where: where(c), text: v.slice(0, 60) });
      else track("value_copied", { where: where(c), kind: /^#[0-9a-f]{6}$/i.test(v) ? "hex" : /\n/.test(v) ? "rules" : "prompt" });
      return;
    }

    var a = t.closest("a[href]");
    if (a) {
      var href = a.getAttribute("href") || "";
      var to = href.indexOf("github.com") > -1 ? "github" : href.indexOf("refs.video") > -1 ? (href.indexOf("brandprint-refs50") > -1 ? "refs_offer" : "refs") : href === "#install" ? "install_anchor" : href.charAt(0) === "#" ? "anchor" : "other";
      track("link_clicked", { to: to, where: where(a), label: text(a), href: href.slice(0, 160) });
      return;
    }

    var b = t.closest("button");
    if (!b) return;
    if (b.closest("#film-tabs")) track("film_switched", { film: text(b) });
    else if (b.id === "film-sound") track("film_sound", { on: b.getAttribute("aria-pressed") !== "true", film: filmName() }); // read before app.js flips it
    else if (b.closest("#stages")) track("how_step", { step: b.dataset.stage || text(b) });
    else if (b.closest("[data-brands]")) track("kit_brand", { brand: text(b) });
    else if (b.closest("#tabs")) track("kit_tab", { tab: text(b) });
  }, true);

  // ── FAQ ──
  document.querySelectorAll(".faq details").forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (d.open) { var s = d.querySelector("summary"); track("faq_opened", { question: s ? text(s) : "" }); }
    });
  });

  // ── the hero films ──
  function filmName() {
    var on = document.querySelector('#film-tabs [aria-selected="true"]');
    return on ? text(on) : "";
  }
  var film = document.getElementById("film");
  if (film) {
    var played = {}, marks = {};
    film.addEventListener("play", function () {
      var n = filmName();
      if (!played[n]) { played[n] = 1; track("film_played", { film: n, muted: film.muted }); }
    });
    film.addEventListener("timeupdate", function () {
      if (!film.duration) return;
      var n = filmName(), pct = (film.currentTime / film.duration) * 100;
      marks[n] = marks[n] || {};
      [25, 50, 75].forEach(function (d) { if (pct >= d && !marks[n][d]) { marks[n][d] = 1; track("film_progress", { film: n, percent: d, muted: film.muted }); } });
    });
    film.addEventListener("ended", function () { track("film_completed", { film: filmName(), muted: film.muted }); });
  }

  // ── how far people get ──
  if ("IntersectionObserver" in window) {
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var id = e.target.id || (e.target.classList.contains("upsell") ? "refs_section" : "");
        if (e.isIntersecting && id && !seen[id]) { seen[id] = 1; track("section_viewed", { section: id }); io.unobserve(e.target); }
      });
    }, { threshold: 0.35 });
    document.querySelectorAll("section[id], .upsell").forEach(function (s) { io.observe(s); });
  }
  var depths = {};
  function onScroll() {
    var h = document.documentElement;
    var pct = ((h.scrollTop + innerHeight) / Math.max(1, h.scrollHeight)) * 100;
    [25, 50, 75, 100].forEach(function (d) { if (pct >= d - 0.5 && !depths[d]) { depths[d] = 1; track("scrolled", { depth: d }); } });
    if (Object.keys(depths).length === 4) removeEventListener("scroll", onScroll);
  }
  addEventListener("scroll", onScroll, { passive: true });
})();
