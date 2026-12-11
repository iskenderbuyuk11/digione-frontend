(() => {
  "use strict";
  if (location.pathname !== "/bonuses") return;
  const root = document.querySelector("[data-account]"),
    api = window.DigioneApi;
  if (!root || !api) return;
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
  const number = (value) => Number(value || 0).toLocaleString("az-AZ");
  const money = (points) =>
    (Number(points || 0) / 100).toLocaleString("az-AZ", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " ₼";
  const date = (value) =>
    new Date(value).toLocaleString("az-AZ", {
      timeZone: "Asia/Baku",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  let type = "all",
    page = 1,
    data,
    request = 0;
  function readUrl() {
    const params = new URLSearchParams(location.search);
    type = ["earned", "spent"].includes(params.get("type"))
      ? params.get("type")
      : "all";
    page = Math.max(1, Math.min(100000, parseInt(params.get("page")) || 1));
  }
  function updateUrl(replace = false) {
    const params = new URLSearchParams();
    if (type !== "all") params.set("type", type);
    if (page > 1) params.set("page", page);
    history[replace ? "replaceState" : "pushState"](
      {},
      "",
      "/bonuses" + (params.size ? "?" + params : ""),
    );
  }
  function mount() {
    const r = data.rules;
    document.title = "Bonuslarım — Digione.az";
    root.innerHTML = `<div class="bn-heading"><div><span class="bn-eyebrow">HƏR ALIŞA ƏLAVƏ DƏYƏR</span><h1>Bonuslarım<span>.</span></h1><p>Seçimlərin dəyərə çevrildiyi yer.</p></div><a class="bn-link" href="/profile">${icon("user-round-plus")}Şəxsi kabinet${icon("arrow-right")}</a></div>
      <div class="bn-overview"><section class="bn-wallet" aria-labelledby="bn-wallet-title"><div class="bn-wallet-top"><span>${icon("gift")}DIGIONE REWARDS</span><span class="bn-status ${r.active ? "" : "is-inactive"}">${r.active ? "Bonus sistemi aktivdir" : "Sistem hazırda aktiv deyil"}</span></div><div class="bn-wallet-body"><span id="bn-wallet-title">İstifadə edilə bilən bonus</span><div class="bn-balance"><strong data-bonus-balance>${number(data.balance)}</strong><span>xal</span></div><p>Alış-verişdə <b>${money(data.balance)}</b> dəyərində bonus</p></div><div class="bn-wallet-actions"><a class="bn-button bn-button--gold" href="/#all-products">${icon("shopping-bag")}Alış-verişə keç${icon("arrow-right")}</a><a class="bn-wallet-history" href="#bonus-history">Tarixçəyə bax${icon("chevron-down")}</a></div><div class="bn-wallet-stats"><div><span>Əlavə edilən xal</span><strong>+${number(data.creditedPoints)}</strong></div><div><span>Çıxılan xal</span><strong>−${number(data.debitedPoints)}</strong></div></div><span class="bn-wallet-art" aria-hidden="true">${icon("gift")}</span></section>
      <section class="bn-calculator" aria-labelledby="bn-calculator-title"><div class="bn-card-icon">${icon("sparkles")}</div><span class="bn-eyebrow">NÖVBƏTİ ALIŞIN</span><h2 id="bn-calculator-title">Kiçik seçim.<br>Əlavə qazanc.</h2>${r.active && r.percent > 0 ? `<p>Standart alış bonusun <b>${number(r.percent)}%</b>. Məbləği yaz, bonusunu hesabla.</p><label class="bn-amount-label" for="bn-purchase">Alış məbləği</label><div class="bn-amount"><input id="bn-purchase" data-bonus-calculator type="text" inputmode="decimal" value="50" maxlength="12" autocomplete="off" aria-describedby="bn-calculator-note bn-calculator-error"><span>₼</span></div><p class="bn-input-error" id="bn-calculator-error" role="alert" hidden></p><div class="bn-estimate"><span>Təxmini standart bonus</span><strong><span data-bonus-estimate></span><small>xal</small></strong><span data-bonus-estimate-value></span></div><small id="bn-calculator-note">Nümunə hesablamadır. Məhsul və kampaniya bonusları daxil deyil. Yekun bonus sifarişə görə dəyişə bilər.</small>` : `<p>${r.active ? "Məhsullara aid xüsusi bonusları məhsul kartlarında görə bilərsiniz. Standart faiz bonusu təyin edilməyib." : "Yeni bonus qazanılması və bonusla ödəniş hazırda aktiv deyil. Mövcud balansınız və tarixçəniz burada saxlanılır."}</p><div class="bn-rate-symbol" aria-hidden="true">${icon("gift")}</div><a class="bn-link" href="#bonus-rules">Bonus qaydalarına bax${icon("arrow-right")}</a>`}</section></div>
      <div class="bn-facts"><article><span>${icon("gift")}</span><div><strong>100 xal = 1 ₼</strong><p>Bonuslarının real alış dəyəri</p></div></article><article><span>${icon("shopping-bag")}</span><div><strong>${r.active && r.maxSpendPercent > 0 ? `${number(r.maxSpendPercent)}%-dək bonusla ödəniş` : "Bonusla ödəniş aktiv deyil"}</strong><p>Sifariş məbləğinə tətbiq olunan hədd</p></div></article><article><span>${icon("shield-check")}</span><div><strong>${r.minimumSpend > 0 ? `${number(r.minimumSpend)} xal minimum istifadə` : "Minimum xal həddi yoxdur"}</strong><p>Bonus qaydaları sifarişdə yoxlanılır</p></div></article></div>
      <div class="bn-lower"><section class="bn-history" id="bonus-history" aria-labelledby="bn-history-title"><div class="bn-history-heading"><div><span class="bn-eyebrow">HƏR XALIN HEKAYƏSİ</span><h2 id="bn-history-title">Bonus hərəkətləri</h2></div><span class="bn-ledger-total" data-bonus-total></span></div><div class="bn-filters" role="group" aria-label="Bonus əməliyyatlarını filtrlə">${[
        ["all", "Hamısı"],
        ["earned", "Əlavə edilən"],
        ["spent", "Çıxılan"],
      ]
        .map(
          ([id, label]) =>
            `<button type="button" data-bonus-filter="${id}" aria-pressed="${type === id}">${label}</button>`,
        )
        .join(
          "",
        )}</div><div class="bn-records" data-bonus-records aria-live="polite" aria-busy="false"></div></section>
      <aside class="bn-rules" id="bonus-rules" aria-labelledby="bn-rules-title"><span class="bn-eyebrow">SADƏ VƏ AYDIN</span><h2 id="bn-rules-title">Necə işləyir?</h2><ol><li><span>01</span><div><h3>Seçimini et</h3><p>Sevdiyin rəqəmsal məhsulları səbətinə əlavə et.</p></div></li><li><span>02</span><div><h3>Alışını tamamla</h3><p>${r.active ? (r.percent > 0 ? `Tamamlanmış alışdan ${number(r.percent)}% standart bonus qazan. Xüsusi məhsul bonusları ayrıca əlavə oluna bilər.` : "Məhsula aid bonus varsa, tamamlanmış alışdan sonra hesabına əlavə edilir.") : "Bonus sistemi hazırda aktiv deyil. Yeni bonus qaydaları aktivləşdirildikdə burada görünəcək."}</p></div></li><li><span>03</span><div><h3>Bonuslarını istifadə et</h3><p>${r.active && r.maxSpendPercent > 0 ? `Növbəti sifarişdə məbləğin ${number(r.maxSpendPercent)}%-dək hissəsini bonusla ödə. ${r.minimumSpend > 0 ? `Minimum istifadə ${number(r.minimumSpend)} xaldır.` : "Minimum istifadə həddi yoxdur."}` : "Bonusla ödəniş aktivləşdirildikdə xallarından sifariş zamanı istifadə edə bilərsən."}</p></div></li></ol>${r.active && (r.registrationBonus > 0 || r.campaignBonus > 0) ? `<div class="bn-rule-highlight">${icon("sparkles")}<p>${r.registrationBonus > 0 ? `Yeni hesablar üçün qeydiyyat bonusu: <b>${number(r.registrationBonus)} xal</b>. ` : ""}${r.campaignBonus > 0 ? `Tamamlanmış alışa əlavə kampaniya bonusu: <b>${number(r.campaignBonus)} xal</b>.` : ""}</p></div>` : ""}<p class="bn-rule-note">Xallar nağd pul balansından ayrıdır. Ləğv, geriödəmə və administrator düzəlişləri tarixçədə əks olunur. Bonusların bitmə tarixi təyin edilməyib.</p></aside></div>`;
    renderRecords();
    calculate();
  }
  function calculate() {
    const aside = root.querySelector("#bonus-rules");
    if (data.terms) {
      const rules = document.createElement("details");
      const title = document.createElement("summary");
      title.textContent = data.terms.title;
      const list = document.createElement("ul");
      for (const rule of data.terms.rules) {
        const item = document.createElement("li");
        item.textContent = rule;
        list.append(item);
      }
      rules.append(title, list);
      const rewards = document.createElement("a");
      rewards.href = "/rewards";
      rewards.textContent = "Mükafatlar mərkəzinə keç";
      rewards.className = "bn-link";
      aside?.append(rules, rewards);
    }
    const input = root.querySelector("[data-bonus-calculator]");
    if (!input) return;
    const raw = input.value.trim(),
      value = Number(raw.replace(",", "."));
    const valid =
      !raw ||
      (/^\d+(?:[.,]\d{0,2})?$/.test(raw) &&
        Number.isFinite(value) &&
        value <= 1000000);
    const error = root.querySelector("#bn-calculator-error");
    input.setAttribute("aria-invalid", String(!valid));
    error.hidden = valid;
    error.textContent = valid
      ? ""
      : "0–1 000 000 ₼ aralığında, ən çox 2 onluq rəqəmi olan məbləğ yazın.";
    const points = valid
      ? Math.round((Math.round(value * 100) * data.rules.percent) / 100)
      : 0;
    root.querySelector("[data-bonus-estimate]").textContent = number(points);
    root.querySelector("[data-bonus-estimate-value]").textContent =
      money(points) + " alış dəyəri";
  }
  function renderRecords() {
    const target = root.querySelector("[data-bonus-records]");
    if (!target) return;
    const pages = Math.max(1, Math.ceil(data.total / data.limit));
    root.querySelector("[data-bonus-total]").textContent =
      `${number(data.total)} əməliyyat`;
    root
      .querySelectorAll("[data-bonus-filter]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.bonusFilter === type),
        ),
      );
    target.innerHTML = data.items.length
      ? `<div class="bn-table-wrap"><table><thead><tr><th>Əməliyyat</th><th>Tarix</th><th>Xal</th></tr></thead><tbody>${data.items.map((item) => `<tr><td><div class="bn-operation"><span class="bn-operation-icon ${item.amount < 0 ? "is-debit" : ""}">${icon(item.amount > 0 ? "plus" : "minus")}</span><div><strong>${esc(item.reason)}</strong>${item.order_number ? `<a href="/profile?tab=orders">Sifariş №${esc(item.order_number)}${icon("arrow-right")}</a>` : `<small>${item.amount > 0 ? "Bonusa əlavə" : "Bonusdan çıxarış"}</small>`}</div></div></td><td><time datetime="${esc(item.created_at)}">${esc(date(item.created_at))}</time></td><td><strong class="bn-points ${item.amount < 0 ? "is-debit" : ""}">${item.amount > 0 ? "+" : "−"}${number(Math.abs(item.amount))}<small>xal</small></strong></td></tr>`).join("")}</tbody></table></div>${data.total > data.limit ? `<div class="bn-pagination"><span>${page} / ${pages} səhifə</span><div><button type="button" data-bonus-page="${page - 1}" ${page <= 1 ? "disabled" : ""} aria-label="Əvvəlki bonus əməliyyatları">${icon("chevron-left")}</button><button type="button" data-bonus-page="${page + 1}" ${page >= pages ? "disabled" : ""} aria-label="Növbəti bonus əməliyyatları">${icon("chevron-right")}</button></div></div>` : ""}`
      : `<div class="bn-empty"><span>${icon("gift")}</span><h3>${type === "all" ? "İlk bonusuna bir alış qədər yaxınsan." : "Bu seçimdə əməliyyat yoxdur."}</h3><p>${type === "all" ? "Bonus əməliyyatların yarandıqca burada görünəcək." : "Digər əməliyyatları görmək üçün filtri dəyişə bilərsən."}</p>${type === "all" ? '<a class="bn-button bn-button--gold" href="/#all-products">Məhsullara bax' + icon("arrow-right") + "</a>" : ""}</div>`;
  }
  async function load(initial = false) {
    const id = ++request;
    const records = root.querySelector("[data-bonus-records]");
    records?.setAttribute("aria-busy", "true");
    try {
      const result = await api.request(
        `customer/bonuses?type=${type}&page=${page}`,
      );
      if (id !== request) return;
      data = result;
      if (data.terms && !data.terms.acceptedAt) {
        window.DigioneRewardProgram.showTerms(root, data.terms, () => load(true));
        return;
      }
      const lastPage = Math.max(1, Math.ceil(data.total / data.limit));
      if (page > lastPage) {
        page = lastPage;
        updateUrl(true);
        return load(initial);
      }
      if (initial || !root.querySelector("[data-bonus-records]")) mount();
      else renderRecords();
    } catch (error) {
      if (id !== request) return;
      if (error.status === 401) {
        location.replace(
          "/login?next=" +
            encodeURIComponent(location.pathname + location.search),
        );
        return;
      }
      const message = `<div class="bn-empty" role="alert"><span>${icon("gift")}</span><h2>Bonuslar yüklənmədi</h2><p>${esc(error.message)}</p><button class="bn-button bn-button--gold" type="button" data-bonus-retry>Yenidən yoxla</button></div>`;
      if (records) records.innerHTML = message;
      else root.innerHTML = message;
    } finally {
      if (id === request)
        root
          .querySelector("[data-bonus-records]")
          ?.setAttribute("aria-busy", "false");
    }
  }
  root.classList.add("bn-host");
  root.innerHTML =
    '<div class="bn-loading" role="status">Bonus hesabınız yüklənir…</div>';
  root.addEventListener("click", (event) => {
    const filter = event.target.closest("[data-bonus-filter]");
    if (filter && filter.dataset.bonusFilter !== type) {
      type = filter.dataset.bonusFilter;
      page = 1;
      updateUrl();
      load();
    }
    const next = event.target.closest("[data-bonus-page]");
    if (next && !next.disabled) {
      page = Number(next.dataset.bonusPage);
      updateUrl();
      load();
    }
    if (event.target.closest("[data-bonus-retry]")) load();
  });
  root.addEventListener("input", (event) => {
    if (event.target.matches("[data-bonus-calculator]")) calculate();
  });
  window.addEventListener("popstate", () => {
    readUrl();
    load();
  });
  readUrl();
  load(true);
})();
