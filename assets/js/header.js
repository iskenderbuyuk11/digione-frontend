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

  function showDemoWarning() {
    const key = "digione:demo-warning:v1";
    try {
      if (sessionStorage.getItem(key) === "accepted") return;
    } catch { /* Keep the warning available when storage is disabled. */ }

    const dialog = document.createElement("dialog");
    dialog.className = "dg-demo-warning";
    dialog.setAttribute("aria-labelledby", "dg-demo-title");
    dialog.setAttribute("aria-describedby", "dg-demo-message");
    dialog.setAttribute("closedby", "none");
    dialog.innerHTML = `
      <form>
        <div class="dg-demo-heading">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.8a2 2 0 0 1 3.4 0l8 14A2 2 0 0 1 20 21H4a2 2 0 0 1-1.7-3.2zM12 9v4m0 3.5v.1"/></svg>
          Test / Demo
        </div>
        <h2 id="dg-demo-title">Hörmətli müştəri!</h2>
        <p id="dg-demo-message">Digione.az hazırda test (demo) versiyasındadır. Xahiş edirik, <strong>heç bir əməliyyat aparmağa cəhd etməyin.</strong> Əks halda maddi zərər çəkə bilərsiniz.</p>
        <label>
          <input type="checkbox" required autocomplete="off">
          <span>Xəbərdarlığı oxudum. Digione.az-ın test versiyasında əməliyyat aparıb zərər çəksəm, bütün məsuliyyəti öz üzərimə götürürəm.</span>
        </label>
        <button type="submit" disabled>Sayta davam et
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
        </button>
      </form>`;
    const checkbox = dialog.querySelector("input");
    const button = dialog.querySelector("button");
    checkbox.addEventListener("change", () => { button.disabled = !checkbox.checked; });
    dialog.addEventListener("cancel", event => event.preventDefault());
    dialog.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      if (!checkbox.checked) return;
      try { sessionStorage.setItem(key, "accepted"); } catch {}
      dialog.close();
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  }
  showDemoWarning();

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
    if (document.querySelector(".dg-demo-warning[open]")) return;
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
