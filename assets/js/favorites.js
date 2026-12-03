(() => {
  const glyph = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const header = document.querySelector(".dg-actions");
  if (header) {
    const a = document.createElement("a");
    a.href = "/favorites";
    a.className = "dg-action dg-action--favorites";
    a.setAttribute("aria-label", "Favorilərim");
    a.innerHTML = glyph("heart") + "<span data-favorites-count>0</span>";
    header.prepend(a);
  }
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
  const escape = (v) =>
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
  root.innerHTML = `<section class="dg-favorites"><header class="dg-favorites__heading"><div><span class="dg-favorites__eyebrow">SƏNİN SEÇİMLƏRİN</span><h1>${glyph("heart")}Favorilərim <b data-fav-total>0</b></h1><p>Bəyəndiyin məhsullar, istədiyin vaxt bir arada.</p></div><button type="button" class="cd-button cd-button--soft" data-fav-clear>${glyph("trash-2")}Hamısını təmizlə</button></header><div class="dg-favorites__filters"><label>Məhsul axtar<input type="search" data-fav-search placeholder="Favorilərdə axtar..."></label><label>Kateqoriya<select data-fav-category><option value="">Bütün kateqoriyalar</option></select></label><label>Sıralama<select data-fav-sort><option value="saved">Əlavə edilmə sırası</option><option value="asc">Qiymət: ucuzdan bahaya</option><option value="desc">Qiymət: bahadan ucuza</option></select></label></div><p role="status" data-fav-status>Favorilər yüklənir…</p><div class="dg-mini-grid" data-fav-grid></div></section>`;
  const categories = window.DigioneCategories || [];
  root
    .querySelector("[data-fav-category]")
    .insertAdjacentHTML(
      "beforeend",
      categories
        .map(
          (c) => `<option value="${escape(c.id)}">${escape(c.name)}</option>`,
        )
        .join(""),
    );
  function render() {
    count();
    const ids = shop.getFavorites(),
      q = root
        .querySelector("[data-fav-search]")
        .value.trim()
        .toLocaleLowerCase("az"),
      category = root.querySelector("[data-fav-category]").value,
      sort = root.querySelector("[data-fav-sort]").value;
    root.querySelector("[data-fav-total]").textContent = ids.length;
    root.querySelector("[data-fav-clear]").disabled = !ids.length;
    let products = ids
      .map((id) => shop.products.find((p) => p.id === id))
      .filter(Boolean)
      .filter(
        (p) =>
          (!q || p.name.toLocaleLowerCase("az").includes(q)) &&
          (!category || p.categoryId === category),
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
  root
    .querySelectorAll("input,select")
    .forEach((n) =>
      n.addEventListener(n.tagName === "INPUT" ? "input" : "change", render),
    );
  root.querySelector("[data-fav-clear]").onclick = async () => {
    if (!confirm("Bütün favoriləri təmizləmək istəyirsiniz?")) return;
    try {
      await shop.clearFavorites();
      window.DigioneNotify?.show?.({
        title: "Favorilər təmizləndi",
        message: "Seçim siyahınız yeniləndi.",
      });
    } catch (e) {
      root.querySelector("[data-fav-status]").textContent = e.message;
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
