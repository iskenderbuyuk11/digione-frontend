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
      if (variant.active === false) continue;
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
      back.href = parent.url;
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
        const link = window.DigioneCategoryUI.createCard(category, {
          parent: categoryPage,
          count: products.filter((product) =>
            (product.categoryPath || [product.categoryId]).includes(
              category.id,
            ),
          ).length,
        });
        li.append(link);
        list.append(li);
      }
      const heading = document.createElement("h2");
      heading.className = "dg-category-section-title";
      heading.textContent = categoryPage.name + " — Alt kateqoriyalar";
      nav.append(heading, list);
      grid.before(nav);
    }
  }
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
    return `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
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
  function normalize(value) {
    const normalized = { cart: {}, favorites: [] };
    if (!value || typeof value !== "object") return normalized;
    if (value.cart && typeof value.cart === "object") {
      Object.entries(value.cart).forEach(([id, quantity]) => {
        const product = catalogue.get(id);
        if (product && !product.variants?.length && Number.isSafeInteger(quantity) && quantity > 0)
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
      const stored = normalize(JSON.parse(localStorage.getItem(storageKey)));
      // A shared browser cache must never replace another customer's cart.
      if (window.DigioneApi) stored.cart = {};
      return stored;
    } catch {
      return normalize(null);
    }
  }
  function persist() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          cart: window.DigioneApi ? {} : state.cart,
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
      img.src = `/assets/images/products/${stem}-800.webp`;
      img.srcset = [400, 800, 1200]
        .map(
          (width) => `/assets/images/products/${stem}-${width}.webp ${width}w`,
        )
        .join(", ");
      img.sizes = sizes;
    } else {
      try {
        const url = new URL(product.image, location.origin);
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
  function createCard(product, options = {}) {
    const card = element(`
      <article class="dg-product-card">
        <div class="dg-product-card__media">
          <a class="dg-product-card__art" data-product-link>
            ${icon("package-check")}
            <img width="800" height="500" loading="lazy" decoding="async">
          </a>
          <span class="dg-product-card__stock"></span>
          <div class="dg-product-card__tools">
            <button type="button" class="dg-product-card__tool" data-shop-action="favorite" aria-pressed="false">
              ${icon("heart")}
            </button>
          </div>
        </div>
        <div class="dg-product-card__body">
          <div class="dg-product-card__heading">
            <h3><a data-product-link></a></h3>
            <span class="dg-product-card__discount" hidden></span>
          </div>
          <span class="dg-product-card__meta" hidden></span>
          <div class="dg-product-card__footer">
            <div class="dg-product-card__prices">
              <strong></strong>
              <s hidden></s>
            </div>
            <div class="dg-product-card__actions">
              <button type="button" class="dg-product-card__cart" data-shop-action="add" title="Səbətə əlavə et">
                ${icon("shopping-cart")}
              </button>
              <button type="button" class="dg-product-card__buy" data-shop-action="buy" title="Tez al">
                ${icon("zap")}
              </button>
            </div>
          </div>
        </div>
      </article>
    `);
    card.dataset.productId = product.id;
    const productHref =
      product.url || "/product/" + encodeURIComponent(product.slug || product.id);
    card.querySelectorAll("[data-product-link]").forEach((link) => {
      link.href = productHref;
    });
    card.querySelector(".dg-product-card__art").setAttribute("aria-label", product.name);
    text(card, "h3 a", product.name);
    card.querySelector("h3 a").title = product.name;

    const img = card.querySelector("img");
    if (product.image) {
      img.addEventListener("load", () => {
        card.classList.add("has-image");
        // Preserve the entire original. Fill only the space behind non-standard art.
        if (Math.abs(img.naturalWidth / img.naturalHeight - 1.6) > 0.02) {
          const backdrop = document.createElement("img");
          backdrop.alt = "";
          backdrop.className = "dg-product-card__backdrop";
          backdrop.src = img.currentSrc;
          card.querySelector(".dg-product-card__art").prepend(backdrop);
        }
      }, { once: true });
      image(
        img,
        product,
        "(max-width: 359px) 100vw, (max-width: 767px) 50vw, (max-width: 1099px) 33vw, 25vw",
      );
    } else img.remove();

    const inStock = product.inStock !== false;
    const stock = card.querySelector(".dg-product-card__stock");
    stock.dataset.available = String(inStock);
    stock.textContent = inStock ? "Stokda var" : "Stokda yoxdur";

    const meta = [
      product.isSample ? "Demo məhsul" : "",
      product.region,
      inStock && product.delivery === "automatic" ? "Ani çatdırılma" : "",
      options.popular ? "Populyar" : "",
      product.salesCount > 0
        ? `${Number(product.salesCount).toLocaleString("en-US").replace(/,/g, " ")} satış`
        : "",
      product.bonus > 0 ? `${product.bonus} bonus xal` : "",
    ].filter(Boolean);
    const metaLine = card.querySelector(".dg-product-card__meta");
    metaLine.textContent = meta[0] || "";
    if (meta.length > 1) {
      const extra = document.createElement("span");
      extra.textContent = " · " + meta[1];
      metaLine.append(extra);
    }
    metaLine.title = meta.join(" · ");
    metaLine.hidden = !meta.length;

    const prices = card.querySelector(".dg-product-card__prices");
    if (product.oldCents >= 100000) prices.classList.add("is-long");
    text(prices, "strong", format(product.cents));
    if (product.discount > 0) {
      const old = card.querySelector(".dg-product-card__prices s");
      old.hidden = false;
      old.textContent = format(product.oldCents);
      const discount = card.querySelector(".dg-product-card__discount");
      discount.hidden = false;
      discount.textContent = `−${product.discount}%`;
    }

    const saved = state.favorites.includes(product.id);
    const actionLabels = {
      favorite: saved ? "Favoritlərdən çıxar" : "Favoritlərə əlavə et",
      add: "Səbətə əlavə et",
      buy: "Tez al",
    };
    card.querySelectorAll("[data-shop-action]").forEach((button) => {
      const action = button.dataset.shopAction;
      button.dataset.productId = product.id;
      button.setAttribute("aria-label", `${actionLabels[action]}: ${product.name}`);
      if (!inStock && (action === "add" || action === "buy")) {
        button.disabled = true;
        button.title = "Stokda yoxdur";
      }
    });
    card.querySelector('[data-shop-action="favorite"]').setAttribute("aria-pressed", String(saved));
    if (options.animate) card.classList.add("is-entering");
    return card;
  }
  function renderGrid(target, list, options = {}) {
    const fragment = document.createDocumentFragment();
    list.forEach((product) => fragment.append(createCard(product, options)));
    if (options.append) target.append(fragment);
    else target.replaceChildren(fragment);
  }
  function confirmCardAdd(button, product) {
    if (!button.classList.contains("dg-product-card__cart")) return;
    clearTimeout(addFeedbackTimers.get(button));
    button
      .querySelector("use")
      .setAttribute("href", "/assets/icons/lucide.svg#circle-check");
    button.classList.add("is-added");
    button.setAttribute("aria-label", `Səbətə əlavə edildi: ${product.name}`);
    addFeedbackTimers.set(
      button,
      setTimeout(() => {
        button
          .querySelector("use")
          .setAttribute("href", "/assets/icons/lucide.svg#shopping-cart");
        button.classList.remove("is-added");
        button.setAttribute("aria-label", `Səbətə əlavə et: ${product.name}`);
        addFeedbackTimers.delete(button);
      }, 1200),
    );
  }
  renderGrid(grid, shown, {
    popular: section.dataset.view === "popular",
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
    if (action === "close-cart") return cart.close();
    if (action === "close-toast") return hideToast();
    if (action === "open-cart") return openCart(button);
    if (!product) return;
    if ((action === "add" || action === "buy") && (product.variants?.length || product.requiresPlayerId || product.isSample)) {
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
    } else if (action === "add" || action === "buy") {
      if (button.disabled) return;
      button.disabled = true;
      try {
        const user = await window.DigioneApi?.session();
        if (!user) {
          const next = action === "buy" ? window.DigioneShop.productUrl(product) : "/cart";
          location.assign("/login?next=" + encodeURIComponent(next));
          return;
        }
        await window.DigioneCartSync?.ready();
      } catch (e) {
        showToast(e.message);
        return;
      } finally {
        button.disabled = false;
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
      if (action === "buy") {
        persist();
        sync();
        button.disabled = true;
        try {
          await window.DigioneCartSync?.flush();
          location.assign("/checkout");
        } catch (error) {
          showToast(error.message || "Səbəti yoxlayıb yenidən cəhd et.", { tone: "warning" });
        } finally {
          button.disabled = false;
        }
        return;
      }
      confirmCardAdd(button, product);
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
  cart.addEventListener("click", (event) => {
    const rect = cart.getBoundingClientRect();
    if (
      event.target === cart &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      cart.close();
  });
  cart.addEventListener("close", () => {
    window.DigioneCart?.unmount(cart);
    if (!lastCartOpener?.getClientRects().length)
      document.querySelector(".dg-action--cart")?.focus();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) {
      const saved = readState();
      if (!window.DigioneApi) state.cart = saved.cart;
      if (!favoriteOwner) {
        state.favorites = saved.favorites;
        guestFavorites = [...saved.favorites];
      } else favoritesReady = hydrateFavorites();
      sync();
    }
  });
  window.addEventListener("pageshow", () => {
    const saved = readState();
    if (!window.DigioneApi) state.cart = saved.cart;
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
    createMinimalCard: createCard,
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
