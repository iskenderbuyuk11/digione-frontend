fetch(
  window.DigioneRuntime?.api("maintenance/status") || "/api/maintenance/status",
  {
    credentials: "include",
  },
)
  .then((r) => r.json())
  .then((d) => {
    if (d.message)
      document.querySelector("[data-maintenance-message]").textContent =
        d.message;
    if (d.allowed) {
      const next = new URLSearchParams(location.search).get("next") || "/";
      location.replace(
        /^\/(?![\/\\])/.test(next) &&
          !next.startsWith("/maintenance")
          ? next
          : "/",
      );
    }
  })
  .catch(() => {});
