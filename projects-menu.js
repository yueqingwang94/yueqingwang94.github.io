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
