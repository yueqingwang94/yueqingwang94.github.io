/* Website Designs page (websites.html): six sites in tabs, each shown as desktop, tablet and mobile screens.
   - Tabs follow the usual pattern: click, or Left/Right arrows (wrapping), Home and End. The address bar
     keeps the open site (websites.html#law-firm), so a site can be linked to.
   - Below 992px the screens can't sit side by side: the Desktop / Tablet / Mobile switch picks one, and it
     stays picked from site to site.
   - Terravale's desktop screen plays a recording of the site, muted, only while it can be seen, with a
     Pause button. Visitors who ask for less motion get the still page instead (styles.css hides the video). */
(() => {
  "use strict";

  const showcase = document.querySelector(".showcase");
  if (!showcase) return;

  const tabs = Array.from(showcase.querySelectorAll('[role="tab"]'));
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
  const viewButtons = Array.from(showcase.querySelectorAll(".view-switch [data-view]"));
  const videos = Array.from(showcase.querySelectorAll("video.screen-video"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = window.matchMedia("(min-width: 992px)");
  const slugOf = (tab) => tab.id.replace(/^tab-/, "");

  /*----------- Video ----------*/

  const paused = new WeakSet(); // videos the visitor paused: they stay paused until played again

  function label(video) {
    const button = video.parentElement.querySelector(".video-toggle");
    if (button) button.textContent = video.paused ? "Play" : "Pause";
  }

  // Play each video while it can be seen, pause it otherwise.
  function syncVideos() {
    videos.forEach((video) => {
      const seen = !reduceMotion.matches && video.offsetParent !== null && !video.closest("[hidden]");
      if (seen && !paused.has(video)) {
        if (!video.poster && video.dataset.poster) video.poster = video.dataset.poster;
        const playing = video.play();
        if (playing && typeof playing.catch === "function") playing.catch(() => label(video)); // autoplay refused
      } else if (!video.paused) {
        video.pause();
      }
      label(video);
    });
  }

  videos.forEach((video) => {
    video.addEventListener("play", () => label(video));
    video.addEventListener("pause", () => label(video));
    const button = video.parentElement.querySelector(".video-toggle");
    if (!button) return;
    button.addEventListener("click", () => {
      if (video.paused) {
        paused.delete(video);
        const playing = video.play();
        if (playing && typeof playing.catch === "function") playing.catch(() => label(video));
      } else {
        paused.add(video);
        video.pause();
      }
    });
  });

  /*----------- Tabs ----------*/

  function select(tab, { focus = false, remember = true } = {}) {
    tabs.forEach((other, i) => {
      const on = other === tab;
      other.setAttribute("aria-selected", on ? "true" : "false");
      other.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
    });
    if (focus) tab.focus();
    // Keep the site in the address without jumping the page.
    if (remember && window.history && history.replaceState) history.replaceState(null, "", "#" + slugOf(tab));
    syncVideos();
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => select(tab)));

  showcase.querySelector('[role="tablist"]').addEventListener("keydown", (event) => {
    const at = tabs.indexOf(document.activeElement);
    if (at < 0) return;
    const to = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    select(tabs[to], { focus: true });
  });

  const fromHash = () => tabs.find((tab) => "#" + slugOf(tab) === window.location.hash);

  window.addEventListener("hashchange", () => {
    const tab = fromHash();
    if (tab) select(tab, { remember: false });
  });

  /*----------- Screen size (below 992px) ----------*/

  viewButtons.forEach((button) =>
    button.addEventListener("click", () => {
      showcase.dataset.view = button.dataset.view;
      viewButtons.forEach((other) => other.setAttribute("aria-pressed", other === button ? "true" : "false"));
      syncVideos();
    })
  );

  const onChange = (query, fn) =>
    query.addEventListener ? query.addEventListener("change", fn) : query.addListener && query.addListener(fn);
  onChange(wide, syncVideos);
  onChange(reduceMotion, syncVideos);

  // Open the site named in the address (and bring it into view), or the first one.
  const linked = fromHash();
  select(linked || tabs[0], { remember: false });
  if (linked) {
    const bring = () => showcase.scrollIntoView({ block: "start" });
    bring();
    // Web fonts can still change the header's height: bring it into view again once the page has loaded.
    if (document.readyState !== "complete") window.addEventListener("load", bring, { once: true });
  }
})();
