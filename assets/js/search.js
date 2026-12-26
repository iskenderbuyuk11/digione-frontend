(() => {
  "use strict";
  const trigger = document.querySelector(".dg-search__input"),
    shop = window.DigioneShop;
  if (!trigger || !shop || !window.DigioneSearchIndex) return;
  const index = window.DigioneSearchIndex.create({
    products: shop.products,
    categories: window.DigioneCategories || [],
  });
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
  function artwork(value) {
    if (/^[a-z0-9-]+$/.test(value || ""))
      return `/assets/images/products/${value}-400.webp`;
    try {
      const url = new URL(value || "/assets/icons/favicon.svg?v=violet-1", location.href);
      return ["https:", "http:"].includes(url.protocol)
        ? url.href
        : "/assets/icons/favicon.svg?v=violet-1";
    } catch {
      return "/assets/icons/favicon.svg?v=violet-1";
    }
  }
  const dialog = document.createElement("dialog");
  dialog.id = "dg-search-dialog";
  dialog.className = "sr-dialog";
  dialog.setAttribute("aria-labelledby", "sr-title");
  dialog.innerHTML = `<div class="sr-heading"><div><span class="sr-eyebrow">DİGİONE KATALOQU</span><h2 id="sr-title">Oyun və məhsul axtar</h2></div><button type="button" class="sr-close" data-search-close aria-label="Axtarış pəncərəsini bağla">${icon("x")}</button></div><form class="sr-form" role="search" novalidate>${icon("search")}<label class="dg-visually-hidden" for="sr-query">Məhsul və ya kateqoriya axtar</label><input id="sr-query" type="search" name="q" placeholder="Oyun, paket və ya kateqoriya…" autocomplete="off" maxlength="160" aria-describedby="sr-help"><button type="button" class="sr-clear" data-search-clear aria-label="Sorğunu təmizlə" hidden>${icon("x")}</button><button type="submit" class="sr-submit" aria-label="Bütün nəticələrə bax">${icon("search")}</button></form><p class="sr-help" id="sr-help">↑ ↓ Seçim · Enter Aç · Esc Bağla</p><p class="dg-visually-hidden" data-search-status role="status" aria-live="polite" aria-atomic="true"></p><div class="sr-results" data-search-results></div><button type="button" class="sr-all" data-search-all hidden></button>`;
  document.body.append(dialog);
  const query = dialog.querySelector("input"),
    results = dialog.querySelector("[data-search-results]"),
    all = dialog.querySelector("[data-search-all]"),
    clear = dialog.querySelector("[data-search-clear]");
  let recent = [],
    popularTerms = [];
  try {
    recent = JSON.parse(localStorage.getItem("digione-recent-searches") || "[]")
      .filter((v) => typeof v === "string")
      .slice(0, 6);
  } catch {}
  const remember = (value) => {
    const v = value.trim().slice(0, 160);
    if (!v) return;
    recent = [v, ...recent.filter((x) => x !== v)].slice(0, 6);
    try {
      localStorage.setItem("digione-recent-searches", JSON.stringify(recent));
    } catch {}
  };
  let debounce;
  let suppressTrigger = false;
  let returnFocus = trigger;
  const mobile = matchMedia("(max-width: 768px)");
  query.autofocus = true;
  query.enterKeyHint = "search";
  // The keyboard can shrink and pan the visual viewport independently of CSS vh.
  function fitSearch() {
    const view = window.visualViewport;
    const height = view?.height || window.innerHeight;
    dialog.style.setProperty("--search-height", height + "px");
    dialog.style.setProperty("--search-top", (view?.offsetTop || 0) + "px");
    dialog.classList.toggle("is-short", height < 265);
  }
  function trackViewport(active) {
    const method = active ? "addEventListener" : "removeEventListener";
    window[method]("resize", fitSearch);
    window.visualViewport?.[method]("resize", fitSearch);
    window.visualViewport?.[method]("scroll", fitSearch);
    if (active) fitSearch();
  }
  trigger.placeholder="Məhsul və ya oyun axtar";
  trigger.readOnly = true;
  function highlight(value) {
    const terms = query.value.trim().split(/\s+/).filter(Boolean).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,ch=>"\\"+ch));
    if(!terms.length)return esc(value);
    const re=new RegExp("("+terms.join("|")+")","giu");
    return String(value || "").split(re).map((v,i)=>i%2?"<mark>"+esc(v)+"</mark>":esc(v)).join("");
  }
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);
  trigger.setAttribute("aria-expanded", "false");
  function render() {
    clearTimeout(debounce);
    results.removeAttribute("aria-busy");
    results.scrollTop = 0;
    const data = index.search(query.value),
      categories = data.categories.slice(0, 6),
      products = data.products.slice(0, 8);
    clear.hidden = !query.value;
    trigger.value = query.value;
    trigger.dispatchEvent(new Event("input"));
    dialog.querySelector("[data-search-status]").textContent = data.query
      ? `${data.products.length} məhsul, ${data.categories.length} kateqoriya tapıldı.`
      : "Populyar məhsul və kateqoriyalar göstərilir.";
    results.innerHTML =
      !categories.length && !products.length
        ? `<div class="sr-empty">${icon("search")}<h3>Uyğun nəticə tapılmadı</h3><p>“${esc(data.query)}” üçün başqa söz və ya daha qısa ad yoxla.</p></div>`
        : `<section class="sr-categories" aria-labelledby="sr-categories-title"><h3 id="sr-categories-title">${data.query ? "Kateqoriyalar" : "Kateqoriyaları kəşf et"}<span>${data.categories.length}</span></h3>${categories.length ? categories.map((category) => `<a class="sr-category" data-search-result href="${esc(category.url)}">${window.DigioneCategoryUI.imageMarkup(category)}<span><strong>${highlight(category.name)}</strong><small>${esc(category.parentId ? category.label : `${category.productCount} məhsul`)}</small></span></a>`).join("") : '<p class="sr-none">Uyğun kateqoriya yoxdur.</p>'}</section><section class="sr-products" aria-labelledby="sr-products-title"><h3 id="sr-products-title">${data.query ? "Məhsullar" : "Populyar seçimlər"}<span>${data.products.length}</span></h3>${products.length ? products.map((product) => `<button type="button" class="sr-product" data-stock="${product.inStock!==false}" data-search-result data-search-product="${esc(product.id)}"><img src="${esc(artwork(product.image))}" alt="" width="56" height="48" loading="lazy"><span class="sr-product-text"><strong>${highlight(product.name)}</strong><small>${highlight(product.categoryLabel)} · <em>${product.inStock===false?"Stokda yoxdur":"Stokda var"}</em></small></span><span class="sr-price">${esc(shop.formatPrice(product.cents))}${product.oldCents>product.cents?`<s>${esc(shop.formatPrice(product.oldCents))}</s>`:""}</span>${icon("chevron-right")}</button>`).join("") : '<p class="sr-none">Uyğun məhsul yoxdur.</p>'}</section>`;
    if (!data.query && popularTerms.length) {
      const terms = document.createElement("div");
      terms.className = "sr-recent";
      terms.innerHTML =
        "<span>Axtarışdan ən çox seçilənlər</span>" +
        popularTerms
          .map(
            (p) =>
              '<button type="button" data-search-recent="' +
              esc(p.query) +
              '">' +
              esc(p.label) +
              "</button>",
          )
          .join("");
      results.prepend(terms);
    }
    if (!data.query && recent.length) {
      const recentHost = document.createElement("div");
      recentHost.className = "sr-recent";
      recentHost.innerHTML = '<div><strong>Son axtarışlar</strong><button type="button" data-forget-all>Hamısını sil</button></div>' +
        recent.map((v,i)=>`<span><button type="button" data-search-recent="${esc(v)}">${icon("history")}${esc(v)}</button><button type="button" data-forget="${i}" aria-label="${esc(v)} axtarışını sil">${icon("x")}</button></span>`).join("");
      results.prepend(recentHost);
    }
    all.hidden = !data.query || !data.products.length;
    all.textContent = `Bütün nəticələrə bax · ${data.products.length} məhsul`;
  }
  function close(restoreFocus = true) {
    clearTimeout(debounce);
    if (!dialog.open) return;
    suppressTrigger = true;
    trackViewport(false);
    dialog.close();
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) returnFocus.focus({ preventScroll: true });
    queueMicrotask(() => {
      suppressTrigger = false;
    });
  }
  function open(options = {}) {
    if (suppressTrigger || dialog.open) return;
    document
      .querySelectorAll(
        '[data-panel-toggle][aria-expanded="true"],[data-catalog-toggle][aria-expanded="true"]',
      )
      .forEach((button) => button.click());
    query.value = trigger.value;
    render();
    returnFocus =
      options.returnFocus ||
      (mobile.matches && document.querySelector("[data-mobile-search]")) ||
      trigger;
    dialog.classList.toggle("is-mobile", mobile.matches);
    if (mobile.matches) trackViewport(true);
    dialog.showModal();
    trigger.setAttribute("aria-expanded", "true");
    query.focus({ preventScroll: true });
    query.select();
  }
  function showAll() {
    const value = query.value.trim();
    if (!value) {
      query.focus();
      return;
    }
    remember(value);
    close(false);
    const event = new CustomEvent("digione:search", {
      detail: { query: value },
      bubbles: true,
      cancelable: true,
    });
    if (document.dispatchEvent(event))
      location.assign("/?q=" + encodeURIComponent(value) + "#all-products");
  }
  trigger.addEventListener("focus", open);
  trigger.addEventListener("click", open);
  trigger.closest("form").addEventListener("click", (event) => {
    if (!event.target.closest(".dg-search__clear")) open();
  });
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    } else if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      open();
      query.value = event.key;
      render();
    }
  });
  query.addEventListener("input", () => {
    clearTimeout(debounce);
    if (!query.value.trim()) return render();
    clear.hidden=false;
    all.hidden=true;
    results.setAttribute("aria-busy","true");
    results.innerHTML='<div class="sr-wait" aria-label="Axtarılır">'+'<i></i>'.repeat(5)+'</div>';
    debounce = setTimeout(render, 300);
  });
  clear.onclick = () => {
    query.value = "";
    render();
    query.focus();
  };
  dialog.querySelector("[data-search-close]").onclick = () => close();
  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    showAll();
  };
  all.onclick = showAll;
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        close();
    }
    const forget=event.target.closest("[data-forget],[data-forget-all]");
    if(forget){
      if(forget.hasAttribute("data-forget-all"))recent=[];
      else recent.splice(Number(forget.dataset.forget),1);
      try{localStorage.setItem("digione-recent-searches",JSON.stringify(recent))}catch{}
      render();query.focus();return;
    }
    const recentButton = event.target.closest("[data-search-recent]");
    if (recentButton) {
      query.value = recentButton.dataset.searchRecent;
      render();
      query.focus();
      return;
    }
    const product = event.target.closest("[data-search-product]");
    if (product) {
      close(false);
      remember(query.value);
      window.DigioneApi?.request("search/selections", {
        method: "POST",
        keepalive: true,
        body: { productId: product.dataset.searchProduct },
      }).catch(() => {});
      shop.openProduct(product.dataset.searchProduct);
    } else if (event.target.closest("a[data-search-result]")) {remember(query.value);close(false);}
  });
  dialog.addEventListener("keydown", (event) => {
    if (mobile.matches && event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    const items = [...dialog.querySelectorAll("[data-search-result]")],
      current = items.indexOf(document.activeElement);
    if (document.activeElement !== query && current === -1) return;
    if (!items.length) return;
    event.preventDefault();
    const next =
      current === -1
        ? event.key === "ArrowDown"
          ? 0
          : items.length - 1
        : current + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0 || next >= items.length) query.focus();
    else items[next].focus();
  });
  results.addEventListener(
    "error",
    (event) => {
      if (
        event.target instanceof HTMLImageElement &&
        !event.target.dataset.fallback
      ) {
        event.target.dataset.fallback = "true";
        event.target.src = "/assets/icons/favicon.svg?v=violet-1";
      }
    },
    true,
  );
  mobile.addEventListener("change", () => {
    if (dialog.open) close(false);
  });
  window.DigioneApi?.request("search/popular")
    .then((d) => {
      popularTerms = d.items || [];
      if (dialog.open && !query.value.trim()) render();
    })
    .catch(() => {});
  window.DigioneSearch = Object.freeze({ open, close });
  document.dispatchEvent(new Event("digione:search-ready"));
})();
