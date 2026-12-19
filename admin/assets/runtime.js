(() => {
  const root = document.documentElement;
  window.DigioneRuntime = Object.freeze({
    apiOrigin: location.origin,
    storeOrigin: root.dataset.storeOrigin || location.origin,
    api: (path) => "/api/" + String(path).replace(/^\/?(?:api\/)?/, ""),
    asset: (value) => value,
  });
  document.querySelectorAll("[data-store-link]").forEach((link) => {
    link.href = window.DigioneRuntime.storeOrigin + "/";
  });
})();
