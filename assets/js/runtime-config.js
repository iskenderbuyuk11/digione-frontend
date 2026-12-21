(() => {
  "use strict";
  const production = document.documentElement.dataset.sandbox !== "true" && [
    "digione.az",
    "www.digione.az",
    "api.digione.az",
    "supportadmin.digione.az",
    "streamer.digione.az",
  ].includes(location.hostname);
  const apiOrigin = production ? "https://api.digione.az" : location.origin;
  window.DigioneRuntime = Object.freeze({
    apiOrigin,
    storeOrigin: production ? "https://digione.az" : location.origin,
    api: (path) =>
      apiOrigin +
      "/api/" +
      String(path)
        .replace(/^\/?api\//, "")
        .replace(/^\/+/, ""),
    asset: (value) =>
      typeof value === "string" && value.startsWith("/uploads/")
        ? apiOrigin + value
        : value,
  });
  if (
    document.documentElement.dataset.page !== "maintenance" &&
    !/^\/(?:support-admin|streamer|widget|maintenance)(?:\/|$)/.test(
      location.pathname,
    )
  ) {
    const checkMaintenance = () =>
      fetch(apiOrigin + "/api/maintenance/status", {
        cache: "no-store",
        credentials: document.documentElement.dataset.sandbox === "true" ? "same-origin" : "omit",
        signal: AbortSignal.timeout(5000),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((p) => {
          if (p?.enabled && !p.allowed)
            location.replace(
              "/maintenance?next=" +
                encodeURIComponent(location.pathname + location.search),
            );
        })
        .catch(() => {});
    checkMaintenance();
    setInterval(() => {
      if (!document.hidden) checkMaintenance();
    }, 15000);
  }
})();
