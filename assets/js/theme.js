(() => {
  "use strict";
  const root = document.documentElement;
  const key = "digione-theme";
  let timer;
  let initial = "dark";
  try {
    const saved = window.DigioneLegal?.allows("functional") ? localStorage.getItem(key) : null;
    if (saved === "light" || saved === "dark") initial = saved;
  } catch { /* Theme switching remains available when storage is blocked. */ }

  function apply(theme, animate = false) {
    if (animate) {
      root.classList.add("dg-theme-changing");
      clearTimeout(timer);
      timer = setTimeout(() => root.classList.remove("dg-theme-changing"), 300);
    }
    root.dataset.theme = theme;
    const dark = theme === "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#161616" : "#ffffff");
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(dark));
      button.setAttribute("aria-label", dark ? "Gündüz rejiminə keç" : "Gecə rejiminə keç");
      button.querySelector("[data-theme-label]").textContent = dark ? "Gecə" : "Gündüz";
    });
  }

  // Apply before styles load to avoid a light flash on a saved dark theme.
  apply(initial);
  document.addEventListener("DOMContentLoaded", () => {
    apply(root.dataset.theme);
  }, { once: true });
  document.addEventListener("click", (event) => {
      if (!event.target.closest("[data-theme-toggle]")) return;
        const theme = root.dataset.theme === "dark" ? "light" : "dark";
        apply(theme, true);
        try { if(window.DigioneLegal?.allows("functional"))localStorage.setItem(key, theme); } catch { /* Optional persistence. */ }
  });

  window.addEventListener("digione:consent",()=>{if(window.DigioneLegal?.allows("functional")){try{const saved=localStorage.getItem(key);if(saved)apply(saved);}catch{}}});
  window.addEventListener("storage", (event) => {
    if (event.key === key) apply(event.newValue === "light" ? "light" : "dark", true);
  });
})();
