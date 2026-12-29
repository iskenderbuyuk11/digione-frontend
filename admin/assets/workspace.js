import { api, adminPath, esc, icon } from "./api.js?v=30c70c0169cd";

const pageGuards = new Set();
export function registerPageGuard(guard) {
  pageGuards.add(guard);
  return () => pageGuards.delete(guard);
}
export async function checkPageGuards() {
  for (const guard of pageGuards) if (!(await guard.leave())) return false;
  return true;
}
window.addEventListener("beforeunload", (event) => {
  if ([...pageGuards].some((guard) => guard.dirty())) {
    event.preventDefault();
    event.returnValue = "";
  }
});

export const settingSections = [
  [
    "general",
    "Ümumi",
    "sliders-horizontal",
    "Mağazanın əsas məlumatları",
    ["name", "description", "currency"],
  ],
  [
    "brand",
    "Brend və loqolar",
    "sparkles",
    "Vizual kimlik və loqo faylları",
    [
      "logoLight",
      "logoDark",
      "logo",
      "favicon",
      "brandColor",
      "brandBackground",
    ],
  ],
  [
    "seo",
    "SEO və paylaşım",
    "globe",
    "Axtarış nəticələri və sosial önizləmə",
    ["seoTitle", "seoDescription", "seoImage", "searchConsoleVerification"],
  ],
  [
    "payments",
    "Ödənişlər",
    "wallet-cards",
    "Ödəniş seçimləri və alıcı təlimatları",
    ["manualPayments", "demoCheckoutActive", "paymentInstructions"],
  ],
  [
    "email",
    "E-poçt və SMTP",
    "mail",
    "E-poçt göndərişi və server bağlantısı",
    ["emailEnabled"],
  ],
  [
    "notifications",
    "Bildirişlər",
    "messages-square",
    "Daxili bildirişlərin idarəsi",
    ["notificationsEnabled"],
  ],
  [
    "appearance",
    "Sayt görünüşü",
    "layout-grid",
    "Slider, reklam zolağı və yayımçılar",
    [
      "heroInterval",
      "marqueeSpeed",
      "marqueeTextColor",
      "marqueeBackground",
      "marqueeGradient",
      "marqueeFontSize",
      "marqueeItalic",
      "marqueeBold",
      "marqueeDirection",
      "marqueeActive",
      "streamersActive",
    ],
  ],
  [
    "security",
    "Təhlükəsizlik",
    "shield-check",
    "Qeydiyyat və hesab təhlükəsizliyi",
    ["registrationActive"],
  ],
  [
    "integrations",
    "API və inteqrasiyalar",
    "code-xml",
    "Məxfi açarlar serverdə saxlanılır",
    [],
  ],
];
const groups = [
  ["overview", "Ümumi", ["dashboard", "analytics"]],
  [
    "store",
    "Satış və Kataloq",
    [
      "orders",
      "products",
      "inventory",
      "product-subscriptions",
      "gifts",
      "upsell",
      "categories",
      "subcategories",
    ],
  ],
  ["finance", "Maliyyə və ödənişlər", ["payments"]],
  ["site-tests", "Sayt testləri", ["sandbox-payments", "demo-orders"]],
  [
    "marketing",
    "Mükafatlar və Marketinq",
    ["bonus", "family-bonuses", "rewards", "wheel", "discounts", "coupons", "banners", "marquee"],
  ],
  [
    "customers",
    "İstifadəçilər və Dəstək",
    [
      "customers",
      "families",
      "reviews",
      "support",
      "live-support",
      "notifications",
      "mail",
      "streamers",
    ],
  ],
  [
    "content",
    "Məzmun",
    [
      "news",
      "home",
      "benefits",
      "faq",
      "mood",
      "header",
      "footer",
      "streamer-widgets",
    ],
  ],
  [
    "system",
    "Təhlükəsizlik və Sistem",
    ["security-history", "audit", "staff", "developer-access", "telegram-catalog", "telegram-orders"],
  ],
];
const navTitle = (m) => (m.id === "notifications" ? "Mesajlar" : m.title);
export function navigation(modules, current, unread = 0) {
  const target = document.querySelector("[data-navigation]");
  const scroll = target.querySelector(".a-nav-scroll")?.scrollTop || 0;
  const legalOpen = target.querySelector(".a-legal-nav")?.open;
  let savedGroups = [];
  try {
    savedGroups = JSON.parse(sessionStorage.getItem("dg-admin-groups") || "[]");
  } catch {}
  const collapsed = new Set(Array.isArray(savedGroups) ? savedGroups : []);
  // A deep link should always reveal its current section.
  const activeGroup = groups.find(([, , ids]) => ids.includes(current));
  if (activeGroup) collapsed.delete(activeGroup[0]);
  const item = (m) =>
    `<a class="a-nav-link ${m.id === current ? "is-active" : ""}" href="${adminPath(m.id === "dashboard" ? "" : m.id)}" data-route ${m.id === current ? 'aria-current="page"' : ""} aria-label="${esc(navTitle(m))}" title="${esc(navTitle(m))}">${icon(m.icon)}<span>${esc(navTitle(m))}</span>${m.id === "notifications" ? `<b class="a-nav-count" data-message-count ${unread ? "" : "hidden"}>${unread > 99 ? "99+" : unread}</b>` : ""}</a>`;
  const assigned = new Set(groups.flatMap((g) => g[2]));
  const blocks = groups.map(([id, title, ids]) => {
    const items = ids
      .map((id) => modules.find((m) => m.id === id))
      .filter(Boolean);
    if (id === "system")
      items.push(
        ...modules.filter(
          (m) =>
            !assigned.has(m.id) &&
            !m.id.startsWith("legal-") &&
            !["settings", "inventory"].includes(m.id),
        ),
      );
    if (!items.length) return "";
    return `<section class="a-nav-group ${collapsed.has(id) ? "is-folded" : ""}" data-nav-group="${id}"><button class="a-nav-heading" type="button" data-fold="${id}" aria-expanded="${!collapsed.has(id)}">${esc(title)}${icon("chevron-down")}</button><div class="a-nav-items">${items.map(item).join("")}</div></section>`;
  });
  const legal = modules.filter((m) => m.id.startsWith("legal-"));
  const settings = modules.find((m) => m.id === "settings");
  target.innerHTML =
    '<div class="a-nav-scroll">' +
    blocks.join("") +
    "</div>" +
    `<div class="a-nav-utilities">${legal.length ? `<details class="a-legal-nav" ${current.startsWith("legal-") ? "open" : ""}><summary title="Hüquqi idarəetmə">${icon("file-check")}<span>Hüquqi idarəetmə</span>${icon("chevron-down")}</summary><div>${legal.map(item).join("")}</div></details>` : ""}${settings ? item(settings) : ""}</div>`;
  target.onclick = (e) => {
    const b = e.target.closest("[data-fold]");
    if (!b) return;
    const section = b.closest("[data-nav-group]");
    section.classList.toggle("is-folded");
    b.setAttribute(
      "aria-expanded",
      String(!section.classList.contains("is-folded")),
    );
    section.classList.contains("is-folded")
      ? collapsed.add(b.dataset.fold)
      : collapsed.delete(b.dataset.fold);
    try {
      sessionStorage.setItem("dg-admin-groups", JSON.stringify([...collapsed]));
    } catch {}
  };
  const inbox = document.querySelector("[data-header-inbox]");
  if (inbox) {
    inbox.hidden = !modules.some(m => m.id === "notifications");
    inbox.querySelector("i").hidden = !unread;
    inbox.setAttribute("aria-label", unread ? `Bildirişlər · ${unread} oxunmamış` : "Bildirişlər");
  }
  const dock = document.querySelector("[data-mobile-dock]");
  if (dock) {
    const shortcuts = ["dashboard","orders","products"].map(id => modules.find(m => m.id === id)).filter(Boolean);
    dock.innerHTML = shortcuts.map(m => `<a data-route href="${adminPath(m.id === "dashboard" ? "" : m.id)}" ${current === m.id ? 'aria-current="page"' : ""}>${icon(m.icon)}<span>${esc(m.id === "dashboard" ? "İcmal" : navTitle(m))}</span></a>`).join("") +
      `<button type="button" data-command="search">${icon("search")}Axtar</button>`;
  }
  const currentModule = modules.find((m) => m.id === current);
  document.querySelector("[data-current-page]").textContent =
    currentModule?.title || "İdarəetmə";
  if (legalOpen && target.querySelector(".a-legal-nav"))
    target.querySelector(".a-legal-nav").open = true;
  target.querySelector(".a-nav-scroll").scrollTop = scroll;
}

export function commandPalette({ getModules, navigate }) {
  const dialog = document.querySelector("[data-command-palette]"),
    input = dialog.querySelector("input"),
    results = dialog.querySelector("[data-command-results]");
  let timer,
    controller,
    sequence = 0,
    index = 0;
  const normalize = (s) => String(s).toLocaleLowerCase("az-AZ");
  const url = (r) =>
    r.url ||
    adminPath(r.collection) +
      (r.collection === "orders"
        ? "/" + r.id
        : r.collection === "customers"
          ? "?q=" + encodeURIComponent(r.email || r.title)
          : "/" + r.id + "/edit");
  const render = (items, q) => {
    const grouped = new Map();
    items.forEach((r) => {
      if (!grouped.has(r.group)) grouped.set(r.group, []);
      grouped.get(r.group).push(r);
    });
    results.innerHTML = items.length
      ? [...grouped]
          .map(
            ([title, rows]) =>
              `<section><p class="a-command-group">${esc(title)}</p>${rows.map((r) => `<a class="a-command-result" role="option" aria-selected="false" href="${esc(url(r))}" data-command-url="${esc(url(r))}"><span class="a-command-icon">${icon(r.icon || "file-text")}</span><span><strong>${esc(r.title)}</strong><small>${esc(r.description || r.group)}</small></span>${icon("arrow-up-right")}</a>`).join("")}</section>`,
          )
          .join("")
      : `<div class="a-empty">${icon("search")}<strong>Nəticə tapılmadı</strong><span>“${esc(q)}” üçün başqa söz sınayın.</span></div>`;
    index = 0;
    highlight();
  };
  const highlight = () => {
    const links = [...results.querySelectorAll("[data-command-url]")];
    links.forEach((a, i) => {
      a.classList.toggle("is-selected", i === index);
      a.setAttribute("aria-selected", String(i === index));
      a.id = "a-command-option-" + i;
    });
    if (links[index]) {
      input.setAttribute("aria-activedescendant", links[index].id);
      links[index].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  };
  const search = async () => {
    const token = ++sequence,
      q = input.value.trim();
    controller?.abort();
    const priority = [
      "dashboard",
      "products",
      "orders",
      "customers",
      "analytics",
      ...groups.flatMap((g) => g[2]),
      "settings",
    ];
    const rank = (id) => (priority.includes(id) ? priority.indexOf(id) : 999);
    const modules = [...getModules()].sort((a, b) => rank(a.id) - rank(b.id)),
      local = modules
        .filter((m) =>
          normalize(m.title + " " + navTitle(m)).includes(normalize(q)),
        )
        .map((m) => ({
          title: navTitle(m),
          group: "Bölmələr",
          icon: m.icon,
          url: adminPath(m.id === "dashboard" ? "" : m.id),
        }));
    if (modules.some((m) => m.id === "settings") && q)
      settingSections.forEach(([id, title, ico, description, keys]) => {
        const fieldLabels = (
          modules.find((m) => m.id === "settings")?.fields || []
        )
          .filter((f) => keys.includes(f.key))
          .map((f) => f.label)
          .join(" ");
        if (
          normalize(title + " " + description + " " + fieldLabels).includes(
            normalize(q),
          )
        )
          local.push({
            title,
            group: "Tənzimləmələr",
            icon: ico,
            description,
            url: adminPath("settings") + "?tab=" + id,
          });
      });
    if (q.length < 2) {
      render(local, q);
      return;
    }
    results.innerHTML =
      '<div class="a-command-loading" role="status"><span class="a-spinner"></span>Axtarılır…</div>';
    controller = new AbortController();
    try {
      const data = await api("admin/search?q=" + encodeURIComponent(q), {
        signal: controller.signal,
      });
      if (token !== sequence) return;
      render(
        [
          ...local,
          ...data.items.map((r) => ({
            ...r,
            group:
              getModules().find((m) => m.id === r.collection)?.title ||
              r.collection,
            icon: getModules().find((m) => m.id === r.collection)?.icon,
          })),
        ],
        q,
      );
    } catch (e) {
      if (e.name === "AbortError" || token !== sequence) return;
      render(local, q);
      results.insertAdjacentHTML(
        "afterbegin",
        `<p class="a-form-error" role="alert">Server axtarışı alınmadı: ${esc(e.message)}</p>`,
      );
    }
  };
  const open = () => {
    if (dialog.open) return;
    dialog.showModal();
    input.value = "";
    search();
    input.focus();
  };
  input.addEventListener("input", () => {
    clearTimeout(timer);
    controller?.abort();
    sequence++;
    results.innerHTML =
      '<div class="a-command-loading" role="status"><span class="a-spinner"></span>Axtarılır…</div>';
    input.removeAttribute("aria-activedescendant");
    timer = setTimeout(search, 260);
  });
  dialog.addEventListener("close", () => {
    clearTimeout(timer);
    controller?.abort();
    sequence++;
    document.querySelector('[data-command="search"]').focus();
  });
  dialog.addEventListener("click", (e) => {
    const a = e.target.closest("[data-command-url]");
    if (a) {
      e.preventDefault();
      dialog.close();
      navigate(a.dataset.commandUrl);
    }
    if (e.target === dialog) dialog.close();
  });
  input.addEventListener("keydown", (e) => {
    const links = results.querySelectorAll("[data-command-url]");
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      index =
        (index + (e.key === "ArrowDown" ? 1 : -1) + links.length) %
        Math.max(links.length, 1);
      highlight();
    }
    if (e.key === "Enter" && links[index]) {
      e.preventDefault();
      links[index].click();
    }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      dialog.open ? dialog.close() : open();
    }
  });
  return { open };
}

let rowMenuId = 0;
export function enhanceRowActions(root) {
  root
    .querySelectorAll(".a-row-actions:not([data-menu-ready])")
    .forEach((cell) => {
      const actions = [...cell.querySelectorAll("button")];
      // Keep the primary command in the row. The overflow contains secondary commands.
      actions.shift();
      if (!actions.length) return;
      cell.dataset.menuReady = "true";
      const menu = document.createElement("div");
      menu.className = "a-row-menu";
      menu.id = "a-row-menu-" + ++rowMenuId;
      menu.setAttribute("popover", "auto");
      actions.forEach((button) => {
        const label =
          button.getAttribute("aria-label") ||
          button.title ||
          button.textContent.trim();
        button.classList.remove("a-icon-button");
        button.classList.add("a-row-menu-item");
        if (!button.textContent.trim())
          button.insertAdjacentHTML("beforeend", `<span>${esc(label)}</span>`);
        menu.append(button);
      });
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "a-icon-button";
      toggle.setAttribute("aria-label", "Əməliyyatlar");
      toggle.title = "Digər əməliyyatlar";
      toggle.setAttribute("popovertarget", menu.id);
      toggle.innerHTML = icon("ellipsis");
      let point;
      toggle.addEventListener("click", () => {
        point = null;
      });
      const position = () => {
        const r = toggle.getBoundingClientRect();
        const { width, height } = menu.getBoundingClientRect();
        const { clientWidth, clientHeight } = document.documentElement;
        const defaultTop =
          r.bottom + height + 16 <= clientHeight
            ? r.bottom + 5
            : r.top - height - 5;
        menu.style.top =
          Math.max(
            8,
            Math.min(point?.y ?? defaultTop, clientHeight - height - 8),
          ) + "px";
        menu.style.left =
          Math.max(
            8,
            Math.min(point?.x ?? r.right - width, clientWidth - width - 8),
          ) + "px";
      };
      menu.addEventListener("toggle", (event) => {
        if (event.newState === "open") position();
      });
      menu.addEventListener("click", (e) => {
        if (e.target.closest("button")) menu.hidePopover();
      });
      cell.closest("tr")?.addEventListener("contextmenu", (e) => {
        if (
          e.pointerType === "touch" ||
          !matchMedia("(any-hover: hover) and (any-pointer: fine)").matches ||
          e.target.closest(
            ".a-row-menu, input:not([type=checkbox]), textarea, select, [contenteditable=true]",
          )
        )
          return;
        e.preventDefault();
        point = { x: e.clientX, y: e.clientY };
        if (!menu.matches(":popover-open"))
          menu.showPopover({ source: toggle });
        position();
        menu
          .querySelector("button:not(:disabled)")
          ?.focus({ preventScroll: true });
      });
      cell.append(toggle, menu);
    });
}
