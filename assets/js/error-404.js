(() => {
  "use strict";
  const pathEl = document.querySelector("[data-e4-path]");
  if (pathEl) {
    const p = location.pathname + location.search;
    if (p && p !== "/404" && p !== "/404/" && p !== "/404.html") {
      pathEl.textContent = p;
      pathEl.hidden = false;
    }
  }

  const backBtn = document.querySelector("[data-e4-back]");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      if (history.length > 1 && document.referrer && document.referrer.startsWith(location.origin)) {
        history.back();
      } else {
        location.assign("/");
      }
    });
  }
})();
