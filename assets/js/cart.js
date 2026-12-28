/* One customer cart view for the page, quick cart and checkout. */
(() => {
  "use strict";
  const shop = window.DigioneShop;
  if (!shop?.getCart || !shop.setCart) return;
  const instances = new WeakMap(),
    products = new Map(
      (shop.cartProducts || shop.products).map((p) => [p.id, p]),
    );
  const categories = new Map(
    (window.DigioneCategories || []).map((c) => [c.id, c.name]),
  );
  const esc = (value) =>
    String(value ?? "").replace(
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
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const money = (cents) => shop.formatPrice(cents);
  // Shared payment cards: only methods returned by the server can be selected.
  function paymentCards(methods, pending = [], selected = "", name = "paymentMethod", formId = "") {
    const details = {
      wallet: ["wallet-cards", "Hesabındakı vəsaitlə dərhal ödə"],
      epoint_widget: ["wallet-cards", "Cihazındakı rəqəmsal cüzdanla ödə"],
      epoint: ["wallet-cards", "Bank kartı ilə ödəniş"],
      fizza: ["wallet-cards", "Fizza Pay vasitəsilə ödəniş"],
      manual: ["building-2", "Köçürmə məlumatları sifarişdən sonra göstəriləcək"],
      sandbox: ["code-xml", "Yalnız sınaq · real vəsait tutulmur"],
      giftcard: ["gift", "Hədiyyə kartı ilə ödəniş"],
    };
    const logos={epoint:"epoint.svg",wallet:"digione-mark-dark.png?v=gold-1"};
    const mark = (id) => `<span class="ct-pay-icon" aria-hidden="true">${logos[id]?`<img alt="" src="/assets/brands/${logos[id]}">`:icon(details[id]?.[0] || "wallet-cards")}</span>`;
    const cards = methods.map(m => {
      const unavailable = m.available === false && m.id !== "giftcard";
      return `<label class="ct-pay-card ct-pay-card--${esc(m.id)}${unavailable ? " is-unavailable" : ""}"><input type="radio" name="${esc(name)}" value="${esc(m.id)}" ${formId ? `form="${esc(formId)}"` : ""} ${m.id === selected && !unavailable ? "checked" : ""} ${unavailable ? "disabled" : ""}>${mark(m.id)}<span class="ct-pay-copy"><strong>${esc(m.name)}${Number.isInteger(m.feeBps)?` <em class="ct-rate">${m.feeBps/100}% komissiya</em>`:""}</strong><small>${esc(details[m.id]?.[1] || "Ödəniş provayderi")}</small>${m.id === "wallet" ? `<span class="ct-pay-balance"><small>Mövcud balans</small><b>${money(m.balanceCents)}</b></span>${unavailable ? `<span class="ct-pay-warning">${icon("info")} ${m.shortfallCents > 0 ? `Çatışmayan məbləğ: ${money(m.shortfallCents)}` : "Balans kifayət etmir"}</span>` : ""}` : unavailable ? '<span class="ct-pay-warning">Hazırda əlçatan deyil</span>' : ""}</span><span class="ct-pay-radio" aria-hidden="true">${icon("circle-check")}</span></label>${m.id==="wallet" && unavailable?'<a class="ct-add-money" href="/balance">Balansı artır →</a>':""}${m.id==="giftcard"?`<div class="ct-gift-entry"><input aria-label="Hədiyyə kartının kodu" placeholder="Kart kodu" autocomplete="off" maxlength="128"><button type="button" data-gift-apply>Tətbiq et</button><small role="status">Giftcard xidməti hələ aktiv deyil.</small></div>`:""}`;
    }).join("");
    const inactive = pending.map(m => `<div class="ct-pay-card ct-pay-card--pending" aria-disabled="true">${mark(m.id)}<span class="ct-pay-copy"><strong>${esc(m.name)}</strong><small>${esc(m.message || "Bu ödəniş üsulu hazırda aktiv deyil.")}</small><span class="ct-pay-pending-label">${icon("lock-keyhole")} Hazırlanır</span></span><span class="ct-pay-radio" aria-hidden="true">${icon("lock-keyhole")}</span></div>`).join("");
    return `<legend class="ct-pay-legend">Ödəniş üsulunu seç</legend><div class="ct-pay-grid">${cards}${inactive}</div>${!methods.some(m => m.available !== false) ? `<p class="ct-pay-empty">${icon("info")} Hazırda istifadə edə biləcəyin ödəniş üsulu yoxdur.</p>` : ""}${methods.some(m => m.id === "sandbox") ? '<p class="ct-sandbox-note"><strong>TEST REJİMİ</strong> · Pul tutulmur və real məhsul çatdırılmır.</p>' : ""}`;
  }
  document.addEventListener("keydown",event=>{
    if(event.key==="Enter" && event.target.matches(".ct-gift-entry input")){
      event.preventDefault();
      event.target.nextElementSibling.click();
    }
  });
  document.addEventListener("click",event=>{
    const apply=event.target.closest("[data-gift-apply]");
    if(!apply)return;
    const field=apply.previousElementSibling;
    apply.nextElementSibling.textContent=field.value.trim()?"Xidmət aktiv deyil. Kod göndərilmədi.":"Kart kodunu daxil edin.";
    field.value="";
  });
  function image(product) {
    const value = String(product.image || "");
    return /^[a-z0-9-]+$/.test(value)
      ? `/assets/images/products/${value}-400.webp`
      : /^(?:https:\/\/|\/?(?:assets|uploads)\/)/.test(value)
        ? value.startsWith("https://")
          ? value
          : "/" + value.replace(/^\//, "")
        : "/assets/brands/digione-mark-light.png?v=gold-1";
  }
  function entries() {
    return Object.entries(shop.getCart())
      .map(([id, quantity]) => ({ product: products.get(id), id, quantity }))
      .filter((item) => item.product);
  }
  function mount(host, options = {}) {
    instances.get(host)?.destroy();
    const mode = options.mode || "page",
      checkout = mode === "checkout",
      modal = mode === "modal",
      abort = new AbortController();
    const { signal } = abort;
    let busy = false,
      snapshot = "",
      coupon = "",
      bonus = "0";
    let features = null, familyBonus = "0", giftEnabled = false, giftMode = "account",
      giftRecipient = "", giftMessage = "", giftAnonymous = false, upsellDismissed = false, upsellGeneration = 0;
    const loginDrafts = new Map();
    function loginForm(item) {
      const values = loginDrafts.get(item.id) || {};
      const methods = window.DigioneSite?.loginMethods || [];
      return `<fieldset class="pg-lookup" data-account-login="${esc(item.id)}"><legend>${esc(item.product.name)} · Hesaba giriş ilə yükləmə</legend>
        <label>Giriş üsulu<select data-login-method required><option value="">Seçin</option>${methods.map(m => `<option${values.method === m ? " selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
        <label>E-poçt və ya istifadəçi adı<input data-login-id type="text" maxlength="254" autocomplete="off" required value="${esc(values.identifier || "")}"></label></fieldset>`;
    }
    function readLogin(field) {
      return {method:field.querySelector("[data-login-method]").value, identifier:field.querySelector("[data-login-id]").value.trim()};
    }
    const giftEligible = items => items.length && items.every(i => i.product.delivery === "automatic" && i.product.isSubscription !== "yes" && !i.product.requiresPlayerId && !i.product.loginTopup);
    let gameLookup = [];
    const destroyGameLookups = () => {
      gameLookup.forEach((controller) => controller.destroy());
      gameLookup = [];
    };
    host.classList.add("ct-surface");
    if (checkout) host.classList.add("ct-checkout-mode");
    const controller = {
      destroy() {
        abort.abort();
        clearTimeout(quoteTimer);
        quoteGeneration++;
        destroyGameLookups();
        if (instances.get(host) === controller) instances.delete(host);
      },
    };
    instances.set(host, controller);
    let paymentChoice = "";
    let quote = null,
      quotedBody = "",
      quoteGeneration = 0,
      quoteTimer;
    let appliedOffers=new Map(), pricedCart="";
    function totals() {
      const items = entries(),
        priceKey=items.map(i=>i.id).join(",");
      if(!checkout&&pricedCart===priceKey)for(const item of items){
        const cents=appliedOffers.get(item.id);
        if(cents)item.product={...item.product,cents,savedCents:item.product.oldCents-cents};
      }
      const current = items.reduce(
          (sum, item) => sum + item.product.cents * item.quantity,
          0,
        ),
        original = items.reduce(
          (sum, item) => sum + item.product.oldCents * item.quantity,
          0,
        );
      const rules = window.DigioneBonus || {},
        available = Math.max(0, Number(options.summary?.balance || 0));
      const cap = rules.active
        ? Math.max(
            0,
            Math.min(
              available,
              Math.floor((current * Number(rules.maxSpendPercent || 0)) / 100),
              current - 1,
            ),
          )
        : 0;
      const minimum = Number(rules.minimumSpend || 0),
        maxBonus = cap >= minimum ? cap : 0;
      const entered = Number(bonus),
        validBonus =
          /^\d+$/.test(bonus) &&
          Number.isSafeInteger(entered) &&
          entered <= maxBonus &&
          (entered === 0 || entered >= minimum);
      return {
        items,
        current,
        original,
        savings: original - current,
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        available,
        maxBonus,
        minimum,
        validBonus,
        spent: checkout && validBonus ? entered : 0,
      };
    }
    const heading = (info) =>
      modal
        ? `<div class="ct-page-heading ct-modal-heading"><div><span class="ct-eyebrow">SEÇİMLƏRİN BİR YERDƏ</span><h2 id="dg-local-cart-title" tabindex="-1">Səbətin<span>.</span></h2><p>${info.items.length} məhsul · ${info.count} ədəd</p></div><div class="ct-modal-actions"><a href="/cart" class="ct-text-link">Tam səhifədə aç${icon("arrow-right")}</a><button class="ct-icon-button" type="button" data-shop-action="close-cart" aria-label="Səbəti bağla">${icon("x")}</button></div></div>`
        : checkout
          ? ""
          : `<div class="ct-page-heading"><div><h1>Səbətin<span>.</span></h1></div><a class="ct-text-link" href="/#all-products">${icon("arrow-left")}Alış-verişə davam et</a></div>`;
    function render(focus, offerData) {
      if (busy || signal.aborted) return;
      host.querySelectorAll("[data-account-login]").forEach(field => loginDrafts.set(field.dataset.accountLogin, readLogin(field)));
      destroyGameLookups();
      const t = totals();
      snapshot = JSON.stringify(shop.getCart());
      host.innerHTML =
        heading(t) +
        (!t.items.length
          ? `<section class="ct-empty"><div class="ct-empty-art" aria-hidden="true"><span></span>${icon("shopping-bag")}<i>${icon("plus")}</i></div><span class="ct-eyebrow">YENİ SEÇİMLƏRƏ YER VAR</span><h2>Səbətin hələ boşdur.<br>İlk seçim səndən.</h2><p>Oyunlar, hədiyyə kartları və rəqəmsal abunəliklər arasından sənə uyğun olanı tap.</p><a class="ct-button ct-button--gold" href="/#all-products">Məhsulları kəşf et${icon("arrow-right")}</a><a class="ct-empty-link" href="/populyar.html">Populyar məhsullara bax</a></section>`
          : `
        <div class="ct-steps" aria-label="Sifariş mərhələləri"><span class="${checkout ? "is-done" : "is-current"}"><b>${checkout ? icon("circle-check") : "01"}</b>Səbət</span><i></i><span class="${checkout ? "is-current" : ""}"><b>02</b>Sifariş</span><i></i><span><b>03</b>Təsdiq</span></div>
        <div class="ct-layout"><div class="ct-main"><section class="ct-items" aria-label="Səbətdəki məhsullar"><div class="ct-items-heading"><div><h2>Seçdiyin məhsullar</h2><span>${t.items.length} məhsul · ${t.count} ədəd</span></div><button class="ct-clear" type="button" data-cart-clear>${icon("trash-2")}Təmizlə</button></div><ul class="ct-list">${t.items.map((item) => `<li class="ct-row" data-cart-row="${esc(item.id)}"><div class="ct-product"><img src="${esc(image(item.product))}" width="112" height="88" alt="${esc(item.product.name)}" loading="lazy" decoding="async"><div><span class="ct-product-category">${esc(categories.get(item.product.categoryId) || "Rəqəmsal məhsul")}</span><h3>${esc(item.product.name)}</h3><div class="ct-unit-price"><strong>${money(item.product.cents)}</strong>${item.product.savedCents > 0 ? `<s>${money(item.product.oldCents)}</s>` : ""}<small>/ ədəd</small></div></div></div><div class="ct-quantity" role="group" aria-label="${esc(item.product.name)} sayı"><button type="button" data-cart-quantity="${esc(item.id)}" data-cart-step="-1" ${item.quantity <= 1 ? "disabled" : ""} aria-label="${esc(item.product.name)} sayını azalt">${icon("minus")}</button><span aria-label="${item.quantity} ədəd">${item.quantity}</span><button type="button" data-cart-quantity="${esc(item.id)}" data-cart-step="1" ${item.quantity >= 99 ? "disabled" : ""} aria-label="${esc(item.product.name)} sayını artır">${icon("plus")}</button></div><div class="ct-line-total"><strong>${money(item.product.cents * item.quantity)}</strong>${item.product.savedCents > 0 ? `<small>${money(item.product.savedCents * item.quantity)} qənaət</small>` : ""}</div><button class="ct-remove" type="button" data-cart-remove="${esc(item.id)}" aria-label="${esc(item.product.name)} məhsulunu səbətdən sil">${icon("trash-2")}</button></li>`).join("")}</ul></section>
        <div class="ct-benefit-strip"><span>${icon("gift")}</span><div><h3>Hər seçimə əlavə bir dəyər.</h3><p>Bonus qaydalarını öyrən, növbəti alışına dəyər qat.</p></div><a href="/bonuses" aria-label="Bonus sistemi haqqında">${icon("arrow-right")}</a></div>
        ${mode === "page" ? "" : `<div class="ct-trust"><span>${icon("shield-check")}Sifarişdə qiymət yoxlaması</span><span>${icon("package-check")}Rəqəmsal məhsullar</span><a href="/support">${icon("headset")}Dəstək yanındadır</a></div>`}</div>
        <aside class="ct-summary"><div class="ct-summary-heading"><span class="ct-eyebrow">SON BİR BAXIŞ</span><h2>Sifariş xülasəsi</h2><span class="ct-summary-mark">${icon("shopping-bag")}</span></div>${checkout ? `<form data-checkout-form novalidate><div class="ct-promo"><label for="ct-coupon">Promokodun var?</label><input id="ct-coupon" name="coupon" value="${esc(coupon)}" maxlength="100" placeholder="Promokodu daxil et" autocomplete="off"><small>Promokod yazıldıqda endirim avtomatik hesablanır.</small></div><div class="ct-bonus"><div><label for="ct-bonus">Bonusla ödə</label><a href="/bonuses">${t.available} xal${icon("chevron-right")}</a></div><div class="ct-bonus-input"><input id="ct-bonus" name="bonus" type="number" min="0" max="${t.maxBonus}" step="1" value="${esc(bonus)}" ${t.maxBonus ? "" : "disabled"} aria-describedby="ct-bonus-hint ct-bonus-error"><button type="button" data-cart-bonus-max ${t.maxBonus ? "" : "disabled"}>Maksimum</button></div><small id="ct-bonus-hint">${t.maxBonus ? `Bu səbətdə ${t.minimum > 0 ? `${t.minimum}–${t.maxBonus}` : t.maxBonus + "-dək"} xal istifadə edə bilərsən.` : "Bu səbət üçün istifadə edilə bilən bonus yoxdur."}</small><small id="ct-bonus-error" class="ct-error" hidden></small></div>${summaryMarkup(t)}<p class="ct-error" data-checkout-error role="alert" hidden></p><button type="submit" class="ct-button ct-button--gold ct-submit">Sifariş yarat${icon("arrow-right")}</button><p class="ct-payment-note">Bu addımda kartından pul çəkilmir. Ödəniş məlumatları sifariş yaradıldıqdan sonra göstərilir.</p></form>` : `${summaryMarkup(t)}<a class="ct-button ct-button--gold ct-submit" href="/checkout" data-checkout-link>Sifarişə keç${icon("arrow-right")}</a><p class="ct-payment-note">Promokod və bonuslarını növbəti addımda istifadə edə bilərsən.</p>`}<div class="ct-summary-footer">${icon("shield-check")}Yekun qiymət və ehtiyat sifarişdə təsdiqlənir.</div></aside></div>`);
      if (
        checkout &&
        t.items.some((item) => item.product.requiresPlayerId === true)
      ) {
        for (const game of new Set(
          t.items
            .filter((item) => item.product.requiresPlayerId)
            .map((item) => item.product.game || "pubg-mobile"),
        )) {
          const lookup = document.createElement("div");
          host.querySelector(".ct-main").prepend(lookup);
          gameLookup.push(
            window.DigioneGame.mountLookup(lookup, { required: true, game }),
          );
        }
      }
      if (checkout && t.items.length) {
        host.querySelector(".ct-main").insertAdjacentHTML("afterbegin", t.items.filter(i => i.product.loginTopup).map(loginForm).join(""));
      }
      if (focus) {
        const target = [...host.querySelectorAll("[data-cart-quantity]")].find(
          (button) =>
            button.dataset.cartQuantity === focus.id &&
            button.dataset.cartStep === focus.step &&
            !button.disabled,
        );
        (target || host.querySelector(".ct-items-heading h2"))?.focus({
          preventScroll: true,
        });
      }
      if (t.items.length) {
        const bar = document.createElement("div");
        bar.className = "ct-mobile-checkout";
        bar.innerHTML = mode === "page"
          ? `<div aria-live="polite" aria-atomic="true"><small>Cəmi</small><strong data-cart-mobile-total>${money(t.current - t.spent)}</strong></div>
             <a class="ct-button ct-button--gold" href="/checkout">Sifarişə keç ${icon("arrow-right")}</a>`
          : `<strong data-cart-mobile-total>${money(t.current - t.spent)}</strong>${checkout
            ? '<button class="dg-primary" type="button" data-cart-mobile-submit>Yekuna keç →</button>'
            : '<a class="dg-primary" href="/checkout">Sifarişə keç →</a>'}`;
        host.append(bar);
        host.querySelectorAll("[data-cart-row]").forEach((row) => {
          const id = row.dataset.cartRow,
            move = document.createElement("button");
          move.type = "button";
          move.className = "ct-clear";
          move.dataset.cartMove = id;
          if (mode === "page") {
            move.className = "ct-move";
            move.innerHTML = icon("heart");
            move.title = "Seçilmişlərə köçür";
            move.setAttribute("aria-label", move.title);
            row.append(move);
          } else {
            move.innerHTML = icon("heart") + " Seçilmişlərə köçür";
            row.querySelector(".ct-product>div")?.append(move);
          }
          const item = t.items.find((i) => i.id === id),
            title = row.querySelector("h3");
          if (title && item) {
            const a = document.createElement("a");
            a.href = shop.productUrl(item.product);
            a.textContent = title.textContent;
            title.replaceChildren(a);
          }
        });
      }
      if (checkout) {
        const steps = host.querySelector(".ct-steps");
        if (steps) steps.innerHTML = `<span class="is-done"><b>${icon("circle-check")}</b>Səbət</span><i></i><span class="is-current" aria-current="step"><b>${icon("wallet-cards")}</b>Ödəniş</span><i></i><span><b>${icon("package-check")}</b>Təsdiq</span>`;
      }
      if (checkout) {
        const form = host.querySelector("[data-checkout-form]");
        if (form) {
          form.id = "ct-checkout-form";
          const extension = document.createElement("div");
          extension.className = "ct-extension";
          extension.innerHTML = (features?.familyBonus?.canSpend && features.familyBonus.balance > 0
            ? '<label>Ailə bonusundan istifadə <span>'+esc(features.familyBonus.balance)+' xal mövcuddur</span><input name="familyBonus" type="number" min="0" step="1" max="'+esc(features.familyBonus.balance)+'" value="'+esc(familyBonus)+'"></label><small>Yekun limit alışın məbləğinə və bonus qaydasına əsasən yoxlanılır.</small>'
            : "") + (features?.gifts && (giftEligible(t.items) || giftEnabled)
            ? '<label class="ct-extension-check"><input name="giftEnabled" type="checkbox" '+(giftEnabled?"checked":"")+'> Hədiyyə et</label><fieldset data-gift-fields '+(giftEnabled?"":"hidden")+'><legend>Hədiyyə məlumatları</legend><label>Göndərmə üsulu<select name="giftMode"><option value="account" '+(giftMode==="account"?"selected":"")+'>DIGIONE hesab ID-si</option><option value="link" '+(giftMode==="link"?"selected":"")+'>Birdəfəlik hədiyyə linki</option></select></label><label data-gift-recipient '+(giftMode==="account"?"":"hidden")+'>Alıcının hesab ID-si<input name="giftRecipient" placeholder="100001" maxlength="36" value="'+esc(giftRecipient)+'" autocomplete="off"></label><label>Şəxsi mesaj<textarea name="giftMessage" maxlength="500" rows="3">'+esc(giftMessage)+'</textarea></label><label class="ct-extension-check"><input name="giftAnonymous" type="checkbox" '+(giftAnonymous?"checked":"")+'> Adımı gizlət</label><small>Hədiyyə yalnız ödəniş və çatdırılma təsdiqləndikdən sonra qəbul edilə bilər. Səbətdəki bütün məhsullar hədiyyə olacaq.</small></fieldset>'
            : "");
          const state = document.createElement("p");
          state.className = "ct-quote";
          state.dataset.quoteStatus = "";
          state.setAttribute("role", "status");
          form.querySelector(".ct-submit").before(state);
          const paymentPanel = document.createElement("section");
          paymentPanel.className = "ct-pay-panel";
          paymentPanel.innerHTML = `<header class="ct-pay-heading"><span class="ct-pay-heading-icon">${icon("wallet-cards")}</span><div><h2>Ödəniş üsulu</h2><p>Sənə uyğun ödəniş üsulunu seç.</p></div><span class="ct-pay-secure">${icon("shield-check")} Təhlükəsiz ödəniş</span></header><fieldset class="ct-methods ct-pay-methods" data-quote-methods><legend class="ct-pay-legend">Ödəniş üsulunu seç</legend><p class="ct-pay-empty">Ödəniş üsulları yoxlanılır…</p></fieldset>`;
          // Keep the checkout form and legal acceptance in the summary; radio
          // inputs belong to that form via their explicit form attribute.
          host.querySelector(".ct-items").after(paymentPanel);
          const discounts = document.createElement("section");
          discounts.className = "ct-discount-panel";
          discounts.innerHTML = `<header><span class="ct-pay-heading-icon">${icon("badge-percent")}</span><div><h2>Promokod və bonuslar</h2><p>Alışına uyğun endirimlərdən istifadə et.</p></div></header>`;
          const discountFields = document.createElement("div");
          discountFields.className = "ct-discount-fields";
          discountFields.append(form.querySelector(".ct-promo"), form.querySelector(".ct-bonus"));
          discounts.append(discountFields);
          if(extension.innerHTML) discounts.append(extension);
          discounts.querySelectorAll("input, select, textarea").forEach(input=>input.setAttribute("form",form.id));
          paymentPanel.after(discounts);
          host.querySelector(".ct-benefit-strip")?.remove();
          form.querySelector(".ct-submit").textContent =
            "Müqavilələri təsdiqlə və davam et →";
          updateBonus(true);
          scheduleQuote();
        }
      }
      if (t.items.length && (!modal||t.items.length>1)) renderUpsell(offerData,focus);
    }
    async function renderUpsell(offerData,focus) {
      const generation=++upsellGeneration;
      host.querySelector("[data-upsell]")?.remove();
      if(!window.DigioneApi)return;
      const box=document.createElement("section");
      box.className="ct-upsell";box.dataset.upsell="";
      host.querySelector(checkout ? ".ct-discount-panel" : ".ct-items")?.after(box);
      try{
        const query=new URLSearchParams({items:entries().map(i=>i.id).join(","),gift:giftEnabled?"1":"0"});
        const response=offerData||await window.DigioneApi.request("upsell?"+query,{signal});
        const {rows,applied=[]}=response;
        if(signal.aborted||generation!==upsellGeneration||!box.isConnected)return;
        if(!checkout&&!offerData){
          const key=query.get("items");
          const changed=applied.length || (pricedCart===key && appliedOffers.size);
          pricedCart=key;
          appliedOffers=new Map(applied.map(o=>[o.id,o.cents]));
          if(changed){render(focus,response);return;}
        }
        if(upsellDismissed||modal){box.remove();return;}
        const available=rows.filter(r=>r.inStock&&products.has(r.id)&&!products.get(r.id).variants?.length&&!shop.getCart()[r.id]);
        if(!available.length){box.remove();return;}
        box.innerHTML='<header><div><h3>Alışını tamamla</h3><p>Uyğun əlavə məhsullar</p></div><button type="button" data-upsell-dismiss class="ct-clear">Keç</button></header><div class="ct-upsell-grid">'+available.map(r=>'<article><img src="'+esc(image(r))+'" alt="" loading="lazy" width="54" height="54"><div><strong>'+esc(r.name)+'</strong><span>'+money(Math.round(r.price*100))+' · Stokda</span></div><button type="button" class="ct-icon-button" data-upsell-add="'+esc(r.id)+'" aria-label="'+esc(r.name)+' əlavə et">'+icon("plus")+'</button></article>').join("")+'</div>';
      }catch{box.remove();}
    }
    function quoteBody() {
      const t = totals();
      return {
        items: t.items.map(({ id, quantity }) => ({ id, quantity })),
        coupon: coupon.trim(),
        bonus: t.spent,
        ...(familyBonus!==""&&familyBonus!=="0" ? {familyBonus:Number(familyBonus)} : {}),
        ...(giftEnabled ? {gift:{mode:giftMode,recipientId:giftMode==="account"?giftRecipient.trim():undefined,message:giftMessage,anonymous:giftAnonymous}} : {}),
      };
    }
    function syncPaymentState(){
      const selected = quote?.paymentMethods.find(m=>m.id===paymentChoice);
      const form = host.querySelector("[data-checkout-form]");
      const gross=selected?.totalCents ?? quote?.totalCents;
      const fee=host.querySelector("[data-cart-fee]");
      if(fee){
        fee.hidden=!selected?.feeBps;
        if(!fee.hidden) fee.innerHTML=`<span>Komissiya (${selected.feeBps/100}%)</span><strong>${money(selected.feeCents)}</strong>`;
      }
      if(gross!=null){
        host.querySelectorAll("[data-cart-total],[data-cart-mobile-total]").forEach(el=>el.textContent=money(gross));
        const status=host.querySelector("[data-quote-status]");
        if(status)status.textContent="Yekun ödəniş "+money(gross);
      }
      const ready = !busy && !!selected && selected.available !== false;
      if(form) form.dataset.checkoutReady = String(ready);
      const note = host.querySelector(".ct-payment-note");
      if(note)note.textContent = !selected ? "Davam etmək üçün əlçatan ödəniş üsulunu seç." : selected.id==="giftcard" ? "Giftcard hələ aktiv deyil. Başqa üsul seçin." : selected.id==="wallet" ? selected.available===false ? `Balans kifayət etmir: ${money(selected.shortfallCents)}.` : "Təsdiqlədikdən sonra məbləğ real DIGIONE balansından tutulacaq." : selected.id==="sandbox" ? "Bu sınaqdır: real ödəniş aparılmır." : "Bu addımda kartından pul çəkilmir. Ödəniş məlumatları sifariş yaradıldıqdan sonra göstərilir.";
      const submit = host.querySelector("button.ct-submit");
      if(submit) {
        submit.disabled = !ready || form?.dataset.checkoutLegalLoading === "true";
        if(!busy) submit.innerHTML = selected?.totalCents!=null ? `${icon("lock-keyhole")} ${money(gross)} ödə ${icon("arrow-right")}` : selected?.id==="sandbox" ? `Test ödənişini tamamla ${icon("arrow-right")}` : `Təsdiqlə və davam et ${icon("arrow-right")}`;
      }
    }
    function validQuote(result) {
      return Number.isSafeInteger(result?.totalCents) && result.totalCents > 0 && Array.isArray(result.paymentMethods);
    }
    function scheduleQuote() {
      quote = null;
      const oldFee=host.querySelector("[data-cart-fee]");
      if(oldFee)oldFee.hidden=true;
      quotedBody = "";
      const generation = ++quoteGeneration;
      clearTimeout(quoteTimer);
      const status = host.querySelector("[data-quote-status]");
      if (status) {
        status.classList.remove("ct-quote-error");
        status.textContent = "Yekun qiymət yoxlanılır…";
      }
      const submit = host.querySelector("button.ct-submit");
      if (submit) submit.disabled = true;
      const form = host.querySelector("[data-checkout-form]");
      if (form) form.dataset.checkoutReady = "false";
      const methodField = host.querySelector("[data-quote-methods]");
      if (methodField) methodField.disabled = true;
      quoteTimer = setTimeout(async () => {
        try {
          const body = quoteBody();
          const result = await window.DigioneApi.request(
            "customer/checkout/quote",
            { method: "POST", body },
          );
          if (generation !== quoteGeneration || signal.aborted) return;
          if (!validQuote(result)) throw new Error("Yekun qiymət alınmadı. Səhifəni yeniləyib yenidən cəhd edin.");
          if (JSON.stringify(body) !== JSON.stringify(quoteBody())) { scheduleQuote(); return; }
          quotedBody = JSON.stringify(body);
          quote = result;
          if (Number.isSafeInteger(result.subtotalCents)) {
            const saving = Math.max(0, totals().original - result.subtotalCents);
            host.querySelector("[data-cart-subtotal]").textContent = money(result.subtotalCents + saving);
            const productDiscount = host.querySelector("[data-product-discount]");
            if (productDiscount) {
              productDiscount.hidden = saving === 0;
              productDiscount.querySelector("strong").textContent = "−" + money(saving);
            }
            const savings = host.querySelector("[data-cart-savings]");
            if (savings) { savings.hidden = saving === 0; savings.querySelector("b").textContent = money(saving); }
          }
          for (const row of host.querySelectorAll("[data-cart-row]")) {
            const item = result.items?.find(i => i.id === row.dataset.cartRow);
            if (!item || !Number.isSafeInteger(item.unitCents)) continue;
            const product = products.get(item.id), saved=Math.max(0,(product?.oldCents || item.unitCents)-item.unitCents);
            row.querySelector(".ct-unit-price strong").textContent=money(item.unitCents);
            row.querySelector(".ct-line-total strong").textContent=money(item.unitCents*item.quantity);
            const before=row.querySelector(".ct-unit-price s"), saving=row.querySelector(".ct-line-total small");
            if(before)before.hidden=saved===0;
            if(saving){saving.hidden=saved===0;saving.textContent=money(saved*item.quantity)+" qənaət";}
          }
          host.querySelector("[data-cart-coupon-note]").hidden = true;
          host.querySelector("[data-coupon-discount]")?.remove();
          if (result.discountCents - (result.loyaltyDiscountCents || 0) > 0) {
            const discount = document.createElement("div");
            discount.dataset.couponDiscount = "";
            discount.innerHTML =
              "<span>Promokod endirimi</span><strong>−" +
              money(result.discountCents - (result.loyaltyDiscountCents || 0)) +
              "</strong>";
            host.querySelector(".ct-summary-lines").append(discount);
          }
          host.querySelector("[data-loyalty-discount]")?.remove();
          if (result.loyaltyDiscountCents > 0) {
            const discount = document.createElement("div");
            discount.dataset.loyaltyDiscount = "";
            discount.innerHTML =
              "<span>Səviyyə endirimi</span><strong>−" +
              money(result.loyaltyDiscountCents) +
              "</strong>";
            host.querySelector(".ct-summary-lines").append(discount);
          }
          host.querySelector("[data-family-discount]")?.remove();
          if(result.familyBonusSpent>0){
            const discount=document.createElement("div");
            discount.dataset.familyDiscount="";
            discount.innerHTML="<span>Ailə bonusu</span><strong>−"+money(result.familyBonusSpent)+"</strong>";
            host.querySelector(".ct-summary-lines").append(discount);
          }
          host.querySelector(".ct-total>span").textContent = "Yekun ödəniş";
          host.querySelector("[data-cart-total]").textContent = money(
            result.totalCents,
          );
          const mobileTotal = host.querySelector("[data-cart-mobile-total]");
          if (mobileTotal) mobileTotal.textContent = money(result.totalCents);
          host.querySelector("[data-quote-status]").textContent =
            "Endirim və bonus daxil olmaqla yekun: " + money(result.totalCents);
          const selected = result.paymentMethods.find(m=>m.id===paymentChoice && (m.available!==false || m.id==="giftcard")) || result.paymentMethods.find(m=>m.available!==false);
          paymentChoice = selected?.id || "";
          host.querySelector("[data-quote-methods]").innerHTML =
            paymentCards(result.paymentMethods, result.pendingPaymentMethods || [], paymentChoice, "paymentMethod", "ct-checkout-form");
          host.querySelector("[data-quote-methods]").disabled = false;
          syncPaymentState();
        } catch (e) {
          if (generation !== quoteGeneration || signal.aborted) return;
          const n = host.querySelector("[data-quote-status]");
          n.textContent = e.message;
          n.classList.add("ct-quote-error");
        }
      }, 300);
    }
    function summaryMarkup(t) {
      return `<div class="ct-summary-lines"><div><span>Məhsullar (${t.count} ədəd)</span><strong data-cart-subtotal>${money(t.original)}</strong></div><div class="ct-discount" data-product-discount ${t.savings > 0 ? "" : "hidden"}><span>Məhsul endirimləri</span><strong>−${money(t.savings)}</strong></div><div data-cart-bonus-line ${t.spent ? "" : "hidden"}><span>Bonusla ödəniş</span><strong>−${money(t.spent)}</strong></div><div><span>Çatdırılma növü</span><span>Rəqəmsal</span></div><div data-cart-fee hidden></div></div><div class="ct-total"><span>İlkin yekun</span><strong data-cart-total>${money(t.current - t.spent)}</strong><small data-cart-coupon-note ${coupon.trim() ? "" : "hidden"}>Promokod endirimi sifariş zamanı hesablanacaq.</small></div><div class="ct-savings" data-cart-savings ${t.savings > 0 ? "" : "hidden"}>${icon("sparkles")}Bu səbətdə <b>${money(t.savings)}</b> qənaət edirsən.</div>`;
    }
    function updateBonus(showError = false) {
      const t = totals(),
        error = host.querySelector("#ct-bonus-error"),
        input = host.querySelector('[name="bonus"]');
      if (!input) return true;
      input.setAttribute("aria-invalid", String(!t.validBonus));
      error.hidden = t.validBonus || !showError;
      error.textContent = t.validBonus
        ? ""
        : `0 və ya ${t.minimum > 0 ? t.minimum + "–" : "0–"}${t.maxBonus} aralığında tam bonus xalı daxil et.`;
      host.querySelector("[data-cart-total]").textContent = money(
        checkout && quote ? quote.totalCents : t.current - t.spent,
      );
      const line = host.querySelector("[data-cart-bonus-line]");
      line.hidden = !t.spent;
      line.querySelector("strong").textContent = "−" + money(t.spent);
      host.querySelector("[data-cart-coupon-note]").hidden = !!quote || !coupon.trim();
      return t.validBonus;
    }
    function setBusy(value) {
      busy = value;
      host.toggleAttribute("aria-busy", value);
      host.querySelectorAll("button,input,select,textarea").forEach((node) => {
        if (value) {
          node.dataset.wasDisabled = String(node.disabled);
          node.disabled = true;
        } else {
          node.disabled = node.dataset.wasDisabled === "true";
          delete node.dataset.wasDisabled;
        }
      });
      const submit = host.querySelector("button.ct-submit");
      if (submit && value) submit.innerHTML = `<span class="ct-pay-spinner" aria-hidden="true"></span> Ödəniş işlənir…`;
      if (checkout) syncPaymentState();
    }
    function removed(items, title) {
      const next = shop.getCart();
      Object.keys(items).forEach((id) => delete next[id]);
      shop.setCart(next);
      window.DigioneNotify?.show({
        title,
        message: "Fikrini dəyişsən, geri qaytara bilərsən.",
        sound: false,
        icon: "shopping-bag",
        action: {
          label: "Geri qaytar",
          run() {
            const current = shop.getCart();
            Object.entries(items).forEach(([id, quantity]) => {
              current[id] = Math.min(99, (current[id] || 0) + quantity);
            });
            shop.setCart(current);
          },
        },
      });
    }
    host.addEventListener(
      "click",
      (event) => {
        if (busy) return;
        const checkoutLink = event.target.closest('a[href="/checkout"]');
        if (checkoutLink && window.DigioneCartSync && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          if (checkoutLink.hasAttribute("aria-busy")) return;
          checkoutLink.setAttribute("aria-busy", "true");
          window.DigioneCartSync.flush()
            .then(() => {
              if (!signal.aborted && checkoutLink.isConnected && entries().length) location.assign(checkoutLink.href);
            })
            .catch(() => {}) // The sync service displays the save error.
            .finally(() => checkoutLink.removeAttribute("aria-busy"));
          return;
        }
        if(event.target.closest("[data-upsell-dismiss]")){upsellDismissed=true;host.querySelector("[data-upsell]")?.remove();return;}
        const offer=event.target.closest("[data-upsell-add]");
        if(offer){const id=offer.dataset.upsellAdd;if(products.has(id)){const cart=shop.getCart();cart[id]=Math.max(1,cart[id]||0);shop.setCart(cart);render();}return;}
        if (event.target.closest("[data-cart-mobile-submit]")) {
          host
            .querySelector("button.ct-submit")
            ?.scrollIntoView({ block: "center" });
          host.querySelector("button.ct-submit")?.focus();
        }
        const move = event.target.closest("[data-cart-move]");
        if (move) {
          move.disabled = true;
          const id = move.dataset.cartMove,
            p = products.get(id);
          shop
            .favoritesReady()
            .then(() =>
              shop.getFavorites().includes(p.productId || p.id)
                ? null
                : shop.toggleFavorite(p.productId || p.id),
            )
            .then(() => {
              const next = shop.getCart();
              delete next[id];
              shop.setCart(next);
              render();
            })
            .catch((e) => {
              move.disabled = false;
              window.DigioneNotify?.show({
                title: "Məhsul köçürülmədi",
                message: e.message,
                tone: "warning",
              });
            });
          return;
        }
        const quantity = event.target.closest("[data-cart-quantity]");
        if (quantity && !quantity.disabled) {
          const id = quantity.dataset.cartQuantity,
            step = quantity.dataset.cartStep,
            cart = shop.getCart();
          cart[id] = Math.max(1, Math.min(99, (cart[id] || 1) + Number(step)));
          shop.setCart(cart);
          render({ id, step });
        }
        const remove = event.target.closest("[data-cart-remove]");
        if (remove) {
          const id = remove.dataset.cartRemove;
          removed({ [id]: shop.getCart()[id] }, "Məhsul səbətdən silindi");
        }
        if (event.target.closest("[data-cart-clear]"))
          removed(shop.getCart(), "Səbət təmizləndi");
        if (event.target.closest("[data-cart-bonus-max]")) {
          bonus = String(totals().maxBonus);
          host.querySelector('[name="bonus"]').value = bonus;
          updateBonus(true);
          if (checkout) scheduleQuote();
        }
      },
      { signal },
    );
    host.addEventListener(
      "input",
      (event) => {
        const name=event.target.name;
        if(event.target.closest(".ct-gift-entry"))return;
        if(name==="paymentMethod"){paymentChoice=event.target.value;syncPaymentState();return;}
        if(name==="familyBonus")familyBonus=event.target.value;
        if(name==="giftEnabled"){giftEnabled=event.target.checked;host.querySelector("[data-gift-fields]").hidden=!giftEnabled;renderUpsell();}
        if(name==="giftMode"){giftMode=event.target.value;host.querySelector("[data-gift-recipient]").hidden=giftMode!=="account";}
        if(name==="giftRecipient")giftRecipient=event.target.value;
        if(name==="giftMessage")giftMessage=event.target.value;
        if(name==="giftAnonymous")giftAnonymous=event.target.checked;
        if (event.target.name === "coupon") coupon = event.target.value;
        if (event.target.name === "bonus") bonus = event.target.value;
        updateBonus(true);
        if (checkout && ["coupon", "bonus","familyBonus","giftEnabled","giftMode","giftRecipient","giftMessage","giftAnonymous"].includes(name))
          scheduleQuote();
      },
      { signal },
    );
    host.addEventListener(
      "error",
      (event) => {
        if (
          event.target instanceof HTMLImageElement &&
          !event.target.dataset.fallback
        ) {
          event.target.dataset.fallback = "true";
          event.target.src = "/assets/brands/digione-mark-light.png?v=gold-1";
        }
      },
      { capture: true, signal },
    );
    host.addEventListener(
      "submit",
      async (event) => {
        if (!event.target.matches("[data-checkout-form]")) return;
        event.preventDefault();
        if (busy || event.target.dataset?.checkoutLegalLoading === "true" || !options.onSubmit || !updateBonus(true)) return;
        if (!quote || !quote.paymentMethods.length) {
          scheduleQuote();
          return;
        }
        const selected = quote.paymentMethods.find(m=>m.id===host.querySelector('[name="paymentMethod"]:checked')?.value);
        if(!selected || selected.available===false){syncPaymentState();return;}
        const body = quoteBody();
        if (JSON.stringify(body) !== quotedBody) { scheduleQuote(); return; }
        // Capture exactly the server amount the customer saw and approved.
        const approvedTotalCents = selected.totalCents ?? quote.totalCents;
        const t = totals(),
          error = host.querySelector("[data-checkout-error]");
        error.hidden = true;
        if (!t.items.length || t.items.length > 50) {
          error.textContent = "Bir sifarişdə 1–50 fərqli məhsul ola bilər.";
          error.hidden = false;
          return;
        }
        setBusy(true);
        try {
          await window.DigioneCartSync?.flush();
          if (signal.aborted) return;
          if (snapshot !== JSON.stringify(shop.getCart())) {
            throw new Error("Səbət dəyişib. Məhsulları yenidən yoxlayın.");
          }
          if (selected.id==="wallet") {
            const latestQuote = await window.DigioneApi.request(
              "customer/checkout/quote",
              { method:"POST", body },
            );
            if (!validQuote(latestQuote)) throw new Error("Yekun qiymət alınmadı. Səhifəni yeniləyib yenidən cəhd edin.");
            if ((latestQuote.paymentMethods.find(m=>m.id==="wallet")?.totalCents ?? latestQuote.totalCents) !== approvedTotalCents) {
              throw new Error("Yekun qiymət dəyişib. Məbləği yenidən yoxlayın.");
            }
            const latestWallet = latestQuote.paymentMethods.find(m => m.id === "wallet");
            if (!latestWallet) throw new Error("Balansla ödəniş hazırda mövcud deyil.");
            if (latestWallet.available === false) throw new Error(`Balans kifayət etmir: ${money(latestWallet.shortfallCents)}.`);
          }
          const gameAccounts = Object.fromEntries(
            [
              ...new Set(
                t.items
                  .filter((item) => item.product.requiresPlayerId)
                  .map((item) => item.product.game || "pubg-mobile"),
              ),
            ].map((game) => [game, window.DigioneGame.orderAccount(game)]),
          );
          const loginAccounts = {};
          for (const field of host.querySelectorAll("[data-account-login]")) {
            const details = readLogin(field);
            if (!details.method || !details.identifier || (details.method === "E-poçt" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.identifier)))
              throw new Error(field.querySelector("legend").textContent + ": giriş üsulunu və hesab məlumatlarını yoxlayın.");
            loginAccounts[field.dataset.accountLogin] = details;
          }
          await options.onSubmit({
            ...(Object.keys(loginAccounts).length ? {loginAccounts} : {}),
            ...body,
            paymentMethod: selected.id,
            ...(["wallet","epoint","epoint_widget","fizza"].includes(selected.id) ? {expectedTotalCents:approvedTotalCents} : {}),
            ...(Object.keys(gameAccounts).length
              ? {
                  gameAccounts,
                  ...(gameAccounts["pubg-mobile"]
                    ? { gameAccount: gameAccounts["pubg-mobile"] }
                    : {}),
                }
              : {}),
          });
        } catch (e) {
          error.textContent = e.message || "Sifariş yaradıla bilmədi.";
          error.hidden = false;
          error.scrollIntoView({ block: "nearest", behavior: "auto" });
        } finally {
          if (!signal.aborted) {
            setBusy(false);
            if (selected.id==="wallet") scheduleQuote();
            if (snapshot !== JSON.stringify(shop.getCart())) render();
          }
        }
      },
      { signal },
    );
    document.addEventListener(
      "digione:shop-update",
      () => {
        if (snapshot !== JSON.stringify(shop.getCart())) render();
      },
      { signal },
    );
    render();
    if(checkout)window.DigioneApi.request("customer/extensions/features",{signal}).then(value=>{if(!signal.aborted){features=value;render();}}).catch(()=>{});
    window.DigioneCartSync?.ready()
      .then(() => {
        if (!signal.aborted) render();
      })
      .catch(() => {});
    return controller;
  }
  window.DigioneCart = Object.freeze({
    mount,
    paymentCards,
    unmount(host) {
      instances.get(host)?.destroy();
    },
  });
  if (location.pathname === "/cart") {
    const root = document.querySelector("[data-account]");
    if (root) {
      root.classList.add("ct-host", "ct-cart-page");
      document.title = "Səbət — Digione.az";
      mount(root);
    }
  }
})();
