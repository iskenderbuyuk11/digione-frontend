/* Mobile shell. Desktop controls keep their original DOM and event handlers. */
(() => {
  "use strict";
  const media = matchMedia("(max-width: 768px)");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const header = document.querySelector("[data-digione-header]");
  const api = window.DigioneApi;
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=leaderboard#${name}"></use></svg>`;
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
  const links = [
    ["/", "Ana səhifə", "house"],
    ["/cart", "Səbət", "shopping-cart"],
    ["/balance", "Balans artır", "plus"],
    ["/profile", "Profilim", "user-round"],
    ["/support", "Canlı dəstək", "headset"],
  ];
  let bottom, drawer, menuButton, searchButton, closeTimer;
  let user = null,
    ready = false,
    sessionSerial = 0,
    pending = false;
  let viewportHeight = window.visualViewport?.height || innerHeight;
  let viewportWidth = innerWidth;
  const loginUrl = (path) => "/login?next=" + encodeURIComponent(path);
  const report = (error) =>
    window.DigioneNotify?.show({
      title: "Əməliyyat tamamlanmadı",
      message: error.message || "Bir az sonra yenidən yoxlayın.",
      tone: "error",
      sound: false,
    });

  function activePage() {
    const path = location.pathname.replace(/\/$/, "") || "/";
    const index =
      path === "/index.html"
        ? 0
        : path === "/profil" || ["/login", "/register"].includes(path)
          ? 3
          : path === "/checkout"
            ? 1
            : links.findIndex(([href]) => href === path);
    bottom.style.setProperty("--dg-mobile-active", Math.max(index, 0));
    try {
      const previous = Number(sessionStorage.getItem("digione-mobile-active"));
      if (
        !motion.matches &&
        index >= 0 &&
        previous >= 0 &&
        previous < 5 &&
        previous !== index
      )
        bottom
          .querySelector(".dg-mobile-active-marker")
          .animate(
            [
              { transform: `translateX(${previous * 100}%)` },
              { transform: `translateX(${index * 100}%)` },
            ],
            { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" },
          );
      if (index >= 0)
        sessionStorage.setItem("digione-mobile-active", String(index));
    } catch {
      /* Navigation also works with storage blocked. */
    }
    bottom.classList.toggle("has-active", index >= 0);
    bottom.querySelectorAll("a").forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }
  function cartCount(count) {
    if (!Number.isSafeInteger(count) || count < 0 || !bottom) return;
    const badge = bottom.querySelector("[data-mobile-cart-count]");
    badge.hidden = count === 0;
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.parentElement.parentElement.setAttribute(
      "aria-label",
      `Səbət, ${count} məhsul`,
    );
    if (!motion.matches && count && media.matches)
      badge.animate(
        [
          { transform: "scale(.7)" },
          { transform: "scale(1.15)" },
          { transform: "scale(1)" },
        ],
        { duration: 280 },
      );
  }
  function updateTheme() {
    if (!drawer) return;
    const dark = root.dataset.theme === "dark";
    const button = drawer.querySelector("[data-mobile-theme]");
    button.setAttribute("aria-checked", String(dark));
    drawer.querySelector("[data-mobile-theme-label]").textContent = dark
      ? "Gecə rejimi"
      : "Gündüz rejimi";
  }
  function renderUser() {
    if (!drawer) return;
    const identity = drawer.querySelector("[data-mobile-user]");
    const destination = [
      "/profile",
      "/profil",
      "/balance",
      "/cart",
      "/bonuses",
      "/checkout",
      "/support",
    ].includes(location.pathname)
      ? location.pathname + location.search
      : "/profile";
    identity.innerHTML = user
      ? `<a class="dg-mobile-user" href="/profile" data-mobile-private="/profile">
          ${window.DigioneAuth?.avatarMarkup(user) || icon("user-round")}
          <span class="dg-mobile-identity">
            <span class="dg-mobile-name"><strong>${esc(user.name)}</strong>
              ${window.DigioneRewardBadge?.markup() || `<span class="dg-reward-ready" data-reward-indicator hidden aria-label="Götürülməyə hazır mükafat">${icon("gift")}</span>`}
            </span>
            <small>${esc(user.email)}</small>
          </span>${icon("chevron-right")}
        </a>
        <div class="dg-mobile-wallet" hidden>
          <span>${icon("wallet-cards")}</span>
          <div>Hesab balansı<strong data-mobile-balance aria-live="polite"></strong></div>
          <a href="/balance" data-mobile-private="/balance" aria-label="Balansı artır">${icon("plus")}</a>
        </div>`
      : `<div class="dg-mobile-welcome"><span class="dg-mobile-welcome__icon">${icon("user-round")}</span><div><strong>Sənin rəqəmsal dünyan</strong><p>Bir hesab, daha çox imkan.</p></div></div><div class="dg-mobile-auth"><a href="${loginUrl(destination)}">Giriş et${icon("arrow-up-right")}</a><a href="/register?next=${encodeURIComponent(destination)}">Qeydiyyat</a></div>`;
    const rewardsLink = drawer.querySelector('.dg-mobile-links a[href="/rewards"], .dg-mobile-links a[data-mobile-private="/profile?tab=rewards"]');
    if (rewardsLink) {
      rewardsLink.href = user ? "/profile?tab=rewards" : "/rewards";
      if (user) rewardsLink.dataset.mobilePrivate = "/profile?tab=rewards";
      else delete rewardsLink.dataset.mobilePrivate;
    }
    drawer.querySelector("[data-mobile-logout]").hidden = !user;
  }
  let balanceTimer, balanceRequest = 0;
  async function refreshBalance() {
    if (!drawer?.open || !user || document.hidden) return;
    const card = drawer.querySelector(".dg-mobile-wallet");
    if (!card) return;
    const request = ++balanceRequest;
    try {
      const {walletBalanceCents} = await api.request("customer/overview");
      if (request !== balanceRequest || !card.isConnected || !drawer.open) return;
      if (!Number.isSafeInteger(walletBalanceCents)) return;
      const amount = (walletBalanceCents / 100).toFixed(2) + " ₼";
      const value = card.querySelector("[data-mobile-balance]");
      if (value.textContent !== amount) value.textContent = amount;
      card.hidden = false;
    } catch (error) {
      if (request === balanceRequest && [401,403].includes(error.status)) {
        card.hidden = true;
        if (error.status === 401) { user = null; renderUser(); }
      }
    }
  }
  async function refreshUser({ refresh = false } = {}) {
    const serial = ++sessionSerial;
    try {
      const customer = api
        ? await (refresh ? api.refreshSession() : api.session())
        : null;
      if (serial !== sessionSerial) return;
      user = customer;
      renderUser();
      if (user) refreshBalance();
    } catch {
      if (serial !== sessionSerial) return;
      if (drawer)
        drawer.querySelector("[data-mobile-user]").textContent =
          "Hesab məlumatları yüklənmədi. Menyunu yenidən açın.";
    }
  }
  function finishClose(restoreFocus) {
    clearInterval(balanceTimer);
    balanceRequest++;
    clearTimeout(closeTimer);
    if (drawer?.open) drawer.close();
    const card = drawer?.querySelector(".dg-mobile-wallet");
    if (card) card.hidden = true;
    drawer?.classList.remove("is-open");
    menuButton?.setAttribute("aria-expanded", "false");
    root.classList.remove("dg-mobile-menu-open");
    if (restoreFocus && media.matches)
      menuButton?.focus({ preventScroll: true });
  }
  function closeDrawer(restoreFocus = true, immediate = false) {
    if (!drawer?.open) return;
    drawer.classList.remove("is-open");
    if (immediate || motion.matches) finishClose(restoreFocus);
    else {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => finishClose(restoreFocus), 280);
    }
  }
  function openDrawer() {
    if (!media.matches || !drawer) return;
    window.DigioneSearch?.close(false);
    clearTimeout(closeTimer);
    drawer.showModal();
    root.classList.add("dg-mobile-menu-open");
    menuButton.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => drawer.classList.add("is-open"));
    refreshUser({refresh:true});
    clearInterval(balanceTimer);
    balanceTimer = setInterval(refreshBalance, 20000);
  }
  function refreshCategories() {
    const list = drawer?.querySelector(".dg-mobile-categories > div");
    if (!list) return;
    const allCategories = (window.DigioneCategories || []).filter(
      (c) => c.active !== false,
    );
    if (allCategories.length) window.DigioneCategoryUI.mountMenu(list,allCategories,true);
    else list.innerHTML = '<a href="/#all-products">Bütün məhsullara bax</a>';
  }
  function buildDrawer() {
    const tools = document.createElement("div");
    tools.className = "dg-mobile-tools";
    tools.innerHTML = `<button class="dg-mobile-icon" type="button" data-mobile-search aria-label="Məhsul axtar" aria-expanded="false" aria-controls="dg-search-dialog">${icon("search")}</button><a class="dg-mobile-icon" data-mobile-notifications href="/profile?tab=notifications" data-mobile-private="/profile?tab=notifications" aria-label="Bildirişlər"><svg class="dg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 5-2 6-3 8a1 1 0 0 0 1 1.5h16a1 1 0 0 0 1-1.5c-1-2-3-3-3-8M10 21a3 3 0 0 0 4 0"/></svg></a><button class="dg-mobile-icon" type="button" data-mobile-menu aria-label="Menyunu aç" aria-haspopup="dialog" aria-expanded="false" aria-controls="dg-mobile-drawer">${icon("menu")}</button>`;
    header.querySelector(".dg-header__inner").append(tools);
    menuButton = tools.querySelector("[data-mobile-menu]");
    searchButton = tools.querySelector("[data-mobile-search]");
    searchButton.disabled = !window.DigioneSearch;
    if (searchButton.disabled) searchButton.title = "Məhsullar yüklənir…";
    drawer = document.createElement("dialog");
    drawer.id = "dg-mobile-drawer";
    // Keep the existing wheel's namespaced effects without cloning its handlers.
    drawer.className = "dg-mobile-drawer dg-header";
    drawer.setAttribute("aria-labelledby", "dg-mobile-menu-title");
    const streamerHref =
      window.DigioneRuntime?.api("streamer/launch") || "/api/streamer/launch";
    const streamerIcon =
      '<svg class="dg-icon" aria-hidden="true"><use href="/streamer-assets/icons.svg#signal"></use></svg>';
    const drawerItems = [
      ["/siralama", "Sıralama", icon("trophy"), false],
      ["/rewards", "Mükafatlarım", icon("gift"), false],
      ["/profile?tab=orders", "Sifarişlərim", icon("package-check"), true],
      ["/bonuses", "Bonuslarım", icon("coins"), true],
      [streamerHref, "Yayımçı paneli", streamerIcon, false],
      ["/favorites", "Favorilərim", icon("heart"), false],
    ];
    drawer.innerHTML = `<div class="dg-mobile-drawer__heading"><div><span>DİGİONE.AZ</span><h2 id="dg-mobile-menu-title">Sənə özəl məkan</h2></div><button class="dg-mobile-icon" type="button" data-mobile-close aria-label="Menyunu bağla" autofocus>${icon("x")}</button></div><div class="dg-mobile-drawer__body"><div data-mobile-user></div><nav class="dg-mobile-links" aria-label="Mobil menyu"><details class="dg-mobile-categories"><summary><span class="dg-mobile-link-icon">${icon("layout-grid")}</span><span>Kateqoriyalar</span>${icon("chevron-down")}</summary><div></div></details>${drawerItems
      .map(
        ([href, label, glyphMarkup, isPrivate]) =>
          `<a href="${esc(href)}"${isPrivate ? ` data-mobile-private="${esc(href)}"` : ""}><span class="dg-mobile-link-icon">${glyphMarkup}</span><span>${label}</span>${href === "/rewards" ? window.DigioneRewardBadge?.markup() || `<span class="dg-reward-ready" data-reward-indicator hidden aria-label="Götürülməyə hazır mükafat">${icon("gift")}</span>` : ""}${icon("chevron-right")}</a>`,
      )
      .join(
        "",
      )}</nav><button class="dg-mobile-theme" type="button" role="switch" aria-label="Gecə rejimi" aria-checked="false" data-mobile-theme><span class="dg-mobile-link-icon">${icon("moon")}</span><span data-mobile-theme-label>Gecə rejimi</span><span class="dg-mobile-switch" aria-hidden="true"><span>${icon("sun")}${icon("moon")}</span></span></button><button class="dg-mobile-logout" type="button" data-mobile-logout hidden>${icon("log-out")}Hesabdan çıxış${icon("arrow-up-right")}</button><p class="dg-mobile-drawer__signature">Rəqəmsal dünya. Sənin ritminlə.</p></div>`;
    document.body.append(drawer);
    refreshCategories();
    menuButton.onclick = openDrawer;
    searchButton.onclick = () => {
      const search = document.getElementById("dg-search-dialog");
      if (search?.open) window.DigioneSearch?.close();
      else window.DigioneSearch?.open({ returnFocus: searchButton });
    };
    function bindSearchState() {
      const search = document.getElementById("dg-search-dialog");
      if (!search) return;
      searchButton.disabled = false;
      searchButton.title = "";
      new MutationObserver(() => {
        searchButton.setAttribute("aria-expanded", String(search.open));
        if (search.open && drawer.open) closeDrawer(false, true);
      }).observe(search, { attributes: true, attributeFilter: ["open"] });
    }
    if (window.DigioneSearch) bindSearchState();
    else document.addEventListener("digione:search-ready", bindSearchState, { once: true });
    document.addEventListener("digione:storefront-ready", refreshCategories, { once: true });
    drawer.querySelector("[data-mobile-close]").onclick = () => closeDrawer();
    drawer.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeDrawer();
    });
    drawer.addEventListener("click", (event) => {
      if (event.target !== drawer) return;
      const rect = drawer.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        closeDrawer();
    });

    drawer.addEventListener("click", (event) => {
      const a = event.target.closest("a");
      if (a && !a.hasAttribute("data-mobile-private")) closeDrawer(false, true);
    });
    drawer.querySelector("[data-mobile-theme]").onclick = () =>
      header.querySelector("[data-theme-toggle]")?.click();
    drawer.querySelector("[data-mobile-logout]").onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await api.request("auth/customer/logout", { method: "POST" });
        await api.refreshSession();
        document.dispatchEvent(new Event("digione:auth-change"));
        location.assign("/");
      } catch (error) {
        report(error);
        button.disabled = false;
      }
    };

    new MutationObserver(updateTheme).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    updateTheme();
  }
  function keyboardState() {
    if (!media.matches) {
      root.classList.remove("dg-mobile-keyboard");
      return;
    }
    const height = window.visualViewport?.height || innerHeight;
    const unscaledHeight = height * (window.visualViewport?.scale || 1);
    root.style.setProperty("--dg-mobile-viewport-height", `${height}px`);
    const editable = document.activeElement?.matches(
      "input:not([readonly]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]",
    );
    if (!editable || Math.abs(innerWidth - viewportWidth) > 80) {
      viewportHeight = unscaledHeight;
      viewportWidth = innerWidth;
    }
    const keyboard =
      !!editable &&
      Math.max(viewportHeight, innerHeight) - unscaledHeight > 140;
    root.classList.toggle("dg-mobile-keyboard", keyboard);
  }
  function initialize() {
    if (ready) return;
    ready = true;
    root.style.setProperty(
      "--dg-mobile-original-padding",
      getComputedStyle(document.body).paddingBottom,
    );
    bottom = document.createElement("nav");
    bottom.className = "dg-mobile-bottom";
    bottom.setAttribute("aria-label", "Əsas mobil naviqasiya");
    bottom.innerHTML = `<span class="dg-mobile-active-marker" aria-hidden="true"></span>${links.map(([href, label, glyph], i) => `<a class="dg-mobile-tab${i === 2 ? " dg-mobile-tab--balance" : ""}" href="${href}" ${href === "/support" ? 'data-mobile-chat aria-label="Canlı dəstək"' : i ? `data-mobile-private="${href}"` : ""}><span class="dg-mobile-tab__icon">${icon(glyph)}${i === 1 ? '<span class="dg-mobile-cart-count" data-mobile-cart-count hidden></span>' : ""}${href === "/profile" ? window.DigioneRewardBadge?.markup() || `<span class="dg-reward-ready" data-reward-indicator hidden aria-label="Götürülməyə hazır mükafat">${icon("gift")}</span>` : ""}</span><span class="dg-mobile-tab__label">${label}</span></a>`).join("")}`;
    const chat=bottom.querySelector("[data-mobile-chat]");
    chat.addEventListener("click",event=>{
      if(!window.DigioneLiveChat || document.querySelector(".lc-root")?.hidden)return;
      event.preventDefault();
      window.DigioneLiveChat.open();
    });
    document.body.append(bottom);
    if (header) buildDrawer();
    document.addEventListener("click", async (event) => {
      const link = event.target.closest("[data-mobile-private]");
      if (
        !media.matches ||
        !link ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      if (pending) return;
      pending = true;
      link.setAttribute("aria-busy", "true");
      try {
        const customer = await (api?.session() || Promise.resolve(null));
        location.assign(
          customer
            ? link.dataset.mobilePrivate
            : loginUrl(link.dataset.mobilePrivate),
        );
      } catch (error) {
        report(error);
      } finally {
        pending = false;
        link.removeAttribute("aria-busy");
      }
    });
    document.addEventListener("digione:cart-update", (event) =>
      cartCount(event.detail?.count),
    );
    document.addEventListener("digione:auth-change", refreshUser);
    document.addEventListener("visibilitychange", refreshBalance);
    document.addEventListener("digione:wallet-change", refreshBalance);
    document.addEventListener("focusin", keyboardState);
    document.addEventListener("focusout", () => setTimeout(keyboardState, 100));
    window.visualViewport?.addEventListener("resize", keyboardState, {
      passive: true,
    });
    window.addEventListener("resize", keyboardState, { passive: true });
    window.addEventListener("pageshow", (event) => {
      if (!media.matches) return;
      pending = false;
      refreshUser({ refresh: event.persisted });
      activePage();
      keyboardState();
    });
    window.addEventListener("popstate", activePage);
    const count = Object.values(window.DigioneShop?.getCart() || {}).reduce(
      (sum, n) => sum + Number(n),
      0,
    );
    cartCount(count);
    activePage();
    refreshUser();
  }
  function adapt() {
    if (media.matches) {
      initialize();
      root.classList.add("dg-mobile-ready");
    } else {
      finishClose(false);
      root.classList.remove("dg-mobile-ready", "dg-mobile-keyboard");
    }
  }
  media.addEventListener("change", adapt);
  adapt();
})();
