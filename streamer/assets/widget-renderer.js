import { esc, money, defaults, apiUrl } from "./shared.js?v=part2-20261209-r1";
import { mountSponsor } from "./sponsor-widget.js?v=part2-20261209-r1";
const mark = () =>
  '<img class="dg-logo " data-digione-logo="wordmark" src="/assets/brands/digione-wordmark-dark.png?v=holiday-20261209" width="1208" height="218" alt="Digione">';
const emblem = () =>
  '<img class="dg-logo " data-digione-logo="mark" src="/assets/brands/digione-mark-dark.png?v=20261206" width="328" height="266" alt="Digione">';
export function mountWidget(host, data, { preview = false } = {}) {
  if (data.type === "sponsor") return mountSponsor(host, data.config);
  const c = { ...defaults, ...data.config },
    reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  host.innerHTML = '<div class="dw-stage"><div class="dw-face"></div></div>';
  const stage = host.firstElementChild,
    face = stage.firstElementChild;
  stage.style.width = c.width + "px";
  stage.style.height = c.height + "px";
  face.className =
    "dw-face dw-" +
    data.type +
    (c.orientation === "vertical" ? " dw-vertical" : "") +
    (c.theme === "light" ? " dw-light" : "");
  face.dataset.logoTheme = c.theme === "light" ? "light" : "dark";
  face.style.setProperty("--dw-font", c.fontSize + "px");
  face.style.setProperty("--dw-radius", c.radius + "px");
  face.style.setProperty("--dw-opacity", c.opacity);
  const siteHost = esc(new URL(data.site || location.origin).hostname);
  function resize() {
    const w = host.clientWidth || c.width,
      h = host.clientHeight || c.height;
    const scale = Math.min(w / c.width, h / c.height);
    stage.style.transform = `translate(-50%,-50%) scale(${scale})`;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let timer,
    index = 0,
    disposed = false,
    animation;
  let textAnimations = [];
  const items =
    data.type === "products" || data.type === "offers"
      ? data.products || []
      : data.texts?.length
        ? data.texts
        : ["Rəqəmsal dünyanın ünvanı"];
  function content() {
    const item = items[index % Math.max(items.length, 1)];
    if (["products", "offers"].includes(data.type)) {
      if (!item) {
        face.style.visibility = preview ? "visible" : "hidden";
        face.innerHTML = preview
          ? '<span class="dw-empty">' +
            (data.type === "offers"
              ? "Hazırda aktiv endirim yoxdur."
              : "Göstəriləcək məhsul yoxdur.") +
            "</span>"
          : "";
        return;
      }
      face.style.visibility = "visible";
      face.innerHTML = `<div class="dw-product-image">${item.image ? `<img src="${esc(item.image)}" alt="">` : emblem()}</div><div class="dw-product-info"><span class="dw-kicker">${data.type === "offers" ? "XÜSUSİ TƏKLİF" : "RƏQƏMSAL KƏŞFLƏR"}</span><strong class="dw-title">${esc(item.name)}</strong><div class="dw-prices">${item.oldPrice > item.price ? `<s>${money(item.oldPrice)}</s>` : ""}<b>${money(item.price)}</b>${item.discount ? `<em>−${item.discount}%</em>` : ""}</div></div><div class="dw-end">${mark()}<span class="dw-site">${siteHost}</span></div>`;
    } else if (data.type === "qr") {
      face.innerHTML = `<div class="dw-brand">${mark()}</div><img class="dw-qr-image" src="${esc(apiUrl("qr"))}" alt="${siteHost} QR kodu"><strong class="dw-qr-title">Skan et və məhsulları kəşf et</strong><span class="dw-site">${siteHost}</span>`;
    } else if (data.type === "logo" || data.type === "badge") {
      face.innerHTML = `<div class="dw-brand">${mark()}</div>${data.type === "badge" && data.partnershipApproved ? '<span class="dw-partner">Rəsmi sponsor</span>' : ""}<span class="dw-site">${siteHost}</span>`;
    } else {
      face.innerHTML = `<div class="dw-brand">${mark()}</div><div class="dw-copy">${data.campaignImage ? `<img class="dw-campaign" src="${esc(data.campaignImage)}" alt="${esc(data.campaignTitle || "")}">` : ""}<span class="dw-kicker">${esc(data.campaignTitle || "RƏQƏMSAL DÜNYANIN ÜNVANI")}</span><strong class="dw-title">${esc(item)}</strong></div><span class="dw-site">${siteHost}</span>`;
    }
  }
  function enter() {
    if (disposed) return;
    textAnimations.forEach((a) => a.cancel());
    textAnimations = [];
    content();
    face.style.opacity = "1";
    if (!reduce && c.animation !== "none") {
      const from =
        c.animation === "slide"
          ? { opacity: 0, transform: "translateX(-36px)" }
          : c.animation === "mask"
            ? { opacity: 0 }
            : { opacity: 0 };
      animation = face.animate([from, { opacity: 1, transform: "none" }], {
        duration: 650 / c.speed,
        easing: "cubic-bezier(.16,1,.3,1)",
      });
    }
    if (!reduce && c.animation === "mask")
      textAnimations = [...face.querySelectorAll(".dw-title")].map((n) =>
        n.animate(
          [
            { transform: "translateY(110%)", opacity: 0 },
            { transform: "translateY(0)", opacity: 1 },
          ],
          { duration: 700 / c.speed, easing: "cubic-bezier(.16,1,.3,1)" },
        ),
      );
    if (c.sound && !preview) {
      const a = new Audio("/assets/audio/notification-chime.mp3");
      a.volume = 0.12;
      a.play().catch(() => {});
    }
    timer = setTimeout(exit, c.duration * 1000);
  }
  function exit() {
    if (disposed) return;
    const done = () => {
      if (disposed) return;
      face.style.opacity = "0";
      index++;
      timer = setTimeout(enter, c.interval * 1000);
    };
    if (!reduce && c.animation !== "none") {
      animation = face.animate(
        [
          { opacity: 1, transform: "none" },
          {
            opacity: 0,
            transform:
              c.animation === "slide" ? "translateX(36px)" : "translateY(-8px)",
          },
        ],
        { duration: 450 / c.speed, easing: "ease-in", fill: "forwards" },
      );
      animation.onfinish = () => {
        animation.cancel();
        done();
      };
    } else done();
  }
  enter();
  return () => {
    disposed = true;
    clearTimeout(timer);
    animation?.cancel();
    textAnimations.forEach((a) => a.cancel());
    observer.disconnect();
    host.replaceChildren();
  };
}
