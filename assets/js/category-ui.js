(() => {
  "use strict";
  const placeholder = "/assets/images/category-placeholder.svg";
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=ux-20261209#${name}"></use></svg>`;
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  function imageUrl(category, parent) {
    const value =
      category.image || category.logo || parent?.image || parent?.logo;
    if (!value) return placeholder;
    try {
      const url = new URL(value, location.origin);
      return ["https:", "http:"].includes(url.protocol)
        ? url.href
        : placeholder;
    } catch {
      return placeholder;
    }
  }
  function imageMarkup(category, { parent, size = 40 } = {}) {
    return `<img class="dg-category-thumb" src="${esc(imageUrl(category, parent))}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" data-category-artwork>`;
  }
  function createCard(category, { count = 0, parent } = {}) {
    const link = document.createElement("a");
    link.className = "dg-category-tile";
    link.href = category.url;
    link.draggable = false;
    link.dataset.categoryId = category.id;
    link.dataset.categoryNavigate = "";
    if (/^#[0-9a-f]{6}$/i.test(category.accent || ""))
      link.style.setProperty("--category-accent", category.accent);
    link.innerHTML =
      imageMarkup(category, { parent, size: 400 }) +
      `<strong>${esc(category.name)}</strong><small>${Number(count) || 0} məhsul</small><span class="dg-category-tile__arrow" aria-hidden="true">${icon("arrow-right")}</span>`;
    const image = link.querySelector("img");
    image.className = "dg-category-tile__image";
    image.height = 500;
    image.draggable = false;
    image.style.objectPosition = category.imagePosition || "center";
    return link;
  }
  document.addEventListener(
    "error",
    (event) => {
      const image = event.target;
      if (
        image instanceof HTMLImageElement &&
        image.hasAttribute("data-category-artwork") &&
        !image.dataset.fallback
      ) {
        image.dataset.fallback = "true";
        image.src = placeholder;
      }
    },
    true,
  );
  window.DigioneCategoryUI = Object.freeze({
    placeholder,
    icon,
    imageUrl,
    imageMarkup,
    createCard,
  });
})();
