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
  const esc = (v) =>
    String(v ?? "").replace(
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
  if (category.banner) {
    const image = document.createElement("img");
    image.className = "dg-category-banner";
    image.src = category.banner;
    image.alt = category.name;
    image.width = 1200;
    image.height = 300;
    section.prepend(image);
  }
  const params = new URLSearchParams(location.search),
    state = {
      min: params.get("min") || "",
      max: params.get("max") || "",
      region: params.get("region") || "",
      stock: params.get("stock") === "1",
      sort: params.get("sort") || "featured",
    };
  const regions = [
    ...new Set(
      base
        .flatMap((p) => [p.region, ...(p.variants || []).map((v) => v.region)])
        .filter(Boolean),
    ),
  ].sort();
  const layout = document.createElement("div");
  layout.className = "dg-category-layout";
  const aside = document.createElement("aside");
  aside.className = "dg-category-sidebar";
  aside.setAttribute("aria-label", "Məhsul filtrləri");
  const form = document.createElement("form");
  form.className = "dg-category-filters";
  form.innerHTML = `<h2>Filtrlər</h2><label>Minimum qiymət (₼)<input name="min" inputmode="decimal" autocomplete="off" placeholder="0,00"></label><label>Maksimum qiymət (₼)<input name="max" inputmode="decimal" autocomplete="off" placeholder="Maksimum"></label><label>Region<select name="region"><option value="">Bütün regionlar</option>${regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}</select></label><label class="dg-filter-check"><input name="stock" type="checkbox"> Yalnız stokda olanlar</label><label>Sıralama<select name="sort"><option value="featured">Standart</option><option value="price-asc">Qiymət: ucuzdan bahaya</option><option value="price-desc">Qiymət: bahadan ucuza</option><option value="sales">Ən çox satılanlar</option><option value="new">Ən yenilər</option></select></label><p class="dg-filter-error" role="status" data-filter-error></p><button class="dg-primary" type="submit">Nəticələri göstər</button><button class="dg-secondary" type="reset">Hamısını təmizlə</button>`;
  for (const [key, value] of Object.entries(state)) {
    const field = form.elements[key];
    if (field.type === "checkbox") field.checked = value;
    else field.value = value;
  }
  const panel = document.createElement("div");
  panel.className = "dg-category-results";
  const toolbar = document.createElement("div");
  toolbar.className = "dg-category-toolbar";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "dg-primary dg-category-filter-toggle";
  toggle.innerHTML =
    window.DigioneCategoryUI.icon("sliders-horizontal") +
    "Filtrlər və sıralama";
  toggle.setAttribute("aria-expanded", "false");
  const count = document.createElement("p");
  count.setAttribute("role", "status");
  toolbar.append(count, toggle);
  const chips = document.createElement("div");
  chips.className = "dg-filter-chips";
  chips.setAttribute("aria-label", "Aktiv filtrlər");
  const productsHeading = document.createElement("h2");
  productsHeading.className = "dg-category-section-title";
  productsHeading.textContent = category.name + " — Bütün məhsullar";
  grid.before(productsHeading, layout);
  aside.append(form);
  panel.append(toolbar, chips, grid);
  layout.append(aside, panel);
  const sheet = document.createElement("dialog");
  sheet.className = "dg-filter-sheet";
  sheet.setAttribute("aria-label", "Məhsul filtrləri");
  sheet.innerHTML =
    '<button class="dg-filter-sheet-close" type="button" aria-label="Filtrləri bağla"><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#x"></use></svg></button><div data-sheet-content></div>';
  document.body.append(sheet);
  toggle.onclick = () => {
    sheet.querySelector("[data-sheet-content]").append(form);
    sheet.showModal();
    toggle.setAttribute("aria-expanded", "true");
  };
  sheet.querySelector("button").onclick = () => sheet.close();
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) sheet.close();
  });
  sheet.addEventListener("close", () => {
    aside.append(form);
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus({ preventScroll: true });
  });
  const media = matchMedia("(min-width:768px)");
  media.addEventListener("change", () => {
    if (media.matches && sheet.open) sheet.close();
  });
  const price = (v) =>
    v.trim() === ""
      ? null
      : /^\d+(?:[.,]\d{1,2})?$/.test(v.trim())
        ? Math.round(Number(v.replace(",", ".")) * 100)
        : NaN;
  function render() {
    const min = price(state.min),
      max = price(state.max),
      invalid =
        Number.isNaN(min) ||
        Number.isNaN(max) ||
        (min !== null && max !== null && min > max);
    form.querySelector("[data-filter-error]").textContent = invalid
      ? "Qiymət aralığını düzgün daxil et."
      : "";
    for (const key of ["min", "max"])
      form.elements[key].setAttribute("aria-invalid", String(invalid));
    const items = invalid
      ? []
      : base
          .map((p) => {
            const filtering =
              state.stock || state.region || min !== null || max !== null;
            if (!filtering) return p;
            const candidates = p.variants?.length
              ? shop.cartProducts.filter(
                  (v) => v.productId === p.id && v.isVariant,
                )
              : [p];
            // Price, stock and region must match the same purchasable SKU.
            return candidates
              .filter(
                (v) =>
                  (!state.stock || v.inStock !== false) &&
                  (!state.region || v.region === state.region) &&
                  (min === null || v.cents >= min) &&
                  (max === null || v.cents <= max),
              )
              .sort((a, b) => a.cents - b.cents)[0];
          })
          .filter(Boolean)
          .sort((a, b) =>
            state.sort === "price-asc"
              ? a.cents - b.cents
              : state.sort === "price-desc"
                ? b.cents - a.cents
                : state.sort === "sales"
                  ? b.salesCount - a.salesCount
                  : state.sort === "new"
                    ? Date.parse(b.addedAt) - Date.parse(a.addedAt)
                    : a.order - b.order,
          );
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
      min: `Minimum: ${state.min} ₼`,
      max: `Maksimum: ${state.max} ₼`,
      region: state.region,
      stock: "Stokda olanlar",
    };
    for (const key of Object.keys(labels))
      if (state[key]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = labels[key] + " ×";
        b.setAttribute("aria-label", labels[key] + " filtrini sil");
        b.onclick = () => {
          state[key] = key === "stock" ? false : "";
          if (key === "stock") form.elements[key].checked = false;
          else form.elements[key].value = "";
          render();
        };
        chips.append(b);
      }
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(state)) {
      if (value && !(key === "sort" && value === "featured"))
        url.searchParams.set(key, value === true ? "1" : value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
  }
  let timer;
  form.addEventListener("input", () => {
    for (const key of Object.keys(state))
      state[key] =
        form.elements[key].type === "checkbox"
          ? form.elements[key].checked
          : form.elements[key].value;
    clearTimeout(timer);
    timer = setTimeout(render, 160);
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    clearTimeout(timer);
    render();
    if (sheet.open) sheet.close();
  };
  form.onreset = (e) => {
    e.preventDefault();
    Object.assign(state, {
      min: "",
      max: "",
      region: "",
      stock: false,
      sort: "featured",
    });
    for (const key of Object.keys(state)) {
      if (key === "stock") form.elements[key].checked = false;
      else form.elements[key].value = state[key];
    }
    render();
  };
  render();
})();
