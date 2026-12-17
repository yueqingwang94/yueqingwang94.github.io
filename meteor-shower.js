/* Meteors, after the first demo of the shadcn "Meteors" background: every meteor travels the same way,
   but each has its own size, tail, brightness, speed and starting point, so the shower has depth.
   A small bright head, a thin tail that fades.
   Here they run from the bottom right toward the top left, where the logo is.
   - Entrance (first visit of a session, homepage only): a shower of parallel meteors; the last one is
     lined up exactly on the logo, and its hit starts the logo's swirl (window.ywLogo.land()).
   - Afterwards, on every page: one meteor at the same angle slides across every few seconds.
   Meteors move with the Web Animations API and plain numbers, so Safari plays them like Chrome does. */
(() => {
  "use strict";

  const root = document.documentElement;
  const header = document.querySelector("[data-meteors]");
  const field = header && header.querySelector(".meteor-field");
  const logo = header && header.querySelector(".brand-logo");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!header || !field || !logo || reduceMotion.matches || typeof logo.animate !== "function") return;

  // The entrance runs on the homepage only while the logo is waiting for it (logo-swirl.js shows the
  // Chinese name on the first visit of a session). If that script failed, the page's logo-intro class still says so.
  const playIntro =
    header.hasAttribute("data-meteor-intro") &&
    ((window.ywLogo && window.ywLogo.waiting === true) || root.classList.contains("logo-intro"));

  const DEG = Math.PI / 180;
  const SPEED = 0.34; // px per ms for the shower and the ambient meteors: one steady pace

  function geometry() {
    const area = field.getBoundingClientRect();
    const mark = logo.getBoundingClientRect();
    const width = area.width;
    const height = area.height;
    const target = { x: mark.left - area.left + mark.width / 2, y: mark.top - area.top + mark.height / 2 };
    // One angle for every meteor: the line from the bottom-right corner to the logo, kept between
    // 25° and 55° above the horizontal so it reads as a diagonal shower on any screen.
    const raw = Math.atan2(height - target.y, width - target.x);
    const angle = Math.min(55 * DEG, Math.max(25 * DEG, raw));
    return { width, height, target, angle, dx: -Math.cos(angle), dy: -Math.sin(angle) };
  }

  /* Points along the bottom edge and up the right edge, where meteors enter. */
  function entryPoint(g, t) {
    const along = g.width * 0.7;    // from 30% to 100% of the bottom edge
    const up = g.height * 0.8;      // then up the right edge
    const s = t * (along + up);
    if (s <= along) return { x: g.width * 0.3 + s, y: g.height + 12 };
    return { x: g.width + 12, y: g.height - (s - along) };
  }

  const between = (min, max) => min + Math.random() * (max - min);

  /* Each meteor gets its own character. "depth" places it in space: far ones are small, faint and slow,
     near ones are larger, brighter and faster. All of them still travel the same way. */
  function character(base, small, depth = Math.pow(Math.random(), 1.4)) {
    return {
      head: +(1.1 + depth * 2.2).toFixed(2),
      tail: (small ? 0.7 : 1) * (45 + depth * 170 + between(-15, 15)),
      glow: 0.3 + depth * 0.7,
      speed: SPEED * (0.55 + depth * 1.0) * between(0.9, 1.1),
      distance: base * between(0.45, 1.25),
      tilt: between(-2.5, 2.5) * DEG
    };
  }

  function launch({ x, y, distance, duration, delay = 0, head = 2, tail = 100, glow = 1, tilt = 0, strike = false, g, onEnd }) {
    const meteor = document.createElement("span");
    meteor.className = strike ? "meteor meteor--strike" : "meteor";
    meteor.style.left = `${x.toFixed(1)}px`;
    meteor.style.top = `${y.toFixed(1)}px`;
    meteor.style.setProperty("--head", `${head}px`);
    meteor.style.setProperty("--tail", `${Math.round(tail)}px`);
    meteor.style.setProperty("--glow", glow.toFixed(2));
    field.appendChild(meteor);

    // The element points its tail back along the path; translateX moves the head forward.
    const angle = ((g.angle + tilt) / DEG).toFixed(2);
    const at = (progress) => `rotate(${angle}deg) translateX(${(-distance * progress).toFixed(1)}px)`;
    const timing = { duration: Math.round(duration), delay: Math.round(delay), fill: "both" };
    const move = meteor.animate(
      [{ transform: at(0) }, { transform: at(1) }],
      Object.assign({ easing: strike ? "cubic-bezier(0.5, 0, 0.9, 0.6)" : "linear" }, timing)
    );
    meteor.animate(
      strike
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1 }]
        : [{ opacity: 0 }, { opacity: glow, offset: 0.08 }, { opacity: glow, offset: 0.7 }, { opacity: 0 }],
      timing
    );
    move.onfinish = () => {
      meteor.remove();
      if (onEnd) onEnd();
    };
  }

  /*----------- Entrance ----------*/

  function impact(point) {
    const flash = document.createElement("span");
    flash.className = "meteor-impact";
    flash.style.setProperty("--x", `${point.x.toFixed(1)}px`);
    flash.style.setProperty("--y", `${point.y.toFixed(1)}px`);
    flash.addEventListener("animationend", () => flash.remove(), { once: true });
    field.appendChild(flash);
    if (window.ywLogo && typeof window.ywLogo.land === "function") window.ywLogo.land();
  }

  function shower() {
    const g = geometry();
    const small = g.width < 600;
    const count = small ? 12 : 22;
    const base = Math.min(640, Math.max(360, Math.hypot(g.width, g.height) * 0.45));
    const spread = 1900; // ms over which the shower starts

    // Start times: one per slot across the spread, nudged within the slot and handed out in a
    // shuffled order, so the shower is irregular but never clumps.
    const slots = Array.from({ length: count }, (_, index) => index);
    for (let index = slots.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [slots[index], slots[swap]] = [slots[swap], slots[index]];
    }

    for (let index = 0; index < count; index += 1) {
      const look = character(base, small);
      // Entry points are spread across the bottom and right edges with a nudge, and some meteors
      // start further in, so they appear mid-sky rather than all crossing the same edge.
      const edge = entryPoint(g, (index + between(0.1, 0.9)) / count);
      const inset = base * between(-0.05, 0.35);
      launch({
        g,
        x: edge.x + g.dx * inset,
        y: edge.y + g.dy * inset,
        distance: look.distance,
        duration: look.distance / look.speed,
        delay: ((slots[index] + between(0, 0.8)) / count) * spread,
        head: look.head,
        tail: look.tail,
        glow: look.glow,
        tilt: look.tilt
      });
    }

    // The last meteor, on the same angle, lined up on the logo. Its start is measured at launch so it
    // still lands if the fonts or the layout shifted.
    setTimeout(() => {
      const now = geometry();
      // Walk back from the logo along the shared angle until just outside the header.
      const toRight = (now.width + 16 - now.target.x) / Math.cos(now.angle);
      const toBottom = (now.height + 16 - now.target.y) / Math.sin(now.angle);
      const back = Math.min(toRight, toBottom);
      launch({
        g: now,
        x: now.target.x - now.dx * back,
        y: now.target.y - now.dy * back,
        distance: back,
        duration: Math.min(1500, Math.max(900, back / (SPEED * 2.4))),
        head: 4,
        tail: small ? 150 : 240,
        glow: 1,
        strike: true,
        onEnd: () => {
          impact(geometry().target);
          schedule(5000);
        }
      });
    }, spread + 300);
  }

  /*----------- Afterwards: one meteor every few seconds ----------*/

  let timer = 0;
  let visible = true;

  function ambient() {
    timer = 0;
    if (visible && !document.hidden && !reduceMotion.matches) {
      const g = geometry();
      const base = Math.min(640, Math.max(360, Math.hypot(g.width, g.height) * 0.45));
      // A single meteor, never too faint to notice, with its own size, speed and length.
      const look = character(base, g.width < 600, between(0.35, 1));
      const point = entryPoint(g, between(0.1, 0.95));
      launch({
        g,
        x: point.x,
        y: point.y,
        distance: look.distance,
        duration: look.distance / look.speed,
        head: look.head,
        tail: look.tail,
        glow: look.glow,
        tilt: look.tilt
      });
    }
    schedule();
  }

  function schedule(wait = 4000 + Math.random() * 3000) {
    clearTimeout(timer);
    timer = setTimeout(ambient, wait);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    }).observe(header);
  }

  const onReduce = (event) => {
    if (!event.matches) return;
    clearTimeout(timer);
    field.textContent = "";
    if (window.ywLogo) window.ywLogo.land();
  };
  // Safari before 14 only knows the older addListener.
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onReduce);
  else if (reduceMotion.addListener) reduceMotion.addListener(onReduce);

  if (playIntro) {
    // Give the fonts a moment so the logo has its final size, then start the shower.
    const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]) : Promise.resolve();
    fonts.then(() => setTimeout(shower, Math.max(0, 450 - performance.now())));
  } else {
    schedule(2500);
  }
})();
