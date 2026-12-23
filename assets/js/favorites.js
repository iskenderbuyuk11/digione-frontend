(() => {
  const glyph = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  function count() {
    const n = window.DigioneShop?.getFavorites().length || 0;
    document
      .querySelectorAll("[data-favorites-count]")
      .forEach((el) => (el.textContent = n));
  }
  document.addEventListener("digione:shop-update", count);
  count();
  if (location.pathname !== "/favorites") return;
  const root = document.querySelector("[data-account]"),
    shop = window.DigioneShop;
  if (!root || !shop) return;
  const categories = (window.DigioneCategories || []).filter(c => c.active !== false);
  const catalog = new Map(shop.products.map(p => [p.id, p]));
  const menu = (key, title, icon) => `
    <details class="fav-menu" data-fav-${key}>
      <summary>${glyph(icon)}<span><small>${title}</small><b></b></span>${glyph("chevron-down")}</summary>
      <div role="radiogroup" aria-label="${title}"></div>
    </details>`;
  root.innerHTML = `
    <section class="dg-favorites" aria-labelledby="fav-title">
      <header class="dg-favorites__heading">
        <div><h1 id="fav-title">${glyph("heart")}Favorilərim <b data-fav-total>0</b></h1>
        <p>Seçdiyin məhsullar bir yerdə.</p></div>
        <button type="button" data-fav-clear disabled>${glyph("trash-2")}Hamısını təmizlə</button>
      </header>
      <div class="dg-favorites__filters">
        <label class="fav-search">${glyph("search")}<input type="search" data-fav-search aria-label="Favorilərdə axtar" placeholder="Favorilərdə axtar…"></label>
        ${menu("category", "Kateqoriya", "layout-grid")}
        ${menu("sort", "Sıralama", "layers-2")}
      </div>
      <div class="fav-meta"><span role="status" data-fav-status>Favorilər yüklənir…</span>
        <button type="button" data-fav-reset hidden>Filtrləri sıfırla</button>
      </div>
      <div class="dg-mini-grid" data-fav-grid></div>
    </section>`;
  const search = root.querySelector("[data-fav-search]");
  const reset = root.querySelector("[data-fav-reset]");
  const clear = root.querySelector("[data-fav-clear]");
  const status = root.querySelector("[data-fav-status]");
  const menus = root.querySelectorAll(".fav-menu");
  const closeMenus = (except) => menus.forEach(m => { if (m !== except) m.open = false; });
  function picker(key, options) {
    const details = root.querySelector("[data-fav-" + key + "]");
    const summary = details.querySelector("summary");
    const group = details.querySelector("[role=radiogroup]");
    const current = details.querySelector("b");
    const inputs = options.map(([value, text], i) => {
      const label = document.createElement("label");
      label.innerHTML = '<input type="radio"><span></span>' + glyph("circle-check");
      label.querySelector("span").textContent = text;
      const input = label.querySelector("input");
      input.name = "fav-" + key;
      input.value = value;
      input.checked = i === 0;
      input.addEventListener("change", () => {
        current.textContent = text;
        details.classList.toggle("is-filtered", i !== 0);
        render();
      });
      group.append(label);
      return input;
    });
    const close = () => {
      details.open = false;
      summary.focus({preventScroll:true});
    };
    details.addEventListener("toggle", () => {
      if (!details.open) return;
      closeMenus(details);
      const selected = group.querySelector(":checked");
      group.scrollTop = selected.offsetTop - group.clientHeight / 2;
    });
    details.addEventListener("keydown", e => {
      if (e.key === "Escape" && details.open) {
        e.preventDefault();
        close();
      } else if (e.target === summary && e.key === "ArrowDown") {
        e.preventDefault();
        details.open = true;
        group.querySelector(":checked").focus();
      } else if (e.target !== summary && e.key === "Enter") {
        e.preventDefault();
        close();
      }
    });
    group.addEventListener("click", e => {
      if (e.target.matches("input") && e.detail > 0) close();
    });
    details.addEventListener("focusout", e => {
      if (e.relatedTarget && !details.contains(e.relatedTarget)) details.open = false;
    });
    const restore = () => {
      inputs[0].checked = true;
      current.textContent = options[0][1];
      details.classList.remove("is-filtered");
    };
    restore();
    return { value: () => group.querySelector(":checked").value, restore };
  }
  const categoryPicker = picker("category", [
    ["", "Bütün kateqoriyalar"], ...categories.map(c => [c.id, c.name]),
  ]);
  const sortPicker = picker("sort", [
    ["saved", "Əlavə edilmə sırası"], ["asc", "Ucuzdan bahaya"], ["desc", "Bahadan ucuza"],
  ]);
  document.addEventListener("pointerdown", e => closeMenus(e.target.closest(".fav-menu")));
  search.addEventListener("input", render);
  reset.addEventListener("click", () => {
    search.value = "";
    categoryPicker.restore();
    sortPicker.restore();
    render();
    search.focus();
  });
  let clearing = false;
  function render() {
    const ids = shop.getFavorites();
    const q = search.value.trim().toLocaleLowerCase("az");
    const category = categoryPicker.value();
    const sort = sortPicker.value();
    reset.hidden = !q && !category && sort === "saved";
    root.querySelector("[data-fav-total]").textContent = ids.length;
    clear.disabled = clearing || !ids.length;
    const products = ids.map(id => catalog.get(id)).filter(p =>
      p && (!q || p.name.toLocaleLowerCase("az").includes(q)) &&
      (!category || p.categoryId === category || p.categoryPath?.includes(category))
    );
    if (sort !== "saved")
      products.sort((a, b) =>
        sort === "asc" ? a.cents - b.cents : b.cents - a.cents,
      );
    const grid = root.querySelector("[data-fav-grid]");
    grid.replaceChildren(...products.map((p) => shop.createMinimalCard(p)));
    root.querySelector("[data-fav-status]").textContent = products.length
      ? products.length + " məhsul göstərilir"
      : "";
    if (!products.length) {
      grid.innerHTML = `<div class="dg-favorites__empty">${glyph("heart")}<h2>${ids.length ? "Uyğun məhsul tapılmadı" : "Sevimlilərinə yer ayırdıq."}</h2><p>${ids.length ? "Axtarışı və ya kateqoriya filtrini dəyiş." : "Ürək ikonuna toxun, bəyəndiyin məhsulları burada saxla."}</p><a class="cd-button cd-button--primary" href="/#all-products">Məhsulları kəşf et ${glyph("arrow-right")}</a></div>`;
    }
  }
  clear.onclick = async () => {
    if (!(await window.DigioneConfirm("Bütün favoriləri təmizləmək istəyirsiniz?"))) return;
    clearing = clear.disabled = true;
    try {
      await shop.clearFavorites();
      window.DigioneNotify?.show?.({
        title: "Favorilər təmizləndi",
        message: "Seçim siyahınız yeniləndi.",
      });
    } catch (e) {
      status.textContent = e.message;
    } finally {
      clearing = false;
      clear.disabled = !shop.getFavorites().length;
    }
  };
  document.addEventListener("digione:shop-update", render);
  shop
    .favoritesReady()
    .then(render)
    .catch(
      (e) => (root.querySelector("[data-fav-status]").textContent = e.message),
    );
})();
