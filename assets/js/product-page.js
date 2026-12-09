(() => {
  "use strict";
  const root = document.querySelector("[data-product-page]"),
    api = window.DigioneApi,
    shop = window.DigioneShop;
  if (!root || !api || !shop) return;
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
  const image = (v) =>
    /^[a-z0-9-]+$/.test(v || "")
      ? "/assets/images/products/" + v + "-800.webp"
      : /^(https:\/\/|\/?(?:assets|uploads)\/)/.test(v || "")
        ? v.replace(/^assets\//, "/assets/")
        : "/assets/brands/digione-mark-light.png";
  let data,
    product,
    selected,
    lookup,
    busy = false,
    variantUnavailable = false;
  const selectedSku = () =>
    new URLSearchParams(location.search).get("variant") || "";
  const key = () =>
    selected?.productId ||
    product.id + (selected?.sku ? "::" + encodeURIComponent(selected.sku) : "");
  function current() {
    return selected || product;
  }
  function tabs() {
    const texts = [
      [
        "about",
        "Məhsul haqqında",
        product.description ||
          "Bu məhsul haqqında əlavə məlumat üçün dəstək bölməsinə müraciət edə bilərsən.",
      ],
      [
        "guide",
        "İstifadə təlimatı",
        product.instructions ||
          "İstifadə təlimatı hələ əlavə edilməyib. Alışdan əvvəl region və aktivləşdirmə şərtlərini dəstəklə dəqiqləşdir.",
      ],
      [
        "delivery",
        "Çatdırılma",
        product.deliveryTime
          ? `Çatdırılma müddəti: ${product.deliveryTime}`
          : product.delivery === "automatic"
            ? "Ödəniş təsdiqləndikdən sonra mövcud aktivləşdirmə kodu şəxsi hesabda təqdim olunur."
            : "Ödəniş təsdiqləndikdən sonra sifariş operator tərəfindən hazırlanır. Çatdırılma müddətini dəstəklə dəqiqləşdir.",
      ],
      [
        "refund",
        "Geri ödəniş",
        product.refundPolicy ||
          "Geri ödəniş şərtləri üçün qüvvədə olan müqavilələri nəzərdən keçir və dəstəklə əlaqə saxla.",
      ],
      ["reviews", "Müştəri rəyləri", ""],
      ["faq", "Suallar", ""],
    ];
    return `<section class="pd-tabs"><div class="pd-tablist" role="tablist" aria-label="Məhsul məlumatları">${texts.map(([id, label], i) => `<button role="tab" id="pd-tab-${id}" aria-controls="pd-panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-pd-tab="${id}">${label}</button>`).join("")}</div>${texts.map(([id, label, text], i) => `<div class="pd-panel" role="tabpanel" id="pd-panel-${id}" aria-labelledby="pd-tab-${id}" tabindex="0" ${i ? "hidden" : ""}><h2>${label}</h2>${id === "reviews" ? reviews() : id === "faq" ? faq() : esc(text)}${id === "refund" ? '<p><a href="/legal">Müqavilələr və məxfilik →</a></p>' : ""}</div>`).join("")}</section>`;
  }
  function reviews() {
    return `${data.reviews.length ? data.reviews.map((r) => `<article class="pd-review"><strong>${esc(r.name)}</strong> · ${Number(r.rating)}/5<p>${esc(r.text)}</p></article>`).join("") : "<p>Bu məhsul üçün dərc edilmiş rəy yoxdur.</p>"}<form class="pd-review-form" data-pd-review><h3>Alışın barədə rəy yaz</h3><label>Adın<input name="fullName" autocomplete="name" required minlength="3" maxlength="80"></label><label>Qiymətləndirmə<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} / 5</option>`).join("")}</select></label><label>Rəyin<textarea name="text" required minlength="20" maxlength="600" rows="3"></textarea></label><small>Rəylər tamamlanmış alışdan sonra göndərilir və yoxlanıldıqdan sonra dərc olunur.</small><button class="dg-primary">Rəyi göndər</button><p role="status" data-review-status></p></form>`;
  }
  function faq() {
    const list = (window.DigioneCommunityData?.faq || []).filter(
      (q) => q.active !== false,
    );
    return list.length
      ? list
          .map(
            (q) =>
              `<details><summary>${esc(q.question || q.title)}</summary><p>${esc(q.answer || q.text)}</p></details>`,
          )
          .join("")
      : '<p>Bu məhsul barədə sualın var? <a href="/support">Dəstəyə müraciət et</a>.</p>';
  }
  function render() {
    document.querySelector("[data-server-product]")?.remove();
    const variants = product.variants || [];
    selected =
      variants.find((v) => v.sku === selectedSku()) ||
      variants.find((v) => v.productId === product.id) ||
      variants.find((v) => v.inStock) ||
      variants[0] ||
      null;
    root.innerHTML = `<nav class="pd-breadcrumb" aria-label="Səhifə yolu"><a href="/">Ana səhifə</a><span>›</span>${data.categories
      .slice()
      .reverse()
      .map(
        (c) =>
          `<a href="${esc(c.url)}">${esc(c.name)}</a><span>›</span>`,
      )
      .join(
        "",
      )}<span>${esc(product.name)}</span></nav><div class="pd-layout"><section aria-label="Məhsul şəkilləri"><button class="pd-zoom" data-pd-zoom aria-label="Şəkli böyüt"><img class="pd-art" data-pd-image src="${esc(image(current().image || product.image))}" alt="${esc(product.name)}" width="800" height="700" fetchpriority="high"></button><div class="pd-thumbs">${[...new Set([product.image, ...(product.gallery || [])].filter(Boolean))].map((v, i) => `<button data-pd-thumb="${esc(image(v))}" aria-label="${i + 1}-ci şəkil"><img src="${esc(image(v))}" alt="" width="72" height="60" loading="lazy"></button>`).join("")}</div><p class="pd-note">${esc(data.categories[0]?.name || "Rəqəmsal məhsul")} · Şəkli böyütmək üçün toxun.</p></section><section class="pd-info"><span class="pd-kicker">DIGIONE · RƏQƏMSAL SEÇİMİN</span><h1>${esc(product.name)}</h1><div class="pd-proof"><span>${Number(product.salesCount || 0)} təsdiqlənmiş satış</span><span>${data.rating ? `${data.rating.toFixed(1)} / 5 · ${data.reviews.length} rəy` : "Hələ qiymətləndirilməyib"}</span></div>${product.isSample ? '<p class="pd-alert">Bu məhsul sınaq kataloquna aiddir.</p>' : ""}<div class="pd-price" aria-live="polite"><strong data-pd-price></strong><s data-pd-old></s><span class="pd-discount" data-pd-discount></span></div><dl class="pd-facts"><div><dt>Stok</dt><dd data-pd-stock></dd></div><div><dt>Region</dt><dd data-pd-region></dd></div><div><dt>Çatdırılma</dt><dd>${esc(product.deliveryTime || (product.delivery === "automatic" ? "Ödəniş təsdiqindən sonra" : "Operator tərəfindən"))}</dd></div><div><dt>Məhsul növü</dt><dd>Rəqəmsal məhsul</dd></div></dl>${
      variants.length
        ? `<div class="pd-selectors">${["region", "currency"]
            .map((field) => {
              const values = [
                ...new Set(variants.map((v) => v[field]).filter(Boolean)),
              ];
              return values.length
                ? `<label>${field === "region" ? "Region" : "Valyuta"}<select data-pd-filter="${field}"><option value="">Hamısı</option>${values.map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>`
                : "";
            })
            .join(
              "",
            )}</div><fieldset class="pd-variants"><legend>Məhsul variantını seç</legend><div class="pd-variant-grid" role="radiogroup" aria-label="Variantlar">${variants.map((v) => `<button type="button" role="radio" class="pd-variant" data-pd-sku="${esc(v.sku)}" aria-checked="false" ${v.inStock ? "" : "disabled"}><strong>${esc(v.name)}</strong><span>${money(v.price)}${v.inStock ? "" : " · Stokda yoxdur"}</span></button>`).join("")}</div></fieldset>`
        : ""
    }<div data-pd-lookup></div><div class="pd-actions"><div class="pd-qty"><button data-pd-qty="-1" aria-label="Miqdarı azalt">−</button><input type="number" value="1" min="1" max="99" aria-label="Miqdar" data-pd-quantity><button data-pd-qty="1" aria-label="Miqdarı artır">+</button></div><button class="dg-secondary" data-pd-favorite aria-pressed="false">♡ Seçilmişlər</button><button class="dg-primary" data-pd-add>Səbətə əlavə et</button><button class="dg-secondary" data-pd-buy>İndi al →</button></div><p class="pd-error" data-pd-error role="alert" hidden></p><p class="pd-note">Yekun məbləğ və stok sifariş zamanı yenidən təsdiqlənir.</p></section></div>${tabs()}<section class="pd-related"><h2>Oxşar məhsullar</h2><div class="pd-related-grid" data-pd-related></div></section><div class="pd-sticky"><div><small>Seçilmiş variant</small><strong data-pd-mobile-price></strong></div><button class="dg-primary" data-pd-add>Səbətə əlavə et</button></div>`;
    if (product.game === "pubg-mobile")
      lookup = window.DigioneGame?.mountLookup(
        root.querySelector("[data-pd-lookup]"),
        { required: true },
      );
    const related = data.related
      .map((p) => shop.products.find((v) => v.id === p.id))
      .filter(Boolean);
    shop.renderGrid(root.querySelector("[data-pd-related]"), related, {
      variant: "minimal",
    });
    if (!related.length) root.querySelector(".pd-related").hidden = true;
    update(true);
    favoriteState().catch(() => {});
  }
  function update(syncUrl = true) {
    root.classList.toggle('pd-out-of-stock',current().inStock===false);
    const zoom=root.querySelector('.pd-zoom');
    if(zoom&&!zoom.querySelector('.dg-stock-stamp')){const stamp=document.createElement('span');stamp.className='dg-stock-stamp';stamp.textContent='STOKDA YOXDUR';zoom.append(stamp);}
    const p = current(),
      old = Number(p.oldPrice || p.price),
      discount = old > p.price ? Math.round(((old - p.price) / old) * 100) : 0;
    const sample = p.isSample ?? product.isSample;
    let sampleNote = root.querySelector(".pd-alert");
    if (sample && !sampleNote) {
      sampleNote = document.createElement("p");
      sampleNote.className = "pd-alert";
      root.querySelector(".pd-proof").after(sampleNote);
    }
    if (sampleNote) {
      sampleNote.hidden = !sample;
      sampleNote.textContent =
        "Demo məhsuldur. Göstərilən qiymət nümunədir, real alış aktiv deyil.";
    }
    root.querySelector("[data-pd-price]").textContent = money(p.price);
    root.querySelector("[data-pd-mobile-price]").textContent = money(p.price);
    root.querySelector("[data-pd-old]").textContent = money(old);
    root.querySelector("[data-pd-old]").hidden = !discount;
    root.querySelector("[data-pd-discount]").textContent = "−" + discount + "%";
    root.querySelector("[data-pd-discount]").hidden = !discount;
    root.querySelector("[data-pd-stock]").textContent = sample
      ? "Demo · Satışda deyil"
      : p.inStock
        ? "Stokda var"
        : "Stokda yoxdur";
    root.querySelector("[data-pd-region]").textContent =
      p.region || product.region || "Dəqiqləşdirilməlidir";
    root.querySelector("[data-pd-image]").src = image(p.image || product.image);
    root.querySelectorAll("[data-pd-sku]").forEach((b) => {
      b.setAttribute("aria-checked", String(b.dataset.pdSku === selected?.sku));
      b.tabIndex = b.dataset.pdSku === selected?.sku ? 0 : -1;
    });
    root
      .querySelectorAll("[data-pd-add],[data-pd-buy]")
      .forEach((b) => (b.disabled = busy || !p.inStock || variantUnavailable));
    if (syncUrl) {
      const url = new URL(location.href);
      if(selected?.productId&&selected.url){url.pathname=new URL(selected.url,location.origin).pathname;url.searchParams.delete('variant');}
      else if (selected) url.searchParams.set("variant", selected.sku);
      else url.searchParams.delete("variant");
      history.replaceState(null, "", url);
      document.querySelector('link[rel="canonical"]')?.setAttribute('href',url.origin+url.pathname);
    }
  }
  async function favoriteState() {
    await shop.favoritesReady();
    const b = root.querySelector("[data-pd-favorite]");
    if (b)
      b.setAttribute(
        "aria-pressed",
        String(shop.getFavorites().includes(selected?.productId || product.id)),
      );
  }
  async function purchase(buy) {
    if (busy || variantUnavailable || !current().inStock) return;
    busy = true;
    update(false);
    const error = root.querySelector("[data-pd-error]");
    error.hidden = true;
    try {
      const user = await api.session();
      if (!user) {
        location.assign(
          "/login?next=" +
            encodeURIComponent(location.pathname + location.search),
        );
        return;
      }
      await window.DigioneCartSync?.ready();
      if (product.game === "pubg-mobile") window.DigioneGame.orderAccount();
      const qty = Number(root.querySelector("[data-pd-quantity]").value);
      if (!Number.isSafeInteger(qty) || qty < 1 || qty > 99)
        throw Error("Miqdar 1–99 aralığında olmalıdır.");
      const cart = shop.getCart();
      if ((cart[key()] || 0) + qty > 99)
        throw Error("Bir variantdan maksimum 99 ədəd seçilə bilər.");
      cart[key()] = (cart[key()] || 0) + qty;
      shop.setCart(cart);
      await window.DigioneCartSync?.flush();
      window.DigioneNotify?.show({
        title: "Səbətə əlavə edildi",
        message: product.name + (selected ? " · " + selected.name : ""),
        sound: false,
      });
      if (buy) location.assign("/checkout");
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      busy = false;
      update(false);
    }
  }
  root.addEventListener("click", async (event) => {
    const sku = event.target.closest("[data-pd-sku]");
    if (sku) {
      variantUnavailable = false;
      selected = product.variants.find((v) => v.sku === sku.dataset.pdSku);
      update();
    }
    const qty = event.target.closest("[data-pd-qty]");
    if (qty) {
      const input = root.querySelector("[data-pd-quantity]");
      input.value = Math.max(
        1,
        Math.min(99, (Number(input.value) || 1) + Number(qty.dataset.pdQty)),
      );
    }
    if (event.target.closest("[data-pd-add]")) await purchase(false);
    if (event.target.closest("[data-pd-buy]")) await purchase(true);
    const favorite = event.target.closest("[data-pd-favorite]");
    if (favorite) {
      favorite.disabled = true;
      try {
        await shop.toggleFavorite(selected?.productId || product.id);
        await favoriteState();
      } catch (e) {
        window.DigioneNotify?.show({
          title: "Seçilmişlər yenilənmədi",
          message: e.message,
          tone: "warning",
        });
      } finally {
        favorite.disabled = false;
      }
    }
    const thumb = event.target.closest("[data-pd-thumb]");
    if (thumb)
      root.querySelector("[data-pd-image]").src = thumb.dataset.pdThumb;
    if (event.target.closest("[data-pd-zoom]")) {
      const d = document.createElement("dialog");
      d.className = "pd-gallery-dialog";
      d.innerHTML = `<button class="dg-secondary" aria-label="Şəkli bağla">Bağla ×</button><img src="${esc(root.querySelector("[data-pd-image]").src)}" alt="${esc(product.name)}">`;
      document.body.append(d);
      d.querySelector("button").onclick = () => d.close();
      d.addEventListener("click", (e) => {
        if (e.target === d) d.close();
      });
      d.addEventListener("close", () => d.remove(), { once: true });
      d.showModal();
    }
    const tab = event.target.closest("[data-pd-tab]");
    if (tab) selectTab(tab);
  });
  function selectTab(tab) {
    root.querySelectorAll("[data-pd-tab]").forEach((b) => {
      b.setAttribute("aria-selected", String(b === tab));
      b.tabIndex = b === tab ? 0 : -1;
      root.querySelector("#pd-panel-" + b.dataset.pdTab).hidden = b !== tab;
    });
  }
  root.addEventListener("keydown", (event) => {
    if (
      !event.target.matches("[data-pd-tab]") ||
      !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
    )
      return;
    event.preventDefault();
    const list = [...root.querySelectorAll("[data-pd-tab]")],
      i = list.indexOf(event.target),
      n =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? list.length - 1
            : (i + (event.key === "ArrowRight" ? 1 : -1) + list.length) %
              list.length;
    selectTab(list[n]);
    list[n].focus();
  });
  root.addEventListener("keydown", (event) => {
    if (
      !event.target.matches("[data-pd-sku]") ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    const list = [...root.querySelectorAll("[data-pd-sku]")].filter(
        (b) => !b.disabled && !b.hidden,
      ),
      i = list.indexOf(event.target),
      next =
        list[
          (i +
            (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) +
            list.length) %
            list.length
        ];
    next?.click();
    next?.focus();
  });
  root.addEventListener("change", (event) => {
    if (!event.target.matches("[data-pd-filter]")) return;
    root.querySelectorAll("[data-pd-sku]").forEach((b) => {
      const v = product.variants.find((v) => v.sku === b.dataset.pdSku);
      b.hidden = [...root.querySelectorAll("[data-pd-filter]")].some(
        (s) => s.value && v[s.dataset.pdFilter] !== s.value,
      );
    });
    const available = [...root.querySelectorAll("[data-pd-sku]")].filter(
      (b) => !b.hidden && !b.disabled,
    );
    variantUnavailable = !available.length;
    if (
      available.length &&
      !available.some((b) => b.dataset.pdSku === selected?.sku)
    )
      selected = product.variants.find(
        (v) => v.sku === available[0].dataset.pdSku,
      );
    update();
    const error = root.querySelector("[data-pd-error]");
    error.hidden = !variantUnavailable;
    if (variantUnavailable)
      error.textContent = "Bu region və valyuta üçün stokda variant yoxdur.";
  });
  root.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-pd-review]");
    if (!form) return;
    event.preventDefault();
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
    } catch (e) {
      status.textContent = e.message;
    } finally {
      b.disabled = false;
    }
  });
  window.addEventListener("popstate", () => {
    if (product) {
      selected = product.variants.find((v) => v.sku === selectedSku()) || null;
      update(false);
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
  async function load() {
    try {
      data = await api.request(
        "products/" +
          encodeURIComponent(
            shop.products.find(p=>p.url?.split('?')[0]===location.pathname)?.id || decodeURIComponent(
              location.pathname.split("/").filter(Boolean).pop(),
            ),
          ),
      );
      product = data.product;
      if (data.familyVariants?.length) {
        product = {
          ...product,
          name: product.familyName || product.name,
          variants: data.familyVariants,
        };
      }
      document.title = (product.seoTitle || product.name) + " · Digione";
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute(
          "content",
          product.seoDescription || product.description || product.name,
        );
      render();
    } catch (e) {
      root.innerHTML = `<div class="pd-alert"><h1>Məhsul yüklənmədi</h1><p>${esc(e.message)}</p><button class="dg-primary" data-pd-retry>Yenidən cəhd et</button> <a href="/">Ana səhifə</a></div>`;
      root.querySelector("[data-pd-retry]").onclick = load;
    }
  }
  void load();
})();
