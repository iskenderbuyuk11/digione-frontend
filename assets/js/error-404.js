(() => {
  "use strict";
  const pathEl = document.querySelector("[data-e4-path]");
  if (pathEl) {
    const p = location.pathname + location.search;
    if (p && p !== "/404" && p !== "/404/") {
      pathEl.textContent = p;
      pathEl.hidden = false;
    }
  }

  const backBtn = document.querySelector("[data-e4-back]");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      if (history.length > 1 && document.referrer && document.referrer.startsWith(location.origin)) {
        history.back();
      } else {
        location.assign("/");
      }
    });
  }

  const themeBtn = document.querySelector("[data-e4-theme]");
  const themeLabel = document.querySelector("[data-e4-theme-label]");
  const root = document.documentElement;
  const syncThemeLabel = () => {
    const dark = root.dataset.theme === "dark";
    if (themeLabel) themeLabel.textContent = dark ? "Gecə rejimi" : "Gündüz rejimi";
    if (themeBtn) themeBtn.setAttribute("aria-pressed", String(dark));
  };
  syncThemeLabel();

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem("digione-theme", next);
      } catch {}
      syncThemeLabel();
    });
  }
})();
