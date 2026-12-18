(() => {
  "use strict";

  const root = document.documentElement;
  if (document.readyState !== "loading" || root.classList.contains("dg-page-loading")) return;

  const startedAt = performance.now();
  let loader;
  let finished = false;
  let finishTimer;
  let removeTimer;

  root.classList.add("dg-page-loading");

  function mount() {
    if (!document.body || finished) return;
    observer.disconnect();
    loader = document.createElement("div");
    loader.className = "dg-page-loader";
    loader.setAttribute("role", "status");
    loader.setAttribute("aria-live", "polite");
    loader.setAttribute("aria-label", "Digione, səhifə yüklənir.");
    loader.innerHTML = `
      <div class="dg-page-loader__content" aria-hidden="true">
        <span class="dg-page-loader__mark"></span>
        <span class="dg-page-loader__name">digione<span class="dg-page-loader__domain">.az</span></span>
        <span class="dg-page-loader__track"></span>
        <span class="dg-page-loader__status">Yüklənir…</span>
      </div>`;
    document.body.prepend(loader);
  }

  function remove() {
    finished = true;
    clearTimeout(deadline);
    clearTimeout(finishTimer);
    clearTimeout(removeTimer);
    observer.disconnect();
    root.classList.remove("dg-page-loading");
    loader?.remove();
  }

  function finish() {
    if (finished) return;
    finished = true;
    observer.disconnect();
    clearTimeout(deadline);
    root.classList.remove("dg-page-loading");
    loader?.classList.add("dg-page-loader--leaving");
    removeTimer = setTimeout(remove, 240);
  }

  // Mount as soon as the body exists, before deferred storefront scripts run.
  const observer = new MutationObserver(mount);
  const deadline = setTimeout(finish, 8000);
  observer.observe(root, { childList: true, subtree: true });
  mount();

  document.addEventListener("DOMContentLoaded", () => {
    // A short minimum avoids flashing on fast loads; the bar indicates activity.
    finishTimer = setTimeout(finish, Math.max(0, 400 - (performance.now() - startedAt)));
  }, { once: true });

  // Back/forward cache must restore an interactive page without an overlay.
  window.addEventListener("pagehide", remove, { once: true });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) remove();
  });
})();
