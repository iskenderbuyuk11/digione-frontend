(() => {
  "use strict";
  const root = document.documentElement;
  const version = "20261206";
  const base = "/assets/brands/";
  // Each panel keeps its existing independent theme preference, including login.
  try {
    if (document.body.classList.contains("support-app")) {
      document.body.dataset.theme =
        localStorage.getItem("digione-support-theme") === "dark"
          ? "dark"
          : "light";
    } else if (
      document.body.classList.contains("a-auth") ||
      document.querySelector(".a-layout")
    ) {
      root.dataset.adminTheme =
        localStorage.getItem("digione-admin-theme") === "dark"
          ? "dark"
          : "light";
    }
  } catch {
    /* Artwork also works with storage disabled. */
  }

  const pageTheme = () =>
    document.body.dataset.theme ||
    root.dataset.adminTheme ||
    root.dataset.theme ||
    "light";
  function sync() {
    document
      .querySelectorAll(
        'img[data-digione-logo], img[src*="/brands/digione-mark-"], img[src*="/brands/digione-logo"], img[src*="/assets/icons/favicon.svg"]',
      )
      .forEach((img) => {
        const kind = img.dataset.digioneLogo || "mark";
        const theme =
          img.closest("[data-logo-theme]")?.dataset.logoTheme || pageTheme();
        const assetVersion = kind === "wordmark" ? "holiday-20261209" : version;
        const src = `${base}digione-${kind === "wordmark" ? "wordmark" : "mark"}-${theme === "dark" ? "dark" : "light"}.png?v=${assetVersion}`;
        if (!img.dataset.digioneLogo) img.dataset.digioneLogo = kind;
        if (img.getAttribute("src") !== src) img.setAttribute("src", src);
        img.removeAttribute("srcset");
      });
    const favicon = document.querySelector('link[rel="icon"]');
    const href = `${base}favicon-${pageTheme() === "dark" ? "dark" : "light"}.png?v=${version}`;
    if (favicon && favicon.getAttribute("href") !== href) {
      favicon.href = href;
      favicon.type = "image/png";
    }
  }
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      sync();
    });
  }).observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      "src",
      "data-theme",
      "data-admin-theme",
      "data-logo-theme",
      "data-digione-logo",
    ],
  });
  sync();
})();
