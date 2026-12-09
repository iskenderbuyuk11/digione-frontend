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
})();
