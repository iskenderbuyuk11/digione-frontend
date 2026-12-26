(() => {
  "use strict";
  const site = window.DigioneSite;
  if (!site) return;
  document.dispatchEvent(new Event("digione:storefront-ready"));
  const settings = site.settings || {},
    header = site.header || {};
  const safe = (value) => {
    try {
      const u = new URL(value, location.href);
      return ["http:", "https:", "mailto:", "tel:"].includes(u.protocol)
        ? u.href
        : null;
    } catch {
      return null;
    }
  };
  const makeIcon = (name) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "dg-icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute(
      "href",
      `/assets/icons/lucide.svg#${/^[-a-z0-9]+$/.test(name || "") ? name : "layers-2"}`,
    );
    svg.append(use);
    return svg;
  };
  // Theme-specific DIGIONE artwork is shared across all panels.
  if (header.tagline)
    document
      .querySelectorAll(".dg-brand__tagline")
      .forEach((n) => (n.textContent = header.tagline));
  if (header.placeholder)
    document
      .querySelectorAll(".dg-search__input")
      .forEach((n) => (n.placeholder = header.placeholder));
  if (header.name) {
    const parts = header.name.split(/\.az$/i);
    document.querySelectorAll(".dg-brand__name").forEach((n) => {
      const domain = n.querySelector(".dg-brand__domain");
      n.firstChild.textContent = parts[0].toLowerCase();
      if (domain) domain.textContent = /\.az$/i.test(header.name) ? ".az" : "";
    });
  }
  const root = document.documentElement;
  const primary = /^#[a-f0-9]{6}$/i.test(settings.brandColor || "")
    ? settings.brandColor
    : "#ffd600";
  const background = /^#[a-f0-9]{6}$/i.test(settings.brandBackground || "")
    ? settings.brandBackground
    : "#0a0a0a";
  const channel = (i) => parseInt(primary.slice(i, i + 2), 16);
  const luminance = [channel(1), channel(3), channel(5)]
    .map((n) => n / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
    .reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0);
  root.style.setProperty("--dg-yellow", primary);
  root.style.setProperty(
    "--dg-yellow-ink",
    luminance > 0.3 ? "#141414" : "#ffffff",
  );
  root.style.setProperty("--dg-brand-background", background);
  if (primary.toLowerCase() !== "#ffd600") {
    root.dataset.brandCustom = "";
    root.style.setProperty(
      "--dg-yellow-hover",
      `color-mix(in srgb, ${primary} 80%, white)`,
    );
    root.style.setProperty(
      "--dg-yellow-light",
      `color-mix(in srgb, ${primary} 55%, white)`,
    );
    const updatePalette = () => {
      const dark = root.dataset.theme === "dark";
      root.style.setProperty(
        "--dg-accent",
        dark
          ? `color-mix(in srgb, ${primary} 80%, white)`
          : `color-mix(in srgb, ${primary} 65%, black)`,
      );
      root.style.setProperty(
        "--dg-accent-soft",
        `color-mix(in srgb, ${primary} ${dark ? 15 : 10}%, var(--dg-surface))`,
      );
      root.style.setProperty(
        "--dg-accent-border",
        `color-mix(in srgb, ${primary} 50%, var(--dg-line))`,
      );
      root.style.setProperty("--dg-focus", "var(--dg-accent)");
    };
    updatePalette();
    new MutationObserver(updatePalette).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }
  if (
    (settings.seoDescription || settings.description) &&
    !new URLSearchParams(location.search).has("id") &&
    !document.querySelector("[data-product-page]")
  )
    document
      .querySelector("meta[name=description]")
      ?.setAttribute(
        "content",
        settings.seoDescription || settings.description,
      );
  if (settings.seoTitle && location.pathname === "/")
    document.title = settings.seoTitle;
  const categories = window.DigioneCategories || [];
  function categoryLink(category) {
    const a = document.createElement("a");
    a.className = "dg-category";
    a.href = category.url;
    const artwork = document.createElement("span");
    artwork.innerHTML = window.DigioneCategoryUI.imageMarkup(category);
    a.append(artwork.firstElementChild, document.createTextNode(category.name));
    if (categories.some((c) => c.parentId === category.id))
      a.insertAdjacentHTML(
        "beforeend",
        window.DigioneCategoryUI.icon("chevron-right"),
      );
    return a;
  }
  if (header.popularCategoryIds?.length) {
    const list = document.querySelector("[data-popular] .dg-popular__list");
    if (list) {
      list.replaceChildren(
        ...header.popularCategoryIds
          .map((id) => categories.find((c) => c.id === id))
          .filter(Boolean)
          .map((c) => {
            const li = document.createElement("li");
            li.append(categoryLink(c));
            return li;
          }),
      );
    }
  }
  const navLinks = document.querySelector(".dg-catalog__groups");
  if (navLinks) {
    const list = document.createElement("ul");
    list.className = "dg-catalog__links";
    for (const category of categories.filter((c) => !c.parentId)) {
      const li = document.createElement("li");
      li.append(categoryLink(category));
      list.append(li);
    }
    navLinks.replaceChildren(list);
  }
  const cart = document.querySelector("[data-local-cart]");
  if (cart && !cart.querySelector("[data-checkout-link]")) {
    const a = document.createElement("a");
    a.className = "dg-hero-button dg-checkout-link";
    a.href = "/checkout";
    a.dataset.checkoutLink = "";
    a.textContent = "Alışı tamamla";
    cart.append(a);
    cart.querySelector(".dg-cart-dialog__note").textContent =
      "Yekun qiymət, endirim və ehtiyat sifariş zamanı serverdə yoxlanılır.";
    const title = cart.querySelector("h2");
    if (title) title.textContent = "Səbətin";
  }
  const footer = window.DigioneCommunityData?.footer;
  if (footer) {
    const copy = document.querySelector(".dc-footer-bottom > p");
    if (copy && footer.copyright) copy.textContent = footer.copyright;
    const title = document.querySelector("#dc-newsletter-title");
    if (title && footer.newsletterTitle)
      title.textContent = footer.newsletterTitle;
    const desc = document.querySelector(".dc-newsletter > div > p");
    if (desc && footer.newsletterDescription)
      desc.textContent = footer.newsletterDescription;
  }

  /* Apply Header & Footer Visual Builder design & visibility rules */
  (() => {
    const rules = [];
    const hex = (v) => (/^#[a-f0-9]{6}$/i.test(v || "") ? v : "");
    const num = (v, min, max) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
    };

    const hBg = hex(header.backgroundColor);
    const hFg = hex(header.textColor);
    const hAcc = hex(header.accentColor);
    const hHeight = num(header.headerHeight, 56, 104);
    const hLogo = num(header.logoHeight, 20, 64);
    const hMobLogo = num(header.mobileLogoHeight, 18, 48);

    if (header.sticky === false)
      rules.push(".dg-header{position:relative!important;}");
    if (hBg)
      rules.push(`.dg-header,.dg-header__subnav{background:${hBg}!important;}`);
    if (hFg)
      rules.push(
        `.dg-header,.dg-header .dg-action,.dg-header .dg-category,.dg-header .dg-theme-toggle{color:${hFg}!important;}`,
      );
    if (hHeight && hHeight !== 72)
      rules.push(`.dg-header__inner{min-height:${hHeight}px!important;}`);
    if (hLogo && hLogo !== 32)
      rules.push(`.dg-header .dg-brand__logo{height:${hLogo}px!important;width:auto!important;}`);
    if (header.showSearch === false)
      rules.push(".dg-header .dg-search{display:none!important;}");
    if (header.showBonusButton === false)
      rules.push(".dg-header .dg-action--bonus{display:none!important;}");
    if (header.showCartButton === false)
      rules.push(".dg-header .dg-action--cart{display:none!important;}");
    if (header.showThemeToggle === false)
      rules.push(".dg-header .dg-theme-toggle{display:none!important;}");
    if (header.showSubnav === false)
      rules.push(".dg-header [data-subnav]{display:none!important;}");

    const mobRules = [];
    if (header.mobileSticky === false)
      mobRules.push(".dg-header{position:relative!important;}");
    if (header.mobileShowSearch === false)
      mobRules.push(".dg-header .dg-search{display:none!important;}");
    if (hMobLogo && hMobLogo !== 26)
      mobRules.push(`.dg-header .dg-brand__logo{height:${hMobLogo}px!important;width:auto!important;}`);

    if (header.ctaEnabled && header.ctaLabel && safe(header.ctaHref)) {
      const actions = document.querySelector(".dg-header .dg-actions");
      if (actions && !actions.querySelector("[data-dg-header-cta]")) {
        const a = document.createElement("a");
        a.className = "dg-header-cta";
        a.dataset.dgHeaderCta = "";
        a.href = safe(header.ctaHref);
        a.textContent = header.ctaLabel;
        actions.append(a);
      }
      rules.push(
        `.dg-header-cta{display:inline-flex;align-items:center;padding:8px 14px;border-radius:10px;background:${hAcc || "var(--dg-yellow,#ffd600)"};color:#141414;font-size:13px;font-weight:700;text-decoration:none;white-space:nowrap;}`,
      );
    }

    const activeHeaderLinks = (Array.isArray(header.links) ? header.links : []).filter(
      (l) => l && l.active !== false && String(l.label || "").trim(),
    );
    if (activeHeaderLinks.length && header.showSubnav !== false) {
      const subnav = document.querySelector(".dg-header [data-subnav]");
      if (subnav && !subnav.querySelector("[data-dg-builder-nav]")) {
        const nav = document.createElement("ul");
        nav.className = "dg-builder-nav";
        nav.dataset.dgBuilderNav = "";
        for (const item of activeHeaderLinks) {
          const li = document.createElement("li");
          li.className = "dg-builder-nav__item";
          const href = safe(item.href || "/");
          const a = document.createElement("a");
          a.className = "dg-builder-nav__link";
          a.href = href || "/";
          a.textContent = item.label;
          if (item.badge) {
            const b = document.createElement("em");
            b.className = "dg-builder-nav__badge";
            b.textContent = item.badge;
            a.append(b);
          }
          li.append(a);
          const subs = (Array.isArray(item.children) ? item.children : []).filter(
            (c) => c && c.active !== false && String(c.label || "").trim(),
          );
          if (subs.length) {
            const menu = document.createElement("div");
            menu.className = "dg-builder-nav__menu";
            for (const sub of subs) {
              const sa = document.createElement("a");
              sa.href = safe(sub.href || "/") || "/";
              sa.textContent = sub.label;
              menu.append(sa);
            }
            li.append(menu);
          }
          nav.append(li);
        }
        subnav.prepend(nav);
        rules.push(
          `.dg-builder-nav{display:flex;align-items:center;gap:6px;list-style:none;margin:0;padding:0;flex-shrink:0;}` +
            `.dg-builder-nav__item{position:relative;}` +
            `.dg-builder-nav__link{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;color:inherit;text-decoration:none;font-size:13px;font-weight:600;white-space:nowrap;}` +
            `.dg-builder-nav__link:hover{background:rgba(128,128,128,.14);}` +
            `.dg-builder-nav__badge{font-style:normal;padding:1px 6px;border-radius:999px;background:${hAcc || "var(--dg-yellow,#ffd600)"};color:#141414;font-size:10px;font-weight:700;}` +
            `.dg-builder-nav__menu{display:none;position:absolute;top:100%;left:0;min-width:180px;padding:6px;border-radius:10px;background:var(--dg-surface,#18191e);border:1px solid var(--dg-line,#2e3038);box-shadow:0 12px 28px rgba(0,0,0,.28);z-index:40;}` +
            `.dg-builder-nav__item:hover .dg-builder-nav__menu,.dg-builder-nav__item:focus-within .dg-builder-nav__menu{display:grid;gap:2px;}` +
            `.dg-builder-nav__menu a{padding:7px 10px;border-radius:7px;color:inherit;text-decoration:none;font-size:12.5px;}` +
            `.dg-builder-nav__menu a:hover{background:rgba(128,128,128,.14);}`,
        );
      }
    }

    if (footer) {
      const fBg = hex(footer.backgroundColor);
      const fFg = hex(footer.textColor);
      const fAcc = hex(footer.accentColor);
      const fSize = num(footer.fontSize, 12, 18);
      const fPad = num(footer.paddingY, 24, 96);
      const fGap = num(footer.columnGap, 16, 64);

      if (fBg) rules.push(`.dc-footer{background:${fBg}!important;}`);
      if (fFg) rules.push(`.dc-footer,.dc-footer a{color:${fFg}!important;}`);
      if (fAcc)
        rules.push(
          `.dc-footer .dc-support-button,.dc-footer .dc-button--solid{background:${fAcc}!important;color:#141414!important;}`,
        );
      if (fSize && fSize !== 14)
        rules.push(`.dc-footer{font-size:${fSize}px!important;}`);
      if (fPad && fPad !== 48)
        rules.push(`.dc-footer{padding-block:${fPad}px!important;}`);
      if (fGap && fGap !== 32)
        rules.push(`.dc-footer-grid{gap:${fGap}px!important;}`);
      if (footer.showNewsletter === false)
        rules.push(".dc-footer .dc-newsletter{display:none!important;}");
      if (footer.showBrandColumn === false)
        rules.push(".dc-footer .dc-footer-column--brand{display:none!important;}");
      if (footer.showSocials === false)
        rules.push(".dc-footer .dc-socials{display:none!important;}");
      if (footer.showContactColumn === false)
        rules.push(".dc-footer .dc-footer-column--contact{display:none!important;}");
      if (footer.showSupportButton === false)
        rules.push(".dc-footer .dc-support-button{display:none!important;}");
      if (footer.showPayments === false)
        rules.push(".dc-footer .dc-footer-payments{display:none!important;}");
      if (footer.mobileAccordion === false)
        mobRules.push(
          ".dc-footer .dc-footer-column__content{display:block!important;height:auto!important;opacity:1!important;visibility:visible!important;}",
        );
      if (footer.mobileCenterAlign === true)
        mobRules.push(
          ".dc-footer,.dc-footer-bottom{text-align:center!important;}.dc-footer .dc-socials,.dc-footer-bottom__actions{justify-content:center!important;}",
        );
    }

    if (mobRules.length) rules.push(`@media(max-width:768px){${mobRules.join("")}}`);
    if (rules.length) {
      let style = document.getElementById("dg-layout-builder-styles");
      if (!style) {
        style = document.createElement("style");
        style.id = "dg-layout-builder-styles";
        document.head.append(style);
      }
      style.textContent = rules.join("\n");
    }
  })();
  document.querySelectorAll(".dc-footer-links a").forEach((a) => {
    if (a.href.includes("topic=orders")) a.href = "/profile?tab=orders";
    if (
      a.href.includes("topic=bonus") ||
      a.getAttribute("href") === "/balance#bonus"
    )
      a.href = "/bonuses";
  });
  const subscriptionStatus = document.querySelector("#dc-subscribe-status");
  if (subscriptionStatus) {
    const unavailable = site.integrations?.emailAvailable === false;
    subscriptionStatus.textContent = unavailable
      ? "E-poçt abunəliyi hazırda aktiv deyil."
      : "Təsdiq məktubu ilə abunəliyini aktivləşdir.";
    if (unavailable) {
      subscriptionStatus.closest("form")?.querySelectorAll("button, input")
        .forEach(control => { control.disabled = true; });
    }
  }
  const hasHomeBlock = id => !Array.isArray(site.home) ||
    site.home.some(block => block.id === id && block.kind === id && block.active !== false);
  const ribbon = document.querySelector(".dg-marquee");
  if (ribbon) {
    ribbon.hidden = !hasHomeBlock('marquee') || settings.marqueeActive === false;
    ribbon.style.setProperty(
      "background",
      `linear-gradient(112deg,${settings.marqueeBackground || "#ffd600"},${settings.marqueeGradient || settings.marqueeBackground || "#ffd600"})`,
      "important",
    );
    ribbon
      .querySelectorAll(".dg-marquee__text,.dg-marquee__separator")
      .forEach((n) => {
        n.style.setProperty(
          "color",
          settings.marqueeTextColor || "#141414",
          "important",
        );
        if (n.matches(".dg-marquee__text")) {
          const font = Number(settings.marqueeFontSize) || 43;
          n.style.fontSize = `clamp(${Math.min(23, font)}px,${font / 14.4}vw,${font}px)`;
          n.style.fontFamily =
            settings.marqueeItalic !== false && settings.marqueeBold !== false
              ? '"DG Montserrat",Montserrat,sans-serif'
              : '"Manrope",sans-serif';
          n.style.fontSynthesis = "style weight";
          n.style.fontStyle =
            settings.marqueeItalic === false ? "normal" : "italic";
          n.style.fontWeight = settings.marqueeBold === false ? "500" : "900";
        }
      });
    const track = ribbon.querySelector(".dg-marquee__track");
    if (track)
      track.style.animationDirection =
        settings.marqueeDirection === "right" ? "reverse" : "normal";
  }
  function applyHome() {
    const main = document.querySelector("main");
    if (!main || !document.querySelector("[data-storefront]")) return;
    const mappings = {
      hero: ".dg-hero",
      advantages: "[data-home-advantages]",
      deals: "[data-discount-section]",
      marquee: ".dg-marquee",
      popular: ".dg-popular-products",
      categories: ".dg-category-gallery",
      all: ".dg-all-products",
      reviews: ".dc-reviews",
      news: ".dc-news",
      why: ".dc-why",
      faq: ".dc-faq",
    };
    // Every managed section must share one layout, including the original blocks.
    main.classList.add("dg-home-builder");
    const owner = document.querySelector("[data-discount-section]");
    if (owner) {
      const overlays = document.createElement("div");
      overlays.className = "dg-deals dg-live-overlays";
      owner
        .querySelectorAll(":scope > dialog,:scope > [data-shop-toast]")
        .forEach((n) => overlays.append(n));
      if (overlays.children.length) document.body.append(overlays);
      // The cart and toast are shared by every product grid, even without deals.
      if (!hasHomeBlock("deals")) owner.remove();
      else owner.hidden = false;
    }
    if (!hasHomeBlock("marquee")) ribbon?.remove();
    for (const block of [...(site.home || [])].sort(
      (a, b) => Number(a.order || 0) - Number(b.order || 0),
    )) {
      let node;
      if (block.kind === "shelf")
        node = [...document.querySelectorAll("[data-shelf-id]")].find(
          (n) => n.dataset.shelfId === block.id,
        );
      else if (block.id === block.kind)
        node = main.querySelector(mappings[block.kind] || "[data-nonexistent]");
      if (!node && block.kind === "advantages") {
        node = document.createElement("section");
        node.dataset.homeAdvantages = "";
        node.className = "dg-home-advantages";
        const h = document.createElement("h2");
        h.textContent = block.title;
        const grid = document.createElement("div");
        grid.className = "dg-home-advantages__grid";
        for (const [icon, title, text] of [
          ["shield-check", "Təsdiqlənən ödəniş", "Ödəniş serverdə yoxlanılır."],
          [
            "zap",
            "Rəqəmsal çatdırılma",
            "Kodlar təsdiqdən sonra şəxsi hesabında.",
          ],
          [
            "gift",
            "Bonus balansı",
            "Aktiv bonus qaydalarına əsasən xal qazan.",
          ],
          ["headset", "Müştəri dəstəyi", "Şəxsi hesabından müraciət göndər."],
        ]) {
          const card = document.createElement("div"),
            copy = document.createElement("div"),
            label = document.createElement("strong"),
            description = document.createElement("p");
          label.textContent = title;
          description.textContent = text;
          copy.append(label, description);
          card.append(makeIcon(icon), copy);
          grid.append(card);
        }
        node.append(h, grid);
        main.append(node);
      }
      if (
        !node &&
        ["popular", "deals", "shelf"].includes(block.kind) &&
        !block.original
      ) {
        node = document.createElement("section");
        node.className = "dg-home-custom-shelf";
        const h = document.createElement("h2");
        h.textContent = block.title;
        const grid = document.createElement("div");
        grid.className = "dg-catalog-grid";
        const selected = block.productIds?.length
          ? block.productIds
              .map((id) =>
                window.DigioneShop?.products.find((p) => p.id === id),
              )
              .filter(Boolean)
          : (window.DigioneShop?.products || []).filter(
              (p) => !block.categoryId || p.categoryId === block.categoryId,
            );
        window.DigioneShop?.renderGrid(
          grid,
          selected.slice(0, block.count || 6),
          { variant: block.kind === "deals" ? "detailed" : "minimal" },
        );
        node.append(h, grid);
        main.append(node);
      }
      if (!node) continue;
      node.dataset.homeManaged = "";
      node.dataset.homeBlockId = block.id;
      node.hidden =
        block.active === false ||
        (block.kind === "marquee" && settings.marqueeActive === false);
      node.style.order = String(block.order || 0);
      if (block.title && block.kind === "hero")
        node.setAttribute("aria-label", block.title);
      else if (block.title) {
        const h = node.querySelector("h2");
        if (h) h.textContent = block.title;
      }
    }
  }
  applyHome();
  let pending = false,
    timer;
  const stream = new EventSource(
    window.DigioneRuntime?.api("events") || "/api/events",
    { withCredentials: true },
  );
  stream.addEventListener("ready", (event) => {
    try {
      if (JSON.parse(event.data).version > Number(site.version || 0)) {
        pending = true;
        clearTimeout(timer);
        timer = setTimeout(reload, 1200);
      }
    } catch {}
  });
  stream.addEventListener("content", (event) => {
    try {
      if (JSON.parse(event.data).scope === "live-support") {
        document.dispatchEvent(new Event("digione:support-settings"));
        return;
      }
    } catch {}
    pending = true;
    clearTimeout(timer);
    timer = setTimeout(reload, 1200);
  });
  function reload() {
    if (!pending) return;
    if (
      document.hidden ||
      document.querySelector("dialog[open]") ||
      document.activeElement?.matches("input,textarea,[contenteditable]")
    ) {
      timer = setTimeout(reload, 2000);
      return;
    }
    sessionStorage.setItem("digione-reload-scroll", String(scrollY));
    location.reload();
  }
  const scroll = sessionStorage.getItem("digione-reload-scroll");
  if (scroll) {
    sessionStorage.removeItem("digione-reload-scroll");
    requestAnimationFrame(() => window.scrollTo(0, Number(scroll) || 0));
  }
})();
