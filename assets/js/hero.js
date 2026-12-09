(() => {
  "use strict";
  const hero = document.querySelector(".dg-hero");
  const slider = hero?.querySelector("[data-hero-slider]");
  if (!slider) return;

  const config = window.DigioneHeroData || {};
  const data = (Array.isArray(config.banners) ? config.banners : [])
    .filter(
      (banner) => banner.active && banner.id && banner.title && banner.image,
    )
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  if (!data.length) {
    const p = (window.DigioneProducts || []).find(
      (p) => p.active !== false && !p.isSample && p.image,
    );
    if (p)
      data.push({
        id: "live-catalog",
        active: true,
        title: p.familyName || p.name,
        description:
          "Məhsulun variantları, qiyməti və çatdırılma şərtləri ilə tanış ol.",
        tag: "Rəqəmsal seçimlər",
        image: /^[a-z0-9-]+$/.test(p.image)
          ? "/assets/images/products/" + p.image + "-800.webp"
          : p.image,
        href: p.url,
        alt: p.name,
      });
  }
  const interval =
    Number(config.interval) >= 1000 ? Number(config.interval) : 4000;
  const template = document.getElementById("dg-hero-slide-template");
  const container = slider.querySelector("[data-hero-slides]");
  const dotsContainer = slider.querySelector("[data-hero-dots]");
  const controls = slider.querySelector("[data-hero-controls]");
  const progress = slider.querySelector("[data-slider-progress]");
  const play = slider.querySelector("[data-slider-play]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pauses = new Set(motion.matches ? ["manual"] : []);
  const slides = [];
  const dots = [];
  let index = 0;
  let elapsed = 0;
  let frame = 0;
  let previousTime = 0;
  let cleanupTimer;
  let activationFrame;
  let pointer = null;
  let swiped = false;

  function safeHref(href) {
    try {
      const url = new URL(href, location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "./";
    } catch {
      return "./";
    }
  }

  const fragment = document.createDocumentFragment();
  data.forEach((banner, position) => {
    const slide = template.content.firstElementChild.cloneNode(true);
    slide.dataset.bannerId = banner.id;
    slide.setAttribute("aria-label", `${position + 1} / ${data.length}`);
    const img = slide.querySelector("img");
    // Explicit URLs can be supplied by an admin API; local examples use a stem.
    const local = /^[a-z0-9-]+$/.test(banner.image);
    img.src = local
      ? `assets/images/hero/${banner.image}-960.webp`
      : safeHref(banner.image);
    if (local)
      img.srcset = [640, 960, 1664]
        .map(
          (width) =>
            `assets/images/hero/${banner.image}-${width}.webp ${width}w`,
        )
        .join(", ");
    else if (banner.srcset) img.srcset = banner.srcset;
    if (banner.mobileImage) {
      const picture = document.createElement("picture"),
        source = document.createElement("source");
      source.media = "(max-width: 640px)";
      source.srcset = safeHref(banner.mobileImage);
      img.before(picture);
      picture.append(source, img);
    }
    img.sizes = "(max-width: 900px) 100vw, (max-width: 1199px) 75vw, 60vw";
    if (local && document.querySelector('meta[name="digione-avif"]')) {
      let picture =
        img.parentElement.tagName === "PICTURE"
          ? img.parentElement
          : document.createElement("picture");
      if (!picture.parentElement) {
        img.before(picture);
        picture.append(img);
      }
      const source = document.createElement("source");
      source.type = "image/avif";
      source.media = banner.mobileImage ? "(min-width:641px)" : "all";
      source.srcset = img.srcset.replaceAll(".webp", ".avif");
      source.sizes = img.sizes;
      img.before(source);
    }
    img.alt = banner.alt || "";
    if (position === 0) {
      img.loading = "eager";
      img.fetchPriority = "high";
      slide.hidden = false;
      slide.inert = false;
      slide.classList.add("is-active");
    }
    img.addEventListener("error", () => slide.classList.add("has-image-error"));
    slide.querySelector(".dg-slide__tag").textContent =
      (banner.isSample ? "DEMO · " : "") + (banner.tag || "");
    slide.querySelector("h1").textContent = banner.title;
    slide.querySelector("p").textContent = banner.description || "";
    slide.querySelector("a").href = safeHref(banner.href || "./");
    slide.querySelector("a").textContent = banner.buttonText || "İndi kəşf et";
    if (banner.discountPercent > 0 || banner.endsAt) {
      const detail = document.createElement("p");
      detail.className = "dg-slide__campaign";
      detail.textContent =
        (banner.discountPercent > 0
          ? "−" + banner.discountPercent + "% endirim · "
          : "") +
        (banner.endsAt
          ? new Date(banner.endsAt).toLocaleDateString("az-AZ", {
              timeZone: "Asia/Baku",
            }) + " tarixinədək"
          : "");
      slide.querySelector("a").before(detail);
    }
    fragment.append(slide);
    slides.push(slide);

    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dg-slider__dot";
    dot.setAttribute(
      "aria-label",
      `${position + 1}-ci reklam: ${banner.title}`,
    );
    dot.setAttribute("aria-current", position === 0 ? "true" : "false");
    dot.addEventListener("click", () => show(position, true));
    dotsContainer.append(dot);
    dots.push(dot);
  });
  container.replaceChildren(fragment);
  controls.hidden = data.length === 0;
  if (!data.length) {
    const empty = document.createElement("p");
    empty.className = "dg-slider__empty";
    empty.textContent = "Yeni kampaniyalar tezliklə.";
    container.append(empty);
    slider.querySelector(".dg-slider__sample").hidden = true;
  }
  if (data.length < 2) {
    controls.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
    });
    slider.querySelector(".dg-slider__progress").hidden = true;
  }

  function primeNext() {
    if (slides.length > 1)
      slides[(index + 1) % slides.length].querySelector("img").loading =
        "eager";
  }

  function paintProgress() {
    progress.style.transform = `scaleX(${Math.min(elapsed / interval, 1)})`;
  }

  function show(target, manual = false, direction) {
    if (slides.length < 2) return;
    const next = (target + slides.length) % slides.length;
    elapsed = 0;
    previousTime = performance.now();
    paintProgress();
    if (next === index) return;
    clearTimeout(cleanupTimer);
    cancelAnimationFrame(activationFrame);
    slides.forEach((slide, position) => {
      if (position !== index) {
        slide.hidden = true;
        slide.inert = true;
        slide.classList.remove("is-active", "is-leaving");
      }
    });
    const previous = slides[index];
    const incoming = slides[next];
    slider.dataset.direction = direction || (next > index ? "forward" : "back");
    incoming.querySelector("img").loading = "eager";
    incoming.hidden = false;
    incoming.inert = false;
    incoming.getBoundingClientRect();
    previous.inert = true;
    index = next;
    dots.forEach((dot, position) =>
      dot.setAttribute("aria-current", String(position === index)),
    );
    activationFrame = requestAnimationFrame(() => {
      previous.classList.remove("is-active");
      previous.classList.add("is-leaving");
      incoming.classList.add("is-active");
      cleanupTimer = setTimeout(
        () => {
          slides.forEach((slide, position) => {
            if (position !== index) {
              slide.hidden = true;
              slide.classList.remove("is-active", "is-leaving");
            }
          });
        },
        motion.matches ? 0 : 280,
      );
    });
    if (manual)
      slider.querySelector("[data-slider-announcement]").textContent =
        `${index + 1} / ${data.length}: ${data[index].title}`;
    primeNext();
  }

  function tick(time) {
    frame = 0;
    if (pauses.size || slides.length < 2) return;
    elapsed += Math.max(0, time - previousTime);
    previousTime = time;
    if (elapsed >= interval) show(index + 1, false, "forward");
    paintProgress();
    frame = requestAnimationFrame(tick);
  }

  function syncTimer() {
    cancelAnimationFrame(frame);
    frame = 0;
    const manualPaused = pauses.has("manual");
    play.setAttribute("aria-pressed", String(manualPaused));
    play.setAttribute(
      "aria-label",
      manualPaused ? "Avtomatik keçidi başlat" : "Avtomatik keçidi dayandır",
    );
    play
      .querySelector("use")
      .setAttribute(
        "href",
        `assets/icons/lucide.svg#${manualPaused ? "play" : "pause"}`,
      );
    slider.dataset.paused = String(pauses.size > 0);
    if (!pauses.size && slides.length > 1) {
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function pause(reason, active) {
    if (active) pauses.add(reason);
    else pauses.delete(reason);
    syncTimer();
  }
  slider
    .querySelector("[data-slider-prev]")
    .addEventListener("click", () => show(index - 1, true, "back"));
  slider
    .querySelector("[data-slider-next]")
    .addEventListener("click", () => show(index + 1, true, "forward"));
  play.addEventListener("click", () => pause("manual", !pauses.has("manual")));
  slider.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") pause("hover", true);
  });
  slider.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") pause("hover", false);
  });
  slider.addEventListener("focusin", (event) =>
    pause("focus", !event.target.closest("[data-slider-play]")),
  );
  slider.addEventListener("focusout", (event) => {
    if (!slider.contains(event.relatedTarget)) pause("focus", false);
  });
  slider.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(
        index + (event.key === "ArrowLeft" ? -1 : 1),
        true,
        event.key === "ArrowLeft" ? "back" : "forward",
      );
    }
  });
  document.addEventListener("visibilitychange", () =>
    pause("hidden", document.hidden),
  );
  motion.addEventListener("change", (event) => pause("manual", event.matches));
  pause("hidden", document.hidden);
  const visibilityObserver = new IntersectionObserver(
    ([entry]) => pause("offscreen", !entry.isIntersecting),
    { threshold: 0.1 },
  );
  visibilityObserver.observe(slider);

  slider.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || event.target.closest("button")) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    swiped = false;
    pause("touch", true);
  });
  slider.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (
      Math.abs(event.clientX - pointer.x) > 12 &&
      Math.abs(event.clientX - pointer.x) > Math.abs(event.clientY - pointer.y)
    )
      swiped = true;
  });
  function endSwipe(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (
      event.type !== "pointercancel" &&
      Math.abs(dx) >= 45 &&
      Math.abs(dx) > Math.abs(dy) * 1.2
    ) {
      swiped = true;
      show(index + (dx < 0 ? 1 : -1), true, dx < 0 ? "forward" : "back");
    }
    pointer = null;
    pause("touch", false);
    setTimeout(() => {
      swiped = false;
    }, 0);
  }
  document.addEventListener("pointerup", endSwipe);
  document.addEventListener("pointercancel", endSwipe);
  slider.addEventListener(
    "click",
    (event) => {
      if (swiped) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
  primeNext();
  syncTimer();

  const featured = hero.querySelector(".dg-bestseller");
  const candidates = (window.DigioneProducts || [])
    .slice()
    .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
  const best = candidates[0];
  if (featured) {
    if (!best) featured.hidden = true;
    else {
      featured.querySelector("h2").lastChild.textContent =
        best.salesCount > 0 ? "Ən çox satılan məhsul" : "Seçilmiş məhsul";
      featured.querySelector("h3").textContent = best.name;
      featured.querySelector(".dg-bestseller__category").textContent =
        (window.DigioneCategories || []).find((c) => c.id === best.categoryId)
          ?.name || "Rəqəmsal məhsul";
      featured.querySelector(".dg-bestseller__details p").textContent =
        best.salesCount > 0
          ? best.salesCount + " təsdiqlənmiş satış"
          : "Məhsul məlumatları və alış şərtləri ilə tanış ol.";
      featured.querySelectorAll("a").forEach((a) => {
        a.href =
          best.url || "/product/" + encodeURIComponent(best.slug || best.id);
        a.setAttribute("aria-label", best.name + " məhsuluna bax");
      });
      const img = featured.querySelector("img");
      img.src = /^[a-z0-9-]+$/.test(best.image || "")
        ? "/assets/images/products/" + best.image + "-400.webp"
        : best.image;
      img.alt = best.name;
      const sample = featured.querySelector(".dg-bestseller__sample");
      if (sample) sample.hidden = !best.isSample;
      const packageLabel = featured.querySelector(".dg-bestseller__art span");
      if (packageLabel) packageLabel.hidden = true;
    }
  }
  const sampleNotice = slider.querySelector(".dg-slider__sample");
  if (sampleNotice) sampleNotice.hidden = !data.some((b) => b.isSample);
  const dialog = hero.querySelector("[data-hero-dialog]");
  hero.querySelectorAll("[data-hero-info]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.heroInfo === "bonus") {
        location.assign("/bonuses");
        return;
      }
      const info = config.info?.[button.dataset.heroInfo];
      if (!info) return;
      dialog.querySelector("h2").textContent = info.title;
      dialog.querySelector("p").textContent = info.description;
      pause("dialog", true);
      dialog.showModal();
    });
  });
  dialog
    .querySelectorAll("[data-hero-dialog-close]")
    .forEach((button) =>
      button.addEventListener("click", () => dialog.close()),
    );
  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    if (
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => pause("dialog", false));
})();
