/* Logo entrance and swirl.
   First visit of a session (homepage): the logo shows 王曰庆 while the meteor shower plays. Then a spaceship
   dives into it and meteor-shower.js calls window.ywLogo.land(point): the name cracks from the hit like a
   windscreen, shatters into glass pieces, and the pieces fly back together as Yueqing Wang.
   The first time any other page is opened in a session, its shorter shower ends the same way. Every other
   page load swaps the names with a quick swirl (the characters are sucked into the centre of the logo on a
   spiral and the other name streams back out), and hovering the logo (mouse or trackpad) swirls them too.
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

  /*----------- Glass: the spaceship's hit ----------*/

  // Milliseconds from the moment the ship's nose meets the glass. Like a hammer blow, the break grows in
  // jumps: a small star (crack1), longer cracks and a ring (crack2), cracks across the whole name (crack3),
  // chips near the hit breaking away, then everything gives at once (giveWay) and the ship goes through.
  const GLASS = { crack1: 70, crack2: 210, crack3: 400, giveWay: 560, out: 560, inAt: 900, in: 600, inStagger: 160, pad: 12 };
  const SVG_NS = "http://www.w3.org/2000/svg";
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  // The glass: a plate a little larger than both names, in the logo's own coordinates.
  function plate() {
    const L = logo.getBoundingClientRect();
    const a = cn.getBoundingClientRect();
    const b = en.getBoundingClientRect();
    const left = Math.min(a.left, b.left) - L.left - GLASS.pad;
    const top = Math.min(a.top, b.top) - L.top - GLASS.pad;
    const right = Math.max(a.right, b.right) - L.left + GLASS.pad;
    const bottom = Math.max(a.bottom, b.bottom) - L.top + GLASS.pad;
    return { L, left, top, width: right - left, height: bottom - top };
  }

  // A windscreen break around the hit (hx, hy): rays at uneven angles, crossed by two uneven rings.
  // The pieces are the cells between them: a small fan at the hit, then two rings of four-sided pieces,
  // the outer ones reaching far past the plate so together they cover all of it.
  function breakPattern(box, hx, hy) {
    const n = 10;
    const turn = rand(0, Math.PI * 2);
    const angles = Array.from({ length: n }, (_, i) => turn + ((i + rand(-0.32, 0.32)) * Math.PI * 2) / n);
    const inner = angles.map(() => (rand(0.35, 0.6) * box.height) / 2 + 6);
    const outer = angles.map((_, i) => Math.max(inner[i] + 12, (rand(0.3, 0.55) * box.width) / 2 + 14));
    const far = Math.hypot(box.width, box.height) * 2;
    const at = (i, r) => [hx + Math.cos(angles[i]) * r, hy + Math.sin(angles[i]) * r];
    const pieces = [];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      pieces.push([[hx, hy], at(i, inner[i]), at(j, inner[j])]);
      pieces.push([at(i, inner[i]), at(i, outer[i]), at(j, outer[j]), at(j, inner[j])]);
      pieces.push([at(i, outer[i]), at(i, far), at(j, far), at(j, outer[j])]);
    }
    return { n, angles, inner, outer, at, pieces };
  }

  // One piece of glass: the plate clipped to the piece's shape, holding a copy of the name in its place.
  function cut(el, box, shape, hx, hy) {
    const style = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const piece = document.createElement("span");
    piece.className = "logo-shard";
    piece.setAttribute("aria-hidden", "true");
    piece.style.left = px(box.left);
    piece.style.top = px(box.top);
    piece.style.width = px(box.width);
    piece.style.height = px(box.height);
    const polygon = `polygon(${shape.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
    piece.style.webkitClipPath = polygon;
    piece.style.clipPath = polygon;
    // It turns around the middle of the part of it that is on the plate.
    const mx = clamp(shape.reduce((sum, p) => sum + p[0], 0) / shape.length, 0, box.width);
    const my = clamp(shape.reduce((sum, p) => sum + p[1], 0) / shape.length, 0, box.height);
    piece.style.transformOrigin = `${px(mx)} ${px(my)}`;

    const pane = document.createElement("span");
    pane.className = "logo-shard-pane";
    pane.style.setProperty("--hx", px(hx));
    pane.style.setProperty("--hy", px(hy));
    const glyphs = document.createElement("span");
    glyphs.className = "logo-shard-text";
    glyphs.textContent = el.textContent;
    if (el.lang) glyphs.lang = el.lang;
    Object.assign(glyphs.style, {
      left: px(r.left - box.L.left - box.left),
      top: px(r.top - box.L.top - box.top),
      width: px(r.width),
      height: px(r.height),
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      letterSpacing: style.letterSpacing,
      lineHeight: style.lineHeight,
      color: style.color
    });
    piece.append(pane, glyphs);
    const d = Math.hypot(mx - hx, my - hy) || 1;
    return { piece, pane, ux: (mx - hx) / d, uy: (my - hy) / d, d: Math.min(d, 120) };
  }

  // Bright cracks from the hit: every ray to the plate's edge, the inner ring, and the parts of the outer ring
  // that sit on the plate. Each line says when it is drawn (`grow`: [ms, px still hidden] steps).
  function cracks(box, pattern, hx, hy) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "logo-cracks");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", box.width.toFixed(1));
    svg.setAttribute("height", box.height.toFixed(1));
    svg.style.left = px(box.left);
    svg.style.top = px(box.top);
    const inside = ([x, y]) => x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    const lines = [];
    const add = (points, grow) => {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", points.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" "));
      let length = 0;
      for (let k = 1; k < points.length; k += 1) length += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
      svg.appendChild(path);
      lines.push({ path, length, grow: grow(length) });
    };
    pattern.angles.forEach((a, i) => {
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const reach = Math.min(cos > 0 ? (box.width - hx) / cos : cos < 0 ? -hx / cos : Infinity, sin > 0 ? (box.height - hy) / sin : sin < 0 ? -hy / sin : Infinity);
      // Rays grow in jumps: every other one starts as part of the small star, the rest join at the second
      // jump; at the third they all run to the edge.
      add([[hx, hy], [hx + cos * reach, hy + sin * reach]], (length) => {
        const j = rand(0, 20);
        const first = i % 2 ? 0 : Math.min(length, rand(7, 14));
        const second = Math.min(length, Math.max(first + 6, length * rand(0.35, 0.6)));
        return [
          [GLASS.crack1 * 0.9 + j, length - first],
          [GLASS.crack2 + j, length - first],
          [GLASS.crack2 + 50 + j, length - second],
          [GLASS.crack3 + j, length - second],
          [GLASS.crack3 + 70 + j, 0]
        ];
      });
    });
    for (let i = 0; i < pattern.n; i += 1) {
      const j = (i + 1) % pattern.n;
      const ring = (from, to) => (length) => [[from, length], [to, 0]];
      add([pattern.at(i, pattern.inner[i]), pattern.at(j, pattern.inner[j])], ring(GLASS.crack2 + 30, GLASS.crack2 + 90));
      const a = pattern.at(i, pattern.outer[i]);
      const b = pattern.at(j, pattern.outer[j]);
      if (inside(a) && inside(b)) add([a, b], ring(GLASS.crack3 + 20, GLASS.crack3 + 90));
    }
    return { svg, lines };
  }

  // Keyframes from [ms, props] steps over `total` ms.
  const steps = (list, total) => list.map(([ms, props]) => Object.assign({ offset: clamp(ms / total, 0, 1) }, props));

  // The ship strikes the name and keeps going: cracks grow from the hit, chips near it break away, then
  // everything gives and bursts forward the way the ship is going; the pieces fly back as the other name.
  async function shatter(hit, toCn) {
    const from = showingCn ? cn : en;
    const to = toCn ? cn : en;
    const box = plate();
    const hx = clamp(hit.x - box.L.left - box.left, 0, box.width);
    const hy = clamp(hit.y - box.L.top - box.top, 0, box.height);
    // Which way the ship is going (unit vector); up and to the left if it did not say.
    const sd = Math.hypot(hit.dx || 0, hit.dy || 0);
    const ax = sd ? hit.dx / sd : -0.83;
    const ay = sd ? hit.dy / sd : -0.55;
    const pattern = breakPattern(box, hx, hy);
    const broken = pattern.pieces.map((shape) => cut(from, box, shape, hx, hy));
    const mended = breakPattern(box, hx, hy).pieces.map((shape) => cut(to, box, shape, hx, hy));
    const lines = cracks(box, pattern, hx, hy);

    // The glass goes in over the logo and the real names hide under it, all before the next frame.
    logo.classList.add("is-shattering");
    broken.concat(mended).forEach((s) => logo.appendChild(s.piece));
    logo.appendChild(lines.svg);

    // Whatever goes wrong from here, the glass comes off and the new name shows (the finally below).
    try {
      // The cracks, each growing in its own jumps; they fade once the glass is gone.
      lines.lines.forEach(({ path, length, grow }) => {
        path.style.strokeDasharray = `${length.toFixed(1)}px ${length.toFixed(1)}px`;
        const at = (hidden) => ({ strokeDashoffset: `${hidden.toFixed(1)}px` });
        run(path, steps([[0, at(length)], ...grow.map(([ms, hidden]) => [ms, at(hidden)]), [GLASS.giveWay, at(0)]], GLASS.giveWay), {
          duration: GLASS.giveWay,
          easing: "ease-out",
          fill: "both"
        });
      });
      const cracksFor = GLASS.giveWay + 220;
      run(lines.svg, [{ opacity: 1 }, { opacity: 1, offset: GLASS.giveWay / cracksFor }, { opacity: 0 }], { duration: cracksFor, fill: "both" });

      // The old name. Pieces come in threes from the hit outward (the small fan at the hit, then two rings):
      // they strain a pixel or two as the cracks reach them, the fan breaks away first, flying on with the
      // ship, and the rings go when the glass gives.
      broken.forEach((s, index) => {
        const ring = index % 3;
        const strainAt = [GLASS.crack2, GLASS.crack3, GLASS.crack3 + 60][ring];
        const strain = [2.5, 1.5, 0.8][ring];
        const breaksAt = ring === 0 ? rand(300, 460) : GLASS.giveWay + (ring === 1 ? rand(0, 40) : rand(20, 80));
        const flies = ring === 0 ? 480 : GLASS.out;
        // Off it goes: mostly the way the ship is going, partly away from the hit.
        const forward = ring === 0 ? 1 : 0.8;
        const outward = ring === 0 ? 0.3 : 0.6;
        const vx = ax * forward + s.ux * outward;
        const vy = ay * forward + s.uy * outward;
        const vd = Math.hypot(vx, vy) || 1;
        const dist = ring === 0 ? rand(18, 34) : (12 + s.d * 0.3) * rand(0.8, 1.3);
        const turn = rand(-45, 45);
        const sx = (s.ux * 0.4 + ax * 0.6) * strain;
        const sy = (s.uy * 0.4 + ay * 0.6) * strain;
        const place = (k, deg, scale) => `translate(${px(sx + (vx / vd) * dist * k)}, ${px(sy + (vy / vd) * dist * k)}) rotate(${deg.toFixed(1)}deg) scale(${scale})`;
        const total = breaksAt + flies;
        run(
          s.piece,
          steps(
            [
              [0, { transform: "translate(0px, 0px) rotate(0deg) scale(1)", opacity: 1, filter: "brightness(1)", easing: "linear" }],
              [strainAt, { transform: "translate(0px, 0px) rotate(0deg) scale(1)", opacity: 1, filter: "brightness(1)", easing: "ease-out" }],
              [strainAt + 50, { transform: place(0, turn * 0.04, 1), opacity: 1, filter: "brightness(1.35)", easing: "linear" }],
              [breaksAt, { transform: place(0, turn * 0.04, 1), opacity: 1, filter: "brightness(1.35)", easing: "cubic-bezier(0.25, 0.7, 0.35, 1)" }],
              [breaksAt + flies * 0.25, { transform: place(0.4, turn * 0.35, 0.97), opacity: 1, filter: "brightness(1.9)", easing: "ease-out" }],
              [total, { transform: place(1, turn, 0.9), opacity: 0, filter: "brightness(1)" }]
            ],
            total
          ),
          { duration: total, fill: "both" }
        );
        // The glass shows more as the cracks spread through it.
        run(
          s.pane,
          steps(
            [
              [0, { opacity: 0 }],
              [GLASS.crack1, { opacity: 0.25 }],
              [GLASS.crack2 + 50, { opacity: 0.6 }],
              [Math.min(GLASS.crack3 + 50, breaksAt), { opacity: 1 }],
              [breaksAt, { opacity: 1 }],
              [total, { opacity: 0 }]
            ],
            total
          ),
          { duration: total, fill: "both" }
        );
      });

      // The new name: pieces sweep in from around the hit and lock into place, nearest first.
      const arrivals = mended.map((s) => {
        const dist = (10 + s.d * 0.3) * rand(0.85, 1.25);
        const turn = rand(-30, 30);
        const timing = { duration: GLASS.in, delay: GLASS.inAt + (s.d / 120) * GLASS.inStagger * rand(0.6, 1), fill: "both" };
        run(s.pane, [{ opacity: 0 }, { opacity: 0.6, offset: 0.6 }, { opacity: 0 }], timing);
        return run(
          s.piece,
          [
            { transform: `translate(${px(s.ux * dist)}, ${px(s.uy * dist)}) rotate(${turn.toFixed(1)}deg) scale(0.92)`, opacity: 0, filter: "brightness(1.8)" },
            { transform: `translate(${px(s.ux * dist * 0.25)}, ${px(s.uy * dist * 0.25)}) rotate(${(turn * 0.2).toFixed(1)}deg) scale(0.99)`, opacity: 1, filter: "brightness(1.5)", offset: 0.45 },
            { transform: "translate(0px, 0px) rotate(0deg) scale(1)", opacity: 1, filter: "brightness(1)" }
          ],
          Object.assign({ easing: "cubic-bezier(0.2, 0.85, 0.25, 1)" }, timing)
        );
      });

      await Promise.all(arrivals.map(done));
    } finally {
      show(toCn);
      logo.classList.remove("is-shattering");
      broken.concat(mended).forEach((s) => s.piece.remove());
      lines.svg.remove();
      live.splice(0).forEach((animation) => animation.cancel());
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

  // The spaceship's hit, if it hit: a point in window coordinates, near the logo.
  function hitPoint(hit) {
    if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y)) return null;
    const box = logo.getBoundingClientRect();
    const near = hit.x > box.left - 60 && hit.x < box.right + 60 && hit.y > box.top - 60 && hit.y < box.bottom + 60;
    return near && box.bottom > 0 ? hit : null;
  }

  // window.ywLogo lets the meteors (meteor-shower.js) time the swap: hold() asks the logo to wait,
  // land(point) shatters it from the spaceship's hit and returns how long the glass holds (ms), so the
  // ship can push into it for that long; land() without a point swirls it (and returns 0). Whatever
  // happens, a failsafe swaps it in the end.
  let landed = false;
  const api = (window.ywLogo = {
    waiting: intro,
    hold() {
      if (!landed) api.waiting = true;
    },
    land(hit) {
      if (landed) return 0;
      landed = true;
      api.waiting = false;
      const point = hitPoint(hit);
      fontsReady()
        .then(() => (point ? shatter(point, false) : request(false, intro ? "slow" : "quick")))
        .catch(() => show(false))
        .then(() => {
          if (intro || point) glow();
          enableHover();
        });
      return point ? GLASS.giveWay : 0;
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
