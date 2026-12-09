(() => {
  "use strict";
  if (document.querySelector("[data-scroll-top]")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dg-scroll-top";
  button.dataset.scrollTop = "";
  button.hidden = true;
  button.title = "Yuxarı qalx";
  button.setAttribute("aria-label", "Yuxarı qalx");
  const radius = 22,
    length = 2 * Math.PI * radius;
  button.innerHTML = `<svg class="dg-scroll-ring" viewBox="0 0 52 52" aria-hidden="true"><circle class="dg-scroll-track" cx="26" cy="26" r="22"/><circle class="dg-scroll-progress" cx="26" cy="26" r="22" stroke-dasharray="${length}" stroke-dashoffset="${length}"/></svg><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#arrow-up"/></svg><span class="dg-scroll-tip">Yuxarı qalx</span>`;
  document.body.append(button);
  const ring = button.querySelector(".dg-scroll-progress");
  let frame;
  function update() {
    frame = 0;
    const max = document.documentElement.scrollHeight - innerHeight,
      progress = max > 0 ? Math.max(0, Math.min(1, scrollY / max)) : 0;
    const hidden =
      max <= 0 ||
      scrollY < 180 ||
      !!document.querySelector("dialog[open]") ||
      document.body.dataset.keyboardOpen === "true";
    if (button.hidden !== hidden) button.hidden = hidden;
    ring.style.strokeDashoffset = String(length * (1 - progress));
    button.dataset.progress = String(Math.round(progress * 100));
    const mobile = innerWidth < 768,
      left = mobile ? 16 : 24,
      size = mobile ? 44 : 52;
    let bottom = mobile ? 92 : 24;
    const obstacles = [
      ...document.querySelectorAll(
        ".dg-mood,.lg-cookie-banner,.pd-sticky,.ct-mobile-checkout,.dg-mobile-bottom",
      ),
    ]
      .filter(
        (n) =>
          !n.hidden &&
          getComputedStyle(n).visibility !== "hidden" &&
          getComputedStyle(n).display !== "none",
      )
      .map((n) => n.getBoundingClientRect())
      .sort((a, b) => b.top - a.top);
    for (const r of obstacles)
      if (
        r.width &&
        r.left < left + size &&
        r.right > left &&
        innerHeight - bottom > r.top - 12 &&
        innerHeight - bottom - size < r.bottom + 12
      )
        bottom = innerHeight - r.top + 12;
    button.style.bottom = `max(${bottom}px, env(safe-area-inset-bottom))`;
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  new ResizeObserver(schedule).observe(document.body);
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "open", "class"],
  });
  button.onclick = () =>
    window.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  update();
})();
