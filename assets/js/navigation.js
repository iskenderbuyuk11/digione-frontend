(() => {
  "use strict";
  const nav = document.querySelector("[data-subnav]");
  if (!nav) return;

  const header = nav.closest(".dg-header");
  const toggle = nav.querySelector("[data-catalog-toggle]");
  const menu = nav.querySelector("#dg-catalog-menu");
  const viewport = nav.querySelector("[data-category-scroll]");
  const popular = nav.querySelector("[data-popular]");
  const scrollButtons = [...nav.querySelectorAll("[data-scroll-direction]")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let closeTimer;
  let menuFrame;
  let scrollFrame;
  let drag = null;
  let suppressClick = false;

  function closeCatalog(restoreFocus = false) {
    if (toggle.getAttribute("aria-expanded") !== "true") return;
    cancelAnimationFrame(menuFrame);
    toggle.setAttribute("aria-expanded", "false");
    menu.classList.remove("is-open");
    menu.inert = true;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => { menu.hidden = true; }, reducedMotion.matches ? 0 : 280);
    if (restoreFocus) toggle.focus();
  }

  function openCatalog(focusFirst = false) {
    // Let the existing header controller close its bonus/cart panel as usual.
    header.querySelectorAll('[data-panel-toggle][aria-expanded="true"]').forEach((button) => button.click());
    clearTimeout(closeTimer);
    cancelAnimationFrame(menuFrame);
    menu.hidden = false;
    menu.inert = false;
    toggle.setAttribute("aria-expanded", "true");
    // Establish the closed frame before starting the opening transition.
    menu.getBoundingClientRect();
    menuFrame = requestAnimationFrame(() => {
      menu.classList.add("is-open");
      if (focusFirst) {
        menuFrame = requestAnimationFrame(() => {
          if (toggle.getAttribute("aria-expanded") === "true") menu.querySelector("a").focus();
        });
      }
    });
  }

  toggle.addEventListener("click", () => {
    if (toggle.getAttribute("aria-expanded") === "true") closeCatalog();
    else openCatalog();
  });
  toggle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); openCatalog(true); }
  });
  nav.querySelector("[data-catalog-close]").addEventListener("click", () => closeCatalog(true));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) closeCatalog();
  });
  document.addEventListener("focusin", (event) => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) closeCatalog();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeCatalog(true);
  });
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeCatalog();
  });

  function updateScrollState() {
    scrollFrame = null;
    const max = viewport.scrollWidth - viewport.clientWidth;
    const left = viewport.scrollLeft > 1;
    const right = viewport.scrollLeft < max - 1;
    scrollButtons[0].disabled = !left;
    scrollButtons[1].disabled = !right;
    popular.classList.toggle("can-scroll-left", left);
    popular.classList.toggle("can-scroll-right", right);
  }
  function scheduleScrollState() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollState);
  }
  function scrollCategories(direction) {
    viewport.scrollBy({ left: direction * Math.max(140, viewport.clientWidth * .65), behavior: reducedMotion.matches ? "instant" : "smooth" });
  }
  scrollButtons.forEach((button) => button.addEventListener("click", () => scrollCategories(Number(button.dataset.scrollDirection))));
  viewport.addEventListener("scroll", scheduleScrollState, { passive: true });
  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      scrollCategories(event.key === "ArrowLeft" ? -1 : 1);
    }
    if (event.target === viewport && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      viewport.scrollTo({ left: event.key === "Home" ? 0 : viewport.scrollWidth, behavior: reducedMotion.matches ? "instant" : "smooth" });
    }
  });

  // Touch and pen keep native scrolling; mouse dragging suppresses link navigation.
  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, start: viewport.scrollLeft, moved: false };
    suppressClick = false;
  });
  viewport.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const delta = event.clientX - drag.x;
    if (!drag.moved && Math.abs(delta) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("is-dragging");
    }
    event.preventDefault();
    viewport.scrollLeft = drag.start - delta;
  });
  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved;
    drag = null;
    viewport.classList.remove("is-dragging");
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    setTimeout(() => { suppressClick = false; }, 0);
  }
  document.addEventListener("pointerup", finishDrag);
  document.addEventListener("pointercancel", finishDrag);
  viewport.addEventListener("lostpointercapture", (event) => { if (drag) finishDrag(event); });
  viewport.addEventListener("click", (event) => {
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  viewport.addEventListener("dragstart", (event) => event.preventDefault());

  const query = new URLSearchParams(location.search).get("q")?.toLocaleLowerCase("az");
  if (query) {
    nav.querySelectorAll('a[href*="?q="]').forEach((link) => {
      if (new URL(link.href).searchParams.get("q").toLocaleLowerCase("az") === query) link.setAttribute("aria-current", "page");
    });
    viewport.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  const observer = new ResizeObserver(() => {
    document.documentElement.style.setProperty("--dg-header-height", `${header.getBoundingClientRect().height}px`);
    scheduleScrollState();
  });
  observer.observe(header);
  observer.observe(viewport);
  document.fonts.ready.then(scheduleScrollState);
  updateScrollState();
})();
