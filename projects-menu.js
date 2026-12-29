/* Projects menu in the top navigation: "Projects" opens a list of the projects, grouped like the homepage.
   - A mouse opens it by hovering and closes it on leaving; a click pins it open, and a second click closes it.
   - On a touch screen a tap opens it and a second tap closes it.
   - Keyboard: Enter or Space opens it, ArrowDown opens it and moves to the first project, the arrow keys move
     between the projects, Esc closes it and goes back to the button, and tabbing out of it closes it.
   - A click anywhere else closes it.
   Without this script, keyboard focus still opens it (styles.css, html:not(.nav-js)). */
(() => {
  "use strict";

  document.documentElement.classList.add("nav-js");

  const item = document.querySelector(".nav-projects");
  if (!item) return;
  const button = item.querySelector(".nav-projects-toggle");
  const menu = document.getElementById(button.getAttribute("aria-controls"));
  if (!menu) return;

  // A cartoon space scene along the panel's right edge, behind the list (styles.css, .projects-menu-art):
  // Saturn from the planet icons at the top corner, a rocket climbing its dotted trail, and a moon below.
  // Drawn in a 120 × 245 box; the rocket is drawn nose up in its own 60 × 100 box.
  const ART =
    '<svg viewBox="0 0 120 245" preserveAspectRatio="xMaxYMid meet" focusable="false">' +
    '<g fill="#fff">' +
    '<circle cx="18" cy="22" r=".9" opacity=".6"/><circle cx="40" cy="66" r=".8" opacity=".5"/>' +
    '<circle cx="106" cy="94" r="1" opacity=".6"/><circle cx="14" cy="120" r=".9" opacity=".5"/>' +
    '<circle cx="110" cy="152" r=".8" opacity=".5"/><circle cx="30" cy="188" r="1" opacity=".55"/>' +
    '<circle cx="70" cy="232" r=".8" opacity=".45"/><circle cx="58" cy="168" r=".7" opacity=".4"/>' +
    "</g>" +
    '<path d="M30 35 L31.1 38.9 L35 40 L31.1 41.1 L30 45 L28.9 41.1 L25 40 L28.9 38.9 Z" fill="#FFE9A8" opacity=".85"/>' +
    '<path d="M104 172 L104.8 175.2 L108 176 L104.8 176.8 L104 180 L103.2 176.8 L100 176 L103.2 175.2 Z" fill="#fff" opacity=".7"/>' +
    '<path class="pm-trail" d="M40 240 C46 204 56 166 72 131" fill="none" stroke="#F6B73C" stroke-width="1.6" stroke-dasharray="2 5" stroke-linecap="round" opacity=".7"/>' +
    '<g class="pm-moon"><circle cx="92" cy="214" r="12" fill="#D9DCE3"/><circle cx="87" cy="210" r="2.8" fill="#BFC4CE"/>' +
    '<circle cx="96" cy="219" r="2" fill="#BFC4CE"/><circle cx="97" cy="207" r="1.3" fill="#BFC4CE"/></g>' +
    '<image class="pm-saturn" href="images/planeticons/collection/saturn.png" x="58" y="-6" width="60" height="60"/>' +
    '<g transform="translate(82 112) rotate(28) scale(.567) translate(-30 -50)"><g class="pm-rocket">' +
    '<path d="M21 67Q30 99 39 67Z" fill="#F6B73C"/><path d="M25.5 67Q30 87 34.5 67Z" fill="#FBE7A1"/>' +
    '<path d="M30 4C42 16 46 36 44 62H16C14 36 18 16 30 4Z" fill="#F4EEE6"/>' +
    '<path d="M30 4C42 16 46 36 44 62H34C36 36 35 16 30 4Z" fill="#000" opacity=".1"/>' +
    '<path d="M30 4C37 11 41 19 43 28H17C19 19 23 11 30 4Z" fill="#E8624A"/>' +
    '<path d="M16 44L4 64L6 71L16 63Z" fill="#E8624A"/><path d="M44 44L56 64L54 71L44 63Z" fill="#C94E39"/>' +
    '<circle cx="30" cy="41" r="9" fill="#C9D6EA"/><circle cx="30" cy="41" r="6.4" fill="#2F80ED"/>' +
    '<circle cx="27.6" cy="38.6" r="2" fill="#fff" opacity=".8"/>' +
    '<rect x="18" y="61" width="24" height="6" rx="2" fill="#9AA7BD"/>' +
    "</g></g></svg>";

  const art = document.createElement("div");
  art.className = "projects-menu-art";
  art.setAttribute("aria-hidden", "true");
  art.innerHTML = ART;
  menu.prepend(art);
  menu.classList.add("has-art");

  let pinned = false; // opened by a click, tap or key: stays open when the mouse leaves
  let muted = false; // Esc closed it while the mouse is over it: hovering opens it again only after the mouse leaves
  let closing = 0;

  const isOpen = () => menu.classList.contains("is-open");

  function set(open, pin = false) {
    clearTimeout(closing);
    menu.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
    pinned = open && (pin || pinned);
  }

  button.addEventListener("click", () => {
    if (isOpen() && pinned) set(false);
    else set(true, true);
  });

  item.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse" || muted) return;
    if (!isOpen()) set(true);
    clearTimeout(closing);
  });

  item.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    muted = false;
    if (!pinned) closing = setTimeout(() => set(false), 180); // time to cross the small gap to the panel
  });

  item.addEventListener("keydown", (event) => {
    const links = Array.from(menu.querySelectorAll("a"));
    if (event.key === "ArrowDown" && event.target === button) {
      event.preventDefault();
      set(true, true);
      if (links[0]) links[0].focus();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && links.includes(event.target)) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      links[(links.indexOf(event.target) + step + links.length) % links.length].focus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen()) return;
    const inside = item.contains(document.activeElement);
    set(false);
    muted = item.matches(":hover");
    if (inside) button.focus();
  });

  // Tabbing out of the menu closes it (unless the mouse is holding it open).
  item.addEventListener("focusout", (event) => {
    if (!item.contains(event.relatedTarget) && !item.matches(":hover")) set(false);
  });

  document.addEventListener("click", (event) => {
    if (isOpen() && !item.contains(event.target)) set(false);
  });
})();
