fetch(window.DigioneRuntime?.api("public") || "/api/public", {
  credentials: "include",
})
  .then((r) => r.json())
  .then((d) => {
    if (d.site?.settings?.maintenanceMessage)
      document.querySelector("[data-maintenance-message]").textContent =
        d.site.settings.maintenanceMessage;
  })
  .catch(() => {});
