(() => {
  "use strict";

  const header = document.querySelector("[data-digione-header]");
  if (!header) return;

  if (!["/", "/index.html"].includes(location.pathname)) header.querySelectorAll(".dg-brand__tagline").forEach(n => n.remove());
  const luck = header.querySelector(".dg-luck");
  luck?.addEventListener("click", () => {
    luck.classList.remove("is-pressed");
    requestAnimationFrame(() => {
      if (!luck.isConnected) return;
      luck.classList.add("is-pressed");
    });
  });
  luck?.addEventListener("animationend", (event) => {
    if (event.target === luck && event.animationName === "dg-luck-press")
      luck.classList.remove("is-pressed");
  });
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
