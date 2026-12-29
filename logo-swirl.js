/* Logo entrance and name change.
   First visit of a session (homepage): the logo shows 王曰庆 while the meteor shower plays. Then a spaceship
   dives into it and meteor-shower.js calls window.ywLogo.land(point): the name cracks from the hit like a
   windscreen, shatters into glass pieces, and the pieces fly back together as Yueqing Wang.
   The first time any other page is opened in a session, its shorter shower ends the same way. Every other
   page load changes the name with a lap: the spaceship (ship.js) flies once round the name on a flat ring, in
   front of it right to left and behind it left to right, and as the lap closes 王曰庆 turns into Yueqing Wang.
   Hovering the logo (mouse or trackpad) or focusing it flies a lap to 王曰庆, and leaving flies one back.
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

  const live = []; // every animation of the current lap, cancelled when it ends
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

  const px = (n) => n.toFixed(1) + "px";

  /*----------- Showing a name ----------*/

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

  /*----------- The lap: the spaceship flies round the name, then it changes ----------*/

  // A lap's length (ms), when in it the name starts to change (fraction of the lap), and how long that takes.
  const LAPS = {
    quick: { lap: 1100, changeAt: 0.88, change: 300 },
    slow: { lap: 1500, changeAt: 0.88, change: 360 }
  };

  // A flat ring round the name it circles, like Saturn's: that name's width plus a little, kept on screen.
  function ring(name) {
    const box = logo.getBoundingClientRect();
    const small = window.innerWidth < 600;
    const ship = small ? { w: 26, h: 11, tail: 26 } : { w: 34, h: 14, tail: 40 };
    const wide = name.getBoundingClientRect().width;
    const cx = box.left + box.width / 2;
    const room = Math.min(cx, window.innerWidth - cx) - ship.w / 2 - 4;
    return { rx: Math.max(24, Math.min(wide / 2 + 18, room)), ry: small ? 9 : 11, ship };
  }

  // One lap as keyframes, from the logo's centre. The ship starts tucked behind at the upper right, comes round
  // the right end to the front, flies right → left across the front (larger, over the letters), turns round the
  // left end and passes behind, left → right (smaller, dimmer, under the letters), a little faster in front.
  // At each end it narrows like a banking turn and comes out facing the other way: drawn nose-left, mirrored
  // behind. It changes layer (z-index) only at the ends, where it is clear of the letters.
  function lapFrames({ rx, ry }) {
    const frames = [];
    const steps = 48;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = t - (0.35 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI); // how far round, eased
      const a = -Math.PI / 5 + 2 * Math.PI * u;
      const d = Math.sin(a); // 1 nearest the viewer (front), -1 farthest (behind)
      const side = d >= 0 ? 1 : -1;
      const scale = 0.85 + 0.2 * d;
      const face = side * Math.max(0.15, Math.abs(d));
      const pitch = -10 * Math.cos(a) * side; // nose down coming round to the front, up going behind
      const fade = Math.min(1, t / 0.08, (1 - t) / 0.08);
      frames.push({
        offset: t,
        transform: `translate(${px(rx * Math.cos(a))}, ${px(ry * d)}) rotate(${pitch.toFixed(1)}deg) scale(${(face * scale).toFixed(3)}, ${scale.toFixed(3)})`,
        opacity: +(fade * (0.775 + 0.225 * d)).toFixed(3),
        zIndex: d > 0 ? "2" : "0"
      });
    }
    return frames;
  }

  // Hover can change its mind mid-lap: `wanted` is the name asked for last.
  let busy = false;
  let wanted = null;

  async function lap(toCn, speed) {
    const s = LAPS[speed];
    const from = showingCn ? cn : en;
    const to = toCn ? cn : en;
    let ship = null;
    let flight = null;
    // ship.js draws the ship; without it the name simply changes.
    if (typeof window.ywShip === "function") {
      const r = ring(from);
      ship = window.ywShip(r.ship);
      logo.appendChild(ship);
      flight = run(ship, lapFrames(r), { duration: s.lap, fill: "both" });
    }

    // As the lap closes the old name blurs away and the new one sharpens in with a glint, unless hover has
    // changed its mind by then (a quick brush past the logo): then the ship just finishes its lap.
    // (Timed on the animation clock, not a timer, so the change stays in step with the ship.)
    if (flight) await done(run(logo, [], { duration: s.lap * s.changeAt }));
    let change = null;
    if (wanted === toCn) {
      show(toCn);
      run(from, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(4px)" }], { duration: s.change, easing: "ease-in" });
      change = run(
        to,
        [
          { opacity: 0, filter: "blur(4px)", transform: "scale(0.97)", textShadow: "0 0 0 rgba(201, 214, 234, 0)" },
          { opacity: 1, filter: "blur(0.5px)", transform: "scale(1)", textShadow: "0 0 9px rgba(255, 255, 255, 0.8), 0 0 18px rgba(201, 214, 234, 0.55)", offset: 0.55 },
          { opacity: 1, filter: "blur(0px)", transform: "scale(1)", textShadow: "0 0 0 rgba(201, 214, 234, 0)" }
        ],
        { duration: s.change, easing: "ease-out" }
      );
    }
    await Promise.all([flight && done(flight), change && done(change)]);
    if (ship) ship.remove();
    live.splice(0).forEach((animation) => animation.cancel());
  }

  // Run laps until the logo shows what was asked for last.
  async function request(toCn, speed) {
    wanted = toCn;
    if (busy) return;
    busy = true;
    try {
      while (wanted !== showingCn) await lap(wanted, speed);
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
  // ship can push into it for that long; land() without a point flies the lap instead (and returns 0).
  // Whatever happens, a failsafe changes the name in the end.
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
    // Any other page load: the Chinese name shows for a moment, then the lap changes it, unless the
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
