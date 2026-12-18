(() => {
  "use strict";
  const root = document.documentElement;
  const version = "20261206";
  const base = "/assets/brands/";
  let remoteBranding = {};
  const watchedImages = new WeakSet();
  const setting = (key) => {
    const site = window.DigioneSite;
    return site ? site.settings?.[key] || site.header?.[key] || "" : remoteBranding[key] || "";
  };
  const imageUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const normalized = value.replace(/^(assets|uploads)\//, "/$1/");
      const url = new URL(window.DigioneRuntime?.asset(normalized) || normalized, location.origin);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };
  const customLogo = (theme) => imageUrl(setting(theme === "dark" ? "logoDark" : "logoLight")) || imageUrl(setting("logo"));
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
        const custom = customLogo(theme);
        const selected = custom && img.dataset.logoFailed !== custom ? custom : "";
        const src = selected || `${base}digione-${kind === "wordmark" ? "wordmark" : "mark"}-${theme === "dark" ? "dark" : "light"}.png?v=${assetVersion}`;
        if (!img.dataset.digioneLogo) img.dataset.digioneLogo = kind;
        img.toggleAttribute("data-custom-logo", !!selected);
        if (!watchedImages.has(img)) {
          watchedImages.add(img);
          img.addEventListener("error", () => {
            if (!img.hasAttribute("data-custom-logo")) return;
            img.dataset.logoFailed = img.getAttribute("src");
            sync();
          });
        }
        if (img.getAttribute("src") !== src) img.setAttribute("src", src);
        img.removeAttribute("srcset");
      });
    const favicon = document.querySelector('link[rel="icon"]');
    const configuredLogo = customLogo(pageTheme());
    if (configuredLogo) root.style.setProperty("--dg-configured-logo", `url(${JSON.stringify(configuredLogo)})`);
    else root.style.removeProperty("--dg-configured-logo");
    const customFavicon = imageUrl(setting("favicon"));
    const href = customFavicon || `${base}favicon-${pageTheme() === "dark" ? "dark" : "light"}.png?v=${version}`;
    if (favicon && favicon.getAttribute("href") !== href) {
      favicon.href = href;
      if (customFavicon) favicon.removeAttribute("type");
      else favicon.type = "image/png";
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
  document.addEventListener("digione:storefront-ready", sync);
  async function loadBranding() {
    if (window.DigioneSite) { sync(); return; }
    try {
      const url = window.DigioneRuntime?.api("branding") || "/api/branding";
      const response = await fetch(url, { credentials: "omit", cache: "no-store" });
      if (response.ok) { remoteBranding = await response.json(); sync(); }
    } catch { /* Keep local artwork available when offline. */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadBranding, { once: true });
  else loadBranding();
  sync();
})();
