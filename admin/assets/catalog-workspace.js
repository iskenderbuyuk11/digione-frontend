import { api, esc, adminPath, icon, money } from "./api.js?v=30c70c0169cd";
import {
  toast,
  modal,
  confirm,
  asset,
  productImage,
  empty,
  categoryLabel,
} from "./ui.js?v=bfeb11417de5";
import { enhanceRowActions } from "./workspace.js?v=a49eac1c27cf";

const endpoint = "admin/catalog-workspace/";
const iconNames = [
  ["","Standart"],["gamepad-2","Oyun"],["gift","Hədiyyə"],["wallet-cards","Balans"],
  ["music-2","Musiqi"],["headphones","Audio"],["clapperboard","Film"],
  ["code-xml","Proqram"],["crosshair","Atıcı oyun"],["shopping-bag","Mağaza"],
  ["star","Seçilmiş"],["globe","İnternet"],["blocks","Digər"]
];
const azn = (v) => money(Math.round(Number(v) * 100));
const btn = (action, label, symbol, compact = false, style = "") =>
  `<button type="button" class="${compact ? "a-icon-button" : "a-button"} ${style}" data-catalog-action="${action}" title="${esc(label)}" aria-label="${esc(label)}">${symbol ? icon(symbol) : ""}${compact ? "" : esc(label)}</button>`;
const options = (items, value) =>
  items
    .map(
      ([id, label]) =>
        `<option value="${esc(id)}" ${value === id ? "selected" : ""}>${esc(label)}</option>`,
    )
    .join("");
const drop = (name, label, items, value) =>
  `<select name="${name}" aria-label="${esc(label)}">${options(items, value)}</select>`;
const priceInput = (name, placeholder, value) =>
  `<input type="number" min="0" step=".01" name="${name}" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(value)}">`;
const catchToast = (error) => toast(error.message, true);
const sort = [
  ["position", "Vitrin sırası"],
  ["newest", "Ən yeni"],
  ["oldest", "Ən köhnə"],
  ["name", "Ad üzrə"],
  ["updated", "Son dəyişiklik"],
];
const bulkTitles = {
  category: "Kateqoriyanı dəyiş",
  price: "Qiyməti dəyiş",
  discount: "Endirim tətbiq et",
  stock: "Stoku yenilə",
  publish: "Aktiv et",
  hide: "Deaktiv et",
  delete: "Sil",
};
const cancel = { label: "İmtina" };
function loadConfig(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}

export async function catalogPage(main, headingHtml, module, ctx) {
  const section = module.id,
    products = section === "products",
    roots = section === "categories";
  const canUpdate = ctx.allowed(section, "update"),
    canDelete = ctx.allowed(section, "delete"),
    canCreate = ctx.allowed(section, "create");
  const key = "digione.catalog." + ctx.user.id + "." + section;
  const defaults = {
    q: "",
    status: "",
    sort: "position",
    ...(roots ? {} : { categoryId: "" }),
    ...(products ? { stock: "", minPrice: "", maxPrice: "" } : {}),
  };
  const saved = loadConfig(key),
    params = new URLSearchParams(location.search);
  let view = saved.view === "grid" ? "grid" : "list",
    page = saved.page || 1,
    limit = saved.limit || 24;
  let filters = { ...defaults, ...saved.filters };
  if (ctx.query || params.has("categoryId") || params.has("q")) {
    filters = {
      ...defaults,
      q: ctx.query || params.get("q") || "",
      categoryId: params.get("categoryId") || "",
    };
    page = 1;
  }
  const categories = () =>
    ctx.meta.categories
      .filter((c) => products || !c.parentId)
      .map((c) => [c.id, categoryLabel(c, ctx.meta.categories)]);
  const categoryName = (id) =>
    ctx.meta.categories.find((c) => c.id === id)?.name || "—";
  const save = () => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ filters, view, page, limit }),
      );
    } catch {}
  };
  const selected = new Set();
  let items = [],
    total = 0,
    timer,
    request = 0,
    dragged,
    busy = false;
  const current = () => ctx.current() && root.isConnected;
  const route = (id) =>
    adminPath(section + "/" + encodeURIComponent(id) + "/edit");
  const getItem = (el) =>
    items.find(
      (r) => r.id === el.closest("[data-catalog-id]")?.dataset.catalogId,
    );
  const activeRows = () => items.filter((row) => selected.has(row.id));
  const sortable = () =>
    canUpdate && filters.sort === "position" && items.length > 1;
  main.innerHTML = headingHtml + '<section class="cw"></section>';
  const root = main.querySelector(".cw"),
    heading = main.querySelector(".a-heading-actions");
  ctx.exportButton(
    heading,
    section,
    () => ({ ...filters }),
    () => [...selected],
  );
  if (canCreate)
    heading.insertAdjacentHTML(
      "beforeend",
      `<a class="a-button a-button--primary" data-route href="${adminPath(section + "/new")}">${icon("plus")}${products ? "Yeni məhsul" : roots ? "Yeni kateqoriya" : "Yeni alt kateqoriya"}</a>`,
    );
  root.innerHTML = `<form class="cw-filters" role="search"></form>
    <div class="cw-bar"><div class="cw-line"><label class="cw-select"><input type="checkbox" data-catalog-all aria-label="Səhifədəki bütün qeydləri seç"><span data-count aria-live="polite"></span></label></div>
      <div class="cw-line"><span data-sort></span><div class="cw-switch">${btn("list", "Siyahı", "menu", true)}${btn("grid", "Kartlar", "grid-2x2", true)}</div></div></div>
    <div class="cw-bulk" hidden><b></b>
      ${canUpdate ? btn("publish", "Aktiv et", "check") + btn("hide", "Deaktiv et", "eye-off") : ""}
      ${canUpdate && products ? btn("category", "Kateqoriya", "layers-2") + btn("price", "Qiymət", "wallet-cards") + btn("discount", "Endirim", "badge-percent") + btn("stock", "Stok", "package-check") : ""}
      <span data-catalog-export></span>${canDelete ? btn("delete", "Sil", "trash-2") : ""}${btn("clear", "Seçimi sil", "x", true)}
    </div>
    <div class="cw-content" aria-live="polite"></div><footer class="cw-bar"></footer>`;
  const form = root.querySelector("form"),
    content = root.querySelector(".cw-content"),
    all = root.querySelector("[data-catalog-all]"),
    bulkBar = root.querySelector(".cw-bulk");
  ctx.exportButton(
    bulkBar.querySelector("[data-catalog-export]"),
    section,
    () => ({ ...filters }),
    () => [...selected],
  );
  function controls() {
    form.innerHTML = `<label class="cw-search">${icon("search")}<input type="search" autocomplete="off" aria-label="Axtar" name="q" maxlength="200" value="${esc(filters.q)}" placeholder="${products ? "Ad, ID və ya SKU" : "Ad və ya ID"}"></label>
      ${roots ? "" : drop("categoryId", "Kateqoriya", [["", "Bütün kateqoriyalar"], ...categories()], filters.categoryId)}
      ${
        products
          ? drop(
              "stock",
              "Stok",
              [
                ["", "Bütün stoklar"],
                ["ready", "Kifayət qədər"],
                ["low", "Az qalıb"],
                ["zero", "Bitib"],
              ],
              filters.stock,
            )
          : ""
      }
      ${drop(
        "status",
        "Status",
        [
          ["", "Bütün statuslar"],
          ["true", "Aktiv"],
          ["false", "Deaktiv"],
        ],
        filters.status,
      )}
      ${products ? `<span class="cw-range">${priceInput("minPrice", "Min ₼", filters.minPrice)}–${priceInput("maxPrice", "Maks ₼", filters.maxPrice)}</span>` : ""}
      ${btn("reset", "Filtrləri sıfırla", "x", true)}`;
    root.querySelector("[data-sort]").innerHTML = drop(
      "sort",
      "Sırala",
      products
        ? [
            ...sort,
            ["priceAsc", "Ucuzdan bahaya"],
            ["priceDesc", "Bahadan ucuza"],
          ]
        : sort,
      filters.sort,
    );
  }
  function rowMarkup(row, index) {
    const d = row.data,
      id = esc(row.id),
      image = products ? d.image : d.logo || d.image,
      active = d.active !== false;
    const thumb = image
      ? `<img src="${esc(products ? productImage(image) : asset(image))}" alt="" loading="lazy" decoding="async" draggable="false">`
      : "";
    const menu =
      btn("edit", canUpdate ? "Tam redaktə" : "Ətraflı bax", "eye", true) +
      (canUpdate
        ? btn("quick", "Sürətli redaktə", "zap", true) +
          btn(
            active ? "hide" : "publish",
            active ? "Deaktiv et" : "Aktiv et",
            active ? "eye-off" : "check",
            true,
          )
        : "") +
      (roots && ctx.allowed("subcategories")
        ? btn("children", "Alt kateqoriyalar", "layers-2", true)
        : "") +
      (products && d.delivery === "automatic" && ctx.allowed("inventory")
        ? btn("inventory", "Stok kodları", "package-check", true)
        : "") +
      (sortable() && index > 0
        ? btn("up", "Yuxarı daşı", "arrow-up", true)
        : "") +
      (sortable() && index < items.length - 1
        ? btn("down", "Aşağı daşı", "arrow-down", true)
        : "") +
      (canCreate ? btn("copy", "Surətini yarat", "copy", true) : "") +
      (canDelete ? btn("delete", "Sil", "trash-2", true) : "");
    const detail = products
      ? categoryName(d.categoryId)
      : roots
        ? `${row.children || 0} alt kateqoriya`
        : categoryName(d.parentId);
    const stock = row.stock,
      level =
        stock <= 0
          ? "zero"
          : stock <= Number(d.lowStockThreshold ?? 5)
            ? "low"
            : "ready";
    return `<tr data-catalog-id="${id}">
      <td class="cw-pick"><div class="cw-line">${sortable() ? '<span class="cw-grip" draggable="true" title="Sıralamaq üçün sürüşdürün" aria-hidden="true">⠿</span>' : ""}<input type="checkbox" data-catalog-pick aria-label="${esc(d.name)} seç"></div></td>
      <td class="cw-info"><a href="${esc(route(row.id))}" data-route draggable="false"><span class="cw-image">${icon(d.adminIcon || module.icon)}${thumb}</span><span>${!products && image && d.adminIcon ? icon(d.adminIcon) : ""}${esc(d.name)}<small>${esc(detail)}${d.variants?.length ? ` · ${d.variants.length} variant` : ""}</small></span></a></td>
      ${
        products
          ? `<td class="cw-price"><strong>${azn(d.price)}</strong>${d.oldPrice > d.price ? `<s>${azn(d.oldPrice)}</s>` : ""}</td>
        <td class="cw-stock"><span data-level="${level}">${level === "zero" ? "Bitib" : level === "low" ? stock + " qalıb" : stock + " ədəd"}</span><small>${d.delivery === "automatic" ? "Avtomatik" : "Manual"}</small></td>
        <td class="cw-sales">${row.sales || 0}<small> satış</small></td>`
          : `<td class="cw-price">${ctx.allowed("products") ? `<a data-route href="${adminPath("products")}?categoryId=${encodeURIComponent(row.id)}">${row.products || 0} məhsul ${icon("arrow-up-right")}</a>` : `${row.products || 0} məhsul`}</td>
         <td class="cw-stock">${roots ? (d.showSection ? `${d.count || 6} məhsul` : "—") : esc(d.slug || "—")}</td>`
      }
      <td class="cw-status"><span data-live="${active}">${active ? "Aktiv" : "Deaktiv"}</span></td>
      <td class="cw-actions"><div class="cw-line">${canUpdate ? btn("quick", "Sürətli redaktə", "zap", true) : ""}<div class="a-row-actions">${menu}</div></div></td>
    </tr>`;
  }
  function sync() {
    bulkBar.hidden = !selected.size;
    bulkBar.querySelector("b").textContent = selected.size + " seçildi";
    all.checked = selected.size > 0 && selected.size === items.length;
    all.indeterminate = selected.size > 0 && !all.checked;
    all.disabled = !items.length;
    for (const tr of content.querySelectorAll("tr[data-catalog-id]")) {
      const checked = selected.has(tr.dataset.catalogId);
      tr.classList.toggle("cw-selected", checked);
      tr.querySelector("input").checked = checked;
    }
  }
  function draw() {
    const pages = Math.max(1, Math.ceil(total / limit));
    for (const mode of ["list", "grid"])
      root
        .querySelector(`[data-catalog-action="${mode}"]`)
        .setAttribute("aria-pressed", view === mode);
    root.querySelector("[data-count]").textContent = total
      ? `${(page - 1) * limit + 1}–${(page - 1) * limit + items.length} / ${total}`
      : "0 nəticə";
    content.innerHTML = items.length
      ? `<table class="cw-table cw-${view}"><thead><tr><th></th><th>${products ? "Məhsul" : "Kateqoriya"}</th>${products ? "<th>Qiymət</th><th>Stok</th><th>Satış</th>" : `<th>Məhsullar</th><th>${roots ? "Ana səhifə" : "URL adı"}</th>`}<th>Status</th><th>Əməliyyat</th></tr></thead>
      <tbody>${items.map(rowMarkup).join("")}</tbody></table>`
      : empty(
          "Qeyd tapılmadı",
          "Filtrləri sıfırlayın və ya başqa adla axtarın.",
        );
    enhanceRowActions(content);
    root.querySelector("footer").innerHTML = `<div class="cw-line">${drop(
      "limit",
      "Səhifə ölçüsü",
      [24, 48, 100].map((n) => [String(n), n + " qeyd"]),
      String(limit),
    )}${sortable() ? "<small>Sıralamaq üçün ⠿ işarəsini sürüşdürün.</small>" : ""}</div><div class="cw-line">${btn("prev", "Əvvəlki səhifə", "chevron-left", true)}${page} / ${pages}${btn("next", "Növbəti səhifə", "chevron-right", true)}</div>`;
    root.querySelector('[data-catalog-action="prev"]').disabled = page <= 1;
    root.querySelector('[data-catalog-action="next"]').disabled = page >= pages;
    sync();
  }
  content.addEventListener(
    "error",
    (e) => {
      if (e.target.matches("img")) e.target.remove();
    },
    true,
  );
  async function refresh() {
    if (!current()) return;
    clearTimeout(timer);
    const version = ++request;
    selected.clear();
    items = [];
    sync();
    save();
    content.innerHTML = '<div class="cw-loading" aria-label="Yüklənir"></div>';
    root.querySelector("footer").replaceChildren();
    try {
      const result = await api(
        endpoint +
          section +
          "?" +
          new URLSearchParams({ ...filters, page, limit }),
      );
      if (version !== request || !current()) return;
      if (!result.items.length && page > 1) {
        page = 1;
        return refresh();
      }
      items = result.items;
      total = result.total;
      draw();
    } catch (err) {
      if (current() && version === request)
        content.innerHTML =
          empty("Siyahı açılmadı", err.message) +
          btn("retry", "Təkrar yoxla", "arrow-right");
    }
  }
  function filter() {
    if (!form.reportValidity()) return;
    filters = {
      ...Object.fromEntries(new FormData(form)),
      sort: root.querySelector('[name="sort"]').value,
    };
    page = 1;
    refresh();
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    filter();
  };
  form.oninput = (e) => {
    if (e.target.matches("input")) {
      clearTimeout(timer);
      timer = setTimeout(filter, 320);
    }
  };
  root.onchange = (e) => {
    const el = e.target;
    if (el === all) {
      selected.clear();
      if (all.checked) items.forEach((r) => selected.add(r.id));
      sync();
    } else if (el.hasAttribute("data-catalog-pick")) {
      const { id } = getItem(el);
      el.checked ? selected.add(id) : selected.delete(id);
      sync();
    } else if (el.name === "limit") {
      limit = Number(el.value);
      page = 1;
      refresh();
    } else if (el.matches("select")) filter();
  };

  async function updated() {
    toast("Dəyişikliklər yadda saxlanıldı.");
    if (!products && current()) {
      ctx.meta.categories = (await api("admin/meta?products=omit")).categories;
      controls();
    }
    return refresh();
  }
  function quick(row) {
    const d = row.data,
      plain = products && !d.variants?.length;
    const body = `<form class="cw-edit">
      <label>Ad<input name="name" value="${esc(d.name)}" maxlength="2048" required></label>
      ${products ? "" : `<label>Kateqoriya ikonu${drop("adminIcon","Kateqoriya ikonu",iconNames,d.adminIcon || "")}</label>`}
      ${roots ? "" : `<label>Kateqoriya${drop(products ? "categoryId" : "parentId", "Kateqoriya", categories(), products ? d.categoryId : d.parentId)}</label>`}
      ${
        plain
          ? `<label>Satış qiyməti (₼)${priceInput("oldPrice", "Satış qiyməti", d.oldPrice ?? d.price)}</label>
          <label>Cari qiymət (₼)${priceInput("price", "Cari qiymət", d.price)}</label>
          ${d.delivery === "automatic" ? "" : `<label>Stok<input name="stock" type="number" step="1" min="0" value="${esc(d.stock ?? 0)}" required></label>`}`
          : ""
      }
      ${products && !plain ? "<small>Variant qiymətləri və stok üçün tam redaktəni və ya toplu əməliyyatları seçin.</small>" : ""}
      <label>Vəziyyət${drop(
        "active",
        "Vəziyyət",
        [
          ["true", "Aktiv"],
          ["false", "Deaktiv"],
        ],
        String(d.active !== false),
      )}</label>
      <a data-route href="${esc(route(row.id))}">Tam redaktəyə keç ${icon("arrow-right")}</a>
      <div role="alert"></div></form>`;
    const promise = modal("Sürətli redaktə", body, [
      cancel,
      {
        label: "Yadda saxla",
        style: "a-button--primary",
        run: async (dialog) => {
          const edit = dialog.querySelector("form");
          if (!edit.reportValidity()) return false;
          const data = Object.fromEntries(new FormData(edit));
          data.active = data.active === "true";
          data.name = data.name.trim();
          try {
            await api(`admin/${section}/${encodeURIComponent(row.id)}`, {
              method: "PUT",
              body: { data, version: row.version },
            });
            await updated();
          } catch (error) {
            edit.querySelector("[role=alert]").textContent = error.message;
            return false;
          }
        },
      },
    ]);
    const edit = document.querySelector("[data-dialog] .cw-edit");
    edit.onsubmit = (e) => {
      e.preventDefault();
      edit.closest("dialog").querySelector('[data-modal-action="1"]').click();
    };
    return promise;
  }
  function preview(type, rows) {
    const price = type === "price",
      discount = type === "discount",
      category = type === "category";
    const modes = [
      ["percent", "Faiz (%)"],
      ["amount", "Məbləğ (₼)"],
      ...(price ? [["set", "Yeni qiymət (₼)"]] : []),
    ];
    const body = `<form class="cw-edit">
      ${
        category
          ? `<label>Yeni kateqoriya${drop("categoryId", "Kateqoriya", categories(), "")}</label>`
          : `${type === "stock" ? "" : drop("mode", "Dəyişiklik növü", modes, "percent")}<label>${price ? "Dəyişiklik" : discount ? "Endirim" : "Yeni stok"}<input type="number" name="value" required step="${type === "stock" ? 1 : ".01"}" ${price ? "" : 'min="0"'}></label>
        <small>${price ? "Faiz və məbləğ cari qiymətə əlavə edilir. Azaltmaq üçün mənfi rəqəm yazın." : discount ? "Endirim ilkin satış qiymətindən hesablanır." : "Manual məhsulların hər variantı üçün eyni stok təyin edilir."}${price || discount ? " Bütün variantlar da yenilənir." : ""}</small>`
      }
      <div role="alert"></div><div class="cw-comparison" aria-live="polite"></div></form>`;
    let pending,
      revision = 0;
    const promise = modal(
      bulkTitles[type] + " · " + rows.length + " məhsul",
      body,
      [
        cancel,
        {
          label: "Önizləmə",
          run: async (dialog) => {
            if (!edit.reportValidity()) return false;
            invalidate();
            const change = { type, ...Object.fromEntries(new FormData(edit)) };
            if (!category) change.value = Number(change.value);
            const payload = {
              items: rows.map(({ id, version }) => ({ id, version })),
              change,
            };
            const previewRevision = revision;
            try {
              const result = await api(endpoint + "products/preview", {
                method: "POST",
                body: payload,
              });
              if (
                !edit.isConnected ||
                revision !== previewRevision ||
                !edit.reportValidity()
              )
                return false;
              const format = (value) =>
                esc(
                  category
                    ? categoryName(value)
                    : type === "stock"
                      ? value
                      : azn(value),
                );
              comparison.innerHTML = `<table><thead><tr><th>Məhsul</th><th>Əvvəl</th><th>Sonra</th></tr></thead><tbody>${result.preview.map((v) => `<tr><td>${esc(v.name)}</td><td>${format(v.from)}</td><td><b>${format(v.to)}</b></td></tr>`).join("")}</tbody></table>`;
              pending = payload;
              apply.disabled = false;
            } catch (error) {
              edit.querySelector("[role=alert]").textContent = error.message;
            }
            return false;
          },
        },
        {
          label: "Təsdiqlə",
          style: "a-button--primary",
          run: async () => {
            if (!pending) return false;
            try {
              await api(endpoint + "products/apply", {
                method: "POST",
                body: pending,
              });
              await updated();
            } catch (error) {
              edit.querySelector("[role=alert]").textContent = error.message;
              return false;
            }
          },
        },
      ],
    );
    const edit = document.querySelector("[data-dialog] .cw-edit"),
      comparison = edit.querySelector(".cw-comparison");
    const apply = edit
      .closest("dialog")
      .querySelector('[data-modal-action="2"]');
    function invalidate() {
      revision++;
      pending = null;
      apply.disabled = true;
      comparison.replaceChildren();
      edit.querySelector("[role=alert]").textContent = "";
    }
    invalidate();
    edit.oninput = invalidate;
    edit.onsubmit = (e) => {
      e.preventDefault();
      edit.closest("dialog").querySelector('[data-modal-action="1"]').click();
    };
    return promise;
  }
  function bulk(action, rows) {
    if (!rows.length) return;
    if (action === "delete" && !products) {
      const blocked = rows.filter((r) => r.products || r.children);
      if (blocked.length)
        return modal(
          "Kateqoriyanı silmək olmur",
          `<p>Əvvəlcə aşağıdakı məhsulları və alt kateqoriyaları köçürün.</p>${blocked.map((r) => `<p><b>${esc(r.data.name)}</b> · ${r.products || 0} məhsul · ${r.children || 0} alt kateqoriya</p>`).join("")}`,
          [{ label: "Bağla" }],
        );
    }
    if (["price", "stock", "category", "discount"].includes(action))
      return preview(action, rows);
    const detail =
      action === "delete" ? " Tarixi sifariş məlumatları saxlanılacaq." : "";
    const name = rows.length === 1 ? rows[0].data.name : rows.length + " qeyd";
    return confirm(
      bulkTitles[action],
      name + " üçün əməliyyatı təsdiqləyirsiniz?" + detail,
      async () => {
        await api(`admin/${section}/bulk`, {
          method: "POST",
          body: { action, ids: rows.map((r) => r.id) },
        });
        await updated();
      },
    );
  }
  async function move(row, target) {
    if (!sortable() || busy) return;
    const from = items.indexOf(row);
    if (from < 0 || target < 0 || target >= items.length || target === from)
      return;
    busy = true;
    try {
      const versions = Object.fromEntries(items.map((r) => [r.id, r.version]));
      const ids = items.map((r) => r.id);
      ids.splice(target, 0, ids.splice(from, 1)[0]);
      await api(`admin/${section}/reorder`, {
        method: "POST",
        body: { ids, versions },
      });
      toast("Sıralama yeniləndi.");
      await refresh();
    } finally {
      busy = false;
    }
  }
  root.ondragstart = (e) => {
    if (!e.target.closest(".cw-grip")) {
      e.preventDefault();
      return;
    }
    dragged = getItem(e.target);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragged.id);
  };
  root.ondragover = (e) => {
    if (!dragged) return;
    e.preventDefault();
    root.querySelector(".cw-target")?.classList.remove("cw-target");
    e.target.closest("tr[data-catalog-id]")?.classList.add("cw-target");
  };
  root.ondragend = () => {
    dragged = null;
    root.querySelector(".cw-target")?.classList.remove("cw-target");
  };
  root.ondrop = (e) => {
    if (!dragged) return;
    e.preventDefault();
    move(dragged, items.indexOf(getItem(e.target))).catch(catchToast);
    root.ondragend();
  };
  root.onclick = async (e) => {
    const button = e.target.closest("[data-catalog-action]");
    if (!button) return;
    const action = button.dataset.catalogAction,
      row = getItem(button);
    try {
      if (Object.hasOwn(bulkTitles, action)) {
        await bulk(action, row ? [row] : activeRows());
        return;
      }
      switch (action) {
        case "reset":
          filters = { ...defaults };
          page = 1;
          controls();
          return refresh();
        case "clear":
          selected.clear();
          return sync();
        case "retry":
          return refresh();
        case "list":
        case "grid":
          view = action;
          save();
          if (items.length || !content.querySelector(".cw-loading")) draw();
          return;
        case "prev":
        case "next":
          page += action === "prev" ? -1 : 1;
          root.scrollIntoView({ block: "start" });
          return refresh();
        case "children":
          return ctx.navigate(
            adminPath("subcategories") +
              "?categoryId=" +
              encodeURIComponent(row.id),
          );
        case "edit":
          return ctx.navigate(route(row.id));
        case "quick":
          return await quick(row);
        case "up":
        case "down":
          return await move(
            row,
            items.indexOf(row) + (action === "up" ? -1 : 1),
          );
        case "inventory":
          return await ctx.inventory(row.id, row.data);
        case "copy": {
          button.disabled = true;
          const copy = await api(
            `admin/${section}/${encodeURIComponent(row.id)}/duplicate`,
            { method: "POST" },
          );
          toast("Deaktiv surət yaradıldı.");
          if (current()) await ctx.navigate(route(copy.id));
        }
      }
    } catch (err) {
      catchToast(err);
    } finally {
      button.disabled = false;
    }
  };
  controls();
  await refresh();
}
