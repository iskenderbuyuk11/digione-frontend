(() => {
  "use strict";
  const root = document.documentElement;
  const version = "violet-1";
  // Ignore only superseded uploads until the site settings have migrated.
  const previousArtwork = new Set([
    "3ed27906-9be6-4d59-866f-a5c47997e98d.webp",
    "f1d4a03c-68e6-4d30-a577-cab47eaf1cdd.webp",
    "f42c521e-920d-40f1-9dbb-926914480e4d.webp",
    "a9401faf-4f14-432b-9535-58530d7b61e4.webp",
  ]);
  const base = "/assets/brands/";
  let remoteBranding = {};
  // Inspect only a small thumbnail. Unreadable cross-origin artwork uses contain.
  const measured = new WeakMap();
  function fitLogo(img) {
    if (!img.matches(".dg-brand__logo") || !img.naturalWidth) return;
    const source = img.currentSrc || img.src;
    let box = measured.get(img);
    if (box?.source !== source) {
      box = {source, x:0, y:0, w:1, h:1};
      measured.set(img,box);
      const canvas = document.createElement("canvas");
      const w = canvas.width = 384, h = canvas.height = 128;
      try {
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img,0,0,w,h);
        const pixels = ctx.getImageData(0,0,w,h).data;
        let left=w, right=0, top=h, bottom=0;
        for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
          if (pixels[(y*w+x)*4+3] < 12) continue;
          left=Math.min(left,x); right=Math.max(right,x+1);
          top=Math.min(top,y); bottom=Math.max(bottom,y+1);
        }
        if (right>left && bottom>top) Object.assign(box,{
          x:(w-left-right)/(2*w), y:(h-top-bottom)/(2*h),
          w:(right-left)/w, h:(bottom-top)/h,
        });
      } catch { /* Keep external images fully visible. */ }
    }
    const width=img.clientWidth, height=img.clientHeight;
    if (!width || !height) return;
    const ratio=img.naturalWidth/img.naturalHeight;
    const rw=Math.min(width,height*ratio), rh=rw/ratio;
    const scale=Math.min(width/(rw*box.w), height/(rh*box.h), 3)*.97;
    img.style.setProperty("--logo-scale", String(scale));
    img.style.setProperty("--logo-x", box.x*rw*scale+"px");
    img.style.setProperty("--logo-y", box.y*rh*scale+"px");
  }
  const logoResize = window.ResizeObserver && new ResizeObserver(entries => {
    for (const entry of entries) fitLogo(entry.target);
  });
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
      if (previousArtwork.has(url.pathname.split("/").pop())) return "";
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
        const custom = kind === "wordmark" ? customLogo(theme) : "";
        const selected = custom && img.dataset.logoFailed !== custom ? custom : "";
        const src = selected || `${base}digione-${kind === "wordmark" ? "wordmark" : "mark"}-${theme === "dark" ? "dark" : "light"}.png?v=${version}`;
        if (!img.dataset.digioneLogo) img.dataset.digioneLogo = kind;
        img.toggleAttribute("data-custom-logo", !!selected);
        if (!watchedImages.has(img)) {
          watchedImages.add(img);
          if (img.matches(".dg-brand__logo")) {
            img.addEventListener("load", () => fitLogo(img));
            logoResize?.observe(img);
            if (img.complete) fitLogo(img);
          }
          img.addEventListener("error", () => {
            if (!img.hasAttribute("data-custom-logo")) return;
            img.dataset.logoFailed = img.getAttribute("src");
            sync();
          });
        }
        if (img.getAttribute("src") !== src) {
          const uploads = window.DigioneRuntime?.apiOrigin;
          if (selected && uploads && selected.startsWith(uploads + "/uploads/") &&
              uploads !== location.origin && img.matches(".dg-brand__logo")) {
            img.crossOrigin = "anonymous";
          } else img.removeAttribute("crossorigin");
          img.setAttribute("src", src);
        }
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
