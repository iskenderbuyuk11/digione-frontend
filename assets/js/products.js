(() => {
  "use strict";
  const section = document.querySelector("[data-discount-section]");
  if (!section) return;
  const storageKey = "digione-shop-v1";
  // Keep ₼ and comma decimals even in browsers without Azerbaijani locale data.
  const money = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  });
  const catalogue = new Map();
  const raw = Array.isArray(window.DigioneProducts)
    ? window.DigioneProducts
    : [];
  raw
    .filter((p) => p.active)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    .forEach((p) => {
      const oldCents = Math.round(Number(p.oldPrice ?? p.price) * 100);
      const cents = Math.round(Number(p.price) * 100);
      if (
        !p.id ||
        !p.name ||
        !Number.isSafeInteger(cents) ||
        !Number.isSafeInteger(oldCents) ||
        cents <= 0 ||
        oldCents < cents ||
        catalogue.has(p.id)
      )
        return;
      catalogue.set(p.id, {
        ...p,
        cents,
        oldCents,
        savedCents: oldCents - cents,
        discount: Math.round(((oldCents - cents) / oldCents) * 100),
        bonus: Number.isSafeInteger(p.bonus) && p.bonus >= 0 ? p.bonus : 0,
        rating: Number.isFinite(p.rating)
          ? Math.min(5, Math.max(0, p.rating))
          : 0,
        reviewCount:
          Number.isSafeInteger(p.reviewCount) && p.reviewCount >= 0
            ? p.reviewCount
            : 0,
      });
    });
  for (const product of [...catalogue.values()]) {
    for (const variant of product.variants || []) {
      const id = product.id + "::" + encodeURIComponent(variant.sku),
        cents = Math.round(variant.price * 100),
        oldCents = Math.round((variant.oldPrice || variant.price) * 100);
      catalogue.set(id, {
        ...product,
        ...variant,
        id,
        productId: product.id,
        variantSku: variant.sku,
        variantName: variant.name,
        url:
          (
            product.url ||
            "/product/" + encodeURIComponent(product.slug || product.id)
          ).split("?")[0] +
          "?variant=" +
          encodeURIComponent(variant.sku),
        name: product.name + " · " + variant.name,
        cents,
        oldCents,
        savedCents: oldCents - cents,
        discount:
          oldCents > cents
            ? Math.round(((oldCents - cents) / oldCents) * 100)
            : 0,
        isVariant: true,
        variants: [],
      });
    }
  }
  const products = [...catalogue.values()].filter((p) => !p.isVariant);
  const discounted = products.filter((p) => p.discount > 0);
  const popular = products
    .filter((p) => p.popular)
    .sort((a, b) => b.salesCount - a.salesCount);
  const categoryParams = new URLSearchParams(location.search);
  const categories = (window.DigioneCategories || []).filter(
    (category) => category.active !== false,
  );
  let categoryId =
    categoryParams.get("category") ||
    document.body.dataset.categoryId ||
    categories.find((c) => c.url === location.pathname)?.id;
  // Keep links from the previous tab navigation working.
  const legacySub = categories.find(
    (category) =>
      category.id === categoryParams.get("sub") &&
      category.parentId === categoryId,
  );
  if (legacySub) categoryId = legacySub.id;
  const categoryPage = categories.find(
    (category) => category.id === categoryId,
  );
  const childCategories = categories
    .filter((category) => category.parentId === categoryId)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const homeDeals = window.DigioneSite?.home?.find((b) => b.kind === "deals");
  const homeDealsCandidates = homeDeals?.productIds?.length
    ? homeDeals.productIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p) => p && p.discount > 0 && p.showOnHome !== false)
    : discounted.filter((p) => p.showOnHome);
  const shown =
    section.dataset.view === "category"
      ? categoryPage
        ? products.filter((product) =>
            childCategories.length
              ? product.categoryId === categoryId
              : (product.categoryPath || [product.categoryId]).includes(
                  categoryId,
                ),
          )
        : []
      : section.dataset.view === "popular"
        ? popular
        : section.dataset.view === "all"
          ? discounted
          : homeDealsCandidates.slice(
              0,
              Math.min(60, Math.max(1, Number(homeDeals?.count) || 4)),
            );
  if (section.dataset.view === "category") {
    section.querySelector("#dg-deals-title").textContent =
      categoryPage?.name || "Kateqoriya tapılmadı";
    section.querySelector(".dg-deals__heading p").textContent = categoryPage
      ? childCategories.length
        ? "Məhsullara baxmaq üçün alt kateqoriyanı seç."
        : `${shown.length} məhsul`
      : "Zəhmət olmasa, başqa kateqoriya seçin.";
    document.title = `${categoryPage?.name || "Kateqoriya"} | Digione.az`;
  }
  const grid = section.querySelector("[data-product-grid]");
  if (section.dataset.view === "category" && categoryPage) {
    const parent = categories.find(
      (category) => category.id === categoryPage.parentId,
    );
    if (parent) {
      const back = document.createElement("a");
      back.className = "dg-category-back";
      back.href = `/kateqoriya.html?category=${encodeURIComponent(parent.id)}`;
      back.textContent = `${parent.name} kateqoriyasına qayıt`;
      section.querySelector(".dg-deals__heading").before(back);
    }
    if (childCategories.length) {
      const nav = document.createElement("nav");
      nav.className = "dg-subcategories";
      nav.setAttribute("aria-label", `${categoryPage.name} alt kateqoriyaları`);
      const list = document.createElement("ul");
      list.className = "dg-category-list dg-subcategory-list";
      for (const category of childCategories) {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "dg-category-tile";
        link.href = `/kateqoriya.html?category=${encodeURIComponent(category.id)}`;
        if (
          /^#[0-9a-f]{6}$/i.test(category.accent || categoryPage.accent || "")
        )
          link.style.setProperty(
            "--category-accent",
            category.accent || categoryPage.accent,
          );
        const img = document.createElement("img");
        img.className = "dg-category-tile__image";
        const fallback = "/assets/brands/digione-mark-light.png?v=20261206";
        let imageUrl;
        try {
          imageUrl = new URL(
            category.image ||
              category.logo ||
              categoryPage.image ||
              categoryPage.logo ||
              fallback,
            location.href,
          );
        } catch {}
        img.src =
          imageUrl && ["http:", "https:"].includes(imageUrl.protocol)
            ? imageUrl.href
            : fallback;
        img.alt = "";
        img.width = img.height = 72;
        img.loading = "lazy";
        img.addEventListener(
          "error",
          () => {
            img.src = fallback;
          },
          { once: true },
        );
        const name = document.createElement("strong");
        name.textContent = category.name;
        const count = document.createElement("small");
        count.textContent = `${products.filter((product) => (product.categoryPath || [product.categoryId]).includes(category.id)).length} məhsul`;
        link.append(img, name, count);
        li.append(link);
        list.append(li);
      }
      nav.append(list);
      grid.before(nav);
    }
  }
  const quick = section.querySelector("[data-product-dialog]");
  const cart = section.querySelector("[data-local-cart]");
  const toast = section.querySelector("[data-shop-toast]");
  let toastTimer;
  let toastExitTimer;
  let lastCartOpener;
  let lastCount = -1;
  const addFeedbackTimers = new WeakMap();
  let state = readState();
  let favoriteOwner = null,
    guestFavorites = [...state.favorites],
    favoritesGeneration = 0,
    favoritesReady;

  function icon(name) {
    return `<svg class="dg-icon" aria-hidden="true"><use href="assets/icons/lucide.svg#${name}"></use></svg>`;
  }
  function element(markup) {
    const template = document.createElement("template");
    template.innerHTML = markup;
    return template.content.firstElementChild;
  }
  function text(parent, selector, value) {
    parent.querySelector(selector).textContent = value;
  }
  function format(cents) {
    return `${money.format(cents / 100).replace(".", ",")} ₼`;
  }
  function ratingText(value) {
    return value.toFixed(1).replace(".", ",");
  }
  function normalize(value) {
    const normalized = { cart: {}, favorites: [] };
    if (!value || typeof value !== "object") return normalized;
    if (value.cart && typeof value.cart === "object") {
      Object.entries(value.cart).forEach(([id, quantity]) => {
        if (catalogue.has(id) && Number.isSafeInteger(quantity) && quantity > 0)
          normalized.cart[id] = Math.min(quantity, 99);
      });
    }
    if (Array.isArray(value.favorites))
      normalized.favorites = [
        ...new Set(value.favorites.filter((id) => catalogue.has(id))),
      ];
    return normalized;
  }
  function readState() {
    try {
      return normalize(JSON.parse(localStorage.getItem(storageKey)));
    } catch {
      return normalize(null);
    }
  }
  function persist() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          ...state,
          favorites: favoriteOwner ? guestFavorites : state.favorites,
        }),
      );
    } catch {
      /* In-memory cart and favorites still work when storage is unavailable. */
    }
  }
  function image(img, product, sizes) {
    const stem = /^[a-z0-9-]+$/.test(product.image || "")
      ? product.image
      : null;
    if (stem) {
      img.src = `assets/images/products/${stem}-800.webp`;
      img.srcset = [400, 800, 1200]
        .map(
          (width) => `assets/images/products/${stem}-${width}.webp ${width}w`,
        )
        .join(", ");
      img.sizes = sizes;
    } else {
      try {
        const url = new URL(product.image, location.href);
        if (["http:", "https:"].includes(url.protocol)) img.src = url.href;
      } catch {
        /* Text remains usable without artwork. */
      }
    }
    img.alt = product.imageAlt || product.name;
    if (
      document.querySelector('meta[name="digione-avif"]') &&
      /^[a-z0-9-]+$/.test(product.image || "")
    ) {
      const picture = document.createElement("picture"),
        source = document.createElement("source");
      source.type = "image/avif";
      source.srcset = img.srcset.replaceAll(".webp", ".avif");
      source.sizes = sizes;
      picture.style.cssText = "display:block;width:100%;height:100%";
      img.before(picture);
      picture.append(source, img);
    }
    img.addEventListener("error", () => {
      img.style.visibility = "hidden";
    });
  }
  function rating(product) {
    const row = `<span class="dg-rating__row">${icon("star").repeat(5)}</span>`;
    const node = element(
      `<div class="dg-rating" role="img"><span class="dg-rating__stars" aria-hidden="true">${row}<span class="dg-rating__fill">${row}</span></span><span class="dg-rating__text" aria-hidden="true"></span></div>`,
    );
    node.setAttribute(
      "aria-label",
      `5 üzərindən ${ratingText(product.rating)}, ${product.reviewCount} nümunə rəy`,
    );
    node.querySelector(".dg-rating__fill").style.width =
      `${(product.rating / 5) * 100}%`;
    text(
      node,
      ".dg-rating__text",
      `${ratingText(product.rating)} (${product.reviewCount} rəy)`,
    );
    return node;
  }
  function pricing(product) {
    const node = element(
      '<div class="dg-product__pricing"><div class="dg-product__prices"><strong class="dg-product__price"></strong><s class="dg-product__old"></s></div><span class="dg-product__saving"></span></div>',
    );
    text(node, ".dg-product__price", format(product.cents));
    text(node, ".dg-product__old", format(product.oldCents));
    text(node, ".dg-product__saving", `${format(product.savedCents)} qənaət`);
    node.querySelector(".dg-product__old").hidden = product.discount === 0;
    node.querySelector(".dg-product__saving").hidden = product.discount === 0;
    return node;
  }
  function bonus(product) {
    const node = element(
      `<p class="dg-product__bonus">${icon("gift")}<span></span></p>`,
    );
    text(node, "span", `Alışdan +${product.bonus} bonus xal`);
    node.hidden = !(product.bonus > 0);
    return node;
  }
  function addButton(product) {
    const node = element(
      `<button type="button" class="dg-product__add" data-shop-action="add">${icon("shopping-cart")}<span>Səbətə əlavə et</span></button>`,
    );
    node.dataset.productId = product.id;
    node.setAttribute("aria-label", `Səbətə əlavə et: ${product.name}`);
    return node;
  }
  function buyButton(product) {
    const node = element(
      `<button type="button" class="dg-buy-now" data-shop-action="buy">${icon("zap")}</button>`,
    );
    node.dataset.productId = product.id;
    node.setAttribute("aria-label", `Sürətli al: ${product.name}`);
    node.title = "Sürətli al";
    return node;
  }
  function mountPurchaseActions(cartButton, product) {
    const actions = document.createElement("div");
    actions.className = "dg-purchase-actions";
    cartButton.before(actions);
    actions.append(buyButton(product), cartButton);
    if (product.inStock === false) {
      actions.querySelectorAll("button").forEach((b) => {
        b.disabled = true;
        b.title = "Stokda yoxdur";
      });
    }
  }
  function configureProductCard(card, product) {
    card.classList.toggle("dg-stock-empty", product.inStock === false);
    if(product.inStock===false){const stamp=document.createElement('span');stamp.className='dg-stock-stamp';stamp.textContent='STOKDA YOXDUR';card.querySelector('.dg-mini-product__media,.dg-product__media')?.append(stamp);}
    const productHref =
      product.url ||
      "/product/" + encodeURIComponent(product.slug || product.id);
    card.querySelector("[data-product-link]").href = productHref;
    const mediaLink = document.createElement("a");
    mediaLink.href = productHref;
    mediaLink.setAttribute("aria-label", product.name);
    const productImage = card.querySelector("img");
    productImage.before(mediaLink);
    mediaLink.append(productImage);
    mediaLink.style.cssText = "display:block;width:100%;height:100%";
    const facts = document.createElement("p");
    facts.className = "dg-stock-region";
    facts.dataset.stock = String(product.inStock !== false);
    facts.textContent = product.isSample
      ? "Demo məhsul · Satışda deyil"
      : (product.inStock === false ? "Stokda yoxdur" : "Stokda var") +
        (product.region ? " · " + product.region : "") +
        " · " +
        Number(product.salesCount || 0) +
        " satış";
    card.querySelector("h3").after(facts);
    if (product.discount > 0) {
      card.classList.add("dg-product--sale");
      if (!card.querySelector(".dg-product__badge")) {
        const badge = document.createElement("span");
        badge.className = "dg-product__badge";
        badge.textContent = "−" + product.discount + "%";
        card
          .querySelector(".dg-mini-product__media,.dg-product__media")
          ?.append(badge);
      }
    }
  }
  function createCard(product, options = {}) {
    const card = element(
      `<article class="dg-product dg-product--compact"><div class="dg-product__media"><img class="dg-product__image" width="800" height="500" loading="lazy" decoding="async"><span class="dg-product__badge"></span><button type="button" class="dg-favorite" data-shop-action="favorite" aria-pressed="false">${icon("heart")}</button><button type="button" class="dg-product__quick" data-shop-action="quick">${icon("eye")}Sürətli baxış</button></div><div class="dg-product__body"><div class="dg-product__meta"><p class="dg-product__category"></p><span class="dg-product__popular" hidden>Populyar</span></div><h3><a class="dg-product__title" data-product-link></a></h3><div class="dg-product__footer"><div class="dg-product__compact-price"><strong class="dg-product__price"></strong><span class="dg-product__old-slot"><s class="dg-product__old"></s></span></div><button type="button" class="dg-product__cart" data-shop-action="add">${icon("shopping-cart")}</button></div><div data-compact-bonus></div></div></article>`,
    );
    card.dataset.productId = product.id;
    configureProductCard(card, product);
    card.querySelectorAll("[data-shop-action]").forEach((button) => {
      button.dataset.productId = product.id;
    });
    image(
      card.querySelector("img"),
      product,
      "(max-width: 359px) 100vw, (max-width: 1099px) 50vw, 25vw",
    );
    text(card, ".dg-product__badge", `−${product.discount}%`);
    card.querySelector(".dg-product__badge").hidden = product.discount === 0;
    text(card, ".dg-product__category", product.category || "Rəqəmsal məhsul");
    text(card, ".dg-product__title", product.name);
    text(card, ".dg-product__price", format(product.cents));
    text(card, ".dg-product__old", format(product.oldCents));
    card.querySelector(".dg-product__old").hidden = product.discount === 0;
    card.querySelector(".dg-product__popular").hidden = !options.popular;
    card
      .querySelector(".dg-product__cart")
      .setAttribute("aria-label", `Səbətə əlavə et: ${product.name}`);
    card
      .querySelector(".dg-product__quick")
      .setAttribute("aria-label", `Sürətli baxış: ${product.name}`);
    const bonusNode = bonus(product);
    text(bonusNode, "span", `${product.bonus} bonus xal`);
    mountPurchaseActions(card.querySelector(".dg-product__cart"), product);
    card.querySelector("[data-compact-bonus]").replaceWith(bonusNode);
    const favorite = card.querySelector('[data-shop-action="favorite"]');
    const saved = state.favorites.includes(product.id);
    favorite.setAttribute("aria-pressed", String(saved));
    favorite.setAttribute(
      "aria-label",
      `${saved ? "Favoritlərdən çıxar" : "Favoritlərə əlavə et"}: ${product.name}`,
    );
    if (options.animate) {
      card.classList.add("is-entering");
      setTimeout(() => card.classList.remove("is-entering"), 300);
    }
    return card;
  }
  function renderGrid(target, list, options = {}) {
    const fragment = document.createDocumentFragment();
    const factory =
      options.variant === "minimal" ? createMinimalCard : createCard;
    list.forEach((product) => fragment.append(factory(product, options)));
    if (!options.append) target.replaceChildren(fragment);
    else target.append(fragment);
  }
  function createMinimalCard(product, options = {}) {
    const card = element(
      `<article class="dg-mini-product"><div class="dg-mini-product__media"><img class="dg-mini-product__image" width="800" height="500" loading="lazy" decoding="async"><button type="button" class="dg-favorite" data-shop-action="favorite" aria-pressed="false">${icon("heart")}</button></div><div class="dg-mini-product__body"><h3><a class="dg-mini-product__name" data-product-link></a></h3><p class="dg-mini-product__sales"></p><div class="dg-mini-product__footer"><div class="dg-mini-product__prices"><strong class="dg-mini-product__price"></strong><s class="dg-mini-product__old" hidden></s></div><button type="button" class="dg-mini-product__cart" data-shop-action="add">${icon("shopping-cart")}</button></div></div></article>`,
    );
    card.dataset.productId = product.id;
    configureProductCard(card, product);
    card.querySelectorAll("[data-shop-action]").forEach((button) => {
      button.dataset.productId = product.id;
    });
    image(
      card.querySelector("img"),
      product,
      "(max-width: 767px) 50vw, (max-width: 1099px) 33vw, (max-width: 1399px) 25vw, 17vw",
    );
    text(card, ".dg-mini-product__name", product.name);
    const sales =
      Number.isSafeInteger(product.salesCount) && product.salesCount >= 0
        ? product.salesCount
        : 0;
    text(
      card,
      ".dg-mini-product__sales",
      `${sales.toLocaleString("en-US").replace(/,/g, " ")} satış`,
    );
    text(card, ".dg-mini-product__price", format(product.cents));
    mountPurchaseActions(card.querySelector(".dg-mini-product__cart"), product);
    if (product.discount > 0) {
      const old = card.querySelector(".dg-mini-product__old");
      old.hidden = false;
      old.textContent = format(product.oldCents);
    }
    card
      .querySelector(".dg-mini-product__cart")
      .setAttribute("aria-label", `Səbətə əlavə et: ${product.name}`);
    const favorite = card.querySelector('[data-shop-action="favorite"]');
    const saved = state.favorites.includes(product.id);
    favorite.setAttribute("aria-pressed", String(saved));
    favorite.setAttribute(
      "aria-label",
      `${saved ? "Favoritlərdən çıxar" : "Favoritlərə əlavə et"}: ${product.name}`,
    );
    if (options.animate) {
      card.classList.add("is-entering");
      setTimeout(() => card.classList.remove("is-entering"), 300);
    }
    return card;
  }
  function confirmMinimalAdd(button, product) {
    if (!button.classList.contains("dg-mini-product__cart")) return;
    clearTimeout(addFeedbackTimers.get(button));
    button
      .querySelector("use")
      .setAttribute("href", "assets/icons/lucide.svg#circle-check");
    button.classList.add("is-added");
    button.setAttribute("aria-label", `Səbətə əlavə edildi: ${product.name}`);
    addFeedbackTimers.set(
      button,
      setTimeout(() => {
        button
          .querySelector("use")
          .setAttribute("href", "assets/icons/lucide.svg#shopping-cart");
        button.classList.remove("is-added");
        button.setAttribute("aria-label", `Səbətə əlavə et: ${product.name}`);
        addFeedbackTimers.delete(button);
      }, 1200),
    );
  }
  renderGrid(grid, shown, {
    popular: section.dataset.view === "popular",
    variant: ["popular", "category"].includes(section.dataset.view)
      ? "minimal"
      : "detailed",
  });
  if (
    !shown.length &&
    !(
      section.dataset.view === "category" &&
      categoryPage &&
      childCategories.length
    )
  ) {
    const empty = element('<p class="dg-deals__empty"></p>');
    empty.textContent =
      section.dataset.view === "category"
        ? "Bu kateqoriyada hazırda məhsul yoxdur."
        : "Hazırda endirimli məhsul yoxdur.";
    grid.append(empty);
  }

  function sync() {
    document
      .querySelectorAll('[data-shop-action="favorite"]')
      .forEach((button) => {
        const product = catalogue.get(button.dataset.productId);
        if (!product) return;
        const saved = state.favorites.includes(product.id);
        button.setAttribute("aria-pressed", String(saved));
        button.setAttribute(
          "aria-label",
          `${saved ? "Favoritlərdən çıxar" : "Favoritlərə əlavə et"}: ${product.name}`,
        );
      });
    const count = Object.values(state.cart).reduce(
      (total, quantity) => total + quantity,
      0,
    );
    if (count !== lastCount) {
      lastCount = count;
      document.dispatchEvent(
        new CustomEvent("digione:cart-update", { detail: { count } }),
      );
    }
    if (cart.open && !window.DigioneCart) renderCart();
    document.dispatchEvent(new Event("digione:shop-update"));
  }
  function showQuick(product) {
    const content = element(
      '<div class="dg-quick"><img class="dg-quick__image" width="800" height="500" decoding="async"><div class="dg-quick__details"><p class="dg-product__category"></p><h2 id="dg-quick-title"></h2><div data-quick-rating></div><p class="dg-quick__description"></p></div></div>',
    );
    image(
      content.querySelector("img"),
      product,
      "(max-width: 600px) 90vw, 380px",
    );
    text(content, ".dg-product__category", product.category);
    text(content, "h2", product.name);
    text(content, ".dg-quick__description", product.description || "");
    if (product.reviewCount > 0)
      content.querySelector("[data-quick-rating]").replaceWith(rating(product));
    else content.querySelector("[data-quick-rating]").remove();
    const details = content.querySelector(".dg-quick__details");
    details.append(pricing(product), bonus(product), addButton(product));
    mountPurchaseActions(details.querySelector(".dg-product__add"), product);
    const note = element('<p class="dg-quick__note"></p>');
    note.textContent = product.isSample
      ? "Bu məhsul sınaq kataloquna aiddir."
      : "Region, variant və çatdırılma şərtlərinə məhsul səhifəsində bax.";
    const link = document.createElement("a");
    link.className = "dg-secondary";
    link.href =
      product.url ||
      "/product/" + encodeURIComponent(product.slug || product.id);
    link.textContent = "Məhsul səhifəsinə bax →";
    details.append(link, note);
    quick.querySelector("[data-quick-content]").replaceChildren(content);
    if (!quick.open) quick.showModal();
  }
  function hideToast() {
    clearTimeout(toastTimer);
    clearTimeout(toastExitTimer);
    toast.classList.remove("is-visible");
    toastExitTimer = setTimeout(() => {
      toast.hidden = true;
    }, 300);
  }
  function scheduleToast(delay = 4500) {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, delay);
  }
  function showToast(message, options = {}) {
    if (window.DigioneNotify)
      return window.DigioneNotify.show({ message, ...options });
    clearTimeout(toastExitTimer);
    toast.hidden = false;
    text(toast, "[data-toast-message]", message);
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    scheduleToast();
  }
  toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
  toast.addEventListener("pointerleave", () => scheduleToast(2500));
  toast.addEventListener("focusin", () => clearTimeout(toastTimer));
  toast.addEventListener("focusout", () => scheduleToast(2500));

  function renderCart(focusAction, focusId) {
    if (window.DigioneCart) {
      window.DigioneCart.mount(cart, { mode: "modal" });
      return;
    }
    const list = cart.querySelector("[data-cart-list]");
    list.replaceChildren();
    let total = 0;
    Object.entries(state.cart).forEach(([id, quantity]) => {
      const product = catalogue.get(id);
      if (!product) return;
      total += product.cents * quantity;
      const row = element(
        `<li class="dg-cart-row"><img width="48" height="48" alt=""><div><h3></h3><span class="dg-cart-row__price"></span></div><div class="dg-cart-row__controls"><button type="button" data-shop-action="cart-minus">${icon("minus")}</button><span></span><button type="button" data-shop-action="cart-plus">${icon("plus")}</button><button type="button" data-shop-action="cart-remove">${icon("trash-2")}</button></div></li>`,
      );
      image(row.querySelector("img"), product, "48px");
      text(row, "h3", product.name);
      text(row, ".dg-cart-row__price", format(product.cents * quantity));
      text(row, ".dg-cart-row__controls span", quantity);
      row.querySelectorAll("button").forEach((button) => {
        button.dataset.productId = id;
        const labels = {
          "cart-minus": "sayını azalt",
          "cart-plus": "sayını artır",
          "cart-remove": "səbətdən çıxar",
        };
        button.setAttribute(
          "aria-label",
          `${product.name}: ${labels[button.dataset.shopAction]}`,
        );
      });
      list.append(row);
    });
    cart.querySelector("[data-cart-empty]").hidden =
      Object.keys(state.cart).length > 0;
    text(cart, "[data-cart-total]", format(total));
    if (focusAction && focusId) {
      const target = [...cart.querySelectorAll("[data-shop-action]")].find(
        (button) =>
          button.dataset.shopAction === focusAction &&
          button.dataset.productId === focusId,
      );
      (target || cart.querySelector("h2")).focus();
    }
  }
  function openCart(opener) {
    lastCartOpener = opener;
    if (quick.open) quick.close();
    const headerToggle = document.querySelector(
      '.dg-action--cart[aria-expanded="true"]',
    );
    if (headerToggle) headerToggle.click();
    renderCart();
    hideToast();
    if (!cart.open) cart.showModal();
  }
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-shop-action]");
    if (!button) return;
    const action = button.dataset.shopAction;
    const id = button.dataset.productId;
    const product = catalogue.get(id);
    if (action === "close-quick") return quick.close();
    if (action === "close-cart") return cart.close();
    if (action === "close-toast") return hideToast();
    if (action === "open-cart") return openCart(button);
    if (!product) return;
    if (action === "quick") return showQuick(product);
    if ((action === "add" || action === "buy") && product.variants?.length) {
      location.assign(
        product.url ||
          "/product/" + encodeURIComponent(product.slug || product.id),
      );
      return;
    }
    if ((action === "add" || action === "buy") && product.inStock === false) {
      showToast("Bu məhsul hazırda stokda yoxdur.");
      return;
    }
    if (action === "buy") {
      location.assign(
        product.url ||
          "/product/" + encodeURIComponent(product.slug || product.id),
      );
      return;
    }
    if (action === "favorite") {
      button.disabled = true;
      try {
        await favoritesReady;
        await toggleFavorite(id);
      } catch (error) {
        showToast(error.message, {
          title: "Favorilər yenilənmədi",
          tone: "warning",
          sound: false,
        });
        return;
      } finally {
        button.disabled = false;
      }
      /* Favorites were persisted before displaying success. */
      button.classList.remove("is-popping");
      requestAnimationFrame(() => button.classList.add("is-popping"));
      setTimeout(() => button.classList.remove("is-popping"), 310);
      const saved = state.favorites.includes(id);
      showToast(product.name, {
        title: saved ? "Favoritlərə əlavə edildi" : "Favoritlərdən çıxarıldı",
        icon: "heart",
        tone: saved ? "success" : "info",
        sound: saved,
      });
    } else if (action === "add") {
      try {
        const user = await window.DigioneApi?.session();
        if (!user) {
          location.assign("/login?next=" + encodeURIComponent("/cart"));
          return;
        }
        await window.DigioneCartSync?.ready();
      } catch (e) {
        showToast(e.message);
        return;
      }
      if ((state.cart[id] || 0) >= 99) {
        showToast("Bu məhsul üçün səbətdə maksimum 99 ədəd saxlamaq olar.", {
          title: "Məhsul limiti",
          tone: "warning",
          sound: false,
        });
        return;
      }
      state.cart[id] = (state.cart[id] || 0) + 1;
      confirmMinimalAdd(button, product);
      if (quick.open) quick.close();
      showToast(`${product.name} · ${state.cart[id]} ədəd`, {
        title: "Səbətə əlavə edildi",
        icon: "shopping-cart",
        action: { label: "Səbətə bax", run: () => openCart(button) },
      });
    } else if (["cart-minus", "cart-plus", "cart-remove"].includes(action)) {
      if (action === "cart-remove") delete state.cart[id];
      else {
        const quantity = Math.min(
          99,
          (state.cart[id] || 0) + (action === "cart-plus" ? 1 : -1),
        );
        if (quantity <= 0) delete state.cart[id];
        else state.cart[id] = quantity;
      }
    } else return;
    persist();
    sync();
    if (cart.open && !window.DigioneCart) renderCart(action, id);
  });
  [quick, cart].forEach((dialog) =>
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
    }),
  );
  cart.addEventListener("close", () => {
    window.DigioneCart?.unmount(cart);
    if (!lastCartOpener?.getClientRects().length)
      document.querySelector(".dg-action--cart")?.focus();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) {
      const saved = readState();
      state.cart = saved.cart;
      if (!favoriteOwner) {
        state.favorites = saved.favorites;
        guestFavorites = [...saved.favorites];
      } else favoritesReady = hydrateFavorites();
      sync();
    }
  });
  window.addEventListener("pageshow", () => {
    const saved = readState();
    state.cart = saved.cart;
    if (!favoriteOwner) {
      state.favorites = saved.favorites;
      guestFavorites = [...saved.favorites];
    }
    sync();
  });
  async function hydrateFavorites() {
    const generation = ++favoritesGeneration;
    const user = await window.DigioneApi?.session();
    if (generation !== favoritesGeneration) return;
    favoriteOwner = user?.id || null;
    state.favorites = [...guestFavorites];
    sync();
    if (!favoriteOwner) return;
    const result = await window.DigioneApi.request("customer/favorites/merge", {
      method: "POST",
      body: { ids: guestFavorites },
    });
    if (generation !== favoritesGeneration) return;
    state.favorites = result.ids.filter((id) => catalogue.has(id));
    guestFavorites = [];
    persist();
    sync();
  }
  async function toggleFavorite(id) {
    if (!catalogue.has(id)) return;
    const saved = state.favorites.includes(id),
      owner = favoriteOwner,
      generation = favoritesGeneration;
    if (owner)
      await window.DigioneApi.request(
        "customer/favorites/" + encodeURIComponent(id),
        { method: saved ? "DELETE" : "PUT" },
      );
    if (generation !== favoritesGeneration) return;
    state.favorites = saved
      ? state.favorites.filter((value) => value !== id)
      : [...state.favorites, id];
    if (!owner) guestFavorites = [...state.favorites];
    persist();
    sync();
  }
  async function clearFavorites() {
    await favoritesReady;
    const generation = favoritesGeneration;
    if (favoriteOwner)
      await window.DigioneApi.request("customer/favorites", {
        method: "DELETE",
      });
    if (generation !== favoritesGeneration) return;
    state.favorites = [];
    if (!favoriteOwner) guestFavorites = [];
    persist();
    sync();
  }
  document.addEventListener("digione:auth-change", () => {
    favoriteOwner = null;
    state.favorites = [...guestFavorites];
    sync();
    favoritesReady = hydrateFavorites();
    favoritesReady.catch(() => {});
  });
  favoritesReady = hydrateFavorites();
  favoritesReady.catch(() => {});
  window.DigioneShop = Object.freeze({
    getFavorites: () => [...state.favorites],
    favoritesReady: () => favoritesReady,
    clearFavorites,
    toggleFavorite,
    products,
    cartProducts: [...catalogue.values()],
    productUrl: (p) =>
      p.url || "/product/" + encodeURIComponent(p.slug || p.id),
    getCart: () => ({ ...state.cart }),
    setCart: (items) => {
      state.cart = normalize({ cart: items }).cart;
      persist();
      sync();
    },
    createCard,
    createMinimalCard,
    renderGrid,
    formatPrice: format,
    openProduct: (id) => {
      const product = catalogue.get(id);
      if (product)
        location.assign(
          product.url ||
            "/product/" + encodeURIComponent(product.slug || product.id),
        );
    },
  });
  sync();
})();
