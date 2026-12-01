(() => {
  "use strict";
  const banner = document.querySelector("[data-marquee]");
  if (!banner) return;
  const config = window.DigioneMarquee || {};
  const items = (Array.isArray(config.items) ? config.items : []).filter((item) => item.active && typeof item.text === "string" && item.text.trim()).sort((a,b) => Number(a.order || 0) - Number(b.order || 0));
  if (!items.length) { banner.hidden = true; return; }
  const speed = Number.isFinite(config.speed) ? Math.min(500,Math.max(10,config.speed)) : 80;
  const viewport = banner.querySelector("[data-marquee-viewport]");
  const track = banner.querySelector("[data-marquee-track]");
  const accessible = banner.querySelector("[data-marquee-messages]");
  const button = banner.querySelector("[data-marquee-pause]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const icons = new Set(["badge-percent","zap","gamepad-2","gift","sparkles","star"]);
  let manualPaused = false;
  let inView = false;
  let ready = false;
  let lastWidth = 0;
  let frame;
  const svgNS = "http://www.w3.org/2000/svg";

  accessible.replaceChildren(...items.map((item) => {
    const li = document.createElement("li");
    li.textContent = item.text;
    return li;
  }));
  function createItem(item) {
    const node = document.createElement("span");
    node.className = "dg-marquee__item";
    const label = document.createElement("span");
    label.className = `dg-marquee__text${item.outline ? " dg-marquee__text--outline" : ""}`;
    label.textContent = item.text;
    const svg = document.createElementNS(svgNS,"svg");
    svg.setAttribute("class","dg-marquee__separator");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    const use = document.createElementNS(svgNS,"use");
    use.setAttribute("href",`assets/icons/lucide.svg#${icons.has(item.icon) ? item.icon : "sparkles"}`);
    svg.append(use);
    node.append(label,svg);
    return node;
  }
  function sync() {
    banner.dataset.ready = String(ready);
    banner.dataset.paused = String(manualPaused || motion.matches || document.hidden || !inView);
    button.hidden = motion.matches;
    button.setAttribute("aria-pressed",String(manualPaused));
    button.setAttribute("aria-label",manualPaused ? "Reklam zolağını davam etdir" : "Reklam zolağını dayandır");
    button.querySelector("use").setAttribute("href",`assets/icons/lucide.svg#${manualPaused ? "play" : "pause"}`);
    viewport.tabIndex = motion.matches ? 0 : -1;
  }
  function build() {
    const unit = document.createElement("div");
    unit.className = "dg-marquee__unit";
    unit.append(...items.map(createItem));
    track.replaceChildren(unit);
    const width = unit.getBoundingClientRect().width;
    // Make one complete unit at least as wide as the viewport, even for one ad.
    const copies = motion.matches ? 1 : Math.min(128,Math.max(1,Math.ceil(viewport.clientWidth / Math.max(width,1))));
    for (let count = 1; count < copies; count++) unit.append(...items.map(createItem));
    const distance = unit.getBoundingClientRect().width;
    banner.style.setProperty("--marquee-duration",`${distance / speed}s`);
    const clone = unit.cloneNode(true);
    clone.setAttribute("aria-hidden","true");
    track.append(clone);
    lastWidth = viewport.clientWidth;
    sync();
  }
  function scheduleBuild() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(build);
  }
  button.addEventListener("click",() => { manualPaused = !manualPaused; sync(); });
  document.addEventListener("visibilitychange",sync);
  motion.addEventListener("change",scheduleBuild);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe(banner);
  new ResizeObserver(() => { if (viewport.clientWidth !== lastWidth) scheduleBuild(); }).observe(viewport);
  build();
  document.fonts.ready.then(() => { ready = true; build(); });
})();
