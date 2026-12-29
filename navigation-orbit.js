/* Navigation planets. Each planet orbits its link and only ever moves forward:
   - hover (or keyboard focus) carries it half a turn, from the bottom left to the top right;
   - leaving carries it on round the other half, back to where it started, even if it was still on its way;
   - hovering again on the way back keeps it going forward to the top right instead of turning round;
   - a click or tap sends it once round the whole orbit, so touch screens get the orbit too.
   The angle is drawn each frame as plain numbers, which Safari handles as smoothly as Chrome. */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = window.matchMedia("(hover: hover)");
  const REST = 135; // bottom left of the label
  const TOP = 315; // top right
  const MS_PER_DEG = 700 / 180; // half an orbit takes 0.7s
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3); // when it is already moving, it carries on without stalling

  const orbits = [];

  // The menu's own links, and the Projects button that opens its list of projects (projects-menu.js).
  document.querySelectorAll(".nav-links > li > a, .nav-links > li > button").forEach((link) => {
    const planet = link.querySelector(".nav-planet");
    if (!planet) return;

    const o = { angle: REST, from: REST, to: REST, start: 0, duration: 0, curve: easeInOut, frame: 0, radius: 38, hovered: false };

    const radius = () => parseFloat(getComputedStyle(link).getPropertyValue("--orbit-radius")) || 38;

    function draw() {
      const a = o.angle.toFixed(2);
      planet.style.transform = `translate(-50%, -50%) rotate(${a}deg) translateX(${o.radius}px) rotate(${-a}deg)`;
    }

    function step(now) {
      const t = Math.min(1, (now - o.start) / o.duration);
      o.angle = o.from + (o.to - o.from) * o.curve(t);
      draw();
      if (t < 1) {
        o.frame = requestAnimationFrame(step);
        return;
      }
      o.frame = 0;
      o.angle = ((o.angle % 360) + 360) % 360; // 495° is 135° again, 675° is 315°
      draw();
    }

    // Move forward to the next point on the orbit that matches `target`. `lap` goes once more round.
    function go(target, lap) {
      if (reduceMotion.matches) return;
      let to = target;
      while (to < o.angle - 0.01) to += 360;
      if (lap && to - o.angle < 180) to += 360;
      if (to - o.angle < 0.5) return; // already there
      const moving = o.frame !== 0;
      o.from = o.angle;
      o.to = to;
      o.start = performance.now();
      o.duration = Math.min(1300, Math.max(380, (to - o.angle) * MS_PER_DEG));
      o.curve = moving ? easeOut : easeInOut;
      o.radius = radius();
      if (!moving) o.frame = requestAnimationFrame(step);
    }

    function reset() {
      cancelAnimationFrame(o.frame);
      o.frame = 0;
      o.angle = REST;
      if (reduceMotion.matches) {
        // Hand the planet back to the stylesheet, which keeps it still.
        planet.style.transform = "";
        planet.style.transition = "";
      } else {
        planet.style.transition = "none";
        o.radius = radius();
        draw();
      }
    }

    if (canHover.matches) {
      link.addEventListener("mouseenter", () => {
        o.hovered = true;
        go(TOP, false);
      });
      link.addEventListener("mouseleave", () => {
        o.hovered = false;
        go(REST, false);
      });
    }
    link.addEventListener("focus", () => {
      // Keyboard focus only (a mouse click focuses links in some browsers). Older Safari doesn't know :focus-visible.
      let keyboard = true;
      try {
        keyboard = link.matches(":focus-visible");
      } catch (error) {
        /* treat it as keyboard focus */
      }
      if (keyboard) go(TOP, false);
    });
    link.addEventListener("blur", () => {
      if (!o.hovered) go(REST, false);
    });
    link.addEventListener("click", () => go(o.hovered ? TOP : REST, true));

    orbits.push(reset);
    reset();
  });

  const onChange = () => orbits.forEach((reset) => reset());
  // Safari before 14 only knows the older addListener.
  if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onChange);
  else if (reduceMotion.addListener) reduceMotion.addListener(onChange);
})();
