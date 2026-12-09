(() => {
  "use strict";
  const header = document.querySelector("[data-digione-header]");
  if (!header) return;
  // The sticky header retains its natural footprint. Only the subnav is animated.
  const subnav = header.querySelector("[data-subnav]");
  let lastY = Math.max(0, scrollY),
    direction = 0,
    travel = 0,
    frame = 0,
    navHidden = false;
  let fullHeight = header.offsetHeight,
    navHeight = subnav?.offsetHeight || 0;
  function setNavigationHidden(hidden) {
    hidden = !!hidden && navHeight > 0;
    if (navHidden === hidden) return;
    navHidden = hidden;
    header.classList.toggle("is-nav-hidden", hidden);
    if (subnav) {
      subnav.inert = hidden;
      subnav.setAttribute("aria-hidden", String(hidden));
    }
    document.documentElement.style.setProperty(
      "--dg-header-height",
      `${fullHeight - (hidden ? navHeight : 0)}px`,
    );
  }
  function measureHeader() {
    fullHeight = header.offsetHeight;
    navHeight = subnav?.offsetHeight || 0;
    header.style.setProperty("--dg-subnav-height", navHeight + "px");
    if (!navHeight) setNavigationHidden(false);
    document.documentElement.style.setProperty(
      "--dg-header-height",
      `${fullHeight - (navHidden ? navHeight : 0)}px`,
    );
  }
  function updateNavigation() {
    frame = 0;
    const y = Math.max(0, scrollY),
      delta = y - lastY;
    lastY = y;
    if (y <= 32) {
      direction = 0;
      travel = 0;
      setNavigationHidden(false);
      return;
    }
    if (Math.abs(delta) < 2) return;
    const sign = Math.sign(delta);
    if (sign !== direction) {
      direction = sign;
      travel = 0;
    }
    travel += Math.abs(delta);
    const interacting =
      (header.contains(document.activeElement) &&
        document.activeElement.matches(":focus-visible")) ||
      document.querySelector(
        "#dg-catalog-menu.is-open, .sr-dialog[open], .dg-mobile-drawer[open]",
      );
    if (interacting) {
      setNavigationHidden(false);
      travel = 0;
      return;
    }
    if (sign > 0 && y > 120 && travel >= 56) {
      setNavigationHidden(true);
      travel = 0;
    } else if (sign < 0 && travel >= 28) {
      setNavigationHidden(false);
      travel = 0;
    }
  }
  window.addEventListener(
    "scroll",
    () => {
      if (!frame) frame = requestAnimationFrame(updateNavigation);
    },
    { passive: true },
  );
  document.addEventListener("digione:header-navigation-open", () => {
    travel = 0;
    setNavigationHidden(false);
  });
  header.addEventListener("focusin", () => setNavigationHidden(false));
  new ResizeObserver(measureHeader).observe(header);
  measureHeader();

  const demoMessage =
    "Bu demo mühitidir. Nümunə məhsullar real satış üçün nəzərdə tutulmayıb.";
  const demoNotice = document.createElement("section");
  demoNotice.className = "dg-demo-notice";
  demoNotice.setAttribute("aria-label", "Demo versiya haqqında bildiriş");
  demoNotice.innerHTML = `
    <span class="dg-demo-notice__badge" aria-hidden="true">DEMO</span>
    <span class="dg-demo-notice__accessible"></span>
    <div class="dg-demo-notice__viewport" aria-hidden="true">
      <div class="dg-demo-notice__track"><span></span><span></span></div>
    </div>
    <button class="dg-demo-notice__pause" type="button" aria-label="Bildirişin hərəkətini dayandır" aria-pressed="false" title="Hərəkəti dayandır">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path class="dg-demo-notice__pause-icon" d="M4 3h3v10H4zm5 0h3v10H9z"/><path class="dg-demo-notice__play-icon" d="M5 3v10l8-5z"/></svg>
    </button>`;
  demoNotice.querySelector(".dg-demo-notice__accessible").textContent =
    demoMessage;
  demoNotice
    .querySelectorAll(".dg-demo-notice__track > span")
    .forEach((copy) => {
      copy.textContent = demoMessage;
    });
  const demoPause = demoNotice.querySelector("button");
  demoPause.addEventListener("click", () => {
    const paused = demoNotice.classList.toggle("is-paused");
    demoPause.setAttribute("aria-pressed", String(paused));
    demoPause.setAttribute(
      "aria-label",
      paused
        ? "Bildirişin hərəkətini davam etdir"
        : "Bildirişin hərəkətini dayandır",
    );
    demoPause.title = paused ? "Hərəkəti davam etdir" : "Hərəkəti dayandır";
  });
  if (window.DigioneSite?.mode !== "production") header.prepend(demoNotice);

  if (!["/", "/index.html"].includes(location.pathname))
    header.querySelectorAll(".dg-brand__tagline").forEach((n) => n.remove());
  const search = header.querySelector(".dg-search");
  const input = header.querySelector(".dg-search__input");
  const clear = header.querySelector(".dg-search__clear");
  const toggles = [...header.querySelectorAll("[data-panel-toggle]")];
  const cartToggle = header.querySelector(".dg-action--cart");
  const countBadge = header.querySelector("[data-cart-count]");
  let activeToggle = null;
  let badgeAnimationTimer;

  function closePanel(restoreFocus = false) {
    if (!activeToggle) return;
    const previousToggle = activeToggle;
    document.getElementById(
      previousToggle.getAttribute("aria-controls"),
    ).hidden = true;
    previousToggle.setAttribute("aria-expanded", "false");
    activeToggle = null;
    if (restoreFocus) previousToggle.focus();
  }

  toggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const wasOpen = toggle === activeToggle;
      closePanel();
      if (wasOpen) return;
      document.getElementById(toggle.getAttribute("aria-controls")).hidden =
        false;
      toggle.setAttribute("aria-expanded", "true");
      activeToggle = toggle;
    });
  });

  header.querySelectorAll("[data-panel-close]").forEach((button) => {
    button.addEventListener("click", () => closePanel(true));
  });

  document.addEventListener("click", (event) => {
    if (activeToggle && !event.target.closest(".dg-action-wrap")) closePanel();
  });

  document.addEventListener("focusin", (event) => {
    if (activeToggle && !event.target.closest(".dg-action-wrap")) closePanel();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanel(true);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      closePanel();
      if (window.DigioneSearch) window.DigioneSearch.open();
      else input.focus();
    }
  });

  function syncSearch() {
    const hasValue = input.value.length > 0;
    clear.hidden = !hasValue;
    search.classList.toggle("has-value", hasValue);
    input.setCustomValidity("");
  }

  input.value = new URLSearchParams(window.location.search).get("q") || "";
  syncSearch();
  input.addEventListener("input", syncSearch);
  input.addEventListener("invalid", () => {
    if (!input.value.trim())
      input.setCustomValidity("Axtarmaq üçün məhsul adı yazın.");
  });
  clear.addEventListener("click", () => {
    input.value = "";
    syncSearch();
    input.focus();
  });

  search.addEventListener("submit", (event) => {
    if (window.DigioneSearch) {
      event.preventDefault();
      window.DigioneSearch.open();
    }
  });

  // Publish this event when the application's real cart changes; no demo data.
  document.addEventListener("digione:cart-update", (event) => {
    const count = event.detail?.count;
    if (!Number.isSafeInteger(count) || count < 0) return;
    countBadge.textContent = count > 99 ? "99+" : String(count);
    cartToggle.setAttribute("aria-label", `Səbət, ${count} məhsul`);
    header.querySelector("[data-cart-title]").textContent = count
      ? `Səbətində ${count} məhsul var.`
      : "Səbətin hələ boşdur.";
    header.querySelector("[data-cart-description]").textContent = count
      ? "Seçdiyin məhsullara baxmaq üçün səbətə keç."
      : "Bəyəndiyin məhsulları əlavə et, hamısını bir yerdə tap.";
    header.querySelector("[data-cart-continue]").hidden = count > 0;
    header.querySelector("[data-cart-link]").hidden = count === 0;
    header.querySelector("[data-cart-announcement]").textContent =
      `Səbətdə ${count} məhsul var.`;
    countBadge.classList.remove("is-updated");
    requestAnimationFrame(() => countBadge.classList.add("is-updated"));
    clearTimeout(badgeAnimationTimer);
    badgeAnimationTimer = setTimeout(
      () => countBadge.classList.remove("is-updated"),
      500,
    );
  });
})();
