/* The spaceship, drawn once for the whole site. meteor-shower.js flies it into the logo on the entrance;
   logo-swirl.js flies it around the name whenever the name changes. window.ywShip({ w, h, tail }) returns
   a new, unplaced ship: w × h px, with an exhaust trail `tail` px long. Its looks live in styles.css (.ship). */
(() => {
  "use strict";

  // Drawn nose-left, in the page's light colours; the stripe takes the page's meteor glow.
  const SVG =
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

  window.ywShip = ({ w, h, tail }) => {
    const ship = document.createElement("span");
    ship.className = "ship";
    ship.setAttribute("aria-hidden", "true");
    ship.style.setProperty("--ship-w", `${w}px`);
    ship.style.setProperty("--ship-h", `${h}px`);
    ship.style.setProperty("--tail", `${tail}px`);
    const body = document.createElement("span");
    body.className = "ship-body";
    body.innerHTML = SVG;
    ship.appendChild(body);
    return ship;
  };
})();
