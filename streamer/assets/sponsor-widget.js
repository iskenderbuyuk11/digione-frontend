import {
  sponsorConfig,
  sponsorTiming,
} from "./sponsor-config.js?v=part2-20261209-r1";

let styles;
export function sponsorStyles() {
  if (!styles)
    styles = new Promise((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = new URL(
        "./sponsor-widget.css?v=sponsor-1",
        import.meta.url,
      ).href;
      link.onload = resolve;
      link.onerror = resolve;
      document.head.append(link);
    });
  return styles;
}
const ease = "cubic-bezier(.22,1,.36,1)";
const turn = "cubic-bezier(.65,0,.35,1)";
const source = (name) =>
  new URL(`./sponsor-emblem-${name}.png?v=sponsor-1`, import.meta.url).href;

export function mountSponsor(host, input = {}) {
  sponsorStyles();
  let config = sponsorConfig(input),
    timing = sponsorTiming(config),
    disposed = false,
    ready = false,
    arrived = false;
  let animations = [],
    arrival,
    visible = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  host.innerHTML = `<div class="ds-stage" role="img" aria-label="Digione Animated Sponsor"><div class="ds-arrival"><div class="ds-glass"><i></i></div><div class="ds-composition"><div class="ds-symbol"><div class="ds-travel"><div class="ds-halo"></div><div class="ds-flip"><img class="ds-art ds-front" src="${source("black")}" alt="" decoding="async" fetchpriority="high" draggable="false"><img class="ds-art ds-back" src="${source("white")}" alt="" decoding="async" fetchpriority="high" draggable="false"></div></div></div><div class="ds-word"><span class="ds-word-copy">DIGIONE</span><span class="ds-reflection" aria-hidden="true">DIGIONE</span><i class="ds-rule"></i></div></div></div></div>`;
  const stage = host.querySelector(".ds-stage"),
    shell = host.querySelector(".ds-arrival");
  const composition = host.querySelector(".ds-composition"),
    travel = host.querySelector(".ds-travel");
  const rotor = host.querySelector(".ds-flip"),
    word = host.querySelector(".ds-word");
  const reflection = host.querySelector(".ds-reflection"),
    rule = host.querySelector(".ds-rule");
  const art = [...host.querySelectorAll(".ds-art")];
  function fit() {
    const scale = Math.min(
      (host.clientWidth || config.width) / config.width,
      (host.clientHeight || config.height) / config.height,
    );
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`;
  }
  function playback() {
    const play = arrived && visible && !document.hidden && !reduce.matches;
    const now = document.timeline.currentTime;
    const position = animations[0]?.currentTime || 0;
    for (const animation of animations) {
      if (play) {
        animation.play();
        animation.startTime = now - position;
      } else animation.pause();
    }
  }
  function animate(phase = 0) {
    animations.forEach((a) => a.cancel());
    animations = [];
    const t = timing,
      { imageSize } = config.sponsor;
    const textWidth =
      host.querySelector(".ds-word-copy").getBoundingClientRect().width /
      (stage.getBoundingClientRect().width / config.width || 1);
    // Measure before the composition is scaled, so narrow OBS sources keep the same proportions.
    const naturalWidth =
      host.querySelector(".ds-word-copy").offsetWidth || textWidth;
    const gap = Math.max(16, imageSize * 0.23),
      distance = -(naturalWidth + gap) / 2;
    word.style.left = `${(imageSize + gap - naturalWidth) / 2}px`;
    const internalScale = Math.min(
      1,
      (config.width - 32) / (imageSize + gap + naturalWidth),
      (config.height - 24) /
        Math.max(imageSize, config.sponsor.textSize * 1.25),
    );
    composition.style.transform = `scale(${internalScale})`;
    if (reduce.matches) {
      travel.style.transform = `translateX(${distance}px)`;
      rotor.style.transform = "rotateY(0deg)";
      word.style.opacity = "1";
      word.style.clipPath = "inset(0 0 0 0)";
      reflection.style.opacity = "0";
      return;
    }
    travel.style.transform = "";
    rotor.style.transform = "";
    word.style.opacity = "";
    word.style.clipPath = "";
    const options = {
      duration: t.total,
      iterations: Infinity,
      fill: "both",
      easing: "linear",
    };
    function track(node, frames) {
      const a = node.animate(frames, options);
      a.pause();
      a.currentTime = phase * t.total;
      a.playbackRate = 1;
      animations.push(a);
    }
    const frames = (points) =>
      points.map(([time, props, easing = "linear"]) => ({
        offset: time / t.total,
        ...props,
        easing,
      }));
    const movement = [],
      text = [],
      shine = [],
      line = [];
    for (let half = 0; half < 2; half++) {
      const start = half * t.half,
        slide = start + t.hold,
        shown = slide + t.slide;
      const hide = shown + t.text,
        home = hide + t.hide,
        flip = home + t.home;
      movement.push(
        [start, { transform: "translateX(0px)", filter: "blur(0px)" }],
        [slide, { transform: "translateX(0px)", filter: "blur(0px)" }, ease],
        [
          slide + t.slide * 0.35,
          {
            transform: `translateX(${distance * 0.65}px)`,
            filter: "blur(1.2px)",
          },
          ease,
        ],
        [
          shown,
          { transform: `translateX(${distance}px)`, filter: "blur(0px)" },
        ],
        [
          home,
          { transform: `translateX(${distance}px)`, filter: "blur(0px)" },
          ease,
        ],
        [flip, { transform: "translateX(0px)", filter: "blur(0px)" }],
        [start + t.half, { transform: "translateX(0px)", filter: "blur(0px)" }],
      );
      text.push(
        [
          start,
          {
            opacity: 0,
            clipPath: "inset(0 100% 0 0)",
            transform: "translate(10px,-50%)",
          },
        ],
        [
          slide + t.slide * 0.2,
          {
            opacity: 0,
            clipPath: "inset(0 100% 0 0)",
            transform: "translate(10px,-50%)",
          },
          ease,
        ],
        [
          shown,
          {
            opacity: 1,
            clipPath: "inset(0 0% 0 0)",
            transform: "translate(0px,-50%)",
          },
        ],
        [
          hide,
          {
            opacity: 1,
            clipPath: "inset(0 0% 0 0)",
            transform: "translate(0px,-50%)",
          },
          ease,
        ],
        [
          home,
          {
            opacity: 0,
            clipPath: "inset(0 0% 0 0)",
            transform: "translate(-8px,-50%)",
          },
        ],
        [
          start + t.half,
          {
            opacity: 0,
            clipPath: "inset(0 0% 0 0)",
            transform: "translate(-8px,-50%)",
          },
        ],
      );
      const sweepStart = shown + Math.min(300, t.text * 0.1),
        sweepEnd = sweepStart + Math.min(1250, t.text * 0.75);
      shine.push(
        [start, { opacity: 0, backgroundPosition: "150% 50%" }],
        [sweepStart, { opacity: 0, backgroundPosition: "150% 50%" }, ease],
        [
          (sweepStart + sweepEnd) / 2,
          {
            opacity: config.sponsor.lightIntensity,
            backgroundPosition: "50% 50%",
          },
          ease,
        ],
        [sweepEnd, { opacity: 0, backgroundPosition: "-80% 50%" }],
        [start + t.half, { opacity: 0, backgroundPosition: "-80% 50%" }],
      );
      line.push(
        [start, { opacity: 0, transform: "scaleX(.1)" }],
        [shown, { opacity: 0, transform: "scaleX(.1)" }, ease],
        [
          shown + Math.min(600, t.text * 0.4),
          {
            opacity: 0.55 * config.sponsor.lightIntensity,
            transform: "scaleX(1)",
          },
        ],
        [
          hide,
          {
            opacity: 0.55 * config.sponsor.lightIntensity,
            transform: "scaleX(1)",
          },
          ease,
        ],
        [home, { opacity: 0, transform: "scaleX(.8)" }],
        [start + t.half, { opacity: 0, transform: "scaleX(.8)" }],
      );
    }
    // Shared boundary poses are identical; only the initial arrival fades from zero.
    track(travel, frames(movement));
    track(word, frames(text));
    track(reflection, frames(shine));
    track(rule, frames(line));
    const flipStart = t.half - t.flip;
    track(
      rotor,
      frames([
        [0, { transform: "rotateY(0deg)" }],
        [flipStart, { transform: "rotateY(0deg)" }, turn],
        [t.half, { transform: "rotateY(180deg)" }],
        [t.half + flipStart, { transform: "rotateY(180deg)" }, turn],
        [t.total, { transform: "rotateY(360deg)" }],
      ]),
    );
    playback();
  }
  function update(next) {
    const phase = animations.length
      ? ((animations[0].currentTime || 0) % timing.total) / timing.total
      : 0;
    config = sponsorConfig(next);
    timing = sponsorTiming(config);
    stage.dataset.edition = config.theme;
    stage.style.width = config.width + "px";
    stage.style.height = config.height + "px";
    stage.style.setProperty("--ds-image", config.sponsor.imageSize + "px");
    stage.style.setProperty("--ds-text", config.sponsor.textSize + "px");
    stage.style.setProperty("--ds-light", config.sponsor.lightIntensity);
    stage.style.setProperty("--ds-opacity", config.opacity);
    fit();
    if (ready) animate(phase);
  }
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  const intersection =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          playback();
        })
      : null;
  intersection?.observe(host);
  document.addEventListener("visibilitychange", playback);
  const motion = () => {
    if (ready) animate();
  };
  reduce.addEventListener("change", motion);
  update(input);
  Promise.all([
    sponsorStyles(),
    ...art.map((i) => i.decode().catch(() => {})),
    document.fonts?.load("800 64px Manrope", "DIGIONE"),
  ]).then(() => {
    if (disposed) return;
    ready = true;
    update(config);
    if (art.every((i) => !i.naturalWidth)) {
      word.style.opacity = "1";
      word.style.clipPath = "none";
    }
    arrival = shell.animate(
      [
        { opacity: 0, transform: "scale(.9)", filter: "blur(3px)" },
        { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
      ],
      {
        duration: reduce.matches ? 1 : 650 / config.speed,
        easing: ease,
        fill: "forwards",
      },
    );
    arrival.onfinish = () => {
      arrived = true;
      playback();
    };
  });
  function dispose() {
    disposed = true;
    animations.forEach((a) => a.cancel());
    arrival?.cancel();
    resize.disconnect();
    intersection?.disconnect();
    reduce.removeEventListener("change", motion);
    document.removeEventListener("visibilitychange", playback);
    host.replaceChildren();
  }
  dispose.update = update;
  return dispose;
}
