(() => {
  "use strict";
  const production = [
    "buykon.com",
    "www.buykon.com",
    "api.buykon.com",
    "supportadmin.buykon.com",
    "streamer.buykon.com",
  ].includes(location.hostname);
  const apiOrigin = production ? "https://api.buykon.com" : location.origin;
  window.DigioneRuntime = Object.freeze({
    apiOrigin,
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
    !/^\/(?:admin|support-admin|streamer|widget|maintenance)(?:\/|$)/.test(
      location.pathname,
    )
  ) {
    const checkMaintenance = () =>
      fetch(apiOrigin + "/api/maintenance/status", {
        cache: "no-store",
        credentials: "omit",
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
