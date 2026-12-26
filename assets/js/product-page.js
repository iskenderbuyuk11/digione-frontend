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
  const cents = (v) => Math.round(Number(v) * 100);
  const money = (v) => shop.formatPrice(cents(v));
  const fallback = "/assets/brands/digione-mark-light.png";
  function image(v) {
    if (/^[a-z0-9-]+$/.test(v || ""))
      return "/assets/images/products/" + v + "-800.webp";
    try {
      const u = new URL(v || fallback, location.origin);
      return ["http:", "https:"].includes(u.protocol) ? u.href : fallback;
    } catch {
      return fallback;
    }
  }
  const artSizes = "(max-width: 768px) 92vw, (max-width: 1139px) 52vw, 33vw";
  function responsiveImage(url) {
    if (!/^\/assets\/images\/products\/[a-z0-9-]+-800\.webp$/.test(url))
      return "";
    return [400, 800, 1200]
      .map((n) => url.replace(/-800\.webp$/, "-" + n + ".webp") + " " + n + "w")
      .join(", ");
  }
  function localUrl(v) {
    try {
      const u = new URL(v, location.origin);
      return u.origin === location.origin ? u.pathname + u.search : "#";
    } catch {
      return "#";
    }
  }
  const recentKey = "digione-pd-recent-v1";
  let data,
    product,
    selected = null,
    lookup,
    busy = false,
    unavailable = false,
    gallery = [],
    galleryIndex = 0,
    loadVersion = 0,
    observer,
    feedbackTimer,
    touchStart;
  const current = () => selected || product;
  const cartKey = () =>
    product.id + (selected?.sku ? "::" + encodeURIComponent(selected.sku) : "");
  const needsPlayer = () => product.requiresPlayerId === true;
  const delivery = () =>
    product.deliveryTime ||
    (product.delivery === "automatic"
      ? "Ödəniş təsdiqindən sonra"
      : "Operator tərəfindən");
  const duration = () =>
    product.isSubscription === "yes" && Number(product.subscriptionDuration) > 0
      ? product.subscriptionDuration +
        " " +
        ({ day: "gün", week: "həftə", month: "ay", year: "il" }[
          product.subscriptionUnit
        ] || "")
      : "";
  const q = (selector) => root.querySelector(selector);
  function chooseStoredSku() {
    const variants = product.variants || [],
      requested = new URLSearchParams(location.search).get("variant");
    selected =
      variants.find((v) => v.sku === requested) ||
      variants.find(
        (v) => v.inStock && Number(v.price) === Number(product.price),
      ) ||
      variants.find((v) => v.inStock) ||
      variants[0] ||
      null;
    unavailable = Boolean(
      requested &&
      (variants.length
        ? !variants.some((v) => v.sku === requested)
        : product.familySlug && requested !== product.id),
    );
  }
  function stars(value) {
    return `<span class="pd-stars" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<span class="${value >= i + 1 ? "is-filled" : ""}">${icon("star")}</span>`).join("")}</span>`;
  }
  function reviewMarkup() {
    const reviews = data.reviews || [];
    return `<section class="pd-reviews pd-reveal" aria-labelledby="pd-reviews-title"><div class="pd-section-heading"><h2 id="pd-reviews-title">${icon("message-circle")}Müştəri rəyləri</h2><span>${reviews.length} rəy</span></div>
      <div class="pd-review-layout"><div>${
        reviews.length
          ? `<div class="pd-rating-summary"><strong>${Number(data.rating).toFixed(1)}</strong><div>${stars(Number(data.rating))}<small>${reviews.length} dərc edilmiş rəy</small></div></div>${reviews
              .map(
                (r) =>
                  `<article class="pd-review" data-review-id="${esc(r.id || "")}"><div class="pd-review-head"><span class="pd-avatar">${esc(
                    String(r.name || "?")
                      .trim()
                      .slice(0, 1)
                      .toUpperCase(),
                  )}</span><div><strong>${esc(r.name)}</strong>${r.purchaseVerification?.verified ? `<small>${icon("badge-check")} Təsdiqlənmiş alış</small>` : ""}</div><span class="pd-review-rating">${stars(Number(r.rating))}<b>${esc(r.rating)}/5</b></span></div><p>${esc(r.text)}</p></article>`,
              )
              .join("")}`
          : `<div class="pd-empty-review">${icon("message-circle")}<h3>Hələ rəy yoxdur</h3><p>Alış təcrübəni ilk paylaşan sən ol.</p></div>`
      }</div>
      <form class="pd-review-form" data-pd-review><h3>${icon("star")}Rəyini paylaş</h3><label>Adın<input name="fullName" autocomplete="name" required minlength="3" maxlength="80"></label><label>Qiymətləndirmə<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} / 5</option>`).join("")}</select></label><label>Rəyin<textarea name="text" required minlength="20" maxlength="600" rows="3"></textarea></label><small>Rəy tamamlanmış alışdan sonra qəbul edilir və yoxlanılaraq dərc olunur.</small><button class="pd-button pd-secondary" type="submit">${icon("send")} Rəyi göndər</button><p role="status" data-review-status></p></form></div></section>`;
  }
  function facts() {
    return [
      [
        "Kateqoriya",
        data.categories.find((c) => c.id === product.categoryId)?.name ||
          product.category,
      ],
      ["Variant", selected?.name || product.variantLabel],
      ["Region", current().region || product.region],
      ["Valyuta", current().currency || product.currency],
      ["Abunəlik müddəti", duration()],
      [
        "Çatdırılma üsulu",
        product.delivery === "automatic"
          ? "Avtomatik"
          : product.delivery === "manual"
            ? "Operator vasitəsilə"
            : "",
      ],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join("");
  }
  function detailsMarkup() {
    const faq = (window.DigioneCommunityData?.faq || []).filter(
      (f) =>
        f.active !== false && (f.question || f.title) && (f.answer || f.text),
    );
    const rows = [
      [
        "about",
        "Məhsul haqqında",
        "file-text",
        product.description ? `<p>${esc(product.description)}</p>` : "",
      ],
      [
        "features",
        "Xüsusiyyətlər",
        "layers-2",
        facts() ? `<dl class="pd-facts" data-pd-facts>${facts()}</dl>` : "",
      ],
      [
        "guide",
        "Aktivləşdirmə və istifadə",
        "file-check",
        product.instructions ? `<p>${esc(product.instructions)}</p>` : "",
      ],
      [
        "delivery",
        "Çatdırılma",
        "package-check",
        product.deliveryTime || product.delivery
          ? `<p>${esc(delivery())}</p>`
          : "",
      ],
      [
        "refund",
        "Geri ödəniş şərtləri",
        "shield-check",
        product.refundPolicy
          ? `<p>${esc(product.refundPolicy)}</p><a href="/legal">Hüquqi sənədlər ${icon("arrow-up-right")}</a>`
          : "",
      ],
      [
        "faq",
        "Ümumi suallar",
        "message-circle",
        faq.length
          ? faq
              .map(
                (f) =>
                  `<details class="pd-accordion"><summary>${esc(f.question || f.title)}${icon("chevron-down")}</summary><div><p>${esc(f.answer || f.text)}</p></div></details>`,
              )
              .join("")
          : "",
      ],
    ].filter((row) => row[3]);
    if (!rows.length) return "";
    return `<section class="pd-tabs pd-reveal" aria-label="Ətraflı məlumat"><div class="pd-section-heading"><h2>${icon("file-text")}Məhsul məlumatları</h2></div><div class="pd-tablist" role="tablist" aria-label="Məhsul məlumatları">${rows.map(([id, label, symbol], i) => `<button type="button" role="tab" id="pd-tab-${id}" aria-controls="pd-panel-${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-pd-tab="${id}">${icon(symbol)}${label}</button>`).join("")}</div>${rows.map(([id, label, , content], i) => `<div class="pd-panel" role="tabpanel" id="pd-panel-${id}" aria-labelledby="pd-tab-${id}" tabindex="0" ${i ? "hidden" : ""}><h3>${label}</h3>${content}</div>`).join("")}</section>`;
  }
  function galleryMarkup() {
    gallery = [
      ...new Set(
        [current().image || product.image, ...(product.gallery || [])]
          .filter(Boolean)
          .map(image),
      ),
    ];
    if (!gallery.length) gallery = [fallback];
    galleryIndex = 0;
    return `<div class="pd-visual"><button class="pd-zoom" type="button" data-pd-zoom aria-label="Şəkli böyüt"><img class="pd-art" data-pd-image src="${esc(gallery[0])}" ${responsiveImage(gallery[0]) ? `srcset="${esc(responsiveImage(gallery[0]))}" sizes="${artSizes}"` : ""} alt="${esc(product.name)}" width="800" height="650" fetchpriority="high" decoding="async"></button><div class="pd-gallery-tools"><button type="button" data-pd-favorite aria-label="Favorilərə əlavə et" aria-pressed="false">${icon("heart")}</button><button type="button" data-pd-share aria-label="Məhsulu paylaş">${icon("arrow-up-right")}</button></div>
      ${gallery.length > 1 ? `<button type="button" class="pd-gallery-arrow pd-prev" data-pd-gallery-step="-1" aria-label="Əvvəlki şəkil">${icon("chevron-left")}</button><button type="button" class="pd-gallery-arrow pd-next" data-pd-gallery-step="1" aria-label="Növbəti şəkil">${icon("chevron-right")}</button><span class="pd-gallery-counter" data-pd-gallery-count>1 / ${gallery.length}</span>` : ""}<span class="pd-zoom-hint">${icon("search")} Böyüt</span></div>
      ${gallery.length > 1 ? `<div class="pd-thumbs" aria-label="Şəkillər">${gallery.map((v, i) => `<button type="button" data-pd-thumb="${i}" aria-label="${i + 1}-ci şəkil" aria-pressed="${!i}"><img src="${esc(responsiveImage(v) ? v.replace(/-800\.webp$/, "-400.webp") : v)}" width="80" height="64" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : ""}`;
  }
  function variantMarkup() {
    const variants = product.variants || [],
      family = !variants.length ? data.familyVariants || [] : [];
    if (!variants.length && family.length < 2) return "";
    const card = (v, i, isFamily) => {
      const active = isFamily
        ? v.productId === product.id
        : !unavailable && selected?.sku === v.sku;
      const meta = [v.region, v.currency]
        .filter(Boolean)
        .filter((x, j, a) => a.indexOf(x) === j)
        .join(" · ");
      const content = `<span class="pd-variant-symbol">${icon(v.currency ? "wallet-cards" : needsPlayer() ? "gamepad-2" : duration() ? "clock" : "layers-2")}</span><span class="pd-variant-name"><strong>${esc(v.name)}</strong>${meta ? `<small>${esc(meta)}</small>` : ""}${!v.inStock ? "<small>Stokda yoxdur</small>" : ""}</span><b>${money(v.price)}</b><span class="pd-variant-check">${icon("circle-check")}</span>`;
      return isFamily
        ? `<a class="pd-variant" href="${esc(localUrl(v.url))}" aria-current="${active ? "page" : "false"}" data-pd-family data-stock="${v.inStock === true}">${content}</a>`
        : `<label class="pd-variant" data-stock="${v.inStock === true}"><input type="radio" name="pd-variant" value="${i}" ${active ? "checked" : ""}>${content}</label>`;
    };
    return `<fieldset class="pd-variants"><legend>${icon("layers-2")}Variant seç <span>${variants.length || family.length}</span></legend><div class="pd-variant-list">${(variants.length ? variants : family).map((v, i) => card(v, i, !variants.length)).join("")}</div></fieldset>`;
  }
  function benefits() {
    const policy = window.DigioneBonus || {},
      bonus = Number(current().bonus ?? product.bonus ?? 0);
    if (
      !policy.active ||
      (!bonus && !Number(policy.percent) && !Number(policy.campaignBonus))
    )
      return "";
    return `<div class="pd-benefit">${icon("gift")}<div><strong>Alış bonusu</strong><p>${bonus > 0 ? `${esc(bonus)} xüsusi bonus xalı / ədəd` : ""}${bonus > 0 && Number(policy.percent) > 0 ? " · " : ""}${Number(policy.percent) > 0 ? `Cashback: ${esc(policy.percent)}% bonus qaydası` : ""}${Number(policy.campaignBonus) > 0 ? ` · Kampaniya bonusu: ${esc(policy.campaignBonus)} xal` : ""}</p><small>Yekun qazanc sifarişə və bonus şərtlərinə görə hesablanır.</small></div><a href="/bonuses" aria-label="Bonus qaydaları">${icon("chevron-right")}</a></div>`;
  }
  function configuration(leaf, reviews) {
    const variants = variantMarkup();
    return `<section class="pd-config" aria-labelledby="pd-title">
      <div class="pd-hero-title">
        <div class="pd-title-row">
          ${leaf ? `<a class="pd-category" href="${esc(localUrl(leaf.url))}">${icon("grid-2x2")}${esc(leaf.name)}</a>` : ""}
          <span class="pd-stock" data-pd-stock></span>
        </div>
        <h1 id="pd-title">${esc(product.name)}</h1>
        <div class="pd-proof">
          <a href="#pd-reviews-title">${reviews.length && data.rating != null
            ? `${stars(Number(data.rating))}<strong>${Number(data.rating).toFixed(1)}</strong><span>(${reviews.length} rəy)</span>`
            : `${icon("message-circle")}Hələ rəy yoxdur`}</a>
          ${Number(product.salesCount) > 0 ? `<span>${icon("shopping-bag")}${Number(product.salesCount).toLocaleString("az-AZ")} satış</span>` : ""}
        </div>
        ${product.isSample ? '<p class="pd-demo">Bu demo məhsuldur. Real satış və çatdırılma üçün nəzərdə tutulmayıb.</p>' : ""}
      </div>
      <div class="pd-price" aria-live="polite"><strong data-pd-price></strong><s data-pd-old hidden></s>
        <span class="pd-discount" data-pd-discount hidden></span></div>
      <p class="pd-saving" data-pd-saving hidden></p>
      <div class="pd-purchase-meta" data-pd-meta></div>
      ${variants}
      ${needsPlayer() ? '<div class="pd-player" data-pd-lookup></div>' : ""}
      ${!variants && !needsPlayer() && product.description
        ? `<a class="pd-intro" href="#pd-info"><span>${esc(product.description)}</span>${icon("arrow-down")}</a>` : ""}
    </section>`;
  }
  function purchaseMarkup() {
    return `<aside class="pd-purchase-panel" id="pd-purchase" aria-label="Satınalma paneli">
      <h2>${icon("shopping-bag")}Sifariş xülasəsi</h2>
      <div class="pd-selection">
        <span class="pd-selection-icon">${icon("package-check")}</span>
        <div><strong data-pd-selection></strong><small data-pd-unit></small></div>
      </div>
      <div class="pd-quantity-row"><label for="pd-quantity">Miqdar</label>
        <div class="pd-qty">
          <button type="button" data-pd-qty="-1" aria-label="Miqdarı azalt">${icon("minus")}</button>
          <input id="pd-quantity" type="number" inputmode="numeric" min="1" max="99" value="1" data-pd-quantity>
          <button type="button" data-pd-qty="1" aria-label="Miqdarı artır">${icon("plus")}</button>
        </div>
      </div>
      <div class="pd-total"><span>Yekun məbləğ</span><strong data-pd-total aria-live="polite"></strong></div>
      <div class="pd-actions">
        <button type="button" class="pd-button pd-primary pd-buy" data-pd-buy>${icon("zap")}<span>İndi al</span>${icon("arrow-right")}</button>
        <button type="button" class="pd-button pd-secondary pd-add" data-pd-add>${icon("shopping-cart")}<span>Səbətə əlavə et</span></button>
      </div>
      <p class="pd-error" data-pd-error role="alert" hidden></p>
      <p class="pd-success" data-pd-success role="status" hidden></p>
      <p class="pd-note">${icon("shield-check")}<span data-pd-purchase-note></span></p>
      <div data-pd-benefit></div>
      <a href="/support" class="pd-support">${icon("headset")}Dəstəyə yaz ${icon("chevron-right")}</a>
    </aside>`;
  }
  function recentIds() {
    try {
      const v = JSON.parse(localStorage.getItem(recentKey));
      return Array.isArray(v)
        ? v.filter((x) => typeof x === "string").slice(0, 16)
        : [];
    } catch {
      return [];
    }
  }
  function recommendations() {
    const catalog = new Map(shop.products.map((p) => [p.id, p]));
    const used = new Set([product.id]);
    const sameFamily = (p) =>
      product.familySlug && p.familySlug === product.familySlug;
    const select = (list, n, allowOut = false) => {
      const result = [];
      for (const x of list || []) {
        const p = catalog.get(typeof x === "string" ? x : x.id);
        if (
          !p ||
          used.has(p.id) ||
          sameFamily(p) ||
          p.isSample ||
          (!allowOut && !p.inStock)
        )
          continue;
        used.add(p.id);
        result.push(p);
        if (result.length === n) break;
      }
      return result;
    };
    const seen = recentIds(),
      together = select(data.together, 6);
    const similar = select(data.related, 6, true);
    const relevant = shop.products
      .filter((p) =>
        p.categoryPath?.some((id) => product.categoryPath?.includes(id)),
      )
      .sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0));
    const suggested = select(relevant, 6);
    // History is local to this browser; the cards are resolved from current catalog data.
    const recent = seen
      .map((id) => catalog.get(id))
      .filter((p) => p && p.id !== product.id && !p.isSample)
      .slice(0, 6);
    try {
      if (!product.isSample)
        localStorage.setItem(
          recentKey,
          JSON.stringify(
            [product.id, ...seen.filter((id) => id !== product.id)].slice(
              0,
              16,
            ),
          ),
        );
    } catch {}
    const groups = [
      ["similar", "Oxşar məhsullar", similar],
      ["together", "Birlikdə alınan məhsullar", together],
      ["recommended", "Sizə uyğun tövsiyələr", suggested],
      ["recent", "Son baxdığın məhsullar", recent],
    ].filter((g) => g[2].length);
    q("[data-pd-recommendations]").innerHTML = groups
      .map(
        ([id, title]) =>
          `<section class="pd-related pd-reveal" aria-labelledby="pd-${id}-title"><div class="pd-section-heading"><h2 id="pd-${id}-title">${icon({similar:"layers-2",together:"shopping-bag",recommended:"sparkles",recent:"history"}[id])}${title}</h2>${id === "similar" && data.categories.find((c) => c.id === product.categoryId)?.url ? `<a href="${esc(localUrl(data.categories.find((c) => c.id === product.categoryId).url))}">Hamısına bax${icon("arrow-right")}</a>` : ""}</div><div class="pd-related-grid" data-pd-group="${id}"></div></section>`,
      )
      .join("");
    groups.forEach(([id, , items]) =>
      shop.renderGrid(q(`[data-pd-group="${id}"]`), items, {
        variant: "minimal",
      }),
    );
  }
  function reveal() {
    observer?.disconnect();
    if (
      !("IntersectionObserver" in window) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("pd-revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0 },
    );
    root.querySelectorAll(".pd-reveal").forEach((el) => {
      el.classList.add("pd-watch");
      observer.observe(el);
    });
  }
  function render() {
    lookup?.destroy();
    clearTimeout(feedbackTimer);
    chooseStoredSku();
    document.querySelector("[data-server-product]")?.remove();
    root.removeAttribute("aria-busy");
    root.classList.add("pd-loaded");
    const categories = (product.categoryPath || [])
      .slice()
      .reverse()
      .map((id) => data.categories.find((c) => c.id === id))
      .filter(Boolean);
    const leaf = categories.at(-1),
      reviews = data.reviews || [];
    root.innerHTML = `<nav class="pd-breadcrumb" aria-label="Səhifə yolu"><a href="/">Ana səhifə</a>${categories.map((c) => `${icon("chevron-right")}<a href="${esc(localUrl(c.url))}">${esc(c.name)}</a>`).join("")}${icon("chevron-right")}<span aria-current="page">${esc(product.name)}</span></nav>
      <div class="pd-layout">
        <section class="pd-gallery" aria-label="Məhsul şəkilləri">${galleryMarkup()}</section>
        ${configuration(leaf, reviews)}
        ${purchaseMarkup()}
        <div class="pd-content" id="pd-info">${detailsMarkup()}${reviewMarkup()}</div>
      </div>
      <div data-pd-recommendations></div>
      <div class="pd-sticky"><div class="pd-sticky-price"><small data-pd-mobile-label>Yekun məbləğ</small><strong data-pd-mobile-price></strong></div><button type="button" class="pd-button pd-secondary pd-mobile-add" data-pd-add aria-label="Səbətə əlavə et">${icon("shopping-cart")}</button><button type="button" class="pd-button pd-primary" data-pd-buy>${icon("zap")}<span>İndi al</span></button><span class="pd-mobile-feedback" data-pd-mobile-feedback role="status" hidden></span></div>`;
    if (needsPlayer())
      lookup = window.DigioneGame?.mountLookup(q("[data-pd-lookup]"), {
        required: true,
        game: product.game || "pubg-mobile",
      });
    document.dispatchEvent(new Event("digione:reviews-ready"));
    recommendations();
    update();
    reveal();
    favoriteState().catch(() => {});
  }
  function validQuantity() {
    const n = Number(q("[data-pd-quantity]")?.value);
    return Number.isSafeInteger(n) && n >= 1 && n <= 99 ? n : null;
  }
  function update() {
    if (!product || !q("[data-pd-price]")) return;
    const p = current(),
      old = cents(p.oldPrice ?? p.price),
      price = cents(p.price),
      discount = old > price ? Math.round(((old - price) / old) * 100) : 0;
    const available = p.inStock === true && !unavailable,
      quantity = validQuantity();
    root.classList.toggle("pd-out-of-stock", !available);
    q("[data-pd-selection]").textContent = unavailable ? "Variant seçilməyib" :
      selected?.name || product.variantLabel || product.name;
    q("[data-pd-unit]").textContent = unavailable ? "" : shop.formatPrice(price) + " / ədəd";
    q("[data-pd-price]").textContent = unavailable ? "—" : shop.formatPrice(price);
    q("[data-pd-old]").textContent = shop.formatPrice(old);
    q("[data-pd-old]").hidden = unavailable || old <= price;
    q("[data-pd-discount]").textContent = "−" + discount + "%";
    q("[data-pd-discount]").hidden = unavailable || !discount;
    q("[data-pd-saving]").textContent =
      shop.formatPrice(old - price) + " qənaət / ədəd";
    q("[data-pd-saving]").hidden = unavailable || old <= price;
    q("[data-pd-stock]").innerHTML =
      icon(available ? "circle-check" : "clock") +
      (available ? "Stokda var" : "Stokda yoxdur");
    q("[data-pd-total]").textContent = q("[data-pd-mobile-price]").textContent =
      quantity && !unavailable ? shop.formatPrice(price * quantity) : "—";
    const playerReady =
      !needsPlayer() ||
      (product.game === "pubg-mobile" || !product.game
        ? window.DigioneGame?.current().verified
        : window.DigioneGame?.current(product.game).valid);
    root.querySelectorAll("[data-pd-add],[data-pd-buy]").forEach((b) => {
      b.disabled = busy || !available || !playerReady || !quantity;
      b.classList.toggle("is-loading", busy);
      b.setAttribute("aria-busy", String(busy));
    });
    root
      .querySelectorAll("[data-pd-qty]")
      .forEach(
        (b) =>
          (b.disabled =
            busy ||
            (quantity !== null &&
              (Number(b.dataset.pdQty) < 0 ? quantity <= 1 : quantity >= 99))),
      );
    q("[data-pd-quantity]").disabled = busy;
    root
      .querySelectorAll(".pd-variant input")
      .forEach((b) => (b.disabled = busy));
    const note = unavailable
      ? "Bu variant artıq mövcud deyil. Başqa variant seç."
      : !available
        ? "Bu variant hazırda satış üçün əlçatan deyil."
        : !playerReady
          ? "Alış üçün oyunçu ID-sini təsdiqlə."
          : !quantity
            ? "Miqdar 1–99 aralığında olmalıdır."
            : "Qiymət və stok sifariş zamanı serverdə təsdiqlənir.";
    q("[data-pd-purchase-note]").textContent = note;
    q("[data-pd-mobile-label]").textContent = !available
      ? "Stokda yoxdur"
      : !playerReady
        ? "ID tələb olunur"
        : "Yekun məbləğ";
    q("[data-pd-meta]").innerHTML = [
      ["package-check", "Çatdırılma", delivery()],
      ["globe", "Region", p.region || product.region],
      ["clock", "Abunəlik", duration()],
    ]
      .filter(([, , value]) => value)
      .map(
        ([symbol, label, value]) =>
          `<div>${icon(symbol)}<span><small>${label}</small><strong>${esc(value)}</strong></span></div>`,
      )
      .join("");
    q("[data-pd-benefit]").innerHTML = unavailable ? "" : benefits();
    if (q("[data-pd-facts]")) q("[data-pd-facts]").innerHTML = facts();
  }
  function clearFeedback() {
    clearTimeout(feedbackTimer);
    for (const sel of [
      "[data-pd-error]",
      "[data-pd-success]",
      "[data-pd-mobile-feedback]",
    ])
      if (q(sel)) q(sel).hidden = true;
    root
      .querySelectorAll("[data-pd-add]")
      .forEach((b) => b.classList.remove("is-added"));
  }
  function feedback(message, error = false, added = false) {
    clearFeedback();
    const el = q(error ? "[data-pd-error]" : "[data-pd-success]");
    el.textContent = message;
    el.hidden = false;
    const mobile = q("[data-pd-mobile-feedback]");
    mobile.textContent = message;
    mobile.hidden = false;
    mobile.dataset.error = String(error);
    if (!error) {
      if (added)
        root
          .querySelectorAll("[data-pd-add]")
          .forEach((b) => b.classList.add("is-added"));
      feedbackTimer = setTimeout(clearFeedback, 3200);
    }
  }
  async function favoriteState() {
    await shop.favoritesReady();
    const b = q("[data-pd-favorite]");
    if (!b) return;
    const saved = shop.getFavorites().includes(product.id);
    b.setAttribute("aria-pressed", String(saved));
    b.setAttribute(
      "aria-label",
      saved ? "Favorilərdən çıxar" : "Favorilərə əlavə et",
    );
  }
  async function purchase(buy) {
    if (busy || unavailable || current().inStock !== true || !validQuantity())
      return;
    clearFeedback();
    busy = true;
    update();
    const key = cartKey(),
      quantity = validQuantity();
    let addedLocally = false,
      navigating = false;
    try {
      if (needsPlayer())
        window.DigioneGame.orderAccount(product.game || "pubg-mobile");
      const user = await api.session();
      if (!user) {
        navigating = true;
        location.assign(
          "/login?next=" +
            encodeURIComponent(location.pathname + location.search),
        );
        return;
      }
      await window.DigioneCartSync?.ready();
      if (!shop.cartProducts.some((p) => p.id === key))
        throw Error(
          "Məhsul məlumatı yenilənib. Səhifəni yenilə və təkrar seç.",
        );
      const cart = shop.getCart();
      if ((cart[key] || 0) + quantity > 99)
        throw Error("Bu məhsuldan maksimum 99 ədəd seçilə bilər.");
      cart[key] = (cart[key] || 0) + quantity;
      shop.setCart(cart);
      addedLocally = true;
      await window.DigioneCartSync?.flush();
      feedback("Səbətə əlavə edildi", false, true);
      window.DigioneNotify?.show({
        title: "Səbətə əlavə edildi",
        message: product.name,
        sound: false,
      });
      if (buy) {
        navigating = true;
        location.assign("/checkout");
      }
    } catch (e) {
      feedback(
        addedLocally
          ? "Məhsul yerli səbətə əlavə edildi, sinxronlaşma tamamlanmadı. Səbəti yoxla."
          : e.message || "Əməliyyat tamamlanmadı.",
        true,
      );
    } finally {
      if (!navigating) {
        busy = false;
        update();
      }
    }
  }
  function showImage(index) {
    galleryIndex = (index + gallery.length) % gallery.length;
    const img = q("[data-pd-image]");
    if (!img) return;
    delete img.dataset.fallback;
    const sources = responsiveImage(gallery[galleryIndex]);
    if (sources) {
      img.sizes = artSizes;
      img.srcset = sources;
    } else {
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
    }
    img.src = gallery[galleryIndex];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && img.animate)
      img.animate([{ opacity: .55, transform: "scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 190 });
    const thumb = q(`[data-pd-thumb="${galleryIndex}"]`);
    if (thumb) {
      const strip = thumb.parentElement;
      const offset = thumb.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      if (offset < 0 || offset + thumb.offsetWidth > strip.clientWidth)
        strip.scrollBy({ left: offset - (strip.clientWidth - thumb.offsetWidth) / 2, behavior: reduced ? "instant" : "smooth" });
    }
    root
      .querySelectorAll("[data-pd-thumb]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          String(Number(b.dataset.pdThumb) === galleryIndex),
        ),
      );
    if (q("[data-pd-gallery-count]"))
      q("[data-pd-gallery-count]").textContent =
        galleryIndex + 1 + " / " + gallery.length;
  }
  function selectVariant(index) {
    if (busy || !product.variants?.[index]) return;
    selected = product.variants[index];
    unavailable = false;
    const url = new URL(location.href);
    url.searchParams.set("variant", selected.sku);
    history.replaceState(history.state, "", url);
    q(".pd-gallery").innerHTML = galleryMarkup();
    favoriteState().catch(() => {});
    clearFeedback();
    update();
    const selection = q(".pd-selection-icon");
    if (selection.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      selection.animate([{ transform: "scale(.88) rotate(-12deg)" }, { transform: "none" }], { duration: 260 });
    const price = q("[data-pd-price]");
    price.classList.remove("pd-price-change");
    void price.offsetWidth;
    price.classList.add("pd-price-change");
  }
  function selectTab(tab) {
    root.querySelectorAll("[data-pd-tab]").forEach((b) => {
      b.setAttribute("aria-selected", String(b === tab));
      b.tabIndex = b === tab ? 0 : -1;
      q("#pd-panel-" + b.dataset.pdTab).hidden = b !== tab;
    });
  }
  root.addEventListener("digione:player-state", update);
  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-pd-quantity]")) update();
  });
  root.addEventListener("change", (e) => {
    if (e.target.matches("input[name=pd-variant]"))
      selectVariant(Number(e.target.value));
  });
  root.addEventListener("click", async (e) => {
    const qty = e.target.closest("[data-pd-qty]");
    if (e.target.closest(".pd-intro") && q('[data-pd-tab="about"]'))
      selectTab(q('[data-pd-tab="about"]'));
    if (qty) {
      q("[data-pd-quantity]").value = Math.max(
        1,
        Math.min(99, (validQuantity() || 1) + Number(qty.dataset.pdQty)),
      );
      update();
    }
    const family = e.target.closest("[data-pd-family]");
    if (family && busy) {
      e.preventDefault();
      return;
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
    if (e.target.closest("[data-pd-share]")) {
      const url = location.href.split("#")[0];
      try {
        if (navigator.share)
          await navigator.share({ title: product.name, url });
        else if (navigator.clipboard) {
          await navigator.clipboard.writeText(url);
          feedback("Məhsul linki kopyalandı");
        } else throw Error("copy");
      } catch (err) {
        if (err.name !== "AbortError") {
          const d = document.createElement("dialog");
          d.className = "pd-share-dialog";
          d.innerHTML = `<h2>Məhsulu paylaş</h2><label>Link<input readonly value="${esc(url)}"></label><button type="button" class="pd-button pd-secondary">Bağla</button>`;
          document.body.append(d);
          d.querySelector("button").onclick = () => d.close();
          d.addEventListener("close", () => d.remove(), { once: true });
          d.showModal();
          d.querySelector("input").select();
        }
      }
    }
    const thumb = e.target.closest("[data-pd-thumb]");
    if (thumb) showImage(Number(thumb.dataset.pdThumb));
    const arrow = e.target.closest("[data-pd-gallery-step]");
    if (arrow) showImage(galleryIndex + Number(arrow.dataset.pdGalleryStep));
    if (e.target.closest("[data-pd-zoom]")) {
      if (touchStart?.swiped) {
        touchStart = null;
        return;
      }
      const d = document.createElement("dialog");
      d.className = "pd-gallery-dialog";
      d.setAttribute("aria-label", "Məhsul şəkli");
      d.innerHTML = `<button class="dg-secondary" type="button" aria-label="Şəkli bağla">${icon("x")}</button><img src="${esc(q("[data-pd-image]").src)}" alt="${esc(product.name)}">`;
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
  root.addEventListener(
    "touchstart",
    (e) => {
      if (e.target.closest(".pd-visual"))
        touchStart = {
          x: e.changedTouches[0].clientX,
          y: e.changedTouches[0].clientY,
        };
    },
    { passive: true },
  );
  root.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart || !e.target.closest(".pd-visual")) return;
      const dx = e.changedTouches[0].clientX - touchStart.x,
        dy = e.changedTouches[0].clientY - touchStart.y;
      if (
        gallery.length > 1 &&
        Math.abs(dx) > 45 &&
        Math.abs(dx) > Math.abs(dy) * 1.5
      ) {
        showImage(galleryIndex + (dx < 0 ? 1 : -1));
        touchStart.swiped = true;
        setTimeout(() => {
          touchStart = null;
        }, 300);
      } else touchStart = null;
    },
    { passive: true },
  );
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
    if (b.disabled) return;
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
        e.target.removeAttribute("srcset");
        e.target.src = fallback;
      }
    },
    true,
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      busy = false;
      update();
    }
  });
  function routeId() {
    const requested = new URLSearchParams(location.search).get("variant");
    const match = shop.products.find(
      (p) => p.url?.split("?")[0] === location.pathname,
    );
    const family =
      match?.familySlug &&
      shop.products.find(
        (p) => p.id === requested && p.familySlug === match.familySlug,
      );
    return (
      family?.id ||
      match?.id ||
      decodeURIComponent(location.pathname.split("/").filter(Boolean).pop())
    );
  }
  window.addEventListener("popstate", () => {
    if (!busy) void load();
  });
  async function load() {
    const version = ++loadVersion;
    root.setAttribute("aria-busy", "true");
    try {
      const incoming = await api.request(
        "products/" + encodeURIComponent(routeId()),
      );
      if (version !== loadVersion) return;
      data = incoming;
      product = data.product;
      // Legacy family URLs can resolve to a representative; keep the requested original product ID.
      const requested = new URLSearchParams(location.search).get("variant");
      if (
        requested &&
        requested !== product.id &&
        data.familyVariants?.some((v) => v.productId === requested)
      ) {
        data = await api.request("products/" + encodeURIComponent(requested));
        if (version !== loadVersion) return;
        product = data.product;
      }
      document.title = (product.seoTitle || product.name) + " · Digione";
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute(
          "content",
          product.seoDescription || product.description || product.name,
        );
      render();
      if (!product.isSample) {
        const id = product.id;
        api
          .session()
          .then(
            (user) =>
              user &&
              api.request("rewards/views", {
                method: "POST",
                body: { product: id },
              }),
          )
          .catch(() => {});
      }
    } catch (e) {
      if (version !== loadVersion) return;
      root.removeAttribute("aria-busy");
      root.innerHTML = `<div class="pd-alert"><h1>Məhsul yüklənmədi</h1><p>${esc(e.message)}</p><button class="pd-button pd-primary" type="button" data-pd-retry>Yenidən cəhd et</button> <a href="/">Ana səhifə</a></div>`;
      q("[data-pd-retry]").onclick = load;
    }
  }
  void load();
})();
