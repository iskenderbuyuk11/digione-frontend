import {
  api,
  esc,
  icon,
  money,
  date,
  labels,
  badge,
} from "./api.js?v=10a78a3e7a99";
import {
  toast,
  empty,
  asset,
  modal,
  confirm,
  initializeDialog,
  fieldsMarkup,
  wireFields,
  readFields,
  categoryLabel,
} from "./ui.js?v=316d52710bf4";
import {
  navigation,
  commandPalette,
  enhanceRowActions,
} from "./workspace.js?v=cec8dccd0312";
import { settingsPage, canLeave } from "./settings.js?v=630f47257fae";
const visibleMeta = (meta) => ({
  ...meta,
  modules: meta.modules.filter((m) => m.id !== "inventory"),
});
const main = document.querySelector("[data-main]");
const layout = document.querySelector("[data-layout]");
const state = {
  meta: null,
  user: null,
  module: "dashboard",
  page: 1,
  limit: 20,
  q: new URL(location.href).searchParams.get("q") || "",
  status: "",
  categoryId: "",
  rating: "",
  rows: [],
  selected: new Set(),
  period: "7",
};
let loadVersion = 0,
  searchTimer,
  filterTimer;
const allowed = (id, action = "read") =>
  state.user?.role_id === "super_admin" ||
  state.user?.permissions?.[id]?.includes(action);
const moduleBy = (id) => state.meta?.modules.find((m) => m.id === id);
const route = (id = "dashboard", record = "", action = "") =>
  "/admin" +
  (id === "dashboard" ? "" : "/" + id) +
  (record ? "/" + record : "") +
  (action ? "/" + action : "");
async function navigate(url) {
  if (!(await canLeave())) return;
  history.pushState({}, "", url);
  lastPath = location.href;
  state.page = 1;
  state.q = new URL(url, location.origin).searchParams.get("q") || "";
  state.status = "";
  state.categoryId = "";
  state.rating = "";
  state.selected.clear();
  layout.classList.remove("is-mobile-open");
  window.scrollTo({ top: 0, behavior: "instant" });
  await render();
  main.focus({ preventScroll: true });
}
const link = (label, url) =>
  `<a href="${esc(url)}" data-route>${esc(label)}</a>`;
function heading(
  module,
  extra = "",
  subtitle = "Məlumatları izləyin, yeniləyin və idarə edin.",
) {
  return `<div class="a-breadcrumb">${link("İdarəetmə", route())}<span>/</span><span>${esc(module.title)}</span></div><div class="a-page-heading"><div><span class="a-eyebrow">İDARƏETMƏ MƏRKƏZİ</span><h1>${esc(module.title)}</h1><p>${esc(subtitle)}</p></div><div class="a-heading-actions">${extra}</div></div>`;
}
const actionButton = (label, command, primary = false) =>
  `<button type="button" class="a-button ${primary ? "a-button--primary" : ""}" data-command="${command}">${icon(primary ? "plus" : "layers-2")}${label}</button>`;
function nav() {
  navigation(state.meta.modules, state.module, state.unread || 0);
}
function busy() {
  main.innerHTML =
    '<div class="a-skeleton"></div><div class="a-skeleton a-skeleton--large"></div>';
}
async function render() {
  const focused = document.activeElement;
  if (focused?.matches("[data-filter-q]"))
    state.restoreSearch = {
      start: focused.selectionStart,
      end: focused.selectionEnd,
    };
  const version = ++loadVersion;
  const parts = location.pathname
    .replace(/^\/admin\/?/, "")
    .split("/")
    .filter(Boolean);
  state.module = parts[0] || "dashboard";
  if (!moduleBy(state.module)) {
    if (!state.meta.modules.length) {
      main.innerHTML = empty(
        "Səlahiyyət təyin edilməyib",
        "Administratorla əlaqə saxlayın.",
      );
      return;
    }
    state.module = state.meta.modules[0].id;
    history.replaceState({}, "", route(state.module));
  }
  nav();
  document.title = moduleBy(state.module).title + " · DIGIONE Workspace";
  busy();
  try {
    const module = moduleBy(state.module);
    if (module.id === "settings") {
      await settingsPage(
        main,
        heading(
          module,
          "",
          "Mağazanıza uyğun parametrləri bir yerdən idarə edin.",
        ),
        module,
        {
          meta: state.meta,
          user: state.user,
          write: allowed("settings", "update"),
          current: () => version === loadVersion,
          integrations: integrationsDialog,
          onSaved: async () => {
            state.meta = visibleMeta(await api("admin/meta"));
            render();
          },
        },
      );
    } else if (module.id.startsWith("legal-")) {
      const { legalPage } =
        await import("./legal-management.js?v=4184b593e24c");
      await legalPage(main, heading(module), module.id);
    } else if (["streamers", "streamer-widgets"].includes(module.id)) {
      const { streamerPage } =
        await import("./streamer-management.js?v=852adb658470");
      await streamerPage(
        main,
        heading(
          module,
          "",
          module.id === "streamer-widgets"
            ? "Yayım formatlarını seçin, məzmunu hazırlayın və nəticəni canlı izləyin."
            : "Yayımçı hesablarını və tərəfdaşlıqları idarə edin.",
        ),
        module.id,
        allowed(module.id, "update"),
        () => version === loadVersion,
      );
    } else if (module.id === "developer-access") {
      const { developerAccessPage } =
        await import("./developer-access.js?v=7ce695f98bf7");
      await developerAccessPage(
        main,
        heading(module, "", "Texniki rejim və developer giriş icazələri."),
        () => version === loadVersion,
      );
    } else if (module.id === "security-history") {
      const { securityHistoryPage } = await import("./security-history.js?v=1");
      await securityHistoryPage(
        main,
        (extra = "", subtitle = "") => heading(module, extra, subtitle || "Admin girişlərini və təhlükəsizlik hadisələrini izləyin."),
        () => version === loadVersion,
      );
    } else if (module.id === "rewards") {
      const { rewardPage } = await import("./reward-management.js?v=71f6ca8e3c0b");
      await rewardPage(main, heading(module, "", "Dəvətləri, gündəlik tapşırıqları, nailiyyətləri və bonus limitlərini idarə edin."), {
        create: allowed("rewards", "create"),
        update: allowed("rewards", "update"),
        delete: allowed("rewards", "delete"),
      }, () => version === loadVersion);
    } else if (module.id === "wheel") {
      const { wheelPage } =
        await import("./wheel-management.js?v=ed4db83d1368");
      await wheelPage(main, heading(module), allowed("wheel", "update"));
    } else if (module.id === "support-operators") {
      const { operatorsPage } =
        await import("./support-management.js?v=f1311494b6ae");
      await operatorsPage(main, heading(module));
    } else if (["dashboard", "analytics"].includes(module.id))
      await dashboard(module, version);
    else if (parts[1] === "new" || parts[2] === "edit" || module.singleton)
      await editor(
        module,
        module.singleton ? "main" : parts[1] === "new" ? null : parts[1],
        version,
      );
    else if (module.id === "orders" && parts[1])
      await orderPage(parts[1], version);
    else await listing(module, version);
    if (version === loadVersion) enhanceRowActions(main);
  } catch (e) {
    if (version !== loadVersion) return;
    if (e.status === 401) {
      location.assign("/admin/login");
      return;
    }
    main.innerHTML = `<div class="a-error">${esc(e.message)}<br><button class="a-button" type="button" data-command="retry">Yenidən cəhd et</button></div>`;
  }
}
function chart(points, key, currency = false) {
  if (!points.length)
    return empty(
      "Bu dövrdə məlumat yoxdur",
      "Real əməliyyatlar baş verdikdə qrafik burada görünəcək.",
    );
  const values = points.map((p) => Number(p[key]));
  const max = Math.max(...values, 1),
    min = Math.min(...values, 0),
    span = max - min || 1;
  const xy = points.map((p, i) => [
    35 + (i * 500) / Math.max(points.length - 1, 1),
    180 - ((Number(p[key]) - min) / span) * 150,
  ]);
  return `<svg class="a-chart" viewBox="0 0 570 225" role="img" aria-label="${currency ? "Gəlir" : "Sifariş"} qrafiki"><line x1="35" y1="30" x2="535" y2="30"/><line x1="35" y1="105" x2="535" y2="105"/><line x1="35" y1="180" x2="535" y2="180"/><text x="0" y="25">${esc(currency ? money(max) : max)}</text><polyline points="${xy.map((p) => p.join(",")).join(" ")}"/>${xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4"><title>${esc(date(points[i].day))}: ${currency ? money(points[i][key]) : points[i][key]}</title></circle>`).join("")}<text x="35" y="212">${esc(new Date(points[0].day).toLocaleDateString("az-AZ"))}</text><text x="535" y="212" text-anchor="end">${esc(new Date(points.at(-1).day).toLocaleDateString("az-AZ"))}</text></svg>`;
}
const panel = (title, body, small = "") =>
  `<section class="a-panel"><div class="a-panel-header"><h2>${esc(title)}</h2>${small ? `<small>${esc(small)}</small>` : ""}</div><div class="a-panel-body">${body}</div></section>`;
const simpleList = (rows, renderRow) =>
  rows.length
    ? `<ul class="a-simple-list">${rows.map((r) => `<li>${renderRow(r)}</li>`).join("")}</ul>`
    : empty();
async function dashboard(module, version) {
  const params = new URLSearchParams({ period: state.period });
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  const d = await api("admin/" + module.id + "?" + params);
  if (version !== loadVersion) return;
  const stats = [
    ["revenue", "Ümumi gəlir", "wallet-cards", true],
    ["today", "Bugünkü gəlir", "trending-up", true],
    ["orders", "Ümumi sifariş sayı", "shopping-bag"],
    ["pending", "Gözləyən sifarişlər", "clock"],
    ["completed", "Tamamlanmış sifarişlər", "circle-check"],
    ["cancelled", "Ləğv edilmiş sifarişlər", "x"],
    ["customers", "Qeydiyyatlı müştərilər", "user-round-plus"],
    ["products", "Ümumi məhsul sayı", "layers-2"],
  ];
  main.innerHTML =
    heading(
      module,
      "",
      "Mağazanın vəziyyətini real əməliyyatlar əsasında izləyin.",
    ) +
    `<form class="a-range" data-range><select name="period" aria-label="Tarix aralığı">${[
      ["today", "Bu gün"],
      ["7", "Son 7 gün"],
      ["30", "Son 30 gün"],
      ["month", "Bu ay"],
      ["custom", "Xüsusi tarix"],
    ]
      .map(
        ([v, l]) =>
          `<option value="${v}" ${state.period === v ? "selected" : ""}>${l}</option>`,
      )
      .join(
        "",
      )}</select><label>Başlanğıc<input type="date" name="from" value="${esc(state.from || "")}" ${state.period !== "custom" ? "disabled" : ""}></label><label>Son<input type="date" name="to" value="${esc(state.to || "")}" ${state.period !== "custom" ? "disabled" : ""}></label><button class="a-button" type="submit">Tətbiq et</button></form><p class="a-note">Gəlir və sifarişlər seçilən dövrə aiddir. Bugünkü gəlir dünənlə müqayisə edilir. Məhsul sayı baza üzrə mövcud məhsullardır. Test kataloqu saxta gəlir və sifariş statistikası yaratmır.</p><div class="a-stat-grid">${stats.map(([key, label, ico, currency]) => `<article class="a-stat"><div class="a-stat-top"><span>${label}</span><span class="a-stat-icon">${icon(ico)}</span></div><strong>${currency ? money(d.current[key]) : d.current[key]}</strong><small class="${d.comparison[key] > 0 ? "a-trend-up" : d.comparison[key] < 0 ? "a-trend-down" : ""}">${d.comparison[key] === null ? "Əvvəlki dövrdə müqayisə bazası yoxdur" : `${d.comparison[key] > 0 ? "+" : ""}${d.comparison[key]}% · əvvəlki dövrlə müqayisə`}</small></article>`).join("")}</div><div class="a-dashboard-grid">${panel("Satış qrafiki", chart(d.sales, "count"), "Sifariş sayı")}${panel("Gəlir qrafiki", chart(d.revenue, "amount", true), "Təsdiqlənmiş ödənişlər")}${panel(
      "Kateqoriyalara görə satışlar",
      simpleList(
        d.categories,
        (r) =>
          `<div>${esc(r.name)}<div class="a-bar"><span style="width:${Math.max(2, (r.count / Math.max(...d.categories.map((c) => c.count))) * 100)}%"></span></div></div><strong>${r.count} satış</strong>`,
      ),
    )}${panel(
      "Ən çox satılan məhsullar",
      simpleList(
        d.best,
        (r) => `<span>${esc(r.name)}</span><strong>${r.count} satış</strong>`,
      ),
    )}${panel(
      "Son sifarişlər",
      simpleList(
        d.recent,
        (r) =>
          `<div>${link("DGN-" + r.number, route("orders", r.id))}<small>${esc(r.name)} · ${date(r.created_at)}</small></div><div>${money(r.total_cents)}<small>${labels[r.status] || r.status}</small></div>`,
      ),
    )}${panel(
      "Son qeydiyyatdan keçən istifadəçilər",
      simpleList(
        d.customers,
        (r) =>
          `<span>${esc(r.name)}<small>${esc(r.email)}</small></span><small>${date(r.created_at)}</small>`,
      ),
    )}${panel(
      "Ehtiyatı azalan məhsullar",
      simpleList(
        d.lowStock,
        (r) =>
          `<span>${esc(r.name)}<small>${labels[r.delivery] || "Manual"} çatdırılma</small></span><strong>${r.stock} ədəd</strong>`,
      ),
    )}${panel(
      "Son administrator fəaliyyətləri",
      simpleList(
        d.activity,
        (r) =>
          `<span>${esc(r.actor_name)}<small>${esc(labels[r.action] || r.action)} · ${esc(moduleBy(r.resource)?.title || r.resource)}</small></span><small>${date(r.created_at)}</small>`,
      ),
    )}</div>`;
  if (d.finance) {
    const f = d.finance;
    main.querySelector(".a-stat-grid").insertAdjacentHTML(
      "afterend",
      '<section class="a-panel a-finance"><h2>Maliyyə məlumatlarının tamlığı</h2><div class="a-stat-grid">' +
        [
          ["Təsdiqlənmiş ödənişlər", money(f.capturedCents)],
          ["Geri ödənişlər", money(f.refundCents)],
          [
            "Qeyd edilmiş maya dəyəri",
            money(f.costCents) +
              (f.missingCostItems
                ? " · " + f.missingCostItems + " mövqedə məlumat yoxdur"
                : ""),
          ],
          [
            "Qeyd edilmiş komissiyalar",
            money(f.feeCents) +
              (f.missingPaymentFees
                ? " · " + f.missingPaymentFees + " ödənişdə məlumat yoxdur"
                : ""),
          ],
          ["İstifadə edilmiş bonus", money(f.bonusRedeemedCents)],
          ["Aktiv müştərilər", f.activeCustomers],
          [
            "Xalis mənfəət",
            f.netProfitCents === null
              ? "Hesablamaq üçün məlumat çatışmır"
              : money(f.netProfitCents),
          ],
        ]
          .map(
            ([label, value]) =>
              '<article class="a-stat"><span>' +
              esc(label) +
              "</span><strong>" +
              esc(value) +
              "</strong></article>",
          )
          .join("") +
        '</div><p class="a-note">' +
        esc(f.note) +
        "</p></section>",
    );
  }
  const form = main.querySelector("[data-range]");
  form.elements.period.onchange = () => {
    form.elements.from.disabled = form.elements.to.disabled =
      form.elements.period.value !== "custom";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    state.period = form.elements.period.value;
    state.from = form.elements.from.value;
    state.to = form.elements.to.value;
    render();
  };
}
function tableColumns(module) {
  if (module.id === "demo-orders")
    return [
      "Demo sifariş",
      "Müştəri",
      "Məhsul / ID",
      "Məbləğ",
      "Status",
      "Tarix",
    ];
  if (module.id === "sandbox-payments")
    return ["Test əməliyyatı", "Müştəri", "Səbət", "Məbləğ", "Nəticə", "Tarix"];
  if (module.id === "products")
    return ["Məhsul", "Qiymət", "Satış", "Ehtiyat", "Status"];
  if (module.id === "categories") return ["Kateqoriya", "Ana səhifə", "Status"];
  if (module.id === "subcategories")
    return ["Alt kateqoriya", "Əsas kateqoriya", "Status"];
  if (module.id === "orders")
    return [
      "Sifariş",
      "Müştəri",
      "Məbləğ",
      "Sifariş statusu",
      "Ödəniş",
      "Tarix",
    ];
  if (module.id === "payments")
    return ["Sifariş", "Provayder / istinad", "Məbləğ", "Status", "Tarix"];

  if (module.id === "customers")
    return ["Müştəri", "Telefon", "Alış məbləği", "Sifariş", "Bonus", "Status"];
  if (module.id === "administrators")
    return ["Administrator", "Rol", "2FA", "Status", "Tarix"];
  if (module.id === "audit")
    return ["Administrator", "Əməliyyat", "Bölmə", "Qeyd", "Tarix"];
  if (module.id === "notifications")
    return ["Bildiriş", "Məzmun", "Status", "Tarix"];
  return [
    module.id === "faq"
      ? "Sual"
      : module.id === "reviews"
        ? "Müştəri / rəy"
        : "Başlıq",
    ...(module.id === "reviews" ? ["Ulduz"] : []),
    ...(module.id === "coupons" ? ["Promokod"] : []),
    "Status",
    "Sıralama",
    "Yenilənmə",
  ];
}
function rowCells(module, row) {
  const d = row.data || row;
  switch (module.id) {
    case "demo-orders":
      return [
        `<b>DMO-${esc(d.number)}</b><small>Demo alış</small>`,
        `<span>${esc(d.customer_name || "Qonaq")}<small>${esc(d.customer_email || "Qeydiyyatsız demo alış")}</small></span>`,
        `<span>${esc(d.product_name)} · ${d.quantity} ədəd${d.game_account?.playerId ? `<small>PUBG Mobile ID: ${esc(d.game_account.playerId)}</small>` : ""}</span>`,
        money(d.total_cents),
        badge("accepted"),
        date(d.created_at),
      ];
    case "sandbox-payments":
      return [
        `<b>TST-${esc(d.number)}</b><small>Test · real ödəniş deyil</small>`,
        `<span>${esc(d.customer_name)}<small>${esc(d.customer_email)}</small></span>`,
        `<span>${(d.items || []).map((item) => `${esc(item.name)} · ${item.quantity}`).join("<br>")}</span>`,
        money(d.total_cents),
        '<small class="a-sandbox-label">SINAQ UĞURLU · ÖDƏNİŞ DEYİL</small>',
        date(d.created_at),
      ];
    case "products":
      return [
        `<div class="a-cell-name"><img src="${esc(asset(d.image))}" alt=""><span>${esc(d.name)}<small>${esc(state.meta.categories.find((c) => c.id === d.categoryId)?.name || d.category || "")}</small></span></div>`,
        `<b>${money(d.price * 100)}</b>${d.oldPrice > d.price ? `<s>${money(d.oldPrice * 100)}</s>` : ""}`,
        row.salesCount ?? 0,
        `${d.delivery === "automatic" ? row.availableCodes : Number(d.stock || 0)} <small>${labels[d.delivery] || "Manual"}</small>`,
        badge(d.active !== false),
      ];
    case "categories":
    case "subcategories":
      return [
        `<div class="a-cell-name">${d.logo || d.image ? `<img src="${esc(asset(d.logo || d.image))}" alt="">` : ""}<span>${esc(d.name)}</span></div>`,
        module.id === "subcategories"
          ? esc(
              state.meta.categories.find((c) => c.id === d.parentId)?.name ||
                "—",
            )
          : d.showSection
            ? `${d.count || 6} məhsul`
            : "—",
        badge(d.active !== false),
      ];
    case "orders":
      return [
        link("DGN-" + d.number, route("orders", d.id)),
        `<span>${esc(d.customer_name)}<small>${esc(d.customer_email)}</small></span>`,
        money(d.total_cents),
        badge(d.status),
        badge(d.payment_status),
        date(d.created_at),
      ];
    case "payments":
      return [
        link("DGN-" + d.number, route("orders", d.order_id)),
        `${esc(d.provider)}<small>${esc(d.reference)}</small>`,
        money(d.amount_cents),
        badge(d.status),
        date(d.verified_at),
      ];
    case "customers":
      return [
        `<div class="a-cell-name"><span>${esc(d.name)}<small>${esc(d.email)}</small></span></div>`,
        esc(d.phone || "—"),
        money(d.spending),
        d.order_count,
        `${d.bonus_balance} xal`,
        badge(d.active),
      ];
    case "administrators":
      return [
        `<span>${esc(d.name)}<small>${esc(d.email)}</small></span>`,
        esc(d.role_name),
        badge(d.mfa_enabled),
        badge(d.active),
        date(d.created_at),
      ];
    case "audit":
      return [
        esc(d.actor_name),
        esc(labels[d.action] || d.action),
        esc(moduleBy(d.resource)?.title || d.resource),
        `<small>${esc(d.record_id)}</small>`,
        date(d.created_at),
      ];
    case "notifications":
      return [
        esc(d.title),
        `<span class="a-cell-name">${esc(d.message)}</span>`,
        badge(d.seen_at ? "completed" : "pending"),
        date(d.created_at),
      ];
    default:
      return [
        `<div class="a-cell-name">${d.image ? `<img src="${esc(asset(d.image))}" alt="">` : ""}<span>${esc(d.title || d.name || d.question || d.text || d.subject || row.id).slice(0, 180)}${d.isSample ? "<small>Nümunə məlumat</small>" : ""}</span></div>`,
        ...(module.id === "reviews" ? [`${Number(d.rating || 0)} / 5`] : []),
        ...(module.id === "coupons" ? [esc(d.code)] : []),
        badge(d.status || String(d.active !== false)),
        row.position ?? d.order ?? 0,
        date(row.updated_at || d.date),
      ];
  }
}
function rowActions(module, row) {
  if (module.id === "demo-orders")
    return `<button type="button" class="a-icon-button" data-row-action="detail" data-id="${esc(row.id)}" aria-label="Demo sifarişə bax">${icon("eye")}</button>`;
  const ico = (name, action, label) =>
    `<button class="a-icon-button" type="button" data-row-action="${action}" data-id="${esc(row.id)}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
  if (module.id === "notifications")
    return ico("circle-check", "read", "Oxunmuş kimi işarələ");
  if (module.id === "audit") return ico("eye", "detail", "Detallara bax");
  if (module.id === "sandbox-payments")
    return ico("eye", "detail", "Test ödənişinə bax");
  if (module.id === "payments")
    return ico("eye", "payment-order", "Sifarişə bax");
  if (module.id === "orders") return ico("eye", "detail", "Sifarişə bax");
  if (module.id === "customers") return ico("eye", "detail", "Müştəriyə bax");
  if (module.id === "administrators")
    return (
      (allowed(module.id, "update")
        ? ico("sliders-horizontal", "edit", "Redaktə et")
        : "") +
      (allowed(module.id, "delete") ? ico("x", "delete", "Deaktiv et") : "")
    );
  return (
    ico("eye", "edit", "Bax və ya redaktə et") +
    (allowed(module.id, "create")
      ? ico("layers-2", "duplicate", "Surətini çıxar")
      : "") +
    (allowed(module.id, "delete") ? ico("trash-2", "delete", "Sil") : "")
  );
}
async function listing(module, version) {
  if (state.sort && state.sort !== "position")
    module = { ...module, sortable: false };
  let url =
    "admin/" +
    module.id +
    "?" +
    new URLSearchParams({
      page: state.page,
      limit: module.sortable ? 100 : state.limit,
      q: state.q,
      status: state.status,
      categoryId: state.categoryId,
      rating: state.rating,

      sort: state.sort || "position",
    });
  const data = await api(url);
  if (version !== loadVersion) return;
  state.rows = data.items || [];
  state.selected.clear();
  const editable = module.fields.length && !module.singleton;
  const canBulk =
    editable && (allowed(module.id, "update") || allowed(module.id, "delete"));
  let actions = "";
  if (editable && allowed(module.id, "create"))
    actions += actionButton(
      module.id === "subcategories" ? "Yeni alt kateqoriya" : "Əlavə et",
      "new",
      true,
    );

  if (module.id === "administrators") {
    if (allowed(module.id, "create"))
      actions += actionButton("Administrator əlavə et", "new-admin", true);
    actions += actionButton("Rollar və icazələr", "roles");
  }
  if (module.id === "payments" && allowed("payments", "update"))
    actions += actionButton("Ödənişi qeyd et", "payment");
  const statuses =
    module.id === "reviews"
      ? ["pending", "published", "hidden"]
      : module.id === "orders"
        ? [
            "pending",
            "payment_confirmed",
            "preparing",
            "delivering",
            "failed",
            "refund_pending",
            "completed",
            "cancelled",
            "refunded",
          ]
        : module.id === "news"
          ? ["draft", "published", "scheduled"]
          : editable
            ? ["true", "false"]
            : [];
  main.innerHTML =
    heading(
      module,
      actions,
      module.id === "subcategories"
        ? "Alt kateqoriyaları əlavə edin, əsas kateqoriyaya bağlayın və idarə edin."
        : module.id === "categories"
          ? "Əsas kateqoriyalar. Alt kateqoriyalar ayrıca bölmədə idarə olunur."
          : module.id === "products"
            ? "Məhsulları idarə edin. Sıra dəyişiklikləri avtomatik saxlanılır."
            : undefined,
    ) +
    `${module.id === "payments" ? '<p class="a-note">Bu bölmə real ödəniş reyestridir. Manual təsdiq yalnız real bank köçürməsi yoxlandıqdan sonra edilməlidir. Bu panel bankdan pul çəkmir və geriödəmə köçürməsi etmir.</p>' : ""}<div class="a-toolbar"><input type="search" value="${esc(state.q)}" placeholder="Bu bölmədə axtar…" aria-label="Cədvəldə axtar" data-filter-q>${statuses.length ? `<select data-filter-status aria-label="Status"><option value="">Bütün statuslar</option>${statuses.map((v) => `<option value="${v}" ${state.status === v ? "selected" : ""}>${labels[v]}</option>`).join("")}</select>` : ""}${
      ["products", "subcategories"].includes(module.id)
        ? `<select data-filter-category aria-label="Kateqoriya"><option value="">Hamısı</option>${state.meta.categories
            .filter((o) => module.id !== "subcategories" || !o.parentId)
            .map(
              (o) =>
                `<option value="${esc(o.id)}" ${state.categoryId === o.id ? "selected" : ""}>${esc(categoryLabel(o, state.meta.categories))}</option>`,
            )
            .join("")}</select>`
        : ""
    }${module.id === "reviews" ? `<select data-filter-rating aria-label="Ulduz filtri"><option value="">Bütün ulduzlar</option>${[1, 2, 3, 4, 5].map((i) => `<option value="${i}" ${state.rating === String(i) ? "selected" : ""}>${i} ulduz</option>`).join("")}</select>` : ""}${canBulk ? `<select data-bulk-action aria-label="Toplu əməliyyat"><option value="">Toplu əməliyyat</option>${allowed(module.id, "update") ? '<option value="publish">Aktiv et</option><option value="hide">Gizlət</option>' : ""}${allowed(module.id, "delete") ? '<option value="delete">Sil</option>' : ""}</select><button class="a-button" type="button" data-command="bulk" disabled>Tətbiq et <span data-selected-count></span></button>` : ""}<span class="a-count">${data.total || 0} qeyd${module.sortable && allowed(module.id, "update") ? " · sürüklə və ya yuxarı/aşağı düymələri ilə sırala" : ""}</span></div><section class="a-panel">${
      state.rows.length
        ? `<div class="a-table-wrap"><table class="a-table"><thead><tr>${canBulk ? '<th><input type="checkbox" aria-label="Bütün sətirləri seç" data-select-all></th>' : ""}${module.sortable ? "<th>Sıra</th>" : ""}${tableColumns(
            module,
          )
            .map((c) => `<th>${esc(c)}</th>`)
            .join("")}<th>Əməliyyatlar</th></tr></thead><tbody>${state.rows
            .map(
              (row) =>
                `<tr data-record-id="${esc(row.id)}" ${module.sortable && allowed(module.id, "update") ? 'draggable="true"' : ""}>${canBulk ? `<td><input type="checkbox" data-select="${esc(row.id)}" aria-label="Sətri seç"></td>` : ""}${module.sortable ? `<td><div class="a-sort-controls"><span class="a-sort-number">${(state.page - 1) * data.limit + state.rows.indexOf(row) + 1}</span>${allowed(module.id, "update") ? `<button type="button" class="a-icon-button" data-sort-step="-1" aria-label="${esc(row.data.name || row.data.title || "Qeyd")} yuxarı daşı" ${row === state.rows[0] ? "disabled" : ""}>${icon("chevron-down")}</button><button type="button" class="a-icon-button" data-sort-step="1" aria-label="${esc(row.data.name || row.data.title || "Qeyd")} aşağı daşı" ${row === state.rows.at(-1) ? "disabled" : ""}>${icon("chevron-down")}</button>` : ""}</div></td>` : ""}${rowCells(
                  module,
                  row,
                )
                  .map((c) => `<td>${c}</td>`)
                  .join(
                    "",
                  )}<td><div class="a-row-actions">${rowActions(module, row)}</div></td></tr>`,
            )
            .join("")}</tbody></table></div>`
        : empty()
    }<div class="a-pagination"><span>${data.total ? `${(state.page - 1) * (data.limit || state.limit) + 1}–${Math.min(state.page * (data.limit || state.limit), data.total)} / ${data.total}` : "0 qeyd"}</span><div><button class="a-icon-button" type="button" data-command="previous" aria-label="Əvvəlki səhifə" ${state.page <= 1 ? "disabled" : ""}>${icon("chevron-left")}</button><span>${state.page}</span><button class="a-icon-button" type="button" data-command="next" aria-label="Növbəti səhifə" ${state.page * (data.limit || state.limit) >= (data.total || 0) ? "disabled" : ""}>${icon("chevron-right")}</button></div></div></section>`;
  const rerender = () => {
    state.page = 1;
    render();
  };
  if (module.fields.length && !module.singleton) {
    const sort = document.createElement("select");
    sort.setAttribute("aria-label", "Cədvəl sıralaması");
    for (const [value, label] of [
      ["position", "Standart sıralama"],
      ["name", "Ad üzrə"],
      ["newest", "Ən yeni"],
      ["oldest", "Ən köhnə"],
      ["updated", "Son yenilənən"],
    ])
      sort.add(new Option(label, value));
    sort.value = state.sort || "position";
    sort.onchange = () => {
      state.sort = sort.value;
      state.page = 1;
      render();
    };
    main.querySelector(".a-toolbar").append(sort);
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.className = "a-button";
    exportButton.textContent = "CSV ixracı";
    exportButton.onclick = async () => {
      exportButton.disabled = true;
      try {
        const url = new URL(
          "/api/admin/export/" + module.id,
          window.DigioneRuntime?.apiOrigin || location.origin,
        );
        url.searchParams.set("q", state.q || "");
        const response = await fetch(url, { credentials: "include" });
        if (!response.ok)
          throw Error((await response.json()).error || "İxrac alınmadı.");
        const objectUrl = URL.createObjectURL(await response.blob()),
          link = document.createElement("a");
        link.href = objectUrl;
        link.download = module.id + ".csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        toast("Maksimum 10 000 qeyd ixrac edildi.");
      } catch (error) {
        toast(error.message, true);
      } finally {
        exportButton.disabled = false;
      }
    };
    main.querySelector(".a-toolbar").append(exportButton);
  }
  const search = main.querySelector("[data-filter-q]");
  if (state.restoreSearch) {
    search.focus();
    search.setSelectionRange(
      state.restoreSearch.start,
      state.restoreSearch.end,
    );
    state.restoreSearch = null;
  }
  search.addEventListener("input", () => {
    state.q = search.value;
    clearTimeout(filterTimer);
    filterTimer = setTimeout(rerender, 450);
  });
  for (const [attr, key] of [
    ["status", "status"],
    ["category", "categoryId"],
    ["rating", "rating"],
  ])
    main
      .querySelector(`[data-filter-${attr}]`)
      ?.addEventListener("change", (e) => {
        state[key] = e.target.value;
        rerender();
      });
  main.querySelector("[data-select-all]")?.addEventListener("change", (e) => {
    state.selected = new Set(
      e.target.checked ? state.rows.map((r) => r.id) : [],
    );
    main
      .querySelectorAll("[data-select]")
      .forEach((n) => (n.checked = e.target.checked));
    syncSelection();
  });
  main.querySelectorAll("[data-select]").forEach(
    (n) =>
      (n.onchange = () => {
        n.checked
          ? state.selected.add(n.dataset.select)
          : state.selected.delete(n.dataset.select);
        syncSelection();
      }),
  );
  if (module.sortable && allowed(module.id, "update")) {
    let dragged,
      saving = false;
    const rows = [...main.querySelectorAll("tr[draggable]")];
    async function saveOrder(body, focusId, step) {
      if (saving) return;
      saving = true;
      body.closest("table").setAttribute("aria-busy", "true");
      body.querySelectorAll("[data-sort-step]").forEach((button) => {
        button.disabled = true;
      });
      try {
        await api("admin/" + module.id + "/reorder", {
          method: "POST",
          body: {
            ids: [...body.children].map((row) => row.dataset.recordId),
            versions: Object.fromEntries(
              state.rows.map((row) => [row.id, row.version]),
            ),
          },
        });
        toast("Sıralama yadda saxlanıldı.");
      } catch (error) {
        toast(error.message, true);
      } finally {
        if (version === loadVersion) {
          await render();
          if (focusId)
            main
              .querySelector(
                `tr[data-record-id="${CSS.escape(focusId)}"] [data-sort-step="${step}"]:not(:disabled)`,
              )
              ?.focus();
        }
      }
    }
    for (const row of rows) {
      row.ondragstart = (event) => {
        if (saving || event.target.closest("button,input,a")) {
          event.preventDefault();
          return;
        }
        dragged = row;
        event.dataTransfer.setData("text/plain", row.dataset.recordId);
        event.dataTransfer.effectAllowed = "move";
        row.classList.add("is-dragging");
      };
      row.ondragend = () => {
        row.classList.remove("is-dragging");
        dragged = null;
      };
      row.ondragover = (event) => {
        if (dragged && !saving) event.preventDefault();
      };
      row.ondrop = async (event) => {
        event.preventDefault();
        if (saving || !dragged || dragged === row) return;
        const body = row.parentElement;
        const movingDown =
          [...body.children].indexOf(dragged) < [...body.children].indexOf(row);
        body.insertBefore(dragged, movingDown ? row.nextSibling : row);
        await saveOrder(body);
      };
      row.querySelectorAll("[data-sort-step]").forEach((button) => {
        button.onclick = async () => {
          if (saving) return;
          const step = button.dataset.sortStep;
          const sibling =
            step === "-1" ? row.previousElementSibling : row.nextElementSibling;
          if (!sibling) return;
          const body = row.parentElement;
          body.insertBefore(row, step === "-1" ? sibling : sibling.nextSibling);
          await saveOrder(body, row.dataset.recordId, step);
        };
      });
    }
  }
}
function syncSelection() {
  const b = main.querySelector('[data-command="bulk"]');
  if (b) b.disabled = !state.selected.size;
  const c = main.querySelector("[data-selected-count]");
  if (c) c.textContent = state.selected.size ? `(${state.selected.size})` : "";
}
async function editor(module, id, version) {
  const row = id
    ? await api(`admin/${module.id}/${id}`)
    : { data: {}, version: null };
  if (version !== loadVersion) return;
  const write = allowed(module.id, id ? "update" : "create");
  main.innerHTML =
    heading(
      module,
      `<a class="a-button" href="${route(module.id)}" data-route>Siyahıya qayıt</a>${module.id === "settings" && state.user.role_id === "super_admin" ? '<button type="button" class="a-button" data-command="integrations">İnteqrasiyalar</button>' : ""}`,
      id
        ? "Mövcud məlumatı yeniləyin. Dəyişikliklər müştəri saytına ötürülür."
        : "Yeni qeyd yaradın və görünüşünü yoxlayın.",
    ) +
    `<form data-editor novalidate><div class="a-form-layout"><section class="a-panel a-editor"><div class="a-fields">${fieldsMarkup(module.id === "home" && !id ? { ...module, fields: module.fields.map((f) => (f.key === "kind" ? { ...f, options: ["shelf", "popular", "deals", "advantages"] } : f)) } : module, row.data, state.meta)}</div><p class="a-form-error" role="alert" data-editor-error hidden></p><div class="a-form-actions"><a class="a-button" href="${route(module.id)}" data-route>Ləğv et</a><button class="a-button a-button--primary" type="submit" ${write ? "" : "disabled"}>${id ? "Dəyişiklikləri saxla" : "Əlavə et"}</button></div></section><aside class="a-panel a-preview" data-preview></aside></div></form>${module.id === "bonus" ? '<div class="a-heading-actions" style="margin-top:20px"><button type="button" class="a-button" data-command="ledger">Bonus əməliyyatlarının tarixçəsi</button></div>' : ""}`;
  const form = main.querySelector("[data-editor]");
  const update = () => {
    let d;
    try {
      d = readFields(form, module);
    } catch {
      return;
    }
    const preview = main.querySelector("[data-preview]");
    if (module.id === "products") {
      const discount = d.oldPrice
        ? Math.round(((d.oldPrice - d.price) / d.oldPrice) * 100)
        : 0;
      preview.innerHTML = `<img src="${esc(asset(d.image))}" alt="Məhsul önizləməsi"><div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><h2>${esc(d.name || "Məhsulun adı")}</h2><p>${esc(d.description || "Məhsul açıqlaması")}</p><strong>${money(d.price * 100)}</strong><div class="a-preview-stat"><span>Endirim</span><b>${discount}%</b></div><div class="a-preview-stat"><span>Vahid üzrə mənfəət</span><b>${money((d.price - d.costPrice) * 100)}</b></div><div class="a-preview-stat"><span>Bonus</span><b>${d.bonus} xal</b></div></div>`;
    } else if (module.id === "banners")
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><div class="a-banner-preview" data-banner-preview><div><small>${esc(d.tag)}</small><h3>${esc(d.title || "Reklam başlığı")}</h3><p>${esc(d.description)}</p><span class="a-button">${esc(d.buttonText || "İndi kəşf et")}</span></div></div><p>Bu önizləmədir. Mövcud olmayan əməliyyat yerinə yetirilmir.</p></div>`;
    else if (module.id === "marquee" || module.id === "settings")
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><h2>${module.id === "marquee" ? "Reklam zolağı" : "Görünüş və inteqrasiyalar"}</h2><div class="a-marquee-preview"><span>${esc(d.text || "REKLAM")} · ${esc(d.text || "REKLAM")} · ${esc(d.text || "REKLAM")}</span></div><p>Şrift, istiqamət və sürət ümumi tənzimləmələrdən idarə edilir.</p>${module.id === "settings" ? `<div class="a-preview-stat"><span>SMTP</span><b>${state.meta.integrations.smtp ? "Konfiqurasiya var" : "Qoşulmayıb"}</b></div><div class="a-preview-stat"><span>Webhook</span><b>${state.meta.integrations.paymentWebhook ? "Konfiqurasiya var" : "Qoşulmayıb"}</b></div><p>Açarlar yalnız serverin .env faylında saxlanılır. Panel onları göstərmir.</p>` : ""}</div>`;
    else
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">QEYD MƏLUMATI</span><h2>${esc(d.title || d.name || module.title)}</h2><p>${id ? "Son yenilənmə: " + date(row.updated_at) : "Yeni qeyd hələ yadda saxlanılmayıb."}</p><p>Dəyişikliklər serverdə yoxlanılır və fəaliyyət tarixçəsinə yazılır.</p>${d.active === false ? badge(false) : ""}</div>`;
    const banner = preview.querySelector("[data-banner-preview]");
    if (banner && d.image)
      banner.style.backgroundImage = `url("${asset(d.image).replaceAll('"', "%22")}")`;
    if (module.id === "settings") {
      const m = preview.querySelector(".a-marquee-preview"),
        s = m?.querySelector("span");
      if (m) {
        m.style.background = d.marqueeBackground || "#f6cf32";
        m.style.color = d.marqueeTextColor || "#141414";
        s.style.fontSize = Math.min(60, Number(d.marqueeFontSize || 43)) + "px";
        s.style.fontStyle = d.marqueeItalic ? "italic" : "normal";
        s.style.fontWeight = d.marqueeBold ? "900" : "500";
        s.style.animationDirection =
          d.marqueeDirection === "right" ? "reverse" : "normal";
        s.style.animationDuration =
          Math.max(2, 800 / Math.max(10, d.marqueeSpeed || 100)) + "s";
      }
    }
  };
  wireFields(form, module, update);
  update();
  if (module.id === "reviews" && !row.data.isSample) {
    for (const key of ["name", "rating", "text", "date"])
      form
        .querySelectorAll(`[data-field="${key}"] :is(input,select,textarea)`)
        .forEach((n) => (n.disabled = true));
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = form.querySelector("[type=submit]"),
      error = form.querySelector("[data-editor-error]");
    b.disabled = true;
    error.hidden = true;
    try {
      const data = readFields(form, module);
      const result = await api(`admin/${module.id}${id ? "/" + id : ""}`, {
        method: id ? "PUT" : "POST",
        body: { data, version: row.version },
      });
      toast("Məlumat yadda saxlanıldı.");
      state.meta = visibleMeta(await api("admin/meta"));
      if (module.singleton) {
        render();
      } else navigate(route(module.id));
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
      error.scrollIntoView({ block: "center" });
    } finally {
      b.disabled = !write;
    }
  };
}
async function orderPage(id, version) {
  const o = await api("admin/orders/" + id);
  if (version !== loadVersion) return;
  main.innerHTML =
    heading(
      { title: `Sifariş DGN-${o.number}` },
      `<a class="a-button" href="${route("orders")}" data-route>Sifarişlərə qayıt</a>`,
      `${date(o.created_at)} · Ödəniş və sifariş statusları ayrıca saxlanılır.`,
    ) +
    `<div class="a-detail-grid">${panel("Sifariş məlumatları", `<div class="a-detail-row"><span>Müştəri</span><strong>${esc(o.customer_name)}</strong></div><div class="a-detail-row"><span>E-poçt</span><strong>${esc(o.customer_email)}</strong></div><div class="a-detail-row"><span>Telefon</span><strong>${esc(o.customer_phone || "—")}</strong></div><div class="a-detail-row"><span>Sifariş statusu</span>${badge(o.status)}</div><div class="a-detail-row"><span>Ödəniş statusu</span>${badge(o.payment_status)}</div><div class="a-detail-row"><span>Ödəniş üsulu</span><strong>${esc(labels[o.payment_method] || o.payment_method)}</strong></div><div class="a-detail-row"><span>Yekun</span><strong>${money(o.total_cents)}</strong></div><div class="a-detail-row"><span>Bonus istifadəsi</span><strong>${o.bonus_spent} xal</strong></div><div class="a-heading-actions" style="margin-top:20px">${allowed("payments", "update") && ["unpaid", "failed"].includes(o.payment_status) ? `<button class="a-button" type="button" data-order-payment="${o.id}">Ödənişi qeyd et</button>` : ""}${allowed("payments", "update") && o.payment_status === "paid" ? `<button class="a-button" type="button" data-order-refund="${o.id}">Real geriödəməni qeyd et</button>` : ""}</div>`)}${panel(
      "Məhsullar",
      simpleList(
        o.items,
        (i) =>
          `<div>${esc(i.name)}<small>${i.quantity} ədəd · ${esc(labels[i.delivery] || i.delivery)}</small>${i.game_account?.playerId ? `<small><strong>PUBG Mobile ID: ${esc(i.game_account.playerId)}</strong><br>Oyunçu: ${esc(i.game_account.nickname || "Təsdiqlənməyib")} · ${i.game_account.verified ? "ID yoxlanılıb" : "ID yoxlanılmayıb"}</small>` : ""}</div><strong>${money(i.unit_cents * i.quantity)}</strong>`,
      ),
    )}${panel("Status və administrator qeydi", `<form data-order-form><div class="a-field"><label>Sifariş statusu</label><select name="status">${[...new Set([o.status, ...({ pending: ["cancelled", "failed"], payment_confirmed: ["preparing", "completed", "refund_pending"], preparing: ["payment_confirmed", "completed", "delivering", "refund_pending"], delivering: ["preparing", "completed", "refund_pending"], completed: ["refund_pending"] }[o.status] || [])])].map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${labels[s]}</option>`).join("")}</select></div><div class="a-field" style="margin-top:18px"><label>Administrator qeydi / manual çatdırılma təsviri</label><textarea name="note" maxlength="8000">${esc(o.note || "")}</textarea></div><p class="a-field-hint">Manual çatdırılmanı tamamlamadan əvvəl həqiqi çatdırılma təsvirini qeyd edin. Ödənilməmiş sifariş tamamlana bilməz.</p><div class="a-form-actions"><button class="a-button a-button--primary" type="submit" ${allowed("orders", "update") ? "" : "disabled"}>Statusu saxla</button><button class="a-button" type="button" data-order-notify="${o.id}" ${allowed("orders", "update") ? "" : "disabled"}>Müştəriyə bildiriş</button></div></form>`)}${panel("Sifariş tarixçəsi", `<ul class="a-timeline">${o.history.map((h) => `<li><strong>${esc(labels[h.status] || h.status)}</strong><p>${esc(h.note)}</p><small>${date(h.created_at)}</small></li>`).join("")}</ul>`)}</div>`;
  main.querySelector("[data-order-form]").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("admin/orders/" + id, {
        method: "PATCH",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      toast("Sifariş yeniləndi.");
      render();
    } catch (e) {
      toast(e.message, true);
    }
  };
}
async function administratorDialog(row = null) {
  const roles = state.meta.roles.filter(
    (r) => state.user.role_id === "super_admin" || r.id !== "super_admin",
  );
  await modal(
    row ? "Administratoru redaktə et" : "Yeni administrator",
    `<label>Ad və soyad<input data-admin-name value="${esc(row?.name || "")}"></label>${row ? `<p>${esc(row.email)}</p>` : '<label>E-poçt<input type="email" data-admin-email></label><label>Şifrə (ən azı 14 simvol)<input type="password" autocomplete="new-password" data-admin-password></label>'}<label>Rol<select data-admin-role>${roles.map((r) => `<option value="${r.id}" ${r.id === row?.role_id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>${row ? `<label class="a-switch">Aktiv hesab<input type="checkbox" data-admin-active ${row.active ? "checked" : ""}></label>` : ""}`,
    [
      { label: "Ləğv et" },
      {
        label: "Yadda saxla",
        style: "a-button--primary",
        run: async (d) => {
          const body = {
            name: d.querySelector("[data-admin-name]").value,
            role_id: d.querySelector("[data-admin-role]").value,
            ...(row
              ? { active: d.querySelector("[data-admin-active]").checked }
              : {
                  email: d.querySelector("[data-admin-email]").value,
                  password: d.querySelector("[data-admin-password]").value,
                }),
          };
          await api("admin/administrators" + (row ? "/" + row.id : ""), {
            method: row ? "PATCH" : "POST",
            body,
          });
          toast("Administrator məlumatı saxlanıldı.");
          render();
        },
      },
    ],
  );
}
async function paymentDialog(orderId = "", refund = false) {
  return modal(
    refund ? "Real geriödəməni qeydə al" : "Manual ödənişi təsdiqlə",
    `<p>${refund ? "Bu əməliyyat pul köçürmür. Əvvəlcə bankda real geriödəməni edin, sonra istinadını qeydə alın." : "Yalnız real ödənişi bank və ya provayderdə yoxladıqdan sonra təsdiqləyin. Bu əməliyyat pul çəkmir."}</p><label>Sifariş ID-si<input data-payment-order value="${esc(orderId)}" ${orderId ? "readonly" : ""}></label><label>Bank / provayder istinadı<input data-payment-reference maxlength="200"></label><label><input type="checkbox" data-payment-confirmed> Real əməliyyatı yoxlamışam və təsdiq edirəm.</label>`,
    [
      { label: "Ləğv et" },
      {
        label: refund ? "Geriödəməni qeyd et" : "Ödənişi təsdiqlə",
        style: "a-button--primary",
        run: async (d) => {
          await api("admin/payments/" + (refund ? "refund" : "confirm"), {
            method: "POST",
            body: {
              orderId: d.querySelector("[data-payment-order]").value,
              reference: d.querySelector("[data-payment-reference]").value,
              confirmed: d.querySelector("[data-payment-confirmed]").checked,
            },
          });
          toast("Təsdiqlənmiş əməliyyat serverdə qeydə alındı.");
          render();
        },
      },
    ],
  );
}
async function rolesDialog() {
  const data = await api("admin/roles");
  let role = data.items.find((r) => !r.protected) || data.items[0];
  function show() {
    const body = `<label>Rol seç<select data-role-select>${data.items.map((r) => `<option value="${r.id}" ${r.id === role.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label><button class="a-button" type="button" data-new-role>Yeni rol</button><label>Rol adı<input data-role-name value="${esc(role.name)}" ${role.protected ? "disabled" : ""}></label><div class="a-table-wrap"><table class="a-permissions"><thead><tr><th>Bölmə</th>${["read", "create", "update", "delete", "reveal"].map((a) => `<th>${labels[a]}</th>`).join("")}</tr></thead><tbody>${state.meta.modules.map((m) => `<tr><td>${esc(m.title)}</td>${["read", "create", "update", "delete", "reveal"].map((a) => `<td>${a === "reveal" ? "—" : `<input type="checkbox" data-permission-module="${m.id}" data-permission-action="${a}" ${role.permissions[m.id]?.includes(a) ? "checked" : ""} ${role.protected || state.user.role_id !== "super_admin" ? "disabled" : ""} aria-label="${esc(m.title + " " + labels[a])}">`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const actions = [{ label: "Bağla" }];
    if (!role.protected && state.user.role_id === "super_admin")
      actions.push({
        label: "İcazələri saxla",
        style: "a-button--primary",
        run: async (d) => {
          const visibleIds = new Set(state.meta.modules.map((m) => m.id));
          const permissions = Object.fromEntries(
            Object.entries(role.permissions).filter(
              ([id]) => !visibleIds.has(id),
            ),
          );
          d.querySelectorAll("[data-permission-module]:checked").forEach((n) =>
            (permissions[n.dataset.permissionModule] ??= []).push(
              n.dataset.permissionAction,
            ),
          );
          await api("admin/roles/" + role.id, {
            method: "PUT",
            body: {
              name: d.querySelector("[data-role-name]").value,
              permissions,
            },
          });
          state.meta = visibleMeta(await api("admin/meta"));
          toast("Səlahiyyətlər saxlanıldı.");
        },
      });
    modal("Rollar və səlahiyyətlər", body, actions);
    const dialog = document.querySelector("[data-dialog]");
    dialog.querySelector("[data-role-select]").onchange = (e) => {
      role = data.items.find((r) => r.id === e.target.value);
      show();
    };
    dialog.querySelector("[data-new-role]").onclick = () => {
      role = {
        id: "custom_" + crypto.randomUUID().slice(0, 8),
        name: "Yeni rol",
        permissions: {},
        protected: false,
      };
      data.items.push(role);
      show();
    };
  }
  show();
}
async function customerDialog(row) {
  const d = await api("admin/customers/" + row.id);
  return modal(
    "Müştəri məlumatları",
    `<h3>${esc(d.name)}</h3><p>${esc(d.email)} · ${esc(d.phone || "")}</p><p>${badge(d.active)}</p><div class="a-heading-actions"><button type="button" class="a-button" data-customer-block data-customer-id="${d.id}">${d.active ? "Hesabı blokla" : "Bloku aç"}</button>${allowed("bonus", "update") ? `<button type="button" class="a-button" data-customer-bonus data-customer-id="${d.id}">Bonus düzəlişi</button>` : ""}</div><h3 style="margin-top:25px">Sifariş tarixçəsi</h3>${simpleList(d.orders, (o) => `<span>${link("DGN-" + o.number, route("orders", o.id))}<small>${labels[o.status]}</small></span><strong>${money(o.total_cents)}</strong>`)}<h3 style="margin-top:25px">Bonus tarixçəsi</h3>${simpleList(d.ledger, (l) => `<span>${esc(l.reason)}<small>${date(l.created_at)}</small></span><b>${l.amount} xal</b>`)}`,
    [{ label: "Bağla" }],
  ).then(() => {});
}
async function mfaDialog() {
  if (state.user.mfa_enabled)
    return modal(
      "İki mərhələli təsdiq aktivdir",
      '<p>Deaktiv etmək üçün cari şifrəni və authenticator və ya bərpa kodunu daxil edin.</p><label>Cari şifrə<input type="password" data-mfa-password></label><label>Kod<input data-mfa-code autocomplete="one-time-code"></label>',
      [
        { label: "Bağla" },
        {
          label: "2FA-nı deaktiv et",
          style: "a-button--danger",
          run: async (d) => {
            await api("auth/admin/mfa/disable", {
              method: "POST",
              body: {
                password: d.querySelector("[data-mfa-password]").value,
                code: d.querySelector("[data-mfa-code]").value,
              },
            });
            state.user.mfa_enabled = false;
            toast("İki mərhələli təsdiq deaktiv edildi.");
          },
        },
      ],
    );
  return modal(
    "İki mərhələli təsdiqi qur",
    '<p>Cari şifrənizi təsdiqləyin. Sonra authenticator tətbiqinə QR kod əlavə edin.</p><label>Cari şifrə<input type="password" data-mfa-password></label>',
    [
      { label: "Ləğv et" },
      {
        label: "Quraşdırmanı başlat",
        style: "a-button--primary",
        run: async (d) => {
          const result = await api("auth/admin/mfa/setup", {
            method: "POST",
            body: { password: d.querySelector("[data-mfa-password]").value },
          });
          setTimeout(
            () =>
              modal(
                "Authenticator kodunu təsdiqlə",
                `<img class="a-mfa-qr" src="${esc(result.qr)}" alt="Authenticator quraşdırma QR kodu"><p>Əl ilə əlavə etmək üçün açar: <code>${esc(result.secret)}</code></p><label>6 rəqəmli kod<input data-mfa-code inputmode="numeric" autocomplete="one-time-code"></label>`,
                [
                  { label: "Ləğv et" },
                  {
                    label: "Aktiv et",
                    style: "a-button--primary",
                    run: async (d) => {
                      const result = await api("auth/admin/mfa/enable", {
                        method: "POST",
                        body: {
                          code: d.querySelector("[data-mfa-code]").value,
                        },
                      });
                      state.user.mfa_enabled = true;
                      setTimeout(
                        () =>
                          modal(
                            "Bərpa kodlarını təhlükəsiz saxlayın",
                            `<p>Bu kodlar yalnız bir dəfə göstərilir. Hər biri bir dəfə istifadə edilə bilər.</p><pre>${result.recoveryCodes.map(esc).join("\n")}</pre>`,
                            [{ label: "Saxladım, bağla" }],
                          ),
                        0,
                      );
                    },
                  },
                ],
              ),
            0,
          );
        },
      },
    ],
  );
}
async function profileDialog() {
  let avatar = state.user.avatar || "";
  const pending = modal(
    "Profilim",
    `<label>Ad və soyad<input data-own-name value="${esc(state.user.name)}"></label><label>Profil şəkli<button type="button" class="a-button" data-own-avatar-select>Şəkil seç</button><input hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-own-avatar></label><p data-avatar-status>${avatar ? "Profil şəkli mövcuddur." : "Hələ profil şəkli əlavə edilməyib."}</p>`,
    [
      { label: "Ləğv et" },
      {
        label: "Profili saxla",
        style: "a-button--primary",
        run: async (d) => {
          const name = d.querySelector("[data-own-name]").value;
          await api("auth/admin/profile", {
            method: "POST",
            body: { name, avatar },
          });
          state.user.name = name;
          state.user.avatar = avatar;
          document.querySelector("[data-profile-name]").textContent = name;
          document.querySelector("[data-avatar]").innerHTML = avatar
            ? `<img src="${esc(asset(avatar))}" width="35" height="35" alt="">`
            : esc([...name][0]);
          toast("Profil yeniləndi.");
        },
      },
    ],
  );
  document.querySelector("[data-own-avatar-select]").onclick = () =>
    document.querySelector("[data-own-avatar]").click();
  document.querySelector("[data-own-avatar]").onchange = async (e) => {
    if (!e.target.files[0]) return;
    const body = new FormData();
    body.set("image", e.target.files[0]);
    try {
      avatar = (
        await api("admin/uploads?purpose=avatar", { method: "POST", body })
      ).url;
      document.querySelector("[data-avatar-status]").textContent =
        "Şəkil yükləndi. Profili yadda saxlayın.";
    } catch (e) {
      toast(e.message, true);
    }
  };
  return pending;
}
async function integrationsDialog(selected = "integrations") {
  const c = await api("admin/integrations");
  const pending = modal(
    "Server inteqrasiyaları",
    `<div class="a-integration-tabs" role="tablist" aria-label="Server inteqrasiyaları"><button type="button" role="tab" data-integration-tab="email">${icon("mail")}E-poçt və SMTP</button><button type="button" role="tab" data-integration-tab="payments">${icon("wallet-cards")}Webhook</button><button type="button" role="tab" data-integration-tab="integrations">${icon("code-xml")}Oyunçu ID-si</button></div><p>Məxfi açarlar serverin .env faylında saxlanılır və buraya geri qaytarılmır. Boş şifrə sahəsi əvvəlki açarı saxlayır.</p><section data-integration-section="email"><label>SMTP hostu<input data-smtp-host value="${esc(c.smtpHost)}"></label><label>SMTP portu<input type="number" data-smtp-port value="${c.smtpPort}"></label><label>SMTP istifadəçisi<input data-smtp-user value="${esc(c.smtpUser)}"></label><label>Göndərən e-poçt<input type="email" data-smtp-from value="${esc(c.smtpFrom)}"></label><label>SMTP şifrəsi<input type="password" autocomplete="new-password" data-smtp-password placeholder="${c.smtpPasswordConfigured ? "Açar var; dəyişmək üçün yazın" : "Qoşulmayıb"}"></label></section><section data-integration-section="payments"><label>Ödəniş webhook HMAC açarı<input type="password" autocomplete="new-password" data-webhook-secret placeholder="${c.webhookConfigured ? "Açar var; dəyişmək üçün yazın" : "Ən azı 32 simvol"}"></label><p>Webhook müqaviləsi texniki sənəddə göstərilir. Kart provayderi adapteri və müqaviləsi ayrıca təsdiqlənməlidir.</p></section><section data-integration-section="integrations"><h3>PUBG Mobile oyunçu ID-si</h3><label>Yoxlama xidməti<select data-pubg-provider><option value="">Qoşulmayıb</option value="volsever" ${c.pubgLookupProvider === "volsever" ? "selected" : ""}>Volsever · PUBG Mobile Global</option></select></label><label>Volsever API açarı<input type="password" autocomplete="new-password" data-pubg-api-key placeholder="${c.pubgLookupKeyConfigured ? "Açar var; dəyişmək üçün yazın" : "pk_live_…"}"></label><p>Açar müştəri saytına göndərilmir. Boş saxlasanız mövcud açar qorunur.</p></section><div class="a-integration-security">${icon("shield-check")}<span>Dəyişiklikləri administrator şifrəsi ilə təsdiqləyin.</span></div><label>Cari administrator şifrəsi<input type="password" autocomplete="current-password" data-integration-password></label>${state.user.mfa_enabled ? "<label>2FA və ya bərpa kodu<input data-integration-code></label>" : ""}`,
    [
      { label: "Ləğv et" },
      {
        label: "İnteqrasiyaları saxla",
        style: "a-button--primary",
        run: async (d) => {
          await api("admin/integrations", {
            method: "POST",
            body: {
              pubgLookupProvider: d.querySelector("[data-pubg-provider]").value,
              pubgLookupApiKey: d.querySelector("[data-pubg-api-key]").value,
              smtpHost: d.querySelector("[data-smtp-host]").value,
              smtpPort: Number(d.querySelector("[data-smtp-port]").value),
              smtpUser: d.querySelector("[data-smtp-user]").value,
              smtpFrom: d.querySelector("[data-smtp-from]").value,
              smtpPassword: d.querySelector("[data-smtp-password]").value,
              webhookSecret: d.querySelector("[data-webhook-secret]").value,
              currentPassword: d.querySelector("[data-integration-password]")
                .value,
              code: d.querySelector("[data-integration-code]")?.value,
            },
          });
          state.meta = visibleMeta(await api("admin/meta"));
          toast("Server inteqrasiyaları saxlanıldı.");
          render();
        },
      },
    ],
  );
  const dialog = document.querySelector("[data-dialog]");
  const select = (id) => {
    dialog
      .querySelectorAll("[data-integration-section]")
      .forEach((n) => (n.hidden = n.dataset.integrationSection !== id));
    dialog.querySelectorAll("[data-integration-tab]").forEach((n) => {
      n.setAttribute("aria-selected", String(n.dataset.integrationTab === id));
      n.tabIndex = n.dataset.integrationTab === id ? 0 : -1;
    });
  };
  dialog.querySelectorAll("[data-integration-tab]").forEach((n, i, all) => {
    n.onclick = () => select(n.dataset.integrationTab);
    n.onkeydown = (e) => {
      if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
        e.preventDefault();
        const next =
          all[
            (i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length
          ];
        next.click();
        next.focus();
      }
    };
  });
  select(["email", "payments"].includes(selected) ? selected : "integrations");
  return pending;
}
async function command(name, node) {
  switch (name) {
    case "search":
      palette.open();
      break;
    case "sidebar":
      if (matchMedia("(max-width:900px)").matches)
        layout.classList.toggle("is-mobile-open");
      else {
        layout.classList.toggle("is-collapsed");
        localStorage.setItem(
          "digione-admin-sidebar",
          String(layout.classList.contains("is-collapsed")),
        );
      }
      break;
    case "theme": {
      const theme =
        document.documentElement.dataset.adminTheme === "dark"
          ? "light"
          : "dark";
      document.documentElement.dataset.adminTheme = theme;
      if (window.DigioneLegal?.allows("functional"))
        localStorage.setItem("digione-admin-theme", theme);
      break;
    }
    case "logout":
      if (!(await canLeave())) return;
      await api("auth/admin/logout", { method: "POST" });
      location.assign("/admin/login");
      break;
    case "profile": {
      const menu = document.querySelector("[data-profile-menu]");
      menu.hidden = !menu.hidden;
      node.setAttribute("aria-expanded", String(!menu.hidden));
      break;
    }
    case "retry":
      render();
      break;
    case "new":
      navigate(route(state.module, "new"));
      break;
    case "new-admin":
      administratorDialog();
      break;
    case "roles":
      rolesDialog();
      break;
    case "previous":
      state.page--;
      render();
      break;
    case "next":
      state.page++;
      render();
      break;
    case "payment":
      paymentDialog();
      break;
    case "mfa":
      mfaDialog();
      break;
    case "integrations":
      await integrationsDialog();
      break;
    case "own-profile":
      await profileDialog();
      break;
    case "password":
      modal(
        "Şifrəni dəyiş",
        '<label>Cari şifrə<input type="password" data-old-password></label><label>Yeni şifrə (14–128 simvol)<input type="password" autocomplete="new-password" data-new-password></label>',
        [
          { label: "Ləğv et" },
          {
            label: "Şifrəni saxla",
            style: "a-button--primary",
            run: async (d) => {
              await api("auth/admin/password", {
                method: "POST",
                body: {
                  currentPassword: d.querySelector("[data-old-password]").value,
                  password: d.querySelector("[data-new-password]").value,
                },
              });
              toast("Şifrə yeniləndi. Digər sessiyalar bağlandı.");
            },
          },
        ],
      );
      break;
    case "notifications": {
      const result = await api("admin/notifications?limit=30");
      modal(
        "Bildirişlər",
        result.items.length
          ? `<ul class="a-simple-list">${result.items.map((n) => `<li><div><strong>${esc(n.title)}</strong><small>${esc(n.message)}</small><small>${date(n.created_at)}</small></div>${!n.seen_at ? `<button type="button" class="a-icon-button" data-notification-read="${n.id}" aria-label="Oxunmuş kimi işarələ">${icon("circle-check")}</button>` : ""}</li>`).join("")}</ul>`
          : empty(),
        [{ label: "Bağla" }],
      );
      break;
    }
    case "ledger": {
      const result = await api("admin/bonus-ledger?limit=100");
      modal(
        "Bonus əməliyyatları",
        simpleList(
          result.items,
          (r) =>
            `<span>${esc(r.name)}<small>${esc(r.reason)} · ${date(r.created_at)}</small></span><b>${r.amount} xal</b>`,
        ),
        [{ label: "Bağla" }],
      );
      break;
    }
    case "bulk": {
      const action = main.querySelector("[data-bulk-action]").value;
      if (!action) return toast("Əməliyyat seçin.", true);
      confirm(
        "Toplu əməliyyatı təsdiqlə",
        `${state.selected.size} qeyd üçün ${action === "delete" ? "silmə" : "status dəyişmə"} əməliyyatı aparılsın?`,
        async () => {
          await api("admin/" + state.module + "/bulk", {
            method: "POST",
            body: { ids: [...state.selected], action },
          });
          toast("Toplu əməliyyat tamamlandı.");
          render();
        },
      );
      break;
    }
  }
}
async function rowAction(action, id) {
  const module = moduleBy(state.module),
    row = state.rows.find((r) => String(r.id) === String(id));
  if (!row) return;
  switch (action) {
    case "edit":
      if (module.id === "administrators") administratorDialog(row);
      else navigate(route(module.id, id, "edit"));
      break;
    case "detail":
      if (module.id === "orders") navigate(route("orders", id));
      else if (module.id === "demo-orders") {
        const order = await api("admin/demo-orders/" + encodeURIComponent(id));
        modal(
          `DMO-${order.number}`,
          `<p class="a-note">Demo sifariş qəbul edilib. Real ödəniş və məhsul çatdırılması aparılmayıb.</p><div class="a-panel-body"><h3>${esc(order.product_name)}</h3><p>${order.quantity} ədəd · ${money(order.total_cents)}</p><p>Müştəri: ${esc(order.customer_name || "Qonaq")}</p>${order.game_account?.playerId ? `<p>PUBG Mobile ID: <strong>${esc(order.game_account.playerId)}</strong></p>` : ""}<p>Şərtlər qəbul edilib: ${date(order.terms_accepted_at)}</p><p>Şərtlərin versiyası: ${esc(order.terms_version)}</p><p>Tarix: ${date(order.created_at)}</p></div>`,
          [{ label: "Bağla" }],
        );
      } else if (module.id === "sandbox-payments") {
        const payment = await api(
          "admin/sandbox-payments/" + encodeURIComponent(id),
        );
        modal(
          `TST-${payment.number} · TEST ÖDƏNİŞİ`,
          `<p class="a-note">Sınaq simulyasiyası uğurludur. Real ödəniş aparılmayıb, kart məlumatı saxlanmayıb, məhsul çatdırılması olmayıb.</p><div class="a-panel-body"><p>Müştəri: ${esc(payment.customer_name)} · ${esc(payment.customer_email)}</p><h3>Məhsullar</h3>${(payment.items || []).map((item) => `<p>${esc(item.name)}${item.variantName ? ` · ${esc(item.variantName)}` : ""} · ${item.quantity} ədəd — ${money(item.unitCents * item.quantity)}</p>`).join("")}<p>Məhsullar: ${money(payment.subtotal_cents)}</p><p>Endirim: ${money(payment.discount_cents)} · Bonus: ${money(payment.bonus_spent)}</p><h3>Test məbləği: ${money(payment.total_cents)}</h3><p>Vəziyyət: TEST UĞURLU · real ödəniş deyil</p><p>Tarix: ${date(payment.created_at)}</p></div>`,
          [{ label: "Bağla" }],
        );
      } else if (module.id === "customers") {
        await customerDialog(row);
      } else
        modal(
          "Fəaliyyət detalları",
          `<pre>${esc(JSON.stringify(row.details || row, null, 2))}</pre>`,
          [{ label: "Bağla" }],
        );
      break;
    case "payment-order":
      navigate(route("orders", row.order_id));
      break;
    case "duplicate": {
      const result = await api(`admin/${module.id}/${id}/duplicate`, {
        method: "POST",
      });
      toast("Deaktiv surət yaradıldı.");
      navigate(route(module.id, result.id, "edit"));
      break;
    }
    case "delete":
      confirm(
        module.id === "administrators" ? "Hesabı deaktiv et" : "Qeydi sil",
        "Bu əməliyyatı təsdiqləyirsiniz? Tarixi sifariş məlumatları saxlanılır.",
        async () => {
          await api(`admin/${module.id}/${id}`, { method: "DELETE" });
          toast("Əməliyyat tamamlandı.");
          render();
        },
      );
      break;
    case "read":
      await api("admin/notifications/" + id + "/read", { method: "POST" });
      render();
      updateNotifications();
      break;
  }
}
document.addEventListener("click", async (e) => {
  try {
    const anchor = e.target.closest("a[data-route]");
    if (anchor && e.button === 0 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      document.querySelector("[data-dialog]").close();
      navigate(anchor.getAttribute("href"));
      return;
    }
    const row = e.target.closest("[data-row-action]");
    if (row) return await rowAction(row.dataset.rowAction, row.dataset.id);
    const action = e.target.closest("[data-command]");
    if (action) return await command(action.dataset.command, action);
    const payment = e.target.closest("[data-order-payment]");
    if (payment) return paymentDialog(payment.dataset.orderPayment);
    const refund = e.target.closest("[data-order-refund]");
    if (refund) return paymentDialog(refund.dataset.orderRefund, true);
    const notify = e.target.closest("[data-order-notify]");
    if (notify)
      return modal(
        "Müştəriyə daxili bildiriş",
        '<p>Bildiriş şəxsi hesabda görünəcək. E-poçt göndərişi deyil.</p><label>Mesaj<textarea data-notify-message rows="4"></textarea></label>',
        [
          { label: "Ləğv et" },
          {
            label: "Göndər",
            style: "a-button--primary",
            run: async (d) => {
              await api(
                "admin/orders/" + notify.dataset.orderNotify + "/notify",
                {
                  method: "POST",
                  body: {
                    message: d.querySelector("[data-notify-message]").value,
                  },
                },
              );
              toast("Daxili bildiriş göndərildi.");
            },
          },
        ],
      );
    const read = e.target.closest("[data-notification-read]");
    if (read) {
      await api(
        "admin/notifications/" + read.dataset.notificationRead + "/read",
        { method: "POST" },
      );
      read.remove();
      updateNotifications();
    }
    const block = e.target.closest("[data-customer-block]");
    if (block) {
      const id = block.dataset.customerId;
      const customer = state.rows.find((r) => r.id === id);
      if (!customer) return;
      modal(
        customer.active ? "Hesabı blokla" : "Bloku aç",
        "<label>Səbəb<input data-block-reason></label>",
        [
          { label: "Ləğv et" },
          {
            label: "Təsdiqlə",
            style: "a-button--primary",
            run: async (d) => {
              await api("admin/customers/" + id, {
                method: "PATCH",
                body: {
                  active: !customer.active,
                  reason: d.querySelector("[data-block-reason]").value,
                },
              });
              toast("Hesab statusu dəyişdirildi.");
              render();
            },
          },
        ],
      );
    }
    const bonus = e.target.closest("[data-customer-bonus]");
    if (bonus) {
      const customer = state.rows.find(
        (r) => r.id === bonus.dataset.customerId,
      );
      if (!customer) return;
      modal(
        "Bonus balansına düzəliş",
        '<label>Xal miqdarı (çıxmaq üçün mənfi)<input type="number" data-bonus-amount></label><label>Səbəb<input data-bonus-reason></label>',
        [
          { label: "Ləğv et" },
          {
            label: "Düzəlişi saxla",
            style: "a-button--primary",
            run: async (d) => {
              await api("admin/customers/" + customer.id + "/bonus", {
                method: "POST",
                body: {
                  amount: Number(d.querySelector("[data-bonus-amount]").value),
                  reason: d.querySelector("[data-bonus-reason]").value,
                },
              });
              toast("Bonus balansı serverdə yeniləndi.");
              render();
            },
          },
        ],
      );
    }
    if (!e.target.closest(".a-top-actions")) {
      document.querySelector("[data-profile-menu]").hidden = true;
      document
        .querySelector('[data-command="profile"]')
        .setAttribute("aria-expanded", "false");
    }
  } catch (e) {
    toast(e.message, true);
  }
});
const palette = commandPalette({
  getModules: () => state.meta?.modules || [],
  navigate,
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    layout.classList.remove("is-mobile-open");
    document.querySelector("[data-profile-menu]").hidden = true;
  }
});
let lastPath = location.href;
window.addEventListener("digione:admin-location", () => {
  lastPath = location.href;
});
window.addEventListener("popstate", async () => {
  const next = location.href;
  if (!(await canLeave())) {
    history.pushState({}, "", lastPath);
    return;
  }
  lastPath = next;
  render();
});

async function updateNotifications() {
  if (!allowed("notifications")) return;
  try {
    const result = await api("admin/notifications?limit=1");
    state.unread = result.unread;
    nav();
  } catch {}
}
try {
  initializeDialog();
  const session = await api("auth/admin/session");
  if (!session.admin) {
    location.replace("/admin/login");
  } else {
    state.user = session.admin;
    state.meta = visibleMeta(await api("admin/meta"));

    if (state.meta.environment === "test")
      document.querySelector(".a-page-footer span").textContent =
        "Yoxlama mühiti · ayrıca test bazası";
    document.querySelector("[data-profile-name]").textContent = state.user.name;
    document.querySelector("[data-avatar]").innerHTML = state.user.avatar
      ? `<img src="${esc(asset(state.user.avatar))}" width="35" height="35" alt="">`
      : esc([...state.user.name][0]);
    try {
      document.documentElement.dataset.adminTheme =
        (window.DigioneLegal?.allows("functional")
          ? localStorage.getItem("digione-admin-theme")
          : null) || "light";
      if (localStorage.getItem("digione-admin-sidebar") === "true")
        layout.classList.add("is-collapsed");
    } catch {}
    await render();
    updateNotifications();
    setInterval(() => {
      if (!document.hidden) updateNotifications();
    }, 60000);
  }
} catch (e) {
  main.innerHTML = `<div class="a-error">${esc(e.message)}</div>`;
}
