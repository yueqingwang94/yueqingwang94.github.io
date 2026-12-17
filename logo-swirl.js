/* Logo swirl.
   First visit of a session (homepage): the logo shows 王曰庆 while the meteor shower plays. When the last
   meteor hits it, meteor-shower.js calls window.ywLogo.land(): the characters are sucked into the centre of
   the logo on a spiral, and Yueqing Wang streams back out of the same point, letter by letter.
   Every other page load plays a quicker version once: right away, or, the first time a page is opened in a
   session, when that page's shorter shower hits the logo. Hovering the logo (mouse or trackpad) swaps the
   names with it too.
   Everything runs on the Web Animations API with plain numbers (no CSS variables inside keyframes), which
   Safari animates as reliably as Chrome. */
(() => {
  "use strict";

  const root = document.documentElement;
  const logo = document.querySelector(".site-header .brand-logo");
  const cn = logo && logo.querySelector(".logo-cn");
  const en = logo && logo.querySelector(".logo-en");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fineHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  const intro = root.classList.contains("logo-intro");

  if (!logo || !cn || !en || reduceMotion.matches || typeof logo.animate !== "function") {
    // Visitors who ask for less motion (and very old browsers) keep the page's own gentle crossfade.
    root.classList.remove("logo-intro");
    return;
  }

  const SPEEDS = {
    slow: { eatAt: 80, eat: 1000, stagger: 120, turn: 2.4, gap: 120, out: 760, outStagger: 30 },
    quick: { eatAt: 0, eat: 430, stagger: 45, turn: 1.5, gap: 40, out: 440, outStagger: 14 }
  };

  const live = []; // every animation of the current swap, cancelled when it ends
  const run = (el, frames, timing) => {
    const animation = el.animate(frames, timing);
    live.push(animation);
    return animation;
  };
  const done = (animation) =>
    new Promise((resolve) => {
      animation.onfinish = resolve;
      animation.oncancel = resolve;
    });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /*----------- Letters ----------*/

  // Split a name into one span per character so each can fly on its own. Undone after the swap,
  // so the name goes back to plain text and keeps its kerning.
  function split(el) {
    const text = el.textContent;
    el.textContent = "";
    const spans = Array.from(text, (ch) => {
      const span = document.createElement("span");
      span.className = "logo-ch";
      span.textContent = ch === " " ? " " : ch;
      el.appendChild(span);
      return span;
    });
    return { text, spans };
  }

  // Where each letter sits, measured from the centre of the logo, the point they swirl into and out of.
  function offsets(spans) {
    const box = logo.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    return spans.map((span) => {
      const r = span.getBoundingClientRect();
      return { dx: r.left + r.width / 2 - cx, dy: r.top + r.height / 2 - cy };
    });
  }

  // A path that falls into the centre while swirling around it, as translate() offsets from the letter's place.
  function spiral(o, turn, steps = 8) {
    const r0 = Math.hypot(o.dx, o.dy);
    const a0 = Math.atan2(o.dy, o.dx);
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const r = r0 * Math.pow(1 - t, 1.6);
      const a = a0 + turn * t;
      points.push({ t, x: Math.cos(a) * r - o.dx, y: Math.sin(a) * r - o.dy });
    }
    return points;
  }

  const px = (n) => n.toFixed(1) + "px";

  function eat(span, o, s, delay) {
    const frames = spiral(o, s.turn).map(({ t, x, y }) => ({
      offset: t,
      // Stretched as it falls (it keeps its width longer than its height), spun, blurred, then gone.
      transform: `translate(${px(x)}, ${px(y)}) rotate(${(t * s.turn * 57.3).toFixed(1)}deg) scale(${Math.max(0.01, 1 - t * t).toFixed(3)}, ${Math.max(0.01, 1 - t).toFixed(3)})`,
      filter: `blur(${(t * t * 2.5).toFixed(2)}px)`,
      opacity: t < 0.75 ? 1 : +(1 - (t - 0.75) / 0.25).toFixed(3)
    }));
    return run(span, frames, { duration: s.eat, delay, easing: "cubic-bezier(0.55, 0, 0.75, 0.45)", fill: "both" });
  }

  function emit(span, o, s, delay) {
    const points = spiral(o, -s.turn * 0.32).reverse();
    const frames = points.map(({ x, y }, i) => {
      const p = i / (points.length - 1); // 0 at the centre, 1 back in its place
      return {
        offset: p,
        transform: `translate(${px(x)}, ${px(y)}) rotate(${((p - 1) * 35).toFixed(1)}deg) scale(${Math.max(0.01, p).toFixed(3)})`,
        filter: `blur(${((1 - p) * 4).toFixed(2)}px)`,
        opacity: p < 0.15 ? +(p / 0.15).toFixed(3) : 1
      };
    });
    return run(span, frames, { duration: s.out, delay, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "both" });
  }

  /*----------- Swapping the names ----------*/

  let showingCn = false;
  function show(isCn) {
    showingCn = isCn;
    logo.classList.toggle("is-cn", isCn);
  }

  // Take control of the logo, showing one name, instead of the page's own CSS animation.
  function take(isCn) {
    logo.classList.add("logo-ready");
    show(isCn);
    root.classList.remove("logo-intro");
  }

  async function swap(toCn, speed) {
    const s = SPEEDS[speed];
    const from = showingCn ? cn : en;
    const to = toCn ? cn : en;
    const gone = split(from);
    const fromAt = offsets(gone.spans);

    // The nearest letter goes first; the outer ones spiral in after it.
    const order = gone.spans.map((_, i) => i).sort((i, j) => Math.hypot(fromAt[i].dx, fromAt[i].dy) - Math.hypot(fromAt[j].dx, fromAt[j].dy));
    const eaten = order.map((i, k) => eat(gone.spans[i], fromAt[i], s, s.eatAt + k * s.stagger));
    await done(eaten[eaten.length - 1]);

    // The other name streams back out of the same point, nearest letters first.
    const born = split(to);
    show(toCn);
    from.textContent = gone.text;
    const toAt = offsets(born.spans);
    const outward = born.spans.map((_, i) => i).sort((i, j) => Math.abs(toAt[i].dx) - Math.abs(toAt[j].dx));
    const rank = new Map(outward.map((i, k) => [i, k]));
    const emitted = born.spans.map((span, i) => emit(span, toAt[i], s, s.gap + rank.get(i) * s.outStagger));
    await Promise.all(emitted.map(done));

    to.textContent = born.text;
    live.splice(0).forEach((animation) => animation.cancel());
  }

  // Hover can change its mind mid-swap: run swaps until the logo shows what was asked for last.
  let busy = false;
  let wanted = null;
  async function request(toCn, speed) {
    wanted = toCn;
    if (busy) return;
    busy = true;
    try {
      while (wanted !== showingCn) await swap(wanted, speed);
    } finally {
      busy = false;
    }
  }

  // After the entrance, the new name catches the light for a moment.
  function glow() {
    en.animate(
      [
        { textShadow: "0 0 0 rgba(201, 214, 234, 0)" },
        { textShadow: "0 0 9px rgba(255, 255, 255, 0.8), 0 0 22px rgba(201, 214, 234, 0.6)", offset: 0.25 },
        { textShadow: "0 0 0 rgba(201, 214, 234, 0)" }
      ],
      { duration: 900, easing: "ease-out" }
    );
  }

  let hoverOn = false;
  function enableHover() {
    if (hoverOn || !fineHover.matches) return;
    hoverOn = true;
    logo.addEventListener("mouseenter", () => request(true, "quick"));
    logo.addEventListener("mouseleave", () => request(false, "quick"));
    logo.addEventListener("focus", () => request(true, "quick"));
    logo.addEventListener("blur", () => request(false, "quick"));
  }

  const fontsReady = () =>
    document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, wait(900)]) : Promise.resolve();

  // window.ywLogo lets the meteors (meteor-shower.js) time the swap: hold() asks the logo to wait,
  // land() swaps it. Whatever happens, a failsafe swaps it in the end.
  let landed = false;
  const api = (window.ywLogo = {
    waiting: intro,
    hold() {
      if (!landed) api.waiting = true;
    },
    land() {
      if (landed) return;
      landed = true;
      api.waiting = false;
      fontsReady()
        .then(() => request(false, intro ? "slow" : "quick"))
        .then(() => {
          if (intro) glow();
          enableHover();
        });
    }
  });

  if (intro) {
    try {
      sessionStorage.setItem("yw-intro-seen", "1");
    } catch (error) {
      /* Storage blocked: the entrance plays again next time, which is fine. */
    }
    take(true);
    // If the meteors never arrive (a script failed to load), swap the names anyway.
    setTimeout(api.land, 7000);
  } else {
    // Any other page load: the Chinese name shows for a moment, then the quick swirl swaps it, unless the
    // meteors asked it to wait for their last one (the first time a page is opened in a session).
    take(true);
    fontsReady()
      .then(() => wait(450))
      .then(() => {
        if (!api.waiting) api.land();
      });
    setTimeout(api.land, 5000);
  }
})();
