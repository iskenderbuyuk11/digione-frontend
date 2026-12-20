(() => {
  "use strict";
  const root = document.querySelector("[data-product-page]"),
    api = window.DigioneApi,
    shop = window.DigioneShop;
  if (!root || !api || !shop) return;
  const icon = window.DigioneCategoryUI.icon;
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
  const money = (v) => shop.formatPrice(Math.round(Number(v) * 100));
  function image(v) {
    if (/^[a-z0-9-]+$/.test(v || ""))
      return "/assets/images/products/" + v + "-800.webp";
    try {
      const url = new URL(
        v || "/assets/brands/digione-mark-light.png",
        location.origin,
      );
      return ["http:", "https:"].includes(url.protocol)
        ? url.href
        : "/assets/brands/digione-mark-light.png";
    } catch {
      return "/assets/brands/digione-mark-light.png";
    }
  }
  let data,
    product,
    selected = null,
    lookup,
    busy = false,
    unavailable = false;
  const current = () => selected || product;
  const cartKey = () =>
    product.id + (selected?.sku ? "::" + encodeURIComponent(selected.sku) : "");
  const needsPlayer = () => product.requiresPlayerId === true;
  const delivery = () =>
    product.deliveryTime ||
    (product.delivery === "automatic"
      ? "Ödəniş təsdiqindən sonra"
      : "Operator tərəfindən · müddəti dəqiqləşdir");
  function chooseStoredSku() {
    // Legacy SKUs remain intact in cart/order storage; there is no variant selector.
    const variants = product.variants || [],
      requested = new URLSearchParams(location.search).get("variant");
    selected =
      variants.find((v) => v.sku === requested) ||
      variants.find((v) => Number(v.price) === Number(product.price)) ||
      variants[0] ||
      null;
    unavailable =
      !!requested &&
      variants.length > 0 &&
      !variants.some((v) => v.sku === requested);
  }
  function stars(value) {
    return `<span class="pd-stars" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<span class="${value >= i + 1 ? "is-filled" : ""}">${icon("star")}</span>`).join("")}</span>`;
  }
  function reviews() {
    return `<section class="pd-reviews" aria-labelledby="pd-reviews-title"><div class="pd-section-heading"><div><span class="pd-kicker">ALICILARIN TƏCRÜBƏSİ</span><h2 id="pd-reviews-title">Müştəri rəyləri</h2></div><span>${data.reviews.length} rəy</span></div><div class="pd-review-layout"><div>${data.reviews.length ? data.reviews.map((r) => `<article class="pd-review"><div>${stars(Number(r.rating))}<strong>${esc(r.name)}</strong><small>${Number(r.rating)}/5</small></div><p>${esc(r.text)}</p></article>`).join("") : '<div class="pd-empty-review">' + icon("message-circle") + "<h3>İlk təcrübəni sən paylaş</h3><p>Bu məhsul üçün hələ dərc edilmiş rəy yoxdur.</p></div>"}</div><form class="pd-review-form" data-pd-review><h3>Alışın barədə rəy yaz</h3><label>Adın<input name="fullName" autocomplete="name" required minlength="3" maxlength="80"></label><label>Qiymətləndirmə<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} / 5</option>`).join("")}</select></label><label>Rəyin<textarea name="text" required minlength="20" maxlength="600" rows="3"></textarea></label><small>Rəy yalnız tamamlanmış alışdan sonra qəbul edilir və yoxlanıldıqdan sonra dərc olunur.</small><button class="dg-secondary" type="submit">${icon("send")}Rəyi göndər</button><p role="status" data-review-status></p></form></div></section>`;
  }
  function tabs() {
    const faq = (window.DigioneCommunityData?.faq || []).filter(
      (q) => q.active !== false,
    );
    const texts = [
      [
        "about",
        "Məhsul haqqında",
        product.description ||
          "Əlavə məlumat üçün dəstək bölməsinə müraciət edə bilərsən.",
      ],
      [
        "guide",
        "İstifadə təlimatı",
        product.instructions ||
          "İstifadə təlimatı hələ əlavə edilməyib. Alışdan əvvəl region və aktivləşdirmə şərtlərini dəqiqləşdir.",
      ],
      [
        "delivery",
        "Çatdırılma",
        product.deliveryTime ||
          (product.delivery === "automatic"
            ? "Ödəniş təsdiqləndikdən sonra aktivləşdirmə kodu şəxsi hesabında təqdim olunur."
            : "Ödəniş təsdiqləndikdən sonra sifariş operator tərəfindən hazırlanır. Müddəti dəstəklə dəqiqləşdir."),
      ],
      [
        "refund",
        "Geri ödəniş",
        product.refundPolicy ||
          "Geri ödəniş şərtləri üçün qüvvədə olan müqavilələri nəzərdən keçir və dəstəklə əlaqə saxla.",
      ],
      ["faq", "Suallar", ""],
    ];
    return `<section class="pd-tabs"><div class="pd-tablist" role="tablist" aria-label="Məhsul məlumatları">${texts.map(([id, label], i) => `<button type="button" role="tab" id="pd-tab-${id}" aria-controls="pd-panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-pd-tab="${id}">${label}</button>`).join("")}</div>${texts.map(([id, label, text], i) => `<div class="pd-panel" role="tabpanel" id="pd-panel-${id}" aria-labelledby="pd-tab-${id}" tabindex="0" ${i ? "hidden" : ""}><h2>${label}</h2>${id === "faq" ? (faq.length ? faq.map((q) => `<details><summary>${esc(q.question || q.title)}</summary><p>${esc(q.answer || q.text)}</p></details>`).join("") : '<p>Sualın var? <a href="/support">Dəstəyə müraciət et</a>.</p>') : `<p>${esc(text)}</p>`}${id === "refund" ? '<p><a href="/legal">Müqavilələr və məxfilik siyasəti</a></p>' : ""}</div>`).join("")}</section>`;
  }
  function render() {
    lookup?.destroy();
    document.querySelector("[data-server-product]")?.remove();
    chooseStoredSku();
    const categories = (product.categoryPath || [])
        .slice()
        .reverse()
        .map((id) => data.categories.find((c) => c.id === id))
        .filter(Boolean),
      leaf = data.categories.find((c) => c.id === product.categoryId);
    const gallery = [
      ...new Set(
        [current().image || product.image, ...(product.gallery || [])].filter(
          Boolean,
        ),
      ),
    ];
    root.innerHTML = `<nav class="pd-breadcrumb" aria-label="Səhifə yolu"><a href="/">Ana səhifə</a>${categories.map((c) => `${icon("chevron-right")}<a href="${esc(c.url)}">${esc(c.name)}</a>`).join("")}${icon("chevron-right")}<span>${esc(product.name)}</span></nav><div class="pd-layout"><section class="pd-gallery" aria-label="Məhsul şəkilləri"><div class="pd-visual"><button class="pd-zoom" type="button" data-pd-zoom aria-label="Şəkli böyüt"><img class="pd-art" data-pd-image src="${esc(image(gallery[0]))}" alt="${esc(product.name)}" width="800" height="650" fetchpriority="high"></button><button class="pd-favorite" type="button" data-pd-favorite aria-label="Favorilərə əlavə et" aria-pressed="false">${icon("heart")}</button><span class="pd-stock" data-pd-stock></span><span class="pd-zoom-hint" aria-hidden="true">${icon("search")}Yaxından bax</span></div>${gallery.length > 1 ? `<div class="pd-thumbs">${gallery.map((v, i) => `<button type="button" data-pd-thumb="${esc(image(v))}" aria-label="${i + 1}-ci şəkil" aria-pressed="${i === 0}"><img src="${esc(image(v))}" alt="" width="72" height="60" loading="lazy"></button>`).join("")}</div>` : ""}<p class="pd-gallery-note">${icon("shield-check")}Hesabının təhlükəsizliyi önəmlidir. Şifrən tələb olunmur.</p></section><section class="pd-info"><span class="pd-kicker">DİGİONE · RƏQƏMSAL SEÇİMİN</span><h1>${esc(product.name)}</h1><div class="pd-proof"><a href="${esc(location.pathname + location.search)}#pd-reviews-title" aria-label="${data.rating ? data.rating.toFixed(1) + " / 5" : "Hələ qiymətləndirilməyib"}, ${data.reviews.length} rəy">${stars(data.rating || 0)}<strong>${data.rating ? data.rating.toFixed(1) : "—"}</strong><span>(${data.reviews.length} rəy)</span></a><span>${icon("shopping-bag")}${Number(product.salesCount || 0).toLocaleString("az-AZ")} satış</span></div><div class="pd-category-trail">${categories.map((c) => `<a href="${esc(c.url)}">${esc(c.name)}</a>`).join(icon("chevron-right"))}</div>${product.description ? `<p class="pd-summary">${esc(product.description)}</p>` : ""}${product.isSample ? '<p class="pd-alert">Bu demo məhsuldur. Real satış və çatdırılma üçün nəzərdə tutulmayıb.</p>' : ""}<section class="pd-price-panel" aria-label="Qiymət və çatdırılma"><div class="pd-price-heading"><span>Satış qiyməti</span><span class="pd-currency">AZN</span></div><div class="pd-price" aria-live="polite"><strong data-pd-price></strong><s data-pd-old></s><span class="pd-discount" data-pd-discount></span></div><p class="pd-saving" data-pd-saving></p>${product.isSubscription === "yes" ? `<p class="pd-alert">${icon("clock")} Abunəlik: ${esc(product.subscriptionDuration)} ${{ day: "gün", week: "həftə", month: "ay", year: "il" }[product.subscriptionUnit] || ""}. Yenilənmə: ${product.subscriptionRenewalPrice > 0 ? money(product.subscriptionRenewalPrice) : "alış zamanı ödənilən vahid qiyməti"}. Müddət yalnız ödəniş təsdiqləndikdən sonra uzadılır.</p>` : ""}<div class="pd-delivery">${icon("package-check")}<div><span>Çatdırılma</span><strong>${esc(delivery())}</strong></div></div><div class="pd-price-notes">${selected?.name ? `<span>${icon("package-check")}${esc(selected.name)}</span>` : ""}<span>${icon("globe")}${esc(current().region || product.region || "Regionu alışdan əvvəl dəqiqləşdir")}</span><span>${icon("shield-check")}Qiymət və stok serverdə təsdiqlənir</span></div></section>${needsPlayer() ? "<div data-pd-lookup></div>" : ""}<div class="pd-purchase"><div class="pd-quantity-row"><label for="pd-quantity">Miqdar</label><div class="pd-qty"><button type="button" data-pd-qty="-1" aria-label="Miqdarı azalt">${icon("minus")}</button><input id="pd-quantity" type="number" min="1" max="99" value="1" aria-label="Miqdar" data-pd-quantity><button type="button" data-pd-qty="1" aria-label="Miqdarı artır">${icon("plus")}</button></div></div><div class="pd-actions"><button type="button" class="dg-primary pd-buy" data-pd-buy>${icon("zap")}<span>İndi al</span></button><button type="button" class="dg-secondary pd-add" data-pd-add>${icon("shopping-cart")}<span>Səbətə əlavə et</span></button></div><p class="pd-error" data-pd-error role="alert" hidden></p><p class="pd-note" data-pd-purchase-note></p></div></section></div>${tabs()}<section class="pd-related" aria-labelledby="pd-related-title"><div class="pd-section-heading"><div><span class="pd-kicker">SEÇİMİNİ TAMAMLA</span><h2 id="pd-related-title">${esc(categories.map((c) => c.name).join(" ") || product.category || "Kateqoriya")} – digər məhsullar</h2></div>${leaf ? `<a href="${esc(leaf.url)}">Hamısına bax${icon("arrow-right")}</a>` : ""}</div><div class="pd-related-grid" data-pd-related></div></section>${reviews()}<div class="pd-sticky"><div><small>Satış qiyməti · AZN</small><strong data-pd-mobile-price></strong></div><button type="button" class="dg-primary" data-pd-buy>${icon("zap")}<span>İndi al</span></button></div>`;
    const related = data.related
      .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
      .map((p) => shop.products.find((v) => v.id === p.id))
      .filter(Boolean);
    shop.renderGrid(root.querySelector("[data-pd-related]"), related, {
      variant: "minimal",
    });
    root.querySelector(".pd-related").hidden = !related.length;
    if (needsPlayer())
      lookup = window.DigioneGame.mountLookup(
        root.querySelector("[data-pd-lookup]"),
        { required: true, game: product.game || "pubg-mobile" },
      );
    update();
    favoriteState().catch(() => {});
  }
  function update() {
    if (!product) return;
    const p = current(),
      old = Number(p.oldPrice || p.price),
      discount =
        old > Number(p.price) ? Math.round(((old - p.price) / old) * 100) : 0,
      available = p.inStock === true && !unavailable;
    root.classList.toggle("pd-out-of-stock", !available);
    root.querySelector("[data-pd-price]").textContent = money(p.price);
    root.querySelector("[data-pd-mobile-price]").textContent = money(p.price);
    root.querySelector("[data-pd-old]").textContent = money(old);
    root.querySelector("[data-pd-old]").hidden = !discount;
    root.querySelector("[data-pd-discount]").textContent = "−" + discount + "%";
    root.querySelector("[data-pd-discount]").hidden = !discount;
    root.querySelector("[data-pd-saving]").textContent = discount
      ? money(old - p.price) + " qənaət edirsən"
      : "";
    root.querySelector("[data-pd-saving]").hidden = !discount;
    root.querySelector("[data-pd-stock]").innerHTML =
      icon(available ? "circle-check" : "clock") +
      (available ? "Stokda var" : "Stokda yoxdur");
    const playerReady =
      !needsPlayer() ||
      (product.game === "pubg-mobile" || !product.game
        ? window.DigioneGame?.current().verified
        : window.DigioneGame?.current(product.game).valid);
    root.querySelectorAll("[data-pd-add],[data-pd-buy]").forEach((b) => {
      b.disabled = busy || !available || !playerReady;
      b.classList.toggle("is-loading", busy);
      b.setAttribute("aria-busy", String(busy));
    });
    root.querySelector("[data-pd-purchase-note]").textContent = !available
      ? "Bu məhsul hazırda satış üçün əlçatan deyil."
      : !playerReady
        ? "Alış üçün oyunçu ID-sinin təsdiqlənməsi tələb olunur."
        : "Yekun məbləğ və ehtiyat sifariş zamanı yenidən təsdiqlənir.";
  }
  async function favoriteState() {
    await shop.favoritesReady();
    const b = root.querySelector("[data-pd-favorite]");
    if (!b) return;
    const saved = shop.getFavorites().includes(product.id);
    b.setAttribute("aria-pressed", String(saved));
    b.setAttribute(
      "aria-label",
      saved ? "Favorilərdən çıxar" : "Favorilərə əlavə et",
    );
  }
  async function purchase(buy) {
    if (busy || unavailable || !current().inStock) return;
    const error = root.querySelector("[data-pd-error]");
    error.hidden = true;
    busy = true;
    update();
    try {
      if (needsPlayer())
        window.DigioneGame.orderAccount(product.game || "pubg-mobile");
      const quantity = Number(root.querySelector("[data-pd-quantity]").value);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99)
        throw Error("Miqdar 1–99 aralığında olmalıdır.");
      const user = await api.session();
      if (!user) {
        location.assign(
          "/login?next=" +
            encodeURIComponent(location.pathname + location.search),
        );
        return;
      }
      await window.DigioneCartSync?.ready();
      const cart = shop.getCart();
      if ((cart[cartKey()] || 0) + quantity > 99)
        throw Error("Bu məhsuldan maksimum 99 ədəd seçilə bilər.");
      cart[cartKey()] = (cart[cartKey()] || 0) + quantity;
      shop.setCart(cart);
      await window.DigioneCartSync?.flush();
      window.DigioneNotify?.show({
        title: "Səbətə əlavə edildi",
        message: product.name,
        sound: false,
      });
      if (buy) location.assign("/checkout");
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      busy = false;
      update();
    }
  }
  function selectTab(tab) {
    root.querySelectorAll("[data-pd-tab]").forEach((b) => {
      b.setAttribute("aria-selected", String(b === tab));
      b.tabIndex = b === tab ? 0 : -1;
      root.querySelector("#pd-panel-" + b.dataset.pdTab).hidden = b !== tab;
    });
  }
  root.addEventListener("digione:player-state", update);
  root.addEventListener("click", async (e) => {
    const qty = e.target.closest("[data-pd-qty]");
    if (qty) {
      const input = root.querySelector("[data-pd-quantity]");
      input.value = Math.max(
        1,
        Math.min(99, (Number(input.value) || 1) + Number(qty.dataset.pdQty)),
      );
    }
    if (e.target.closest("[data-pd-add]")) await purchase(false);
    if (e.target.closest("[data-pd-buy]")) await purchase(true);
    const favorite = e.target.closest("[data-pd-favorite]");
    if (favorite) {
      favorite.disabled = true;
      try {
        await shop.favoritesReady();
        await shop.toggleFavorite(product.id);
        await favoriteState();
      } catch (error) {
        window.DigioneNotify?.show({
          title: "Favorilər yenilənmədi",
          message: error.message,
          tone: "warning",
        });
      } finally {
        favorite.disabled = false;
      }
    }
    const thumb = e.target.closest("[data-pd-thumb]");
    if (thumb) {
      root.querySelector("[data-pd-image]").src = thumb.dataset.pdThumb;
      root
        .querySelectorAll("[data-pd-thumb]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === thumb)));
    }
    if (e.target.closest("[data-pd-zoom]")) {
      const d = document.createElement("dialog");
      d.className = "pd-gallery-dialog";
      d.setAttribute("aria-label", "Məhsul şəkli");
      d.innerHTML = `<button class="dg-secondary" type="button" aria-label="Şəkli bağla">${icon("x")}</button><img src="${esc(root.querySelector("[data-pd-image]").src)}" alt="${esc(product.name)}">`;
      document.body.append(d);
      d.querySelector("button").onclick = () => d.close();
      d.addEventListener("click", (event) => {
        if (event.target === d) d.close();
      });
      d.addEventListener("close", () => d.remove(), { once: true });
      d.showModal();
    }
    const tab = e.target.closest("[data-pd-tab]");
    if (tab) selectTab(tab);
  });
  root.addEventListener("keydown", (e) => {
    if (
      !e.target.matches("[data-pd-tab]") ||
      !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
    )
      return;
    e.preventDefault();
    const list = [...root.querySelectorAll("[data-pd-tab]")],
      i = list.indexOf(e.target),
      next =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? list.length - 1
            : (i + (e.key === "ArrowRight" ? 1 : -1) + list.length) %
              list.length;
    selectTab(list[next]);
    list[next].focus();
  });
  root.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-pd-review]");
    if (!form) return;
    e.preventDefault();
    const b = form.querySelector("button"),
      status = form.querySelector("[data-review-status]");
    b.disabled = true;
    try {
      const body = Object.fromEntries(new FormData(form));
      await api.request("customer/reviews", {
        method: "POST",
        body: { ...body, rating: Number(body.rating), productId: product.id },
      });
      status.textContent = "Rəyin yoxlanılmaq üçün göndərildi.";
      form.reset();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      b.disabled = false;
    }
  });
  root.addEventListener(
    "error",
    (e) => {
      if (e.target instanceof HTMLImageElement && !e.target.dataset.fallback) {
        e.target.dataset.fallback = "1";
        e.target.src = "/assets/brands/digione-mark-light.png";
      }
    },
    true,
  );
  window.addEventListener("popstate", () => {
    if (product) {
      chooseStoredSku();
      render();
    }
  });
  async function load() {
    try {
      const id =
        shop.products.find((p) => p.url?.split("?")[0] === location.pathname)
          ?.id ||
        decodeURIComponent(location.pathname.split("/").filter(Boolean).pop());
      data = await api.request("products/" + encodeURIComponent(id));
      product = data.product;
      document.title = (product.seoTitle || product.name) + " · Digione";
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute(
          "content",
          product.seoDescription || product.description || product.name,
        );
      render();
      // The server counts each eligible product only once per customer and Baku day.
      if (!product.isSample)
        api
          .session()
          .then(
            (user) =>
              user &&
              api.request("rewards/views", {
                method: "POST",
                body: { product: product.id },
              }),
          )
          .catch(() => {});
    } catch (e) {
      root.innerHTML = `<div class="pd-alert"><h1>Məhsul yüklənmədi</h1><p>${esc(e.message)}</p><button class="dg-primary" type="button" data-pd-retry>Yenidən cəhd et</button> <a href="/">Ana səhifə</a></div>`;
      root.querySelector("[data-pd-retry]").onclick = load;
    }
  }
  void load();
})();
