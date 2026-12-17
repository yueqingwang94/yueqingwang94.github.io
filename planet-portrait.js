/* Interactive planet portrait.
   The planet leans toward the cursor, its rings drift a little further for depth, and the light on
   the portrait follows the pointer. A small moon travels along the inner ring: hovering the planet
   speeds it up, and a click (or Enter) gives it a spin. */
(() => {
  "use strict";

  const planet = document.querySelector("[data-planet]");
  const tilt = planet && planet.querySelector(".planet-tilt");
  const moon = planet && planet.querySelector(".planet-moon");
  if (!planet || !tilt || !moon) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const area = planet.closest(".site-header") || planet;

  const RING_ANGLE = (-18 * Math.PI) / 180;   // the rings' own rotation in the stylesheet
  const BASE_SPEED = (Math.PI * 2) / 16000;   // one orbit every 16 seconds
  const MAX_TILT_Y = 12;
  const MAX_TILT_X = 9;

  let angle = 0.9;
  let boost = 0;
  let hovering = false;
  let visible = true;
  let frame = 0;
  let last = 0;
  const current = { x: 0, y: 0, scale: 1 };
  const target = { x: 0, y: 0, scale: 1 };

  function placeMoon() {
    const size = planet.clientWidth;
    const a = size * 0.46; // half the inner ring's width (92%)
    const b = size * 0.14; // half its height (28%)
    const x = a * Math.cos(angle);
    const y = b * Math.sin(angle);
    const rx = x * Math.cos(RING_ANGLE) - y * Math.sin(RING_ANGLE);
    const ry = x * Math.sin(RING_ANGLE) + y * Math.cos(RING_ANGLE);
    const near = Math.sin(angle); // the lower half of the ring faces the visitor
    moon.style.setProperty("--moon-x", `${rx.toFixed(1)}px`);
    moon.style.setProperty("--moon-y", `${ry.toFixed(1)}px`);
    moon.style.setProperty("--moon-z", near > 0 ? "3" : "0");
    moon.style.setProperty("--moon-scale", (0.82 + 0.18 * (near + 1) / 2).toFixed(3));
    moon.style.setProperty("--moon-opacity", (near >= 0 ? 1 : 0.55 + 0.45 * (1 + near)).toFixed(3));
  }

  function applyTilt() {
    tilt.style.setProperty("--tilt-x", `${current.x.toFixed(2)}deg`);
    tilt.style.setProperty("--tilt-y", `${current.y.toFixed(2)}deg`);
    tilt.style.setProperty("--tilt-scale", current.scale.toFixed(4));
    tilt.style.setProperty("--ring-x", `${(-current.y * 0.55).toFixed(1)}px`);
    tilt.style.setProperty("--ring-y", `${(current.x * 0.45).toFixed(1)}px`);
    tilt.style.setProperty("--shine-x", `${(30 + current.y * 1.6).toFixed(1)}%`);
    tilt.style.setProperty("--shine-y", `${(24 - current.x * 1.6).toFixed(1)}%`);
  }

  function step(now) {
    frame = 0;
    const dt = Math.min(48, now - (last || now));
    last = now;

    angle += (BASE_SPEED * (hovering ? 3 : 1) + boost) * dt;
    boost *= Math.pow(0.965, dt / 16);
    if (boost < 0.00001) boost = 0;

    const ease = 1 - Math.pow(0.86, dt / 16);
    current.x += (target.x - current.x) * ease;
    current.y += (target.y - current.y) * ease;
    current.scale += (target.scale - current.scale) * ease;
    target.scale += (1 - target.scale) * ease * 0.6;

    placeMoon();
    applyTilt();

    if (visible && !document.hidden && !reduceMotion.matches) frame = requestAnimationFrame(step);
    else last = 0;
  }

  function start() {
    if (!frame && !reduceMotion.matches) frame = requestAnimationFrame(step);
  }

  function spin() {
    if (reduceMotion.matches) return;
    boost = Math.min(boost + (Math.PI * 2) / 900, (Math.PI * 2) / 400);
    target.scale = 1.035;
    start();
  }

  /*----------- Pointer, click, keys ----------*/

  area.addEventListener("pointermove", (event) => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const rect = planet.getBoundingClientRect();
    const reach = rect.width * 0.9;
    const nx = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / reach));
    const ny = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / reach));
    target.y = nx * MAX_TILT_Y;
    target.x = -ny * MAX_TILT_X;
    start();
  });

  area.addEventListener("pointerleave", () => {
    target.x = 0;
    target.y = 0;
    start();
  });

  planet.addEventListener("pointerenter", () => {
    hovering = true;
  });
  planet.addEventListener("pointerleave", () => {
    hovering = false;
  });

  if (!reduceMotion.matches) {
    planet.setAttribute("role", "button");
    planet.setAttribute("tabindex", "0");
    planet.setAttribute("aria-label", "Give the moon a spin");
    planet.addEventListener("click", spin);
    planet.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      spin();
    });
  }

  /*----------- Only move while someone can see it ----------*/

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(planet);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) start();
  });

  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) {
      current.x = current.y = target.x = target.y = 0;
      applyTilt();
    } else {
      start();
    }
  });

  window.addEventListener("resize", placeMoon);

  placeMoon();
  start();
})();
