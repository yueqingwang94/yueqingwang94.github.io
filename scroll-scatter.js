/* Scroll scatter: the page assembles itself as you scroll, as if in zero gravity.
   - The hero splits: the two halves of the title drift apart and the rest of the hero floats away.
   - Groups of things (phones, cards, swatches, stats) start scattered, tilted and faint, glide into place as
     their section arrives, and drift apart again, up and outward, as it leaves.
   - Everything else with data-reveal simply eases up into place.
   It follows the scroll position (scroll back up and it all plays in reverse), with a little smoothing so it
   feels weightless. Transforms only, plain numbers each frame, nothing for visitors who ask for less motion. */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMotion.matches || !("requestAnimationFrame" in window)) return;

  const items = [];
  const seen = new Set();

  // A small seeded random, so the scatter is varied but the same on every visit.
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const jitter = (n) => (rnd() * 2 - 1) * n;

  // v = where an element sits at the far end of a move: offset x/y (px), rotation (deg), scale, opacity.
  const V = (x = 0, y = 0, r = 0, s = 1, o = 1) => ({ x, y, r, s, o });

  function add(el, mode, inV, outV, lag = 0) {
    if (!el || seen.has(el)) return;
    seen.add(el);
    items.push({ el, mode, inV, outV, lag, in0: 0, in1: 1, out0: 0, out1: 1, exit: false, last: "" });
  }

  const all = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /*----------- The hero: it splits as you scroll away from it ----------*/

  const header = document.querySelector(".site-header");
  function hero(sel, outV) {
    all(sel).forEach((el) => add(el, "hero", null, outV));
  }
  hero(".hero-split-a", V(-150, -10, -2, 1, 0));
  hero(".hero-split-b", V(150, -10, 2, 1, 0));
  hero(".intro-kicker, .project-detail-kicker", V(-60, -30, 0, 1, 0));
  hero(".intro-text, .project-detail-date", V(-90, 20, 0, 1, 0));
  hero(".intro-copy .link-button", V(-60, 40, 0, 1, 0));
  hero(".intro-visual", V(140, -70, 6, 0.86, 0));
  hero(".project-overview-card", V(120, -60, 3, 0.94, 0));

  /*----------- Groups that assemble like scattered objects ----------*/

  // Each member starts somewhere below and to its own side, tilted, and arrives a little after the one before.
  // On the way out they fly up and outward, away from the middle of the group.
  function scatter(groupSel, memberSel, strength = 1) {
    all(groupSel).forEach((group) => {
      seen.add(group); // the members move; the group itself stays put
      const members = all(memberSel, group);
      const n = members.length;
      members.forEach((el, i) => {
        const c = i - (n - 1) / 2;
        const side = c === 0 ? (rnd() < 0.5 ? -1 : 1) : Math.sign(c);
        add(
          el,
          "flow",
          V((c * 70 + jitter(40)) * strength, (110 + rnd() * 110) * strength, jitter(9) * strength, 0.9, 0),
          V((c * 120 + side * 50) * strength, -(100 + rnd() * 90) * strength, jitter(10) * strength, 0.94, 0.15),
          Math.min(0.24, i * 0.06)
        );
      });
    });
  }

  // Two things that meet in the middle: one from the left, one from the right.
  function pair(leftSel, rightSel, exit = true) {
    all(leftSel).forEach((el) => add(el, "flow", V(-140, 70, -4, 0.96, 0), exit ? V(-150, -80, -5, 0.96, 0.15) : null));
    all(rightSel).forEach((el) => add(el, "flow", V(140, 70, 4, 0.96, 0), exit ? V(150, -80, 5, 0.96, 0.15) : null, 0.06));
  }

  // Things that slide in from whichever side of the page they sit on (no exit, so text stays put while read).
  function fromSide(sel, distance = 110) {
    all(sel).forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const left = r.left + r.width / 2 < window.innerWidth / 2;
      add(el, "flow", V(left ? -distance : distance, 40, 0, 1, 0), null, (i % 2) * 0.05);
    });
  }

  // Homepage
  // (each project's picture and text meet in the middle; a flipped row has its picture on the right)
  pair(
    ".featured-row:not(.featured-row--flip) .project-preview-wrap, .featured-row--flip .project-copy",
    ".featured-row:not(.featured-row--flip) .project-copy, .featured-row--flip .project-preview-wrap"
  );

  // Case study
  scatter(".sgx-row--top", ":scope > *", 0.8);
  pair(".case-groups .case-group:first-child", ".case-groups .case-group:last-child", false);
  pair(".persona-grid .persona:first-child", ".persona-grid .persona:last-child", false);
  all(".kfx-phone").forEach((el) => add(el, "flow", V(0, 120, 0, 0.9, 0), V(0, -90, 0, 0.94, 0.2)));
  fromSide(".kfx-item");
  fromSide(".insight", 90);
  all(".goal-inner").forEach((el) => add(el, "flow", V(0, 50, 0, 0.92, 0), null));
  scatter(".idea-grid, .idea-list, .ideas", ".idea");
  scatter(".wf-flow", ".wf-step");
  scatter(".ut-stats", ":scope > div", 0.6);
  pair(".ut-results", ".ut-findings", false);
  scatter(".fd-flow", ".fd-step");

  // Everything else that asked to be revealed: a gentle rise into place.
  all("[data-reveal]").forEach((el) => add(el, "flow", V(0, 46, 0, 1, 0), null));

  if (!items.length) return;

  /*----------- Measuring and drawing ----------*/

  let vh = window.innerHeight;
  let maxScroll = 0;
  let heroSpan = 600;
  let small = false;
  let smooth = window.scrollY;
  let frame = 0;
  let lastTime = 0;

  const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t * t;

  function measure() {
    for (const it of items) {
      it.el.style.transform = "";
      it.el.style.opacity = "";
      it.last = "";
    }
    vh = window.innerHeight;
    small = window.innerWidth < 768;
    heroSpan = Math.max(320, (header ? header.offsetHeight : vh) * 0.7);
    maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const sy = window.scrollY;
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      const top = r.top + sy;
      const bottom = r.bottom + sy;
      // In: from its top at the bottom of the screen to its top at 55% of the screen, measured in scroll
      // positions. Near the end of the page, where it can never get that high, it finishes at the last scroll.
      it.in1 = Math.min(top - vh * 0.55, maxScroll);
      it.in0 = Math.min(top - vh, it.in1 - vh * 0.3);
      // Out: once its bottom passes the middle of the screen, until it is nearly off the top.
      // Only if the page is long enough for it to finish leaving.
      it.out0 = bottom - vh * 0.5;
      it.out1 = bottom - vh * 0.05;
      it.exit = !!it.outV && it.out1 <= maxScroll;
    }
    smooth = sy;
    draw();
  }

  function draw() {
    const sy = smooth;
    const amp = small ? 0.35 : 1; // phones get a calmer version
    for (const it of items) {
      let x = 0, y = 0, r = 0, s = 1, o = 1;

      if (it.mode === "hero") {
        const p = easeIn(clamp01(sy / heroSpan)) * 0.6 + clamp01(sy / heroSpan) * 0.4;
        const v = it.outV;
        x = v.x * p; y = v.y * p; r = v.r * p; s = 1 + (v.s - 1) * p; o = 1 - (1 - v.o) * p;
      } else {
        const raw = clamp01((sy - it.in0) / Math.max(1, it.in1 - it.in0));
        const tin = it.lag ? clamp01((raw - it.lag) / (1 - it.lag)) : raw;
        const rest = 1 - easeOut(tin);
        const a = it.inV;
        x += a.x * rest; y += a.y * rest; r += a.r * rest; s += (a.s - 1) * rest; o *= 1 - (1 - a.o) * rest;
        if (it.exit) {
          const rawOut = clamp01((sy - it.out0) / Math.max(1, it.out1 - it.out0));
          const tout = easeIn(it.lag ? clamp01(rawOut * (1 + it.lag) - it.lag) : rawOut);
          const b = it.outV;
          x += b.x * tout; y += b.y * tout; r += b.r * tout; s += (b.s - 1) * tout; o *= 1 - (1 - b.o) * tout;
        }
      }

      x *= amp; y *= amp; r *= amp;
      s = 1 + (s - 1) * amp;
      const t = x || y || r || s !== 1 ? `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})` : "";
      const key = t + "|" + o.toFixed(3);
      if (key === it.last) continue;
      it.last = key;
      it.el.style.transform = t;
      it.el.style.opacity = o >= 0.999 ? "" : o.toFixed(3);
    }
  }

  // Follow the scroll with a little lag, so things float rather than snap.
  function tick(now) {
    const dt = lastTime ? Math.min(64, now - lastTime) : 16.7;
    lastTime = now;
    const target = window.scrollY;
    smooth += (target - smooth) * (1 - Math.pow(1 - 0.16, dt / 16.7));
    if (Math.abs(target - smooth) < 0.4) smooth = target;
    draw();
    if (smooth !== target) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      lastTime = 0;
    }
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!frame) frame = requestAnimationFrame(tick);
    },
    { passive: true }
  );

  let resizeTimer = 0;
  const remeasure = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  };
  window.addEventListener("resize", remeasure);
  window.addEventListener("load", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  // Images that load later change the page's height; measure again when the layout settles.
  if ("ResizeObserver" in window) {
    let firstCall = true;
    new ResizeObserver(() => {
      if (firstCall) {
        firstCall = false;
        return;
      }
      remeasure();
    }).observe(document.body);
  }

  const onReduce = (event) => {
    if (!event.matches) return;
    cancelAnimationFrame(frame);
    for (const it of items) {
      it.el.style.transform = "";
      it.el.style.opacity = "";
    }
    items.length = 0;
  };
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onReduce);
  else if (reduceMotion.addListener) reduceMotion.addListener(onReduce);

  measure();
})();
