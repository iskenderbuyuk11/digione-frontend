(() => {
  "use strict";
  if (document.querySelector(".dg-background-snow")) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const lowData = !!navigator.connection?.saveData;
  let canvas,
    context,
    sprites,
    flakes = [],
    width = 0,
    height = 0;
  let frame = 0,
    resizeFrame = 0,
    last = 0,
    elapsed = 0,
    active = true,
    unavailable = false;
  let dark = document.documentElement.dataset.theme === "dark";
  const random = (min, max) => min + Math.random() * (max - min);

  function artwork(crystal) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 48;
    const c = sprite.getContext("2d");
    if (!c) return sprite;
    const rgb = dark ? "225,239,255" : "91,124,156";
    const halo = c.createRadialGradient(24, 24, 0, 24, 24, 22);
    halo.addColorStop(0, `rgba(${rgb},${crystal ? 0.28 : 0.9})`);
    halo.addColorStop(0.28, `rgba(${rgb},${crystal ? 0.14 : 0.6})`);
    halo.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = halo;
    c.fillRect(0, 0, 48, 48);
    if (crystal) {
      c.translate(24, 24);
      c.strokeStyle = `rgba(${rgb},.9)`;
      c.lineWidth = 1.5;
      c.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -13);
        c.moveTo(0, -7);
        c.lineTo(-4, -11);
        c.moveTo(0, -7);
        c.lineTo(4, -11);
        c.stroke();
      }
    }
    return sprite;
  }
  function palette() {
    dark = document.documentElement.dataset.theme === "dark";
    sprites = [artwork(false), artwork(true)];
  }
  function particle(scatter = true) {
    const depth = Math.random();
    return {
      x: random(-20, width + 20),
      y: scatter ? random(0, height) : random(-30, -6),
      depth,
      size: 0.8 + depth * 2.5,
      speed: 12 + depth * 28,
      phase: random(0, Math.PI * 2),
      sway: random(5, 18),
      crystal: depth > 0.55 && Math.random() < 0.24 ? 1 : 0,
    };
  }
  function resize() {
    resizeFrame = 0;
    if (!canvas) return;
    width = innerWidth;
    height = innerHeight;
    // Cap the backing bitmap as well as the particle count on high-DPI displays.
    const ratio = Math.min(
      devicePixelRatio || 1,
      1.5,
      Math.sqrt(2500000 / Math.max(1, width * height)),
    );
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.round(
      Math.min(
        lowData ? 36 : 108,
        Math.max(
          lowData ? 16 : 28,
          (width * height) / (lowData ? 30000 : 14000),
        ),
      ),
    );
    flakes = Array.from({ length: count }, () => particle());
  }
  function mount() {
    if (canvas || unavailable) return;
    canvas = document.createElement("canvas");
    canvas.className = "dg-background-snow";
    canvas.setAttribute("aria-hidden", "true");
    canvas.inert = true;
    context = canvas.getContext("2d", { alpha: true });
    if (!context) {
      canvas = null;
      unavailable = true;
      return;
    }
    document.body.prepend(canvas);
    document.body.classList.add("dg-snow-scene");
    palette();
    resize();
  }
  function draw(time) {
    frame = 0;
    if (motion.matches || document.hidden || !active || !context) return;
    if (last && time - last < 1000 / 30) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = last ? Math.min((time - last) / 1000, 0.07) : 1 / 30;
    last = time;
    elapsed += dt;
    context.clearRect(0, 0, width, height);
    const breeze = Math.sin(elapsed * 0.16) * 5;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.speed * dt;
      f.x += (breeze + Math.sin(elapsed * 0.5 + f.phase) * f.sway) * dt;
      if (f.y > height + 16) flakes[i] = particle(false);
      if (f.x > width + 25) f.x = -20;
      if (f.x < -25) f.x = width + 20;
      const opacity = dark ? 0.28 + f.depth * 0.5 : 0.17 + f.depth * 0.22;
      context.globalAlpha =
        opacity * (0.9 + Math.sin(elapsed * 0.6 + f.phase) * 0.1);
      const size = f.size * (f.crystal ? 3 : 2);
      context.drawImage(
        sprites[f.crystal],
        f.x - size,
        f.y - size,
        size * 2,
        size * 2,
      );
    }
    frame = requestAnimationFrame(draw);
  }
  function playback() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (motion.matches) {
      if (canvas) {
        canvas.hidden = true;
        context.clearRect(0, 0, width, height);
      }
      return;
    }
    mount();
    if (!canvas) return;
    canvas.hidden = false;
    if (!document.hidden && active) frame = requestAnimationFrame(draw);
  }
  window.addEventListener(
    "resize",
    () => {
      if (canvas && !resizeFrame) resizeFrame = requestAnimationFrame(resize);
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", playback);
  motion.addEventListener("change", playback);
  window.addEventListener("pagehide", () => {
    active = false;
    playback();
  });
  window.addEventListener("pageshow", () => {
    active = true;
    playback();
  });
  new MutationObserver(() => {
    if (canvas && dark !== (document.documentElement.dataset.theme === "dark"))
      palette();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  playback();
})();
