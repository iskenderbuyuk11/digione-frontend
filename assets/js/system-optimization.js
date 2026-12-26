(() => {
  "use strict";
  const root = document.documentElement,
    values = new Map();
  let frame;
  const height = (selector) => {
    const n = document.querySelector(selector);
    return n && !n.hidden && getComputedStyle(n).display !== "none"
      ? Math.ceil(n.getBoundingClientRect().height)
      : 0;
  };
  const set = (key, value) => {
    if (values.get(key) !== value) {
      values.set(key, value);
      root.style.setProperty(key, value + "px");
    }
  };
  function measure() {
    frame = 0;
    const panel = document.querySelector(".lc-panel"),
      chat =
        !!panel && !panel.hidden && getComputedStyle(panel).display !== "none";
    document.body.dataset.chatOpen = String(chat);
    set(
      "--dg-purchase-clearance",
      Math.max(height(".pd-sticky"), height(".ct-mobile-checkout")),
    );
    set(
      "--dg-cookie-clearance",
      chat
        ? 0
        : height(".lg-cookie-banner") + (height(".lg-cookie-banner") ? 12 : 0),
    );
    const v = window.visualViewport;
    set("--dg-visual-height", Math.round(v?.height || innerHeight));
    document.body.dataset.keyboardOpen = String(
      !!v && innerHeight - v.height > 120,
    );
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "open", "class"],
  });
  const resize = new ResizeObserver(schedule);
  for (const selector of [
    ".lg-cookie-banner",
    ".pd-sticky",
    ".ct-mobile-checkout",
  ]) {
    const n = document.querySelector(selector);
    if (n) resize.observe(n);
  }
  window.addEventListener("resize", schedule, { passive: true });
  window.visualViewport?.addEventListener("resize", schedule, {
    passive: true,
  });
  document.addEventListener("focusin", (e) => {
    if (
      matchMedia("(max-width:767px)").matches &&
      !e.target.closest(".lc-screen") &&
      e.target.matches("input,textarea,select")
    )
      requestAnimationFrame(() =>
        e.target.scrollIntoView({ block: "nearest", behavior: "instant" }),
      );
  });
  const original = window.DigioneShop?.products || [],
    real = original.find((p) => !p.isSample);
  if (window.DigioneSite?.mode === "production" && !real) {
    const note = document.querySelector("[data-catalog-total]");
    if (note) note.textContent = "Hazırda dərc edilmiş real məhsul yoxdur.";
  }
  measure();
})();
