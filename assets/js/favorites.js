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
  const catalog = new Map(shop.products.map(p => [p.id, p]));
  root.innerHTML = `
    <section class="dg-favorites" aria-labelledby="fav-title">
      <header class="dg-favorites__heading">
        <div><h1 id="fav-title">${glyph("heart")}Favorilərim <b data-fav-total>0</b></h1>
        <p>Seçdiyin məhsullar bir yerdə.</p></div>
        <button type="button" data-fav-clear aria-label="Hamısını təmizlə" disabled>${glyph("trash-2")}Hamısını təmizlə</button>
      </header>
      <div role="status" data-fav-status>Favorilər yüklənir…</div>
      <div class="dg-mini-grid" data-fav-grid></div>
    </section>`;
  const clear = root.querySelector("[data-fav-clear]");
  const status = root.querySelector("[data-fav-status]");
  let clearing = false;
  function render() {
    const ids = shop.getFavorites();
    root.querySelector("[data-fav-total]").textContent = ids.length;
    clear.disabled = clearing || !ids.length;
    const products = ids.map(id => catalog.get(id)).filter(Boolean);
    const grid = root.querySelector("[data-fav-grid]");
    grid.replaceChildren(...products.map((p) => shop.createMinimalCard(p)));
    status.textContent = "";
    if (!products.length) {
      grid.innerHTML = `<div class="dg-favorites__empty">${glyph("heart")}<h2>${ids.length ? "Uyğun məhsul tapılmadı" : "Sevimlilərinə yer ayırdıq."}</h2><p>${ids.length ? "Saxladığın məhsullar hazırda əlçatan deyil." : "Ürək ikonuna toxun, bəyəndiyin məhsulları burada saxla."}</p><a class="cd-button cd-button--primary" href="/#all-products">Məhsulları kəşf et ${glyph("arrow-right")}</a></div>`;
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
