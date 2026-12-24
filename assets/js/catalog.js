(() => {
  "use strict";
  const root = document.querySelector("[data-storefront]");
  const shop = window.DigioneShop;
  if (!root || !shop) return;
  const products = shop.products.filter((p) => p.showOnHome !== false);
  const allSelection = window.DigioneSite?.home?.find(
    (b) => b.id === "all",
  )?.productIds;
  const allIds = allSelection?.length ? new Set(allSelection) : null;
  const categories = (
    Array.isArray(window.DigioneCategories) ? window.DigioneCategories : []
  )
    .filter((c) => c.active)
    .sort((a, b) => a.order - b.order);
  const categoryIds = new Set(categories.map((c) => c.id));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 600px)");
  const allSection = root.querySelector("#all-products");
  const allGrid = root.querySelector("[data-all-grid]");
  const popularGrid = root.querySelector("[data-popular-grid]");
  const categorySelect = root.querySelector("[data-category-filter]");
  const sortSelect = root.querySelector("[data-sort-filter]");
  const minInput = root.querySelector("[data-price-min]");
  const maxInput = root.querySelector("[data-price-max]");
  const fields = root.querySelector("[data-filter-fields]");
  const filterToggle = root.querySelector("[data-filter-toggle]");
  const error = root.querySelector("[data-price-error]");
  const more = root.querySelector("[data-load-more]");
  const status = root.querySelector("[data-results-status]");
  const queryChip = root.querySelector("[data-query-chip]");
  const viewport = root.querySelector("[data-category-viewport]");
  const categoryList = root.querySelector("[data-category-list]");
  const arrows = [...root.querySelectorAll("[data-category-direction]")];
  const searchIndex = window.DigioneSearchIndex?.create({
    products: shop.products,
    categories,
  });
  let modalFilters,
    discountOnly = false,
    stockState = "all";
  let region = "",
    inStockOnly = false;
  const extra = document.createElement("div");
  extra.className = "dg-filter-extras";
  const regionLabel = document.createElement("label");
  regionLabel.className = "dg-extra-filter";
  regionLabel.textContent = "Region";
  const regionSelect = document.createElement("select");
  regionSelect.setAttribute("aria-label", "Region filtri");
  for (const value of [
    "",
    ...new Set(
      shop.products
        .flatMap((p) => [p.region, ...(p.variants || []).map((v) => v.region)])
        .filter(Boolean),
    ),
  ]) {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = value || "Bütün regionlar";
    regionSelect.append(o);
  }
  regionLabel.append(regionSelect);
  const stockLabel = document.createElement("label");
  stockLabel.className = "dg-extra-filter";
  stockLabel.innerHTML =
    '<span><input type="checkbox" data-stock-filter> Yalnız stokda olanlar</span>';
  extra.append(regionLabel, stockLabel);
  fields.after(extra);
  regionSelect.onchange = () => {
    region = regionSelect.value;
    render();
  };
  stockLabel.querySelector("input").onchange = (e) => {
    inStockOnly = e.target.checked;
    render();
  };
  const params = new URLSearchParams(location.search);
  let filters = {
    type: "all",
    category: categoryIds.has(params.get("category"))
      ? params.get("category")
      : "",
    min: "",
    max: "",
    sort: "featured",
    query: params.get("q")?.trim() || "",
  };
  const pageSize = Math.min(
    60,
    Math.max(
      1,
      Number(window.DigioneSite?.home?.find((b) => b.kind === "all")?.count) ||
        12,
    ),
  );
  let visibleCount = pageSize;
  let matched = [];
  let filterTimer;
  let mobileOpen = false;
  let drag;
  let suppressClick = false;
  let scrollFrame;

  const normalize = (value) =>
    String(value)
      .toLocaleLowerCase("az")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/ı/g, "i")
      .replace(/ə/g, "e");
  function classifyQuery() {
    const query = normalize(filters.query);
    const aliases = new Map(
      [
        ["endirim", "discount"],
        ["endirimlər", "discount"],
        ["endirimli məhsullar", "discount"],
        ["populyar", "popular"],
        ["yeni məhsullar", "new"],
        ["rəqəmsal məhsullar", "all"],
      ].map(([key, value]) => [normalize(key), value]),
    );
    const type = aliases.get(query);
    if (type) {
      filters.type = type;
      filters.query = "";
    }
  }
  classifyQuery();
  const popularConfig = window.DigioneSite?.home?.find(
    (b) => b.kind === "popular",
  );
  const popular = popularConfig?.productIds?.length
    ? popularConfig.productIds
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean)
    : products
        .filter((p) => p.popular)
        .sort((a, b) => b.salesCount - a.salesCount);
  shop.renderGrid(
    popularGrid,
    popular.slice(
      0,
      Math.min(60, Math.max(1, Number(popularConfig?.count) || 6)),
    ),
    { variant: "minimal" },
  );
  if (!popular.length)
    popularGrid.textContent = "Hazırda populyar məhsul yoxdur.";
  root.querySelector("[data-catalog-total]").textContent =
    `${products.length} mövcud məhsul`;
  categories.forEach((category) => {
    const count = products.filter((p) =>
      (p.categoryPath || [p.categoryId]).includes(category.id),
    ).length;
    const option = document.createElement("option");
    option.value = category.id;
    const parent = categories.find((c) => c.id === category.parentId);
    option.textContent = `${parent ? parent.name + " / " : ""}${category.name} (${count})`;
    categorySelect.append(option);
    if (category.parentId) return;
    const li = document.createElement("li");
    const link = window.DigioneCategoryUI.createCard(category, { count });
    li.append(link);
    categoryList.append(li);
  });
  function readPrice(value) {
    if (!value.trim()) return null;
    if (!/^\d+(?:[.,]\d{0,2})?$/.test(value.trim())) return NaN;
    const cents = Math.round(Number(value.trim().replace(",", ".")) * 100);
    return Number.isSafeInteger(cents) ? cents : NaN;
  }
  function priceError() {
    const min = readPrice(filters.min),
      max = readPrice(filters.max);
    if (Number.isNaN(min) || Number.isNaN(max))
      return "Qiyməti düzgün daxil edin.";
    if (min !== null && max !== null && min > max)
      return "Minimum qiymət maksimum qiymətdən böyük olmamalıdır.";
    return "";
  }
  function applyFilters(candidate) {
    const current = candidate || {
      ...filters,
      region,
      stock: inStockOnly ? "in" : stockState,
      discount: discountOnly,
    };
    const min = readPrice(current.min),
      max = readPrice(current.max);
    const terms = normalize(current.query).split(/\s+/).filter(Boolean);
    const now = Date.now(),
      cutoff = now - 30 * 24 * 60 * 60 * 1000;
    const searchMatches =
      current.query && searchIndex
        ? new Set(searchIndex.search(current.query).products.map((p) => p.id))
        : null;
    return (current.query ? shop.products : products)
      .filter((product) => {
        if (
          current.region &&
          product.region !== current.region &&
          !(product.variants || []).some((v) => v.region === current.region)
        )
          return false;
        if (current.stock === "in" && product.inStock === false) return false;
        if (current.stock === "out" && product.inStock !== false) return false;
        if (current.discount && product.discount <= 0) return false;
        if (!current.query && allIds && !allIds.has(product.id)) return false;
        if (current.type === "discount" && product.discount <= 0) return false;
        if (current.type === "popular" && !product.popular) return false;
        if (
          current.type === "new" &&
          !(
            Date.parse(product.addedAt) >= cutoff &&
            Date.parse(product.addedAt) <= now
          )
        )
          return false;
        if (
          current.category &&
          !(product.categoryPath || [product.categoryId]).includes(
            current.category,
          )
        )
          return false;
        if (
          (min !== null && product.cents < min) ||
          (max !== null && product.cents > max)
        )
          return false;
        const haystack = normalize(
          [
            product.name,
            product.category,
            ...(product.tags || []),
            ...(product.categoryPath || [product.categoryId]).map(
              (id) =>
                categories.find((category) => category.id === id)?.name || "",
            ),
          ].join(" "),
        );
        if (searchMatches) return searchMatches.has(product.id);
        return terms.every((term) =>
          /^\d+$/.test(term)
            ? new RegExp(`(^|\\D)${term}(\\D|$)`).test(haystack)
            : haystack.includes(term),
        );
      })
      .sort((a, b) => {
        if (current.sort === "price-asc")
          return a.cents - b.cents || a.order - b.order;
        if (current.sort === "price-desc")
          return b.cents - a.cents || a.order - b.order;
        if (current.sort === "newest")
          return (
            (Date.parse(b.addedAt) || 0) - (Date.parse(a.addedAt) || 0) ||
            a.order - b.order
          );
        if (current.sort === "bestsellers")
          return b.salesCount - a.salesCount || a.order - b.order;
        if (current.sort === "popular")
          return (
            Number(!!b.popular) - Number(!!a.popular) ||
            b.salesCount - a.salesCount ||
            a.order - b.order
          );
        if (current.sort === "discount")
          return b.discount - a.discount || a.order - b.order;
        return a.order - b.order;
      });
  }
  function syncControls() {
    categorySelect.value = filters.category;
    sortSelect.value = filters.sort;
    minInput.value = filters.min;
    maxInput.value = filters.max;
    root
      .querySelectorAll("[data-filter-type]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.filterType === filters.type),
        ),
      );
    categoryList.querySelectorAll("a").forEach((link) => {
      if (link.dataset.categoryId === filters.category)
        link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    queryChip.hidden = !filters.query;
    queryChip.querySelector("span").textContent = `“${filters.query}” axtarışı`;
  }
  function updateUrl(anchor = false) {
    const url = new URL(location.href);
    if (filters.query) url.searchParams.set("q", filters.query);
    else url.searchParams.delete("q");
    if (filters.category) url.searchParams.set("category", filters.category);
    else url.searchParams.delete("category");
    if (anchor) url.hash = "all-products";
    history.replaceState(null, "", url);
  }
  function updateStatus() {
    status.textContent = matched.length
      ? `${matched.length} məhsuldan ${Math.min(visibleCount, matched.length)}-i göstərilir`
      : "Uyğun məhsul tapılmadı.";
    more.hidden = visibleCount >= matched.length;
  }
  function render(anchor = false) {
    visibleCount = pageSize;
    syncControls();
    const message = priceError();
    error.textContent = message;
    error.hidden = !message;
    minInput.setAttribute("aria-invalid", String(!!message));
    maxInput.setAttribute("aria-invalid", String(!!message));
    matched = message ? [] : applyFilters();
    shop.renderGrid(allGrid, matched.slice(0, visibleCount), {
      variant: "minimal",
    });
    if (!matched.length) {
      const empty = document.createElement("p");
      empty.className = "dg-deals__empty";
      empty.textContent = message
        ? "Qiymət aralığını yoxlayın və yenidən cəhd edin."
        : "Bu seçimə uyğun məhsul tapılmadı. Filtrləri sıfırlayaraq yenidən baxa bilərsiniz.";
      allGrid.append(empty);
      if (!message) {
        empty.className = "dg-hf-empty";
        empty.innerHTML =
          '<svg aria-hidden="true"><use href="/assets/icons/lucide.svg#search"></use></svg><strong>Uyğun məhsul tapılmadı</strong><span>Başqa kateqoriya və ya qiymət aralığı seçərək yenidən baxın.</span><button type="button">Filtrləri dəyiş</button>';
        empty.querySelector("button").onclick = () =>
          allSection.querySelector(".dg-hf-trigger").click();
      }
    }
    updateStatus();
    updateUrl(anchor);
    modalFilters?.sync();
  }
  function scrollToProducts() {
    allSection.scrollIntoView({
      behavior: motion.matches ? "instant" : "smooth",
      block: "start",
    });
  }
  function reset() {
    region = "";
    inStockOnly = false;
    regionSelect.value = "";
    stockLabel.querySelector("input").checked = false;
    filters = {
      type: "all",
      category: "",
      min: "",
      max: "",
      sort: "featured",
      query: "",
    };
    document.querySelector("#dg-search-input").value = "";
    document
      .querySelector("#dg-search-input")
      .dispatchEvent(new Event("input"));
    clearTimeout(filterTimer);
    render();
  }
  root.querySelectorAll("[data-filter-type]").forEach((button) =>
    button.addEventListener("click", () => {
      filters.type = button.dataset.filterType;
      render();
    }),
  );
  categorySelect.addEventListener("change", () => {
    filters.category = categorySelect.value;
    render();
  });
  sortSelect.addEventListener("change", () => {
    filters.sort = sortSelect.value;
    render();
  });
  [minInput, maxInput].forEach((input) =>
    input.addEventListener("input", () => {
      filters.min = minInput.value;
      filters.max = maxInput.value;
      clearTimeout(filterTimer);
      filterTimer = setTimeout(render, 180);
    }),
  );
  root
    .querySelector("[data-filter-form]")
    .addEventListener("submit", (event) => {
      event.preventDefault();
      clearTimeout(filterTimer);
      filters.min = minInput.value;
      filters.max = maxInput.value;
      render();
    });
  root.querySelector("[data-filter-reset]").addEventListener("click", reset);
  root.querySelector("[data-query-clear]").addEventListener("click", () => {
    filters.query = "";
    document.querySelector("#dg-search-input").value = "";
    document
      .querySelector("#dg-search-input")
      .dispatchEvent(new Event("input"));
    render();
  });
  more.addEventListener("click", () => {
    const previous = visibleCount;
    visibleCount += pageSize;
    shop.renderGrid(allGrid, matched.slice(previous, visibleCount), {
      append: true,
      animate: true,
      variant: "minimal",
    });
    updateStatus();
    if (more.hidden)
      allGrid.children[previous]
        ?.querySelector(".dg-product-card__body [data-product-link]")
        ?.focus({ preventScroll: true });
  });
  fields.hidden = false;
  modalFilters = window.DigioneHomeFilters({
    section: allSection,
    categories,
    products: shop.products,
    get: () => ({
      ...filters,
      region,
      stock: inStockOnly ? "in" : stockState,
      discount: discountOnly,
    }),
    match: applyFilters,
    apply: (selection) => {
      region = selection.region;
      stockState = selection.stock;
      inStockOnly = selection.stock === "in";
      discountOnly = selection.discount;
      filters = { ...selection };
      const search = document.querySelector("#dg-search-input");
      if (search && search.value !== filters.query) {
        search.value = filters.query;
        search.dispatchEvent(new Event("input"));
      }
      const height = allGrid.getBoundingClientRect().height;
      allGrid.style.minHeight = height + "px";
      allGrid.setAttribute("aria-busy", "true");
      allGrid.innerHTML = Array.from(
        { length: 4 },
        () => '<div class="dg-hf-skeleton" aria-hidden="true"></div>',
      ).join("");
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          render();
          allGrid.removeAttribute("aria-busy");
          allGrid.style.minHeight = "";
        }),
      );
    },
  });
  categoryList.addEventListener("click", (event) => {
    const link = event.target.closest("[data-category-id]");
    if (!link || link.hasAttribute("data-category-navigate")) return;
    event.preventDefault();
    filters = {
      type: "all",
      category: link.dataset.categoryId,
      min: "",
      max: "",
      sort: "featured",
      query: "",
    };
    document.querySelector("#dg-search-input").value = "";
    document
      .querySelector("#dg-search-input")
      .dispatchEvent(new Event("input"));
    render(true);
    scrollToProducts();
  });
  document.addEventListener("digione:search", (event) => {
    event.preventDefault();
    filters = {
      type: "all",
      category: "",
      min: "",
      max: "",
      sort: "featured",
      query: event.detail.query.trim(),
    };
    classifyQuery();
    render(true);
    scrollToProducts();
  });
  function syncArrows() {
    scrollFrame = 0;
    arrows[0].disabled = viewport.scrollLeft <= 1;
    arrows[1].disabled =
      viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 1;
  }
  viewport.addEventListener(
    "scroll",
    () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(syncArrows);
    },
    { passive: true },
  );
  const scrollGallery = (direction) =>
    viewport.scrollBy({
      left: direction * viewport.clientWidth * 0.8,
      behavior: motion.matches ? "instant" : "smooth",
    });
  arrows.forEach((button) =>
    button.addEventListener("click", () =>
      scrollGallery(Number(button.dataset.categoryDirection)),
    ),
  );
  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      scrollGallery(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button === 0) {
      drag = {
        id: event.pointerId,
        x: event.clientX,
        start: viewport.scrollLeft,
        moved: false,
      };
      suppressClick = false;
    }
  });
  viewport.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (!drag.moved && Math.abs(delta) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("is-dragging");
    }
    event.preventDefault();
    viewport.scrollLeft = drag.start - delta;
  });
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved;
    drag = null;
    viewport.classList.remove("is-dragging");
    if (viewport.hasPointerCapture(event.pointerId))
      viewport.releasePointerCapture(event.pointerId);
    setTimeout(() => {
      suppressClick = false;
    }, 0);
  }
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  viewport.addEventListener(
    "click",
    (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
  viewport.addEventListener("dragstart", (event) => event.preventDefault());
  new ResizeObserver(syncArrows).observe(viewport);
  document.fonts.ready.then(syncArrows);
  render();
  syncArrows();
  if (
    params.has("q") ||
    params.has("category") ||
    location.hash === "#all-products"
  )
    requestAnimationFrame(scrollToProducts);
})();
