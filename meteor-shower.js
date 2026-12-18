/* Meteors across the whole window, after the shadcn "Meteors" background: every meteor travels the same way,
   but each has its own size, tail, brightness, speed and starting point, so the shower has depth.
   A small bright head, a thin tail that fades. They run from the bottom right toward the top left, where the
   logo is, in one fixed layer over the page, so they keep falling wherever you scroll, on every page.
   - Homepage, first visit of a session: the full shower, then a small spaceship flies the same path, lined up
     exactly on the logo, and dives into it: its hit shatters the logo like glass (window.ywLogo.land(point)).
   - Any other page, first visit of a session: a shorter shower that ends the same way.
   - Afterwards: one meteor at the same angle slides across every few seconds (less often on project pages,
     which people read).
   Each page can colour its meteors (--meteor-head-rgb, --meteor-tail-rgb, --meteor-glow-rgb in styles.css).
   Meteors move with the Web Animations API and plain numbers, so Safari plays them like Chrome does. */
(() => {
  "use strict";

  const root = document.documentElement;
  const logo = document.querySelector(".site-header .brand-logo");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!document.body || reduceMotion.matches || typeof document.body.animate !== "function") return;

  // One sky for the whole window. It ignores the pointer and sits under the case study's section bar.
  const sky = document.createElement("div");
  sky.className = "meteor-sky";
  sky.setAttribute("aria-hidden", "true");
  document.body.appendChild(sky);

  const home = !!document.querySelector("[data-meteor-intro]");
  const logoApi = window.ywLogo;

  // The homepage entrance runs while the logo is waiting for it (logo-swirl.js shows the Chinese name on the
  // first visit of a session). If that script failed, the page's logo-intro class still says so.
  const intro = home && ((logoApi && logoApi.waiting === true) || root.classList.contains("logo-intro"));

  // Other pages greet you with a shorter shower the first time you open them in a session.
  // If storage is blocked (Safari private windows), they greet you every time, which is fine.
  let greet = false;
  if (!home && logo) {
    const key = "yw-shower:" + location.pathname;
    try {
      greet = !sessionStorage.getItem(key);
      sessionStorage.setItem(key, "1");
    } catch (error) {
      greet = true;
    }
    // Ask the logo to wait for the last meteor instead of swapping on its own.
    if (greet && logoApi && typeof logoApi.hold === "function") logoApi.hold();
  }

  const DEG = Math.PI / 180;
  const SPEED = 0.34; // px per ms for the shower and the ambient meteors: one steady pace
  const between = (min, max) => min + Math.random() * (max - min);
  // `point` is where the ship hit (window coordinates); the logo shatters from there. Without one it swirls.
  const land = (point) => {
    if (window.ywLogo && typeof window.ywLogo.land === "function") window.ywLogo.land(point);
  };

  function geometry() {
    const width = sky.clientWidth;
    const height = sky.clientHeight;
    // One angle for every meteor: roughly the window's diagonal toward the logo's corner, kept between
    // 25° and 55° above the horizontal so it reads as a diagonal shower on any screen.
    const angle = Math.min(55 * DEG, Math.max(25 * DEG, Math.atan2(height * 0.94, width * 0.92)));
    // The logo, if it is on screen.
    let target = null;
    if (logo) {
      const mark = logo.getBoundingClientRect();
      if (mark.width && mark.bottom > 0 && mark.top < height) {
        target = { x: mark.left + mark.width / 2, y: mark.top + mark.height / 2 };
      }
    }
    return { width, height, target, angle, dx: -Math.cos(angle), dy: -Math.sin(angle) };
  }

  /* Points along the bottom edge and up the right edge, where meteors enter. */
  function entryPoint(g, t) {
    const along = g.width * 0.7; // from 30% to 100% of the bottom edge
    const up = g.height * 0.8; // then up the right edge
    const s = t * (along + up);
    if (s <= along) return { x: g.width * 0.3 + s, y: g.height + 12 };
    return { x: g.width + 12, y: g.height - (s - along) };
  }

  const reach = (g) => Math.min(720, Math.max(360, Math.hypot(g.width, g.height) * 0.45));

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

  function launch({ x, y, distance, duration, delay = 0, head = 2, tail = 100, glow = 1, tilt = 0, g, onEnd }) {
    const meteor = document.createElement("span");
    meteor.className = "meteor";
    meteor.style.left = `${x.toFixed(1)}px`;
    meteor.style.top = `${y.toFixed(1)}px`;
    meteor.style.setProperty("--head", `${head}px`);
    meteor.style.setProperty("--tail", `${Math.round(tail)}px`);
    meteor.style.setProperty("--glow", glow.toFixed(2));
    sky.appendChild(meteor);

    // The element points its tail back along the path; translateX moves the head forward.
    const angle = ((g.angle + tilt) / DEG).toFixed(2);
    const at = (progress) => `rotate(${angle}deg) translateX(${(-distance * progress).toFixed(1)}px)`;
    const timing = { duration: Math.round(duration), delay: Math.round(delay), fill: "both" };
    const move = meteor.animate([{ transform: at(0) }, { transform: at(1) }], Object.assign({ easing: "linear" }, timing));
    meteor.animate([{ opacity: 0 }, { opacity: glow, offset: 0.08 }, { opacity: glow, offset: 0.7 }, { opacity: 0 }], timing);
    move.onfinish = () => {
      meteor.remove();
      if (onEnd) onEnd();
    };
  }

  /*----------- The spaceship ----------*/

  // A small ship drawn nose-left, so the meteors' rotate(angle) translateX(-distance) flies it nose first.
  const SHIP_SVG =
    '<svg viewBox="0 0 64 26" focusable="false" aria-hidden="true">' +
    '<path class="ship-wing" d="M27 9 L44 1.5 L51 1.5 L45 10 Z"/>' +
    '<path class="ship-wing ship-wing--far" d="M27 17 L44 24.5 L51 24.5 L45 16 Z"/>' +
    '<path class="ship-hull" d="M1 13 C9 8.2 22 6.6 38 6.8 L54 8.2 Q57 13 54 17.8 L38 19.2 C22 19.4 9 17.8 1 13 Z"/>' +
    '<path class="ship-light" d="M3 12.4 C11 8.9 23 7.6 38 7.8 L53 9 L53 10.4 L38 9.8 C24 9.7 12 10.6 3 12.4 Z"/>' +
    '<path class="ship-shade" d="M3 13.8 C12 16.6 24 17.6 38 17.6 L53 16.4 L53 17.4 L38 18.6 C23 18.8 11 17.2 3 13.8 Z"/>' +
    '<path class="ship-glass" d="M12 11.6 C16 9.6 23 9.2 28 10.2 C24.5 12 17.5 12.4 12 11.6 Z"/>' +
    '<path class="ship-stripe" d="M30 13 L51 13"/>' +
    '<rect class="ship-nozzle" x="54" y="9.6" width="4.5" height="6.8" rx="1.2"/>' +
    "</svg>";

  // The ship flies the strike path, speeds up at the end, and shrinks into the logo as if it dives into it.
  function fly({ g, x, y, distance, duration, onEnd }) {
    const small = g.width < 600;
    const ship = document.createElement("span");
    ship.className = "ship";
    ship.style.left = `${x.toFixed(1)}px`;
    ship.style.top = `${y.toFixed(1)}px`;
    ship.style.setProperty("--ship-w", small ? "40px" : "58px");
    ship.style.setProperty("--ship-h", small ? "16px" : "24px");
    ship.style.setProperty("--tail", small ? "90px" : "150px");
    const body = document.createElement("span");
    body.className = "ship-body";
    body.innerHTML = SHIP_SVG;
    ship.appendChild(body);
    sky.appendChild(ship);

    const angle = (g.angle / DEG).toFixed(2);
    const at = (progress) => `rotate(${angle}deg) translateX(${(-distance * progress).toFixed(1)}px)`;
    const timing = { duration: Math.round(duration), fill: "both" };
    const move = ship.animate([{ transform: at(0) }, { transform: at(1) }], Object.assign({ easing: "cubic-bezier(0.3, 0.2, 0.85, 0.5)" }, timing));
    ship.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1 }], timing);
    body.animate(
      [
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1)", opacity: 1, offset: 0.88 },
        { transform: "scale(0.3)", opacity: 0 }
      ],
      timing
    );
    move.onfinish = () => {
      ship.remove();
      if (onEnd) onEnd();
    };
  }

  /*----------- Entrance ----------*/

  function impact(point) {
    if (point && !reduceMotion.matches) {
      const flash = document.createElement("span");
      flash.className = "meteor-impact";
      flash.style.setProperty("--x", `${point.x.toFixed(1)}px`);
      flash.style.setProperty("--y", `${point.y.toFixed(1)}px`);
      flash.addEventListener("animationend", () => flash.remove(), { once: true });
      sky.appendChild(flash);
    }
    land(point || undefined);
  }

  // `count` meteors start over `spread` ms; then the spaceship strikes the logo.
  function shower({ count, spread, after }) {
    const g = geometry();
    const small = g.width < 600;
    const base = reach(g);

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

    // Then the spaceship, on the same angle, lined up on the logo. Its start is measured at launch so it
    // still lands if the fonts or the layout shifted. If the logo has been scrolled away, the swap just plays.
    setTimeout(() => {
      const now = geometry();
      if (!now.target) {
        land();
        schedule(after);
        return;
      }
      // Walk back from the logo along the shared angle until just outside the window.
      const toRight = (now.width + 16 - now.target.x) / Math.cos(now.angle);
      const toBottom = (now.height + 16 - now.target.y) / Math.sin(now.angle);
      const back = Math.min(toRight, toBottom);
      fly({
        g: now,
        x: now.target.x - now.dx * back,
        y: now.target.y - now.dy * back,
        distance: back,
        duration: Math.min(1600, Math.max(1000, back / (SPEED * 2))),
        onEnd: () => {
          impact(geometry().target);
          schedule(after);
        }
      });
    }, spread + 300);
  }

  /*----------- Afterwards: one meteor every few seconds ----------*/

  let timer = 0;

  function ambient() {
    timer = 0;
    if (!document.hidden && !reduceMotion.matches) {
      const g = geometry();
      // A single meteor, never too faint to notice, with its own size, speed and length.
      const look = character(reach(g), g.width < 600, between(0.35, 1));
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

  // Project pages are for reading, so their meteors come less often.
  function schedule(wait = home ? between(4000, 7000) : between(6500, 10500)) {
    clearTimeout(timer);
    if (!reduceMotion.matches) timer = setTimeout(ambient, wait);
  }

  const onReduce = (event) => {
    if (!event.matches) return;
    clearTimeout(timer);
    sky.textContent = "";
    land();
  };
  // Safari before 14 only knows the older addListener.
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onReduce);
  else if (reduceMotion.addListener) reduceMotion.addListener(onReduce);

  // Give the fonts a moment so the logo has its final size, then start.
  const fontsReady = document.fonts
    ? Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 900))])
    : Promise.resolve();

  if (intro) {
    fontsReady.then(() =>
      setTimeout(() => {
        const small = sky.clientWidth < 600;
        shower({ count: small ? 12 : 22, spread: 1900, after: 5000 });
      }, Math.max(0, 450 - performance.now()))
    );
  } else if (greet) {
    fontsReady.then(() => {
      const small = sky.clientWidth < 600;
      shower({ count: small ? 7 : 12, spread: 1100, after: 6500 });
    });
  } else {
    schedule(2500);
  }
})();
