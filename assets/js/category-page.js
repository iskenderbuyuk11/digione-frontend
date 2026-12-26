(() => {
  "use strict";
  const section = document.querySelector(
      '[data-discount-section][data-view="category"]',
    ),
    shop = window.DigioneShop;
  if (!section || !shop) return;
  const categories = (window.DigioneCategories || []).filter(
      (c) => c.active !== false,
    ),
    id =
      new URLSearchParams(location.search).get("category") ||
      document.body.dataset.categoryId ||
      categories.find((c) => c.url === location.pathname)?.id;
  const category = categories.find((c) => c.id === id);
  if (!category) return;
  document.querySelector("[data-server-category]")?.remove();
  const base = shop.products.filter((p) =>
      (p.categoryPath || [p.categoryId]).includes(id),
    ),
    grid = section.querySelector("[data-product-grid]");
  const heading = section.querySelector("#dg-deals-title"),
    title = document.createElement("h1");
  title.id = heading.id;
  title.textContent = category.name;
  heading.replaceWith(title);
  section.classList.add("dg-category-page");
  const intro = section.querySelector(".dg-deals__heading p");
  intro.textContent =
    category.description ||
    `${base.length} məhsulu müqayisə et və seçiminə uyğun olanı tap.`;
  if (category.description?.trim()) {
    const about = document.createElement("section");
    about.className = "dg-category-about";
    about.setAttribute("aria-labelledby", "dg-about-title");
    about.innerHTML = `<h2 id="dg-about-title"><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#info"></use></svg>Kateqoriya haqqında</h2>
      <button type="button" aria-expanded="false" aria-controls="dg-about-text" hidden>
        <span>Daha çox göstər</span><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#chevron-down"></use></svg>
      </button>`;
    const toggle = about.querySelector("button");
    const original = intro.parentElement;
    const mobile = matchMedia("(max-width: 768px)");
    const measure = () => {
      if (mobile.matches && !about.classList.contains("is-expanded"))
        toggle.hidden = intro.scrollHeight <= intro.clientHeight + 1;
    };
    function placeDescription() {
      if (mobile.matches) {
        intro.id = "dg-about-text";
        toggle.before(intro);
        section.append(about);
        measure();
      } else {
        intro.removeAttribute("id");
        original.append(intro);
        about.remove();
      }
    }
    toggle.onclick = () => {
      const expanded = about.classList.toggle("is-expanded");
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.querySelector("span").textContent = expanded ? "Daha az göstər" : "Daha çox göstər";
      if (!expanded && about.getBoundingClientRect().top < 0)
        about.scrollIntoView({ block: "center" });
    };
    mobile.addEventListener("change", placeDescription);
    placeDescription();
    new ResizeObserver(measure).observe(intro);
    document.fonts.ready.then(measure);
  }
  const params = new URLSearchParams(location.search);
  const children = categories.filter(c => c.parentId === id).map(c => ({ ...c, parentId: "" }));
  const defaults = { min:"", max:"", category:"", region:"", stock:"all", type:"all", sort:"featured", discount:false, query:"" };
  const state = {
    ...defaults,
    min: params.get("min") || "",
    max: params.get("max") || "",
    category: children.find(c => c.id === params.get("subcategory"))?.id || "",
    region: params.get("region") || "",
    stock: params.get("stock") === "1" ? "in" : params.get("stock") === "out" ? "out" : "all",
    type: params.get("type") || "all",
    sort: ({sales:"bestsellers",new:"newest"})[params.get("sort")] || params.get("sort") || "featured",
    discount: params.get("discount") === "1",
  };
  const layout = document.createElement("div");
  layout.className = "dg-category-layout";
  layout.innerHTML = `<div class="dg-store-heading"><div><h2 class="dg-category-section-title">Bütün məhsullar</h2>
    <p role="status"></p></div></div><div class="dg-filter-chips" aria-label="Aktiv filtrlər"></div>`;
  grid.before(layout);
  layout.append(grid);
  const count = layout.querySelector("[role=status]");
  const chips = layout.querySelector(".dg-filter-chips");
  const variants = new Map();
  for (const item of shop.cartProducts) {
    if (!item.isVariant) continue;
    if (!variants.has(item.productId)) variants.set(item.productId, []);
    variants.get(item.productId).push(item);
  }

  function match(f) {
    const cents = value => value.trim() ? Math.round(Number(value.replace(",", ".")) * 100) : null;
    const min = cents(f.min), max = cents(f.max);
    const now = Date.now();
    const items = [];
    for (const p of base) {
      if (f.category && !(p.categoryPath || [p.categoryId]).includes(f.category)) continue;
      if (f.type === "popular" && !p.popular) continue;
      if (f.type === "new" && !(now >= Date.parse(p.addedAt) && now - Date.parse(p.addedAt) <= 30 * 86400000)) continue;
      if (!f.region && f.stock === "all" && min === null && max === null && !f.discount) {
        items.push(p);
        continue;
      }
      // All conditions must match one purchasable variant.
      const item = (variants.get(p.id) || [p]).filter(v =>
        (!f.discount || v.discount > 0) &&
        (f.stock === "all" || (f.stock === "in") === (v.inStock !== false)) &&
        (!f.region || v.region === f.region) &&
        (min === null || v.cents >= min) &&
        (max === null || v.cents <= max)
      ).sort((a,b) => a.cents - b.cents)[0];
      if (item) items.push(item);
    }
    const sorts = {
      "price-asc": (a,b) => a.cents - b.cents,
      "price-desc": (a,b) => b.cents - a.cents,
      newest: (a,b) => Date.parse(b.addedAt) - Date.parse(a.addedAt),
      bestsellers: (a,b) => b.salesCount - a.salesCount,
      popular: (a,b) => Number(!!b.popular) - Number(!!a.popular) || b.salesCount - a.salesCount,
      discount: (a,b) => b.discount - a.discount,
    };
    return Object.hasOwn(sorts, f.sort) ? items.sort(sorts[f.sort]) : items;
  }
  const modal = window.DigioneHomeFilters({
    section:layout, categories:children, products:base, get:()=>state, match,
    apply(selection) {
      Object.assign(state, selection);
      render();
    },
  });
  function render() {
    const items = match(state);
    shop.renderGrid(grid, items, { variant: "minimal" });
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "dg-deals__empty";
      empty.textContent = base.length
        ? "Bu filtrlərə uyğun məhsul yoxdur. Filtrləri təmizləyib yenidən bax."
        : "Bu kateqoriyada hələ aktiv məhsul yoxdur.";
      grid.append(empty);
    }
    count.textContent = `${base.length} məhsuldan ${items.length}-i göstərilir`;
    chips.replaceChildren();
    const labels = {
      min: `Minimum: ${state.min} ₼`, max: `Maksimum: ${state.max} ₼`,
      region: state.region, category: children.find(c=>c.id===state.category)?.name,
      stock: state.stock === "in" ? "Stokda olanlar" : "Stokda olmayanlar",
      type: state.type === "new" ? "Son 30 gün" : "Populyar",
      discount:"Endirimli məhsullar",
    };
    const url = new URL(location.href);
    for (const key of Object.keys(defaults)) {
      if (key === "query") continue;
      const param = key === "category" ? "subcategory" : key;
      if (state[key] === defaults[key]) {
        url.searchParams.delete(param);
        continue;
      }
      url.searchParams.set(param, state[key] === true || (key === "stock" && state[key] === "in") ? "1" : state[key]);
      if (!labels[key]) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = labels[key] + " ×";
      b.setAttribute("aria-label", labels[key] + " filtrini sil");
      b.onclick = () => {
        state[key] = defaults[key];
        render();
      };
      chips.append(b);
    }
    history.replaceState(history.state, "", url);
    modal.sync();
  }
  render();
})();
