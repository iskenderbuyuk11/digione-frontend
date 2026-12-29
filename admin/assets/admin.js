import {protectPanel,myDevices,securityPage} from "./panel-security.js?v=1";
import { exportButton } from "./admin-exports.js?v=1";
import { inventoryDialog } from "./inventory-dialog.js?v=1";
import {
  api,
  adminBase,
  adminPath,
  esc,
  icon,
  money,
  date,
  labels,
  badge,
} from "./api.js?v=30c70c0169cd";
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
  usesProductPicker,
} from "./ui.js?v=c164f583d9b4";
import {
  navigation,
  commandPalette,
  enhanceRowActions,
} from "./workspace.js?v=5089949026a9";
import { settingsPage, canLeave } from "./settings.js?v=df4f257964ff";
import { renderDashboardPro } from "./dashboard-pro.js?v=d18c90bad1c0";
const visibleMeta = (meta) => ({
  ...meta,
  permissionModules: meta.modules,
  modules: meta.modules,
});
const main = document.querySelector("[data-main]");
const layout = document.querySelector("[data-layout]");
const mobileLayout = matchMedia("(max-width: 900px)");
const sidebar = document.querySelector("#a-sidebar");
const sidebarToggle = document.querySelector(
  ".a-topbar [data-command=sidebar]",
);
const sidebarClose = sidebar.querySelector(".a-sidebar-close");
const workspace = document.querySelector(".a-workspace");
const profileToggle = document.querySelector("[data-command=profile]");
const profileMenu = document.querySelector("[data-profile-menu]");

function setSidebar(open, restoreFocus = false) {
  const mobileOpen = mobileLayout.matches && open;
  layout.classList.toggle("is-mobile-open", mobileOpen);
  document.documentElement.classList.toggle("a-drawer-open", mobileOpen);
  sidebar.inert = mobileLayout.matches && !mobileOpen;
  workspace.inert = mobileOpen;
  sidebarToggle.setAttribute(
    "aria-expanded",
    String(
      mobileLayout.matches
        ? mobileOpen
        : !layout.classList.contains("is-collapsed"),
    ),
  );
  if (mobileOpen) sidebarClose.focus();
  else if (restoreFocus) sidebarToggle.focus();
}

function setProfileMenu(open, restoreFocus = false) {
  profileMenu.hidden = !open;
  profileToggle.setAttribute("aria-expanded", String(open));
  if (restoreFocus) profileToggle.focus();
}

mobileLayout.addEventListener("change", () => {
  const focusWasInSidebar = sidebar.contains(document.activeElement);
  setSidebar(
    false,
    focusWasInSidebar &&
      (mobileLayout.matches || document.activeElement === sidebarClose),
  );
});
setSidebar(false);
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
  period: "30d",
};
let loadVersion = 0,
  searchTimer,
  filterTimer;
const allowed = (id, action = "read") =>
  state.user?.role_id === "super_admin" ||
  state.user?.permissions?.[id]?.includes(action);
const staffModule = { id: "staff", title: "Heyət", icon: "users-round" };
const staffSections = ["administrators", "support-operators"];
const navModules = () => {
  const modules = state.meta?.modules || [];
  const result = modules.filter((m) => !staffSections.includes(m.id));
  return modules.some((m) => staffSections.includes(m.id))
    ? [...result, staffModule]
    : result;
};
const moduleBy = (id) =>
  id === "staff"
    ? navModules().find((m) => m.id === id)
    : state.meta?.modules.find((m) => m.id === id);
const route = (id = "dashboard", record = "", action = "") =>
  adminPath(id === "dashboard" ? "" : id) +
  (record ? "/" + record : "") +
  (action ? "/" + action : "");
const filterValues = () => ({
  q: state.q,
  status: state.status,
  categoryId: state.categoryId,
  rating: state.rating,
  sort: state.sort || "position",
});
function filterKey(module) {
  return "digione:list:" + state.user.id + ":" + module;
}
function restoreFilters(module) {
  clearTimeout(filterTimer);
  state.selected.clear();
  state.restoreSearch = null;
  const query = new URL(location.href).searchParams;
  let previous = {};
  try {
    previous = JSON.parse(sessionStorage.getItem(filterKey(module))) || {};
  } catch {}
  for (const key of Object.keys(filterValues()))
    state[key] = query.has("q") ? "" : previous[key] || "";
  if (query.has("q")) state.q = query.get("q");
  state.page = query.has("q") ? 1 : Number(previous.page) || 1;
}
async function navigate(url) {
  if (!(await canLeave())) return;
  history.pushState({}, "", url);
  lastPath = location.href;
  restoreFilters(
    location.pathname.slice(adminBase.length).split("/").filter(Boolean)[0],
  );
  setSidebar(false);
  setProfileMenu(false);
  window.scrollTo({ top: 0, behavior: "instant" });
  await render();
  main.focus({ preventScroll: true });
}
const link = (label, url) =>
  `<a href="${esc(url)}" data-route>${esc(label)}</a>`;
function heading(module, extra = "", subtitle = "") {
  return `<div class="a-breadcrumb">${link("İdarəetmə", route())}<span>/</span><span>${esc(module.title)}</span></div><div class="a-page-heading"><div class="a-heading-copy"><span class="a-heading-icon">${icon(module.icon || "layers-2")}</span><div><h1>${esc(module.title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div></div><div class="a-heading-actions">${extra}</div></div>`;
}
const actionIcons = {
  roles: "shield-check",
  payment: "wallet-cards",
  "new-admin": "user-round-plus",
  new: "plus",
};
const actionButton = (label, command, primary = false) =>
  `<button type="button" class="a-button ${primary ? "a-button--primary" : ""}" data-command="${command}">${icon(actionIcons[command] || "layers-2")}${esc(label)}</button>`;
function nav() {
  navigation(navModules(), state.module, state.unread || 0);
}
function busy() {
  main.setAttribute("aria-busy", "true");
  main.innerHTML =
    '<div class="a-skeleton"></div><div class="a-skeleton a-skeleton--large"></div>';
}
async function render() {
  const focused = document.activeElement;
  if (
    focused?.matches("[data-filter-q]") &&
    state.module ===
      location.pathname.slice(adminBase.length).split("/").filter(Boolean)[0]
  )
    state.restoreSearch = {
      start: focused.selectionStart,
      end: focused.selectionEnd,
    };
  const version = ++loadVersion;
  const parts = location.pathname
    .slice(adminBase.length)
    .split("/")
    .filter(Boolean);
  state.module = parts[0] || "dashboard";
  if (staffSections.includes(state.module) && moduleBy("staff")) {
    const url = new URL(location.href);
    url.pathname = adminPath("staff");
    state.module = "staff";
    history.replaceState({}, "", url);
    lastPath = location.href;
  }
  if (!moduleBy(state.module)) {
    if (!navModules().length) {
      main.innerHTML = empty(
        "Səlahiyyət təyin edilməyib",
        "Administratorla əlaqə saxlayın.",
      );
      return;
    }
    state.module = navModules()[0].id;
    history.replaceState({}, "", route(state.module));
  }
  nav();
  document.title = moduleBy(state.module).title + " · Digione.az";
  busy();
  try {
    const module = moduleBy(state.module);
    const ctx = {
      current: () => version === loadVersion,
      allowed,
      navigate,
      user: state.user,
      meta: state.meta,
      query: state.q,
      exportButton,
      inventory: (id, product) =>
        inventoryDialog(id, product, allowed, () => {
          if (version === loadVersion) render();
        }),
      refresh: render,
      heading,
    };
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
            state.meta = visibleMeta(await api("admin/meta?products=omit"));
            render();
          },
        },
      );
    } else if (module.id.startsWith("legal-")) {
      const { legalPage } = await import("./legal-management.js?v=1");
      await legalPage(main, heading(module), module.id);
    } else if (["streamers", "streamer-widgets"].includes(module.id)) {
      const { streamerPage } =
        await import("./streamer-management.js?v=0a136eb55d11");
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
    } else if (module.id === "mail") {
      const { mailPage } = await import("./mail-center.js?v=1");
      await mailPage(main, heading(module), {
        userId: state.user.id,
        create: allowed("mail", "create"),
        update: allowed("mail", "update"),
        publish: allowed("mail", "publish"),
        current: () => version === loadVersion,
      });
    } else if (module.id === "developer-access") {
      const { developerAccessPage } =
        await import("./developer-access.js?v=74356f822032");
      await developerAccessPage(
        main,
        heading(module, "", "Texniki rejim və developer giriş icazələri."),
        () => version === loadVersion,
      );
    } else if (module.id === "security-history") {
      await securityPage(
        main,
        (extra = "", subtitle = "") =>
          heading(
            module,
            extra,
            subtitle ||
              "Admin girişlərini və təhlükəsizlik hadisələrini izləyin.",
          ),
        () => version === loadVersion,
        state.user.id,
      );
    } else if (
      [
        "families",
        "family-bonuses",
        "telegram-catalog",
        "telegram-orders",
      ].includes(module.id)
    ) {
      const { extensionsPage } = await import("./extensions-management.js?v=4");
      if (version !== loadVersion) return;
      await extensionsPage(
        main,
        heading(module),
        module.id,
        allowed(module.id, "update"),
        () => version === loadVersion,
        toast,
        state.user.id,
      );
    } else if (
      ["product-subscriptions", "gifts", "upsell"].includes(module.id)
    ) {
      const { salesPage } = await import("./sales-workspace.js?v=3");
      if (ctx.current()) await salesPage(main, heading(module), module, ctx);
    } else if (module.id === "rewards") {
      const { rewardPage } =
        await import("./reward-management.js?v=2");
      await rewardPage(
        main,
        heading(
          module,
          "",
          "Dəvətləri, gündəlik tapşırıqları, nailiyyətləri və bonus limitlərini idarə edin.",
        ),
        {
          create: allowed("rewards", "create"),
          update: allowed("rewards", "update"),
          delete: allowed("rewards", "delete"),
        },
        () => version === loadVersion,
      );
    } else if (module.id === "wheel") {
      const { wheelPage } = await import("./wheel-management.js?v=1");
      await wheelPage(
        main,
        heading(module),
        allowed("wheel", "update"),
        () => version === loadVersion,
      );
    } else if (module.id === "staff") {
      const { staffPage } =
        await import("./staff-management.js?v=70f5462a90b7");
      if (version !== loadVersion) return;
      await staffPage(
        main,
        (actions) =>
          heading(
            module,
            actions,
            "Administratorları, dəstək operatorlarını və onların giriş icazələrini idarə edin.",
          ),
        {
          createAdmin:
            allowed("administrators", "read") &&
            allowed("administrators", "create"),
          support: state.user.role_id === "super_admin",
          roles: allowed("administrators"),
          userId: state.user.id,
          initialQuery: state.q,
          initialKind: parts[0] === "support-operators" ? "support" : "",
          showRoles: rolesDialog,
        },
        () => version === loadVersion,
      );
    } else if (["dashboard", "analytics"].includes(module.id))
      await dashboard(module, version);
    else if (["header", "footer"].includes(module.id)) {
      const { layoutBuilderPage } = await import("./layout-builder.js?v=828904915868");
      if (ctx.current())
        await layoutBuilderPage(
          main,
          heading(
            module,
            "",
            module.id === "header"
              ? "Loqo, naviqasiya menyusu, komponentlər və canlı önizləmə redaktoru."
              : "Sütunlar, əlaqə, ödəniş üsulları və canlı önizləmə redaktoru.",
          ),
          module,
          {
            ...ctx,
            meta: state.meta,
            refreshMeta: async () => {
              state.meta = visibleMeta(await api("admin/meta?products=omit"));
            },
          },
        );
    } else if (parts[1] === "new" || parts[2] === "edit" || module.singleton)
      await editor(
        module,
        module.singleton ? "main" : parts[1] === "new" ? null : parts[1],
        version,
      );
    else if (module.id === "orders") {
      const { ordersPage } = await import("./order-workspace.js?v=5c590246ddfa");
      if (ctx.current()) await ordersPage(main, module, parts[1], ctx);
    } else if (
      ["products", "categories", "subcategories"].includes(module.id)
    ) {
      const { catalogPage } = await import("./catalog-workspace.js?v=cd647071dd78");
      if (ctx.current()) await catalogPage(main, heading(module), module, ctx);
    } else await listing(module, version);
    if (version === loadVersion) enhanceRowActions(main);
  } catch (e) {
    if (version !== loadVersion) return;
    if (e.status === 401) {
      location.assign(adminPath("login"));
      return;
    }
    main.innerHTML = `<div class="a-error">${esc(e.message)}<br><button class="a-button" type="button" data-command="retry">${icon("arrow-right")}Yenidən cəhd et</button></div>`;
  } finally {
    if (version === loadVersion) main.removeAttribute("aria-busy");
  }
}
const panel = (title, body, small = "") =>
  `<section class="a-panel"><div class="a-panel-header"><h2>${esc(title)}</h2>${small ? `<small>${esc(small)}</small>` : ""}</div><div class="a-panel-body">${body}</div></section>`;
const simpleList = (rows, renderRow) =>
  rows.length
    ? `<ul class="a-simple-list">${rows.map((r) => `<li>${renderRow(r)}</li>`).join("")}</ul>`
    : empty();
async function dashboard(module, version) {
  await renderDashboardPro({
    main,
    module,
    state,
    allowed,
    moduleBy,
    route,
    link,
    heading,
    isCurrent: () => version === loadVersion,
    onPeriodChange: (period) => {
      state.period = period;
      render();
    },
  });
  if (version !== loadVersion) return;
  const form = main.querySelector("[data-range]");
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      state.period = "custom";
      state.from = form.elements.from.value;
      state.to = form.elements.to.value;
      render();
    };
  }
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
  if (module.id === "inventory")
    return [
      "Məhsul",
      "Variant",
      "Kod izi",
      "Vəziyyət",
      "Əlavə edilib",
      "Təhvil verilib",
    ];
  if (module.id === "payments")
    return ["Sifariş", "Provayder / istinad", "Məbləğ", "Status", "Tarix"];

  if (module.id === "customers")
    return [
      "Müştəri",
      "Telefon",
      "Alış məbləği",
      "Sifariş",
      "Pul balansı",
      "Bonus",
      "Status",
    ];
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
        `<span>${esc(d.product_name)} · ${d.quantity} ədəd${d.game_account?.playerId ? `<small>Oyunçu ID: ${esc(d.game_account.playerId)}${d.game_account.serverId ? " · Server: " + esc(d.game_account.serverId) : ""}</small>` : ""}</span>`,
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
    case "inventory":
      return [
        esc(d.name || d.product_id),
        esc(d.variant_sku || "—"),
        "•••• " + esc(d.fingerprint),
        badge(d.state),
        date(d.created_at),
        date(d.delivered_at),
      ];
    case "payments":
      return [
        link("DGN-" + d.number, route("orders", d.order_id)),
        `${esc({ wallet: "DIGIONE balansı", wallet_refund: "Balansa geri ödəniş", fizza: "FPay", fizza_refund: "FPay geri ödənişi" }[d.provider] || d.provider)}<small>${esc(d.reference)}</small>`,
        money(d.amount_cents),
        badge(d.status),
        date(d.verified_at),
      ];
    case "customers":
      return [
        `<div class="a-cell-name"><span>${esc(d.name)}<small>${esc(d.email)}</small><small>ID: ${esc(d.public_id || "—")}</small></span></div>`,
        esc(d.phone || "—"),
        money(d.spending),
        d.order_count,
        money(d.wallet_balance_cents),
        `${d.bonus_balance} xal`,
        badge(d.active),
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
    default: {
      const offerTag =
        (module.id === "discounts" || module.id === "coupons") && d.value != null
          ? `<span class="a-offer-pill">${d.type === "percent" ? `-${Number(d.value)}%` : `-${Number(d.value)} ₼`}</span>`
          : "";
      return [
        `<div class="a-cell-name">${d.image ? `<img src="${esc(asset(d.image))}" alt="">` : ""}<span>${esc(d.title || d.name || d.question || d.text || d.subject || row.id).slice(0, 180)}${offerTag}${d.isSample ? "<small>Nümunə məlumat</small>" : ""}</span></div>`,
        ...(module.id === "reviews" ? [`${Number(d.rating || 0)} / 5`] : []),
        ...(module.id === "coupons" ? [`<code class="a-promo-code">${esc(d.code)}</code>`] : []),
        badge(d.status || String(d.active !== false)),
        row.position ?? d.order ?? 0,
        date(row.updated_at || d.date),
      ];
    }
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
  if (module.id === "payments") {
    const legacy = row.payment_method === "fizza" && row.provider === "manual_refund" &&
      row.status === "refunded" && row.order_payment_status === "refunded";
    return ico("eye", "payment-order", "Sifarişə bax") +
      ((legacy || (row.provider === "fizza" && row.status === "paid" && row.order_payment_status === "paid")) && allowed("payments","update")
        ? `<button class="a-button" type="button" data-order-refund="${esc(row.order_id)}" data-payment-method="fizza" data-manual-fpay="${legacy}" data-refund-amount="${esc(money(row.amount_cents))}">${legacy ? "FPay ilə geri ödənişi tamamla" : "FPay ilə geri qaytar"}</button>` : "");
  }
  if (module.id === "inventory")
    return ico("layers-2", "stock", "Məhsulun stok kodları");
  if (module.id === "customers")
    return (
      ico("eye", "detail", "Müştəriyə bax") +
      (canEditWallet()
        ? ico("wallet-cards", "wallet-edit", "Balansı redaktə et")
        : "") +
      (allowed("customers","delete") ? ico("trash-2","customer-delete","Hesabı sil") : "")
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
  try {
    sessionStorage.setItem(
      filterKey(module.id),
      JSON.stringify({ ...filterValues(), page: state.page }),
    );
  } catch {}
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
  if (!data.items?.length && state.page > 1) {
    state.page = 1;
    return render();
  }
  state.rows = data.items || [];
  state.selected.clear();
  const editable = module.fields.length && !module.singleton;
  const selectable =
    editable ||
    [
      "payments",
      "demo-orders",
      "sandbox-payments",
      "customers",
      "notifications",
      "audit",
    ].includes(module.id);
  const canBulk =
    editable && (allowed(module.id, "update") || allowed(module.id, "delete"));
  let actions = "";
  if (editable && allowed(module.id, "create"))
    actions += actionButton("Əlavə et", "new", true);

  if (module.id === "payments" && allowed("payments", "update"))
    actions += actionButton("Ödənişi qeyd et", "payment");
  if (module.id === "inventory" && allowed("products"))
    actions +=
      '<a class="a-button a-button--primary" data-route href="' +
      route("products") +
      '">' +
      icon("shopping-bag") +
      "Məhsullara keç</a>";
  const columns = tableColumns(module);
  const statuses =
    module.id === "reviews"
      ? ["pending", "published", "hidden"]
      : module.id === "inventory"
        ? ["available", "reserved", "delivered", "revoked"]
        : module.id === "payments"
          ? ["paid", "refunded"]
          : module.id === "news"
            ? ["draft", "published", "scheduled"]
            : editable
              ? ["true", "false"]
              : [];
  main.innerHTML =
    heading(
      module,
      actions,
      module.id === "inventory"
        ? "Kodları məhsul adı, ID və ya kod izi ilə tapın."
        : undefined,
    ) +
    `${module.id === "payments" ? '<p class="a-note">Bu bölmə real ödəniş reyestridir. Manual təsdiq yalnız real bank köçürməsi yoxlandıqdan sonra edilməlidir. FPay ilə ödənilmiş məbləği buradan karta geri qaytara bilərsiniz.</p>' : ""}<div class="a-toolbar"><label class="a-filter-search">${icon("search")}<input type="search" value="${esc(state.q)}" placeholder="Bu bölmədə axtar…" aria-label="Cədvəldə axtar" data-filter-q></label>${statuses.length ? `<select data-filter-status aria-label="Status"><option value="">Bütün statuslar</option>${statuses.map((v) => `<option value="${v}" ${state.status === v ? "selected" : ""}>${labels[v]}</option>`).join("")}</select>` : ""}${module.id === "reviews" ? `<select data-filter-rating aria-label="Ulduz filtri"><option value="">Bütün ulduzlar</option>${[1, 2, 3, 4, 5].map((i) => `<option value="${i}" ${state.rating === String(i) ? "selected" : ""}>${i} ulduz</option>`).join("")}</select>` : ""}${canBulk ? `<select data-bulk-action aria-label="Toplu əməliyyat"><option value="">Toplu əməliyyat</option>${allowed(module.id, "update") ? '<option value="publish">Aktiv et</option><option value="hide">Gizlət</option>' : ""}${allowed(module.id, "delete") ? '<option value="delete">Sil</option>' : ""}</select><button class="a-button" type="button" data-command="bulk" disabled>${icon("check")}Tətbiq et <span data-selected-count></span></button>` : ""}${selectable && state.rows.length ? '<label class="a-select-all"><input type="checkbox" data-select-all>Hamısını seç</label>' : ""}<span class="a-count">${data.total || 0} qeyd${module.sortable && allowed(module.id, "update") ? " · sürüklə və ya yuxarı/aşağı düymələri ilə sırala" : ""}</span></div><section class="a-panel">${
      state.rows.length
        ? `<div class="a-table-wrap"><table class="a-table a-card-table" role="table" aria-label="${esc(module.title)}"><thead role="rowgroup"><tr role="row">${selectable ? '<th scope="col">Seçim</th>' : ""}${module.sortable ? '<th scope="col">Sıra</th>' : ""}${columns
            .map((c) => `<th scope="col">${esc(c)}</th>`)
            .join(
              "",
            )}<th scope="col">Əməliyyatlar</th></tr></thead><tbody role="rowgroup">${state.rows
            .map(
              (row) =>
                `<tr role="row" data-record-id="${esc(row.id)}" ${module.sortable && allowed(module.id, "update") ? 'draggable="true"' : ""}>${selectable ? `<td role="cell" class="a-card-select"><label class="a-select-record"><input type="checkbox" data-select="${esc(row.id)}" aria-label="Sətri seç"><span aria-hidden="true">Seç</span></label></td>` : ""}${module.sortable ? `<td role="cell" class="a-card-sort"><span class="a-mobile-cell-label" aria-hidden="true">Sıra</span><div class="a-sort-controls"><span class="a-sort-number">${(state.page - 1) * data.limit + state.rows.indexOf(row) + 1}</span>${allowed(module.id, "update") ? `<button type="button" class="a-icon-button" data-sort-step="-1" aria-label="${esc(row.data.name || row.data.title || "Qeyd")} yuxarı daşı" ${row === state.rows[0] ? "disabled" : ""}>${icon("chevron-down")}</button><button type="button" class="a-icon-button" data-sort-step="1" aria-label="${esc(row.data.name || row.data.title || "Qeyd")} aşağı daşı" ${row === state.rows.at(-1) ? "disabled" : ""}>${icon("chevron-down")}</button>` : ""}</div></td>` : ""}${rowCells(
                  module,
                  row,
                )
                  .map(
                    (content, index) =>
                      `<td role="cell"${index === 0 ? ' class="a-card-title"' : ""}><span class="a-mobile-cell-label" aria-hidden="true">${esc(columns[index] || "")}</span><div class="a-card-value">${content}</div></td>`,
                  )
                  .join(
                    "",
                  )}<td role="cell" class="a-card-actions"><span class="a-mobile-cell-label" aria-hidden="true">Əməliyyatlar</span><div class="a-row-actions">${rowActions(module, row)}</div></td></tr>`,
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
  }
  if (selectable)
    exportButton(
      main.querySelector(".a-toolbar"),
      module.id,
      () => filterValues(),
      () => [...state.selected],
    );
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
  const selectAll = main.querySelector("[data-select-all]");
  if (selectAll) {
    selectAll.checked = state.selected.size === state.rows.length;
    selectAll.indeterminate = state.selected.size > 0 && !selectAll.checked;
  }
  const b = main.querySelector('[data-command="bulk"]');
  if (b) b.disabled = !state.selected.size;
  const c = main.querySelector("[data-selected-count]");
  if (c) c.textContent = state.selected.size ? `(${state.selected.size})` : "";
}
async function editor(module, id, version) {
  const [row, editorMeta] = await Promise.all([
    id ? api(`admin/${module.id}/${id}`) : { data: {}, version: null },
    !usesProductPicker(module) &&
    module.fields.some((field) => field.type === "products")
      ? api("admin/meta")
      : state.meta,
  ]);
  if (version !== loadVersion) return;
  const write = allowed(module.id, id ? "update" : "create");
  main.innerHTML =
    heading(
      module,
      `${module.singleton ? "" : `<a class="a-button" href="${route(module.id)}" data-route>${icon("arrow-left")}Siyahıya qayıt</a>`}${module.id === "bonus" ? `<button type="button" class="a-button" data-command="ledger">${icon("history")}Bonus əməliyyatlarının tarixçəsi</button>` : ""}${module.id === "settings" && state.user.role_id === "super_admin" ? '<button type="button" class="a-button" data-command="integrations">İnteqrasiyalar</button>' : ""}`,
      id
        ? "Mövcud məlumatı yeniləyin. Dəyişikliklər müştəri saytına ötürülür."
        : "Yeni qeyd yaradın və görünüşünü yoxlayın.",
    ) +
    `<form data-editor data-module="${esc(module.id)}" novalidate><div class="a-form-layout"><section class="a-panel a-editor"><div class="a-fields">${fieldsMarkup(module.id === "home" && !id ? { ...module, fields: module.fields.map((f) => (f.key === "kind" ? { ...f, options: ["shelf", "popular", "deals", "advantages"] } : f)) } : module, row.data, editorMeta)}</div><p class="a-form-error" role="alert" data-editor-error hidden></p><div class="a-form-actions">${module.singleton ? "" : `<a class="a-button" href="${route(module.id)}" data-route>${icon("x")}Ləğv et</a>`}<button class="a-button a-button--primary" type="submit" ${write ? "" : "disabled"}>${icon(id ? "check" : "plus")}${id ? "Dəyişiklikləri saxla" : "Əlavə et"}</button></div></section><aside class="a-panel a-preview" data-preview></aside></div></form>`;
  const form = main.querySelector("[data-editor]");
  if (module.id === "products") {
    const host = form.querySelector(".a-fields");
    const fields = [...host.children];
    const groups = [
      ["Məhsul", ["name","categoryId","description","image","gallery","familyName","variantLabel","region","currency","variants"]],
      ["Qiymət və ehtiyat", ["price","oldPrice","costPrice","bonus","stock","lowStockThreshold"]],
      ["Çatdırılma və abunəlik", ["delivery","deliveryTime","instructions","refundPolicy","loginTopup","playerIdRequirement","isSubscription",...fields.map(f=>f.dataset.field).filter(k=>k.startsWith("subscription"))]],
      ["Nəşr və axtarış", []],
    ];
    for (const [title,keys] of groups) {
      const members = fields.filter(field => field.parentElement === host && (!keys.length || keys.includes(field.dataset.field)));
      if (!members.length) continue;
      const section = document.createElement("fieldset");
      section.className = "studio-fields";
      const legend = document.createElement("legend");
      legend.textContent = title;
      section.append(legend,...members);
      host.append(section);
    }
  }
  const update = () => {
    let d;
    try {
      d = readFields(form, module);
    } catch {
      return;
    }
    const preview = main.querySelector("[data-preview]");
    if (module.id === "products") {
      form
        .querySelectorAll('[data-field^="subscription"]')
        .forEach((n) => (n.hidden = d.isSubscription !== "yes"));

      const discount = d.oldPrice
        ? Math.round(((d.oldPrice - d.price) / d.oldPrice) * 100)
        : 0;
      preview.innerHTML = `<img src="${esc(asset(d.image))}" alt="Məhsul önizləməsi"><div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><h2>${esc(d.name || "Məhsulun adı")}</h2><p>${esc(d.description || "Məhsul açıqlaması")}</p><strong>${money(d.price * 100)}</strong><div class="a-preview-stat"><span>Endirim</span><b>${discount}%</b></div><div class="a-preview-stat"><span>Vahid üzrə mənfəət</span><b>${money((d.price - d.costPrice) * 100)}</b></div><div class="a-preview-stat"><span>Bonus</span><b>${d.bonus} xal</b></div></div>`;
    } else if (module.id === "banners")
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><div class="a-banner-preview" data-banner-preview><div><small>${esc(d.tag)}</small><h3>${esc(d.title || "Reklam başlığı")}</h3><p>${esc(d.description)}</p><span class="a-button">${esc(d.buttonText || "İndi kəşf et")}</span></div></div><p>Bu önizləmədir. Mövcud olmayan əməliyyat yerinə yetirilmir.</p></div>`;
    else if (module.id === "marquee" || module.id === "settings")
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><h2>${module.id === "marquee" ? "Reklam zolağı" : "Görünüş və inteqrasiyalar"}</h2><div class="a-marquee-preview"><span>${esc(d.text || "REKLAM")} · ${esc(d.text || "REKLAM")} · ${esc(d.text || "REKLAM")}</span></div><p>Şrift, istiqamət və sürət ümumi tənzimləmələrdən idarə edilir.</p>${module.id === "settings" ? `<div class="a-preview-stat"><span>SMTP</span><b>${state.meta.integrations.smtp ? "Konfiqurasiya var" : "Qoşulmayıb"}</b></div><div class="a-preview-stat"><span>Webhook</span><b>${state.meta.integrations.paymentWebhook ? "Konfiqurasiya var" : "Qoşulmayıb"}</b></div><p>Açarlar yalnız serverin .env faylında saxlanılır. Panel onları göstərmir.</p>` : ""}</div>`;
    else if (module.id === "mood") {
      const vol = Math.max(0, Math.min(100, Number(d.volume || 0)));
      const cvol = Math.max(0, Math.min(100, Number(d.chimeVolume || 0)));
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">SƏS STUDİYASI ÖNİZLƏMƏSİ</span><div class="a-studio-card"><div class="a-studio-card-head"><div><small>Fon musiqisi</small><b>${esc(d.superTitle || "Mahnı adı seçilməyib")}</b></div>${badge(Boolean(d.enabled))}</div><div class="a-vol-row"><span>${icon("volume-2")}Səs səviyyəsi</span><b>${vol}%</b></div><div class="a-vol-bar"><span style="width:${vol}%"></span></div><small class="a-studio-path">${d.superTrack ? icon("music-2") + "MP3 fayl qoşulub" : "Audio fayl əlavə edilməyib"}</small></div><div class="a-studio-card a-studio-card--soft"><div class="a-studio-card-head"><div><small>Bildiriş səsi</small><b>Qısa xəbərdarlıq (2,6 san)</b></div>${badge(Boolean(d.chimeEnabled))}</div><div class="a-vol-row"><span>${icon("audio-lines")}Səs səviyyəsi</span><b>${cvol}%</b></div><div class="a-vol-bar"><span style="width:${cvol}%"></span></div><small class="a-studio-path">${d.chimeTrack ? icon("music-2") + "Bildiriş MP3 qoşulub" : "Standart və ya boş"}</small></div><p>Səs ayarları müştəri saytında istifadəçi etkileşimindən sonra tətbiq olunur.</p></div>`;
    } else if (module.id === "header") {
      const links = Array.isArray(d.links) ? d.links.filter((l) => l.label) : [];
      const cats = Array.isArray(d.popularCategoryIds) ? d.popularCategoryIds.length : 0;
      const logoUrl = d.logoDark || d.logo || "/assets/brands/digione-wordmark-dark.png?v=gold-1";
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">HEADER CANLI ÖNİZLƏMƏSİ</span><div class="a-site-mock"><div class="a-site-mock-bar">${logoUrl ? `<img class="a-site-mock-logo" src="${esc(asset(logoUrl))}" alt="">` : `<b class="a-site-mock-brand">${esc(d.name || "DIGIONE.AZ")}</b>`}<span class="a-site-mock-search">${icon("search")}${esc(d.placeholder || "Məhsul axtar…")}</span></div>${d.tagline ? `<div class="a-site-mock-tagline">${esc(d.tagline)}</div>` : ""}<div class="a-site-mock-nav">${links.length ? links.slice(0, 6).map((l) => `<span>${esc(l.label)}</span>`).join("") : "<em>Naviqasiya linki yoxdur</em>"}</div></div><div class="a-preview-stat"><span>Menyu keçidləri</span><b>${links.length} ədəd</b></div><div class="a-preview-stat"><span>Populyar kateqoriya</span><b>${cats} seçilib</b></div><div class="a-preview-stat"><span>Loqo dəsti</span><b>${[d.logoLight, d.logoDark, d.favicon].filter(Boolean).length} / 3</b></div></div>`;
    } else if (module.id === "footer") {
      const cols = Array.isArray(d.columns) ? d.columns : [];
      const socials = [["Instagram", d.instagram], ["TikTok", d.tiktok], ["Telegram", d.telegram], ["Discord", d.discord], ["WhatsApp", d.whatsapp]].filter(([, u]) => u);
      const pays = Array.isArray(d.paymentMethods) ? d.paymentMethods.filter((p) => p.active && p.supported) : [];
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">FOOTER CANLI ÖNİZLƏMƏSİ</span><div class="a-site-mock a-site-mock--footer"><div class="a-site-mock-foot-brand"><b>DIGIONE.AZ</b>${d.isSample ? '<span class="a-mock-warn">Nümunə əlaqə</span>' : ""}</div><p class="a-site-mock-about">${esc((d.about || "Brend haqqında qısa məlumat burada görünür.").slice(0, 140))}</p><div class="a-site-mock-contacts">${d.email ? `<span>${icon("mail")}${esc(d.email)}</span>` : ""}${d.phone ? `<span>${icon("phone")}${esc(d.phone)}</span>` : ""}${d.hours ? `<span>${icon("clock")}${esc(d.hours)}</span>` : ""}</div>${socials.length ? `<div class="a-site-mock-pills">${socials.map(([s]) => `<span>${s}</span>`).join("")}</div>` : ""}${cols.length ? `<div class="a-site-mock-cols">${cols.map((c) => `<div><b>${esc(c.title || "Sütun")}</b><small>${(c.links || []).length} keçid</small></div>`).join("")}</div>` : ""}${pays.length ? `<div class="a-site-mock-pills a-site-mock-pills--pay">${pays.map((p) => `<span>${esc(p.name)}</span>`).join("")}</div>` : ""}<div class="a-site-mock-copy">${esc(d.copyright || "© DIGIONE.AZ")}</div></div><div class="a-preview-stat"><span>Footer sütunları</span><b>${cols.length} sütun</b></div><div class="a-preview-stat"><span>Aktiv ödəniş nişanı</span><b>${pays.length} üsul</b></div></div>`;
    } else if (module.id === "bonus") {
      const tiers = [
        ["Standard", "0 ₼+", d.standardBonusPercent, d.standardDiscountPercent],
        ["Premium", `${Number(d.premiumThreshold || 0)} ₼+`, d.premiumBonusPercent, d.premiumDiscountPercent],
        ["Elite", `${Number(d.eliteThreshold || 0)} ₼+`, d.eliteBonusPercent, d.eliteDiscountPercent],
        ["VIP", `${Number(d.vipThreshold || 0)} ₼+`, d.vipBonusPercent, d.vipDiscountPercent],
      ];
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">BONUS VƏ SƏVİYYƏ ÖNİZLƏMƏSİ</span><div class="a-promo-ticket"><div class="a-promo-ticket-top"><b>DIGIONE Bonus</b>${badge(d.active !== false)}</div><div class="a-promo-ticket-val">${Number(d.percent || 0)}%</div><small>Baza qazanc · Maks. ödəniş ${Number(d.maxSpendPercent || 0)}%</small></div><div class="a-tier-list">${tiers.map(([name, limit, bp, dp]) => `<div class="a-tier-row"><div><strong>${name}</strong><small>${limit}</small></div><span>+${Number(bp || 0)}% bonus · -${Number(dp || 0)}% endirim</span></div>`).join("")}</div><p>Bonus xalları nağdlaşdırılmır, yalnız mağaza daxilində endirim kimi istifadə olunur.</p></div>`;
    } else if (module.id === "discounts" || module.id === "coupons") {
      const val = d.type === "percent" ? `-${Number(d.value || 0)}%` : `-${Number(d.value || 0)} ₼`;
      preview.innerHTML = `<div class="a-panel-body"><span class="a-eyebrow">CANLI ÖNİZLƏMƏ</span><div class="a-promo-ticket"><div class="a-promo-ticket-top"><b>${esc(d.title || d.name || (module.id === "coupons" ? "Promokod" : "Endirim kampaniyası"))}</b>${badge(d.active !== false)}</div><div class="a-promo-ticket-val">${esc(val)}</div>${module.id === "coupons" ? `<code class="a-promo-code a-promo-code--lg">${esc((d.code || "KOD").toUpperCase())}</code>` : ""}<small>${d.minimum ? `Min. alış: ${Number(d.minimum)} ₼` : "Minimum alış limiti yoxdur"}${d.usageLimit ? ` · Limit: ${Number(d.usageLimit)}` : ""}</small></div><div class="a-preview-stat"><span>Növ</span><b>${d.type === "percent" ? "Faiz endirimi" : "Sabit məbləğ"}</b></div><div class="a-preview-stat"><span>Status</span><b>${d.active !== false ? "Aktiv" : "Deaktiv"}</b></div></div>`;
    } else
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
      state.meta = visibleMeta(await api("admin/meta?products=omit"));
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
async function paymentDialog(orderId = "", refund = false, method = "", amount = "", legacy = false) {
  const wallet = method === "wallet";
  const fpay = refund && method === "fizza";
  return modal(
    fpay ? "FPay ilə karta geri qaytar" : refund ? (wallet?"Balansa geri qaytar":"Geri ödənişi təsdiqlə") : "Manual ödənişi təsdiqlə",
    `<p>${fpay ? `Sifariş məbləği ${esc(amount)} təşkil edir. FPay kartdan tutulan məbləği, varsa komissiya ilə birlikdə, tam geri qaytaracaq.` : refund ? wallet ? "Məbləğ müştərinin DIGIONE pul balansına qaytarılacaq. Bank köçürməsi tələb olunmur." : "Balansla ödənilmiş sifarişlər balansa qaytarılır. Bank ödənişləri üçün əvvəlcə provayderdə geri ödənişi həyata keçirin." : "Yalnız real ödənişi bank və ya provayderdə yoxladıqdan sonra təsdiqləyin. Bu əməliyyat pul çəkmir."}</p><label>Sifariş ID-si<input data-payment-order value="${esc(orderId)}" ${orderId ? "readonly" : ""}></label><label>${wallet || fpay?"Geri ödənişin səbəbi":refund?"Səbəb / bank istinadı":"Bank / provayder istinadı"}<input data-payment-reference maxlength="200"></label><label><input type="checkbox" data-payment-confirmed> ${legacy ? "Əvvəlki manual qeydi yoxladım. Müştəriyə ayrıca köçürmə edilməyib. FPay ilə karta geri qaytarılmasını təsdiq edirəm." : "Real əməliyyatı yoxlamışam və təsdiq edirəm."}</label>`,
    [
      { label: "Ləğv et" },
      {
        label: fpay ? "Karta geri qaytar" : refund ? wallet?"Balansa qaytar":"Geri ödənişi təsdiqlə" : "Ödənişi təsdiqlə",
        style: "a-button--primary",
        run: async (d) => {
          const result = await api("admin/payments/" + (refund ? "refund" : "confirm"), {
            method: "POST",
            body: {
              orderId: d.querySelector("[data-payment-order]").value,
              reference: d.querySelector("[data-payment-reference]").value,
              confirmed: d.querySelector("[data-payment-confirmed]").checked,
              settleManualFpay: legacy,
            },
          });
          toast(result.message || "Təsdiqlənmiş əməliyyat serverdə qeydə alındı.");
          render();
        },
      },
    ],
  );
}
async function rolesDialog(refresh) {
  const data = await api("admin/roles");
  let role = data.items.find((r) => !r.protected) || data.items[0];
  const modules = state.meta.permissionModules;
  const permissionActions = [
    "read",
    "create",
    "update",
    "delete",
    "reveal",
    "publish",
  ];
  const supportsAction = (module, action) =>
    action === "reveal"
      ? module.id === "inventory"
      : action === "publish"
        ? ["legal-documents", "mail"].includes(module.id)
        : true;
  const canEdit = state.user.role_id === "super_admin";
  function show() {
    const body = `<label>Rol seç<select data-role-select>${data.items.map((r) => `<option value="${esc(r.id)}" ${r.id === role.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label>${canEdit ? `<button class="a-button" type="button" data-new-role>${icon("plus")}Yeni rol</button>` : ""}<label>Rol adı<input data-role-name value="${esc(role.name)}" ${role.protected || !canEdit ? "disabled" : ""}></label><div class="a-table-wrap"><table class="a-permissions"><thead><tr><th>Bölmə</th>${permissionActions.map((a) => `<th>${labels[a]}</th>`).join("")}</tr></thead><tbody>${modules.map((m) => `<tr><td>${esc(m.title)}</td>${permissionActions.map((a) => `<td>${!supportsAction(m, a) ? "—" : `<input type="checkbox" data-permission-module="${m.id}" data-permission-action="${a}" ${role.permissions[m.id]?.includes(a) ? "checked" : ""} ${role.protected || !canEdit ? "disabled" : ""} aria-label="${esc(m.title + " " + labels[a])}">`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    const actions = [{ label: "Bağla" }];
    if (!role.protected && canEdit)
      actions.push({
        label: "İcazələri saxla",
        style: "a-button--primary",
        run: async (d) => {
          const permissions = Object.fromEntries(
            Object.entries(role.permissions)
              .map(([id, values]) => {
                const module = modules.find((m) => m.id === id);
                return [
                  id,
                  module
                    ? values.filter(
                        (action) =>
                          !permissionActions.includes(action) ||
                          !supportsAction(module, action),
                      )
                    : values,
                ];
              })
              .filter(([, values]) => values.length),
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
          state.meta = visibleMeta(await api("admin/meta?products=omit"));
          toast("Səlahiyyətlər saxlanıldı.");
          void refresh();
        },
      });
    modal("Rollar və səlahiyyətlər", body, actions);
    const dialog = document.querySelector("[data-dialog]");
    dialog.querySelector("[data-role-select]").onchange = (e) => {
      role = data.items.find((r) => r.id === e.target.value);
      show();
    };
    const newRole = dialog.querySelector("[data-new-role]");
    if (newRole)
      newRole.onclick = () => {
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
function canEditWallet(){return allowed("customers","update")&&allowed("payments","update");}
function walletHistoryTable(rows){
  if(!rows?.length)return "<p>Balans əməliyyatı yoxdur.</p>";
  return `<div class="a-table-wrap"><table class="a-table"><thead><tr><th>Əməliyyat / ID</th><th>Tarix</th><th>Əvvəlki balans</th><th>Məbləğ</th><th>Yeni balans</th><th>Sifariş</th><th>Administrator</th><th>Səbəb</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(({admin_add:"Vəsait əlavə et",admin_subtract:"Vəsait çıx",admin_set:"Balansı təyin et",order_payment:"Sifariş ödənişi",order_refund:"Geri ödəniş"})[r.operation_type]||r.reason)}<small>${esc(r.id)}</small></td><td>${date(r.created_at)}</td><td>${money(r.balance_before_cents)}</td><td>${Number(r.amount_cents)>0?"+":""}${money(r.amount_cents)}</td><td>${money(r.balance_after_cents)}</td><td>${r.order_number?`DGN-${esc(r.order_number)}`:"—"}</td><td>${esc(r.admin_name||"Sistem")}</td><td>${esc(r.admin_reason||"—")}</td></tr>`).join("")}</tbody></table></div>`;
}
async function walletDialog(id){
  if(!canEditWallet())return;
  const d=await api("admin/customers/"+encodeURIComponent(id));
  const before=Number(d.walletBalanceCents), requestId=crypto.randomUUID();
  const getAmount=dialog=>{
    const raw=dialog.querySelector("[data-wallet-amount]").value.trim();
    if(!/^\d+(?:[.,]\d{1,2})?$/.test(raw))return NaN;
    const parts=raw.replace(",",".").split(".");
    return Number(parts[0])*100+Number((parts[1]||"").padEnd(2,"0"));
  };
  const getValues=dialog=>{
    const action=dialog.querySelector("[data-wallet-action]").value, amountCents=getAmount(dialog);
    const after=action==="add"?before+amountCents:action==="subtract"?before-amountCents:amountCents;
    return {action,amountCents,after,reason:dialog.querySelector("[data-wallet-reason]").value.trim()};
  };
  const valid=v=>Number.isSafeInteger(v.amountCents)&&v.amountCents>=0&&v.after>=0&&v.after<=2147483647&&v.after!==before&&v.reason.length>=3&&v.reason.length<=1000;
  const pending=modal("Balansı redaktə et",`<div class="a-wallet-summary"><strong>${esc(d.name)}</strong><small>ID: ${esc(d.public_id || "—")}</small><span>Cari pul balansı</span><h2>${money(before)}</h2></div><label>Əməliyyat<select data-wallet-action><option value="add">Balansa vəsait əlavə et</option><option value="subtract">Balansdan vəsait çıx</option><option value="set">Balansı müəyyən məbləğə təyin et</option></select></label><label>Məbləğ (AZN)<input type="text" inputmode="decimal" placeholder="0.00" data-wallet-amount maxlength="12"></label><label>Səbəb (yalnız heyət görür)<textarea data-wallet-reason required minlength="3" maxlength="1000" rows="3"></textarea></label><div class="a-wallet-summary"><span>Əməliyyatdan sonrakı balans</span><strong data-wallet-preview>${money(before)}</strong><small data-wallet-validation role="status"></small></div><p class="a-note">Bu, real pul balansına dəyişiklik edir. Bonus balansına təsir etmir və satış gəliri yaratmır.</p>`,[{label:"Ləğv et"},{label:"Təsdiqlə",style:"a-button--primary",run:async dialog=>{
    const v=getValues(dialog);if(!valid(v))throw new Error("Məbləği və səbəbi yoxlayın.");
    const response=await api("admin/customers/"+encodeURIComponent(id)+"/wallet",{method:"POST",body:{action:v.action,amountCents:v.amountCents,expectedBalanceCents:before,reason:v.reason,requestId}});
    toast("Pul balansı yeniləndi: "+money(response.walletBalanceCents));render();
  }}]);
  const dialog=document.querySelector("[data-dialog]");
  const preview=()=>{const v=getValues(dialog);dialog.querySelector("[data-wallet-preview]").textContent=Number.isSafeInteger(v.after)&&v.after>=0?money(v.after):"—";dialog.querySelector("[data-wallet-validation]").textContent=v.after<0?"Balans mənfi ola bilməz.":"";dialog.querySelector('[data-modal-action="1"]').disabled=!valid(v);};
  for(const el of dialog.querySelectorAll("[data-wallet-action],[data-wallet-amount],[data-wallet-reason]")){el.addEventListener("input",preview);el.addEventListener("change",preview);}preview();return pending;
}
async function customerDialog(row) {
  const d = await api("admin/customers/" + row.id);
  return modal(
    "Müştəri məlumatları",
    `<h3>${esc(d.name)}</h3><p>Hesab ID-si: <strong>${esc(d.public_id || "—")}</strong></p><p>${esc(d.email)} · ${esc(d.phone || "")}</p><p>${badge(d.active)} · Pul balansı: <strong>${money(d.walletBalanceCents)}</strong></p><div class="a-heading-actions">${canEditWallet()?`<button type="button" class="a-button" data-customer-wallet="${esc(d.id)}">Balansı redaktə et</button>`:""}<button type="button" class="a-button" data-customer-block data-customer-id="${d.id}">${d.active ? "Hesabı blokla" : "Bloku aç"}</button>${allowed("bonus", "update") ? `<button type="button" class="a-button" data-customer-bonus data-customer-id="${d.id}">Bonus düzəlişi</button>` : ""}</div><h3 style="margin-top:25px">Sifariş tarixçəsi</h3>${simpleList(d.orders, (o) => `<span>${link("DGN-" + o.number, route("orders", o.id))}<small>${labels[o.status]}</small></span><strong>${money(o.total_cents)}</strong>`)}<h3 style="margin-top:25px">Bonus tarixçəsi</h3>${simpleList(d.ledger, (l) => `<span>${esc(l.reason)}<small>${date(l.created_at)}</small></span><b>${l.amount} xal</b>`)}${d.walletLedger?`<h3 style="margin-top:25px">Pul balansı tarixçəsi</h3>${walletHistoryTable(d.walletLedger)}`:""}`,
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
    `<label>Ad və soyad<input data-own-name value="${esc(state.user.name)}"></label><label>Profil şəkli<button type="button" class="a-button" data-own-avatar-select>${icon("upload")}Şəkil seç</button><input hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-own-avatar></label><p data-avatar-status>${avatar ? "Profil şəkli mövcuddur." : "Hələ profil şəkli əlavə edilməyib."}</p>`,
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
          state.meta = visibleMeta(await api("admin/meta?products=omit"));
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
        setSidebar(!layout.classList.contains("is-mobile-open"), true);
      else {
        layout.classList.toggle("is-collapsed");
        setSidebar(false);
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
    case "my-devices":
      myDevices();
      break;
    case "logout":
      if (!(await canLeave())) return;
      await api("auth/admin/logout", { method: "POST" });
      location.assign(adminPath("login"));
      break;
    case "profile": {
      setProfileMenu(profileMenu.hidden);
      break;
    }
    case "retry":
      render();
      break;
    case "new":
      navigate(route(state.module, "new"));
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
    case "stock": {
      const product =
        allowed("products") && allowed("inventory", "create")
          ? await api(
              "admin/products/" + encodeURIComponent(row.product_id),
            ).catch((error) => {
              if (error.status !== 404) throw error;
              return null;
            })
          : null;
      await inventoryDialog(
        row.product_id,
        product?.data || { name: row.name || row.product_id },
        (resource, permission) =>
          (permission !== "create" || !!product) &&
          allowed(resource, permission),
        render,
        row.id,
      );
      break;
    }
    case "edit":
      navigate(route(module.id, id, "edit"));
      break;
    case "detail":
      if (module.id === "demo-orders") {
        const order = await api("admin/demo-orders/" + encodeURIComponent(id));
        modal(
          `DMO-${order.number}`,
          `<p class="a-note">Demo sifariş qəbul edilib. Real ödəniş və məhsul çatdırılması aparılmayıb.</p><div class="a-panel-body"><h3>${esc(order.product_name)}</h3><p>${order.quantity} ədəd · ${money(order.total_cents)}</p><p>Müştəri: ${esc(order.customer_name || "Qonaq")}</p>${order.game_account?.playerId ? `<p>Oyunçu ID: <strong>${esc(order.game_account.playerId)}</strong>${order.game_account.serverId ? " · Server: " + esc(order.game_account.serverId) : ""}</p>` : ""}<p>Şərtlər qəbul edilib: ${date(order.terms_accepted_at)}</p><p>Şərtlərin versiyası: ${esc(order.terms_version)}</p><p>Tarix: ${date(order.created_at)}</p></div>`,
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
    case "customer-delete":
      return modal("Müştəri hesabını sil",
        `<p><strong>${esc(row.name)}</strong> · ${esc(row.email)}</p>
        <p>Hesabın giriş məlumatları silinəcək və bütün sessiyalar bağlanacaq. Əməliyyat tarixçəsi anonim hesabla saxlanacaq. Bu əməliyyatı geri qaytarmaq olmur.</p>
        <label>Təsdiq üçün <strong>${esc(row.public_id)}</strong> hesab ID-sini yazın
          <input data-confirm-customer inputmode="numeric" autocomplete="off"></label>`,
        [{label:"Ləğv et"}, {label:"Hesabı sil",style:"a-button--danger",run:async dialog => {
          const confirmId = dialog.querySelector("[data-confirm-customer]").value.trim();
          if (confirmId !== String(row.public_id)) throw new Error("Hesab ID-si uyğun gəlmir.");
          await api("admin/customers/"+encodeURIComponent(id), {method:"DELETE",body:{confirmId}});
          toast("Müştəri hesabı silindi.");
          render();
        }}]);
    case "wallet-edit":
      await walletDialog(id);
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
        "Qeydi sil",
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
    if (refund)
      return paymentDialog(
        refund.dataset.orderRefund,
        true,
        refund.dataset.paymentMethod,
        refund.dataset.refundAmount,
        refund.dataset.manualFpay === "true",
      );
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
    const wallet = e.target.closest("[data-customer-wallet]");
    if (wallet) return walletDialog(wallet.dataset.customerWallet);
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
    if (!e.target.closest(".a-top-actions")) setProfileMenu(false);
  } catch (e) {
    toast(e.message, true);
  }
});
const palette = commandPalette({
  getModules: navModules,
  navigate,
});
document.querySelector("[data-command-close]").addEventListener("click", () => {
  document.querySelector("[data-command-palette]").close();
});
document.addEventListener("pointerover", (event) => {
  const control = event.target.closest(
    ".a-icon-button[aria-label], .a-row-actions button[aria-label]",
  );
  if (control && !control.title)
    control.title = control.getAttribute("aria-label");
});
document.addEventListener("keydown", (e) => {
  if (
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !document.querySelector("dialog[open]") &&
    !e.target.closest("input,textarea,select,[contenteditable]")
  ) {
    if (e.key === "/") {
      const open = main.querySelector("[data-order-search]");
      const field = main.querySelector('input[type="search"],[data-filter-q]');
      if (open || field) {
        e.preventDefault();
        if (open) open.click();
        else field.focus();
      }
    }
    if (e.key === "[") {
      e.preventDefault();
      sidebarToggle.click();
    }
  }
  if (e.key === "Escape") {
    if (layout.classList.contains("is-mobile-open")) setSidebar(false, true);
    if (!profileMenu.hidden) setProfileMenu(false, true);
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
  restoreFilters(
    location.pathname.slice(adminBase.length).split("/").filter(Boolean)[0],
  );
  setSidebar(false);
  setProfileMenu(false);
  render();
});

async function updateNotifications() {
  if (!allowed("notifications")) return;
  try {
    const result = await api("admin/notifications?limit=1");
    if (state.unread !== result.unread) {
      state.unread = result.unread;
      nav();
    }
  } catch {}
}
try {
  initializeDialog();
  const session = await api("auth/admin/session");
  if (!session.admin) {
    location.replace(adminPath("login"));
  } else {
    protectPanel(session);
    state.user = session.admin;
    restoreFilters(
      location.pathname.slice(adminBase.length).split("/").filter(Boolean)[0],
    );
    state.meta = visibleMeta(await api("admin/meta?products=omit"));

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
    setSidebar(false);
    await render();
    updateNotifications();
    setInterval(() => {
      if (!document.hidden) updateNotifications();
    }, 60000);
  }
} catch (e) {
  main.innerHTML = `<div class="a-error">${esc(e.message)}</div>`;
}
