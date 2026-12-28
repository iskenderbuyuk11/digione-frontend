(() => {
  const root = document.documentElement;
  window.DigioneRuntime = Object.freeze({
    apiOrigin: location.origin,
    storeOrigin: root.dataset.storeOrigin || location.origin,
    api: (path) => "/api/" + String(path).replace(/^\/?(?:api\/)?/, ""),
    asset: (value) => value,
  });
  const tip = document.createElement("span");
  tip.className = "studio-tip";
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  document.body.append(tip);
  let owner;
  function dismissTip() {
    tip.hidden = true;
    owner = null;
  }
  function showTip(event) {
    if (event.pointerType === "touch") return;
    const target = event.target.closest?.("button, a, summary");
    if (!target || owner === target || target.closest("dialog,[popover]"))
      return;
    const collapsed =
      target.matches(".is-collapsed .a-nav-link") && innerWidth > 900;
    if (!collapsed && target.innerText.trim()) return;
    const label = target.getAttribute("aria-label") || target.title;
    if (!label) return;
    owner = target;
    tip.textContent = label;
    tip.hidden = false;
    const rect = target.getBoundingClientRect();
    const left = collapsed
      ? rect.right + 10
      : rect.left + (rect.width - tip.offsetWidth) / 2;
    const top = collapsed ? rect.top : rect.bottom + 6;
    tip.style.left =
      Math.max(6, Math.min(left, innerWidth - tip.offsetWidth - 6)) + "px";
    tip.style.top =
      (top + tip.offsetHeight > innerHeight
        ? rect.top - tip.offsetHeight - 6
        : top) + "px";
  }
  document.addEventListener("pointerover", showTip);
  document.addEventListener("focusin", showTip);
  for (const name of ["pointerout", "focusout"]) {
    document.addEventListener(name, (event) => {
      if (owner?.contains(event.target) && !owner.contains(event.relatedTarget))
        dismissTip();
    });
  }
  for (const name of ["click", "keydown", "scroll"])
    document.addEventListener(name, dismissTip, true);
  const themeButton = document.querySelector("[data-auth-theme]");
  if (themeButton) {
    root.dataset.adminTheme = matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    themeButton.onclick = () => {
      root.dataset.adminTheme =
        root.dataset.adminTheme === "dark" ? "light" : "dark";
    };
  }
  document.querySelectorAll("[data-store-link]").forEach((link) => {
    link.href = window.DigioneRuntime.storeOrigin + "/";
  });
})();
