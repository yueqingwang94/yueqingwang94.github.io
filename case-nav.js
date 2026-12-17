/* Case study section bar: highlights the section you are reading, and on narrow screens keeps that link in view
   in the scrolling row. Without this script the bar still works as plain links. */
(() => {
  "use strict";

  const nav = document.querySelector(".case-nav");
  if (!nav) return;
  const row = nav.querySelector(".case-nav-links");
  const links = Array.from(nav.querySelectorAll(".case-nav-links a"));
  const sections = links
    .map((link) => ({ link, section: document.getElementById(link.getAttribute("href").slice(1)) }))
    .filter((item) => item.section);
  let current = null;

  function update() {
    // The section whose top has passed a line a third of the way down the screen is the one being read.
    const line = window.innerHeight * 0.34;
    let active = null;
    for (const item of sections) {
      if (item.section.getBoundingClientRect().top <= line) active = item;
    }
    if (active === current) return;
    if (current) current.link.removeAttribute("aria-current");
    current = active;
    if (!active) return;
    active.link.setAttribute("aria-current", "location");
    const a = active.link.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (a.left < r.left || a.right > r.right - 32) {
      row.scrollTo({ left: row.scrollLeft + (a.left - r.left) - (r.width - a.width) / 2, behavior: "smooth" });
    }
  }

  let queued = false;
  window.addEventListener(
    "scroll",
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        update();
      });
    },
    { passive: true }
  );
  window.addEventListener("resize", update);
  update();
})();
