import {
  api,
  adminPath,
  esc,
  icon,
  money,
  date,
  labels,
} from "./api.js?v=30c70c0169cd";
import { productImage, empty, toast, confirm } from "./ui.js?v=bfeb11417de5";

const methods = {
  manual: "Bank köçürməsi",
  wallet: "DIGIONE balansı",
  online: "Onlayn",
  card: "Kart",
};
const statuses = [
  "pending",
  "payment_confirmed",
  "preparing",
  "delivering",
  "completed",
  "refund_pending",
  "refunded",
  "failed",
  "cancelled",
];
const transitions = {
  pending: ["cancelled", "failed"],
  payment_confirmed: ["preparing", "completed", "refund_pending"],
  preparing: ["payment_confirmed", "delivering", "completed", "refund_pending"],
  delivering: ["preparing", "completed", "refund_pending"],
  completed: ["refund_pending"],
};
const captions = {
  ...labels,
  queued: "Növbədə",
  sent: "Göndərilib",
  blocked: "Bloklanıb",
  skipped: "Ötürülüb",
  processing: "İşlənir",
};
const badge = (s) =>
  `<span class="ow-badge" data-state="${esc(s)}">${esc(captions[s] || s)}</span>`;
const options = (items, current, dict = labels) =>
  items
    .map(
      (v) =>
        `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(dict[v] || v)}</option>`,
    )
    .join("");
const orderUrl = (id) => adminPath("orders/" + id);
const button = (name, label, attr, primary = false) =>
  `<button type="button" class="a-button ${primary ? "a-button--primary" : ""}" ${attr}>${icon(name)}${esc(label)}</button>`;

function orderRow(o) {
  const href = orderUrl(o.id);
  return `<tr>
    <td><input type="checkbox" data-pick="${o.id}" aria-label="DGN-${o.number} seç"></td>
    <td><a data-route href="${href}">DGN-${o.number}</a><small>${date(o.created_at)}</small></td>
    <td><strong>${esc(o.customer_name)}</strong> <small class="ow-id">#${esc(o.public_id)}</small><small>${esc(o.customer_email)}</small></td>
    <td>${esc(o.product || "—")}<small>${o.quantity || 0} ədəd</small></td>
    <td>${badge(o.status)}</td>
    <td>${badge(o.payment_status)}<small>${esc(methods[o.payment_method] || o.payment_method)}</small></td>
    <td><strong>${money(o.total_cents)}</strong></td>
    <td><a data-route class="a-icon-button" href="${href}" aria-label="DGN-${o.number} sifarişinə bax">${icon("chevron-right")}</a></td>
  </tr>`;
}
export async function ordersPage(main, module, id, ctx) {
  if (id) return detail(main, id, ctx);
  const key = "digione:orders:" + ctx.user.id;
  const defaults = {
    status: "",
    paymentStatus: "",
    paymentMethod: "",
    from: "",
    to: "",
    q: "",
    sort: "newest",
    page: 1,
    limit: 20,
  };
  const f = { ...defaults };
  try {
    Object.assign(f, JSON.parse(sessionStorage.getItem(key)));
  } catch {}
  if (new URL(location.href).searchParams.has("q"))
    Object.assign(f, defaults, { q: ctx.query });
  const searchButton = `<button type="button" class="a-icon-button ow-search-toggle" data-order-search aria-label="Sifariş axtar" aria-controls="ow-search" aria-keyshortcuts="/" title="Sifariş axtar (/)">${icon("search")}</button>`;
  main.innerHTML =
    ctx.heading(module, searchButton) +
    `
    <section class="ow">
    <div id="ow-search" ${f.q ? "" : "hidden"}>${icon("search")}
      <input type="search" value="${esc(f.q)}" maxlength="200" placeholder="Sifariş nömrəsi, istifadəçi ID-si, ad və ya e-poçt" aria-label="Sifariş axtar">
      <button type="button" class="a-icon-button" data-close-search aria-label="Axtarışı bağla">${icon("x")}</button>
    </div>
    <div class="ow-metrics" aria-live="polite"></div>
    <div class="ow-tools">
      <select name="status" aria-label="Sifariş statusu"><option value="">Bütün statuslar</option>${options(statuses, f.status)}</select>
      <select name="paymentStatus" aria-label="Ödəniş statusu"><option value="">Bütün ödənişlər</option>${options(["paid", "unpaid", "failed", "refunded"], f.paymentStatus)}</select>
      ${button("sliders-horizontal", "Filtrlər", 'data-filters aria-controls="ow-advanced"')}
      <select name="sort" aria-label="Sıralama">${options(["newest", "oldest", "high", "low"], f.sort, { newest: "Ən yeni", oldest: "Ən köhnə", high: "Məbləğ azalan", low: "Məbləğ artan" })}</select>
      <button type="button" class="a-button" data-clear>Sıfırla</button>
    </div>
    <div id="ow-advanced" class="ow-tools" hidden>
      <label>Ödəniş üsulu<select name="paymentMethod"><option value="">Hamısı</option>${options(Object.keys(methods), f.paymentMethod, methods)}</select></label>
      <label>Başlanğıc<input name="from" type="date" value="${esc(f.from)}"></label>
      <label>Son tarix<input name="to" type="date" value="${esc(f.to)}"></label>
    </div>
    <div class="ow-tools ow-bulk" hidden></div>
    <div class="a-panel ow-results"><div class="a-skeleton a-skeleton--large"></div></div></section>`;
  const get = (s) => main.querySelector(s);
  const selected = new Set();
  const search = get("#ow-search"),
    input = search.querySelector("input"),
    toggle = get("[data-order-search]");
  const advanced = get("#ow-advanced"),
    filters = get("[data-filters]"),
    results = get(".ow-results"),
    bulk = get(".ow-bulk");
  const showAdvanced = (open) => {
    advanced.hidden = !open;
    filters.setAttribute("aria-expanded", String(open));
  };
  showAdvanced(Boolean(f.paymentMethod || f.from || f.to));
  filters.onclick = () => showAdvanced(advanced.hidden);
  toggle.setAttribute("aria-expanded", String(!search.hidden));
  toggle.onclick = () => {
    search.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    input.focus();
  };
  const exportFilters = () => {
    const { limit, page, ...filters } = f;
    return filters;
  };
  ctx.exportButton(get(".a-heading-actions"), "orders", exportFilters, () => [
    ...selected,
  ]);
  let delay,
    seq = 0,
    request;
  function select(items) {
    const all = get("[data-all]");
    all.checked = items.length === selected.size;
    all.indeterminate = selected.size > 0 && !all.checked;
    bulk.hidden = !selected.size;
    if (!selected.size) return;
    const chosen = items.filter((o) => selected.has(o.id));
    const moves = ["preparing", "delivering", "cancelled"].filter((s) =>
      chosen.every((o) => transitions[o.status]?.includes(s)),
    );
    bulk.innerHTML = `<strong>${selected.size} sifariş seçildi</strong>${
      ctx.allowed("orders", "update")
        ? moves.length
          ? `<select aria-label="Yeni status">${options(moves)}</select>${button("check", "Tətbiq et", "data-apply", true)}`
          : "<span>Ortaq status keçidi yoxdur</span>"
        : ""
    }
      <button class="a-button" data-unpick>Seçimi sil</button>`;
    get("[data-unpick]").onclick = () => {
      all.checked = false;
      all.onchange();
    };
    if (get("[data-apply]"))
      get("[data-apply]").onclick = () => {
        const status = bulk.querySelector("select").value,
          ids = [...selected];
        confirm(
          "Status dəyişikliyi",
          `${ids.length} sifariş üçün “${labels[status]}” statusunu təsdiqləyirsiniz?`,
          async () => {
            await api("admin/orders/bulk", {
              method: "POST",
              body: { ids, status, confirmed: true },
            });
            toast("Seçilmiş sifarişlər yeniləndi.");
            await load();
          },
        );
      };
  }
  async function load() {
    clearTimeout(delay);
    if (!ctx.current()) return;
    const token = ++seq;
    request?.abort();
    request = new AbortController();
    selected.clear();
    bulk.hidden = true;
    try {
      sessionStorage.setItem(key, JSON.stringify(f));
    } catch {}
    results.inert = true;
    results.setAttribute("aria-busy", "true");
    try {
      const { items, summary, total, limit } = await api(
        "admin/orders?" + new URLSearchParams(f),
        { signal: request.signal },
      );
      if (!ctx.current() || token !== seq) return;
      if (!items.length && f.page > 1) {
        f.page = 1;
        return load();
      }
      const metrics = [
        ["shopping-bag", "Sifarişlər", total],
        ["clock", "Gözləyir", summary.pending],
        ["package-check", "İcradadır", summary.processing],
        ["wallet-cards", "Ödənilmiş məbləğ", money(summary.paid)],
      ];
      get(".ow-metrics").innerHTML = metrics
        .map(
          ([name, label, value]) =>
            `<div>${icon(name)}<span>${label}</span><strong>${value}</strong></div>`,
        )
        .join("");
      if (!items.length) {
        results.innerHTML = empty(
          "Sifariş tapılmadı",
          "Axtarış sözünü və ya filtrləri dəyişin.",
        );
        return;
      }
      const pages = Math.ceil(total / limit);
      results.innerHTML = `<div class="a-table-wrap"><table class="a-table ow-table" aria-label="Sifarişlər"><thead><tr>
        <th><input data-all type="checkbox" aria-label="Səhifədəkiləri seç"></th>
        <th>Sifariş</th><th>Müştəri</th><th>Məhsul</th><th>Status</th><th>Ödəniş</th><th>Yekun</th><th></th>
        </tr></thead><tbody>${items.map(orderRow).join("")}</tbody></table></div>
        <div class="a-pagination"><span>${(f.page - 1) * limit + 1}–${Math.min(f.page * limit, total)} / ${total}</span>
        <div><select name="limit" aria-label="Sətir sayı">${options([20, 50, 100], limit)}</select>
        <button class="a-icon-button" aria-label="Əvvəlki səhifə" data-prev ${f.page <= 1 ? "disabled" : ""}>${icon("chevron-left")}</button>
        ${f.page} / ${pages}
        <button class="a-icon-button" aria-label="Növbəti səhifə" data-next ${f.page >= pages ? "disabled" : ""}>${icon("chevron-right")}</button></div></div>`;
      get("[data-prev]").onclick = () => {
        f.page--;
        load();
      };
      get("[data-next]").onclick = () => {
        f.page++;
        load();
      };
      get('[name="limit"]').onchange = (e) => {
        f.limit = Number(e.target.value);
        resetPage();
      };
      const checks = results.querySelectorAll("[data-pick]");
      get("[data-all]").onchange = () => {
        checks.forEach((el) => {
          el.checked = get("[data-all]").checked;
          if (el.checked) selected.add(el.dataset.pick);
          else selected.delete(el.dataset.pick);
        });
        select(items);
      };
      checks.forEach(
        (el) =>
          (el.onchange = () => {
            if (el.checked) selected.add(el.dataset.pick);
            else selected.delete(el.dataset.pick);
            select(items);
          }),
      );
    } catch (error) {
      if (!ctx.current() || token !== seq) return;
      get(".ow-metrics").replaceChildren();
      results.innerHTML = `<div class="a-error">${esc(error.message)} ${button("arrow-right", "Yenidən cəhd et", "data-retry")}</div>`;
      get("[data-retry]").onclick = load;
    } finally {
      if (token === seq) {
        results.inert = false;
        results.removeAttribute("aria-busy");
      }
    }
  }
  function resetPage() {
    f.page = 1;
    load();
  }
  input.oninput = () => {
    clearTimeout(delay);
    f.q = input.value.trim();
    delay = setTimeout(resetPage, 320);
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter") resetPage();
    if (e.key === "Escape") {
      e.preventDefault();
      get("[data-close-search]").click();
    }
  };
  get("[data-close-search]").onclick = () => {
    input.value = "";
    search.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
    clearTimeout(delay);
    f.q = "";
    resetPage();
  };
  const controls = main.querySelectorAll(".ow-tools [name]");
  controls.forEach(
    (el) =>
      (el.onchange = () => {
        f[el.name] = el.value;
        resetPage();
      }),
  );
  get("[data-clear]").onclick = () => {
    Object.assign(f, defaults);
    input.value = "";
    controls.forEach((el) => (el.value = f[el.name]));
    showAdvanced(false);
    load();
  };
  await load();
}

const panel = (title, name, html, extra = "") =>
  `<section class="a-panel"><header class="a-panel-header">${icon(name)}<h2>${esc(title)}</h2>${extra}</header><div class="ow-body">${html}</div></section>`;
const pair = (label, value) =>
  `<div class="ow-pair"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
function copyValue(label, value) {
  if (value == null || value === "") return "—";
  const hint = esc(label + " · Kopyala");
  return `<span class="ow-copy"><bdi>${esc(value)}</bdi><button type="button" aria-label="${hint}" title="${hint}" data-ow-copy>${icon("copy")}</button></span>`;
}
function gameAccount(game) {
  if (!game?.login && !game?.playerId) return "";
  const field = (label, value) =>
    `<div><small>${label}</small>${copyValue(label, value)}</div>`;
  const login = game.login
    ? `<div><small>Giriş üsulu</small>${esc(game.login.method)}</div>${field("Hesaba giriş ilə yükləmə", game.login.identifier)}`
    : "";
  const player = game.playerId
    ? field("Oyunçu ID", game.playerId) +
      (game.serverId ? field("Server ID", game.serverId) : "") +
      (game.nickname
        ? `<div><small>Oyunçu adı</small>${esc(game.nickname)}</div>`
        : "") +
      (game.verified
        ? `<span class="ow-verified">${icon("badge-check")}Yoxlanılıb</span>`
        : `<span class="ow-unverified">${icon("clock")}Təsdiq gözləyir</span>`)
    : "";
  return `<div class="ow-account">${login}${player}</div>`;
}
function product(i, o) {
  const delivered =
    i.delivery === "automatic"
      ? `${i.delivered} / ${i.quantity} kod təhvil verilib`
      : o.completed_at
        ? "Təhvil verilib"
        : "Manual təhvil";
  const at = i.delivered_at || o.completed_at;
  return `<article class="ow-item">
    <img alt="" src="${esc(productImage(i.image))}" width="54" height="54">
    <div><h3>${esc(i.name)}</h3>${i.variant_name ? `<small>${esc(i.variant_name)}</small>` : ""}
      <small>${esc(delivered)}${at ? " · " + date(at) : ""}</small>
    </div>
    <div class="ow-price"><strong>${money(i.quantity * i.unit_cents)}</strong><small>${i.quantity} × ${money(i.unit_cents)}</small></div>
    ${gameAccount(i.game_account)}
  </article>`;
}
function customer(o, allowed) {
  const initials = (o.customer_name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toLocaleUpperCase("az");
  return `<div class="ow-person">
      <span aria-hidden="true">${esc(initials) || icon("user-round")}</span>
      <div><strong>${esc(o.customer_name)}</strong><small>İstifadəçi ID · ${esc(o.public_id)}</small></div>
    </div>
    <div class="ow-contact" aria-label="E-poçt">${icon("mail")}${copyValue("E-poçt", o.customer_email)}</div>
    <div class="ow-contact" aria-label="Telefon">${icon("phone")}${copyValue("Telefon", o.customer_phone)}</div>
    ${allowed ? `<a class="a-button" data-route href="${adminPath("customers")}?q=${encodeURIComponent(o.customer_email)}">Müştəri hesabı${icon("arrow-up-right")}</a>` : ""}`;
}
function orderStages(o) {
  // Saving a note also writes history with the same status.
  const changes = o.history.filter(
    (row, i) => row.status !== o.history[i - 1]?.status,
  );
  const stages = [
    ["pending", "Qəbul edildi", o.created_at],
    ["payment_confirmed", "Ödəniş", o.paid_at],
    ["preparing", "Hazırlıq"],
    ["delivering", "Təhvil"],
    ["completed", "Tamamlandı", o.completed_at],
  ];
  if (["failed", "cancelled"].includes(o.status)) {
    stages.splice(1, 4, [o.status, labels[o.status]]);
  } else if (["refund_pending", "refunded"].includes(o.status)) {
    const visited = new Set(o.history.map((h) => h.status));
    for (let n = 4; n >= 2; n--)
      if (!visited.has(stages[n][0]) && !stages[n][2]) stages.splice(n, 1);
    stages.push(
      ["refund_pending", "Geri ödəniş sorğusu"],
      ["refunded", "Geri qaytarıldı"],
    );
  }
  const active = stages.findIndex(([status]) => status === o.status);
  const markers = {
    pending: "shopping-bag",
    payment_confirmed: "wallet-cards",
    preparing: "blocks",
    delivering: "package-check",
    completed: "circle-check",
    refund_pending: "history",
    refunded: "undo-2",
    cancelled: "x",
    failed: "x",
  };
  return `<ol class="a-panel ow-stages" aria-label="Sifarişin mərhələləri">${stages
    .map(([status, title, at], i) => {
      const time =
        at || changes.findLast((h) => h.status === status)?.created_at;
      const current = i === active;
      const state = current
        ? "current"
        : i > active
          ? "waiting"
          : time
            ? "done"
            : "skipped";
      const marker =
        state === "done"
          ? "check"
          : state === "skipped"
            ? "minus"
            : markers[status];
      const caption = time
        ? date(time)
        : state === "skipped"
          ? "Keçilib"
          : current
            ? "Cari mərhələ"
            : "Gözlənilir";
      return `<li data-step="${state}" data-status="${status}" ${current ? 'aria-current="step"' : ""}>
      <span>${icon(marker)}</span><strong>${esc(title)}</strong><small>${caption}</small>
    </li>`;
    })
    .join("")}</ol>`;
}
async function detail(main, id, ctx) {
  const path = "admin/orders/" + encodeURIComponent(id);
  const o = await api(path);
  if (!ctx.current()) return;
  const wallet = o.payment_method === "wallet",
    editable = ctx.allowed("orders", "update"),
    payment = ctx.allowed("payments", "update");
  const pdf =
    window.DigioneRuntime?.api(path + "/receipt.pdf") ||
    "/api/" + path + "/receipt.pdf";
  const actions = [
    ["paid", "refunded"].includes(o.payment_status)
      ? `<a class="a-button" href="${esc(pdf)}" target="_blank" rel="noopener">${icon("file-text")}Qəbzə bax</a>
     <a class="a-button" href="${esc(pdf)}?download=1">${icon("download")}PDF yüklə</a>`
      : "",
    editable
      ? button("send", "Bildiriş göndər", `data-order-notify="${o.id}"`, true)
      : "",
  ].join("");
  const paymentAction =
    payment && o.payment_status === "paid"
      ? button(
          "history",
          wallet ? "Balansa geri qaytar" : o.payment_method === "fizza" ? "FPay ilə geri qaytar" : "Geri ödənişi qeyd et",
          `data-order-refund="${o.id}" data-payment-method="${esc(o.payment_method)}" data-refund-amount="${esc(money(o.total_cents))}"`,
        )
      : payment &&
          !wallet &&
          ["unpaid", "failed"].includes(o.payment_status) &&
          o.status === "pending"
        ? button(
            "wallet-cards",
            "Ödənişi qeyd et",
            `data-order-payment="${o.id}"`,
            true,
          )
        : "";
  const history = `<ol class="ow-history">${o.history.map((h) => `<li>${badge(h.status)}<time>${date(h.created_at)}</time>${h.note ? `<p>${esc(h.note)}</p>` : ""}</li>`).join("")}</ol>`;
  const notes = editable
    ? `<form data-order-form>
    <label class="a-field">Sifariş statusu<select name="status">${options([o.status, ...(transitions[o.status] || [])], o.status)}</select></label>
    <label class="a-field">Administrator qeydi<textarea name="note" rows="4" maxlength="8000" placeholder="Qeyd və ya manual çatdırılmanın təsviri">${esc(o.note)}</textarea></label>
    <button type="submit" class="a-button a-button--primary">${icon("check")}Yadda saxla</button></form>`
    : esc(o.note || "Qeyd yoxdur");
  const receipt = `<div class="ow-receipt">
    ${pair("Ara cəm", money(o.subtotal_cents))}
    ${pair("Endirim", money(o.discount_cents))}
    ${o.fee_cents ? pair("Komissiya", money(o.fee_cents)) : ""}
    ${pair("İstifadə olunan bonus", o.bonus_spent + " xal")}
    ${o.family_bonus_spent ? pair("O cümlədən ailə bonusu", o.family_bonus_spent + " xal") : ""}
    <div class="ow-total">Yekun məbləğ<strong>${money(o.total_cents)}</strong></div>
    <details class="ow-bonus" ${o.personal || o.family ? "open" : ""}>
      <summary>${icon("gift")}Bonuslar${icon("chevron-down")}</summary>
      ${pair("Qazanılmış bonus", (o.personal || 0) + " xal")}
      ${pair("O cümlədən cashback", o.personal && o.cashback == null ? "—" : (o.cashback || 0) + " xal")}
      ${pair("Ailə bonusu", (o.family || 0) + " xal")}
    </details>
  </div>`;
  const emails = o.emails
    ?.map(
      (m) =>
        `<div class="ow-event"><div>${esc((m.subject || m.kind).replaceAll("{{order_id}}", "DGN-" + o.number))}<small>${date(m.sent_at || m.created_at)} · ${m.attempts} cəhd</small></div>${badge(m.status)}</div>`,
    )
    .join("");
  const provider = {
    ...methods,
    fizza: "Fizza Pay",
    epoint: "Epoint",
    giftcard: "Hədiyyə kartı",
  };
  const payments = o.payments
    ?.map(
      (p) =>
        `<div class="ow-transaction">
      <div class="ow-event"><div><strong>${money(p.amount_cents)}</strong><small>${date(p.verified_at)}</small></div>${o.payments.length > 1 || p.status !== o.payment_status ? badge(p.status) : ""}</div>
      <small>${p.reference ? "Əməliyyat nömrəsi" : "Provayder"}</small>
      ${copyValue("Əməliyyat", p.reference || provider[p.provider] || p.provider)}
    </div>`,
    )
    .join("");
  const count = o.items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const gift = o.gift
    ? `<div class="ow-flags">${icon("gift")}Hədiyyə · ${esc(captions[o.gift.status] || o.gift.status)}</div>`
    : "";
  main.innerHTML = `<div class="ow-page">
    <a class="ow-back" href="${adminPath("orders")}" data-route>${icon("arrow-left")}Sifarişlər</a>
    <header class="ow-heading">
      <div><h1>DGN-${esc(o.number)}</h1>${badge(o.status)}<time>${icon("clock")}${date(o.created_at)}</time></div>
      <div class="ow-actions">${actions}</div>
    </header>
    ${orderStages(o)}
    <div class="ow ow-detail"><div>
      ${panel("Məhsullar və təhvil", "package-check", gift + o.items.map((i) => product(i, o)).join("") + receipt, `<span class="ow-count">${count} ədəd</span>`)}
      ${panel("Status və qeydlər", "file-text", notes)}
      ${panel("Sifariş tarixçəsi", "history", history)}
    </div><div>
      ${panel("Müştəri", "user-round", customer(o, ctx.allowed("customers")))}
      ${panel("Ödəniş", "wallet-cards", pair("Ödəniş üsulu", provider[o.payment_method] || o.payment_method) + (payments || "") + paymentAction, badge(o.payment_status))}
      ${o.emails ? panel("E-poçt bildirişləri", "mail", (emails || "Əlaqəli məktub yoxdur.") + `<a class="a-button" data-route href="${adminPath("mail")}?tab=history&order=${o.id}">${icon("arrow-up-right")}Mail mərkəzində aç</a>`) : ""}
    </div></div></div>`;
  main.querySelectorAll("[data-ow-copy]").forEach((control) => {
    control.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          control.previousElementSibling.textContent,
        );
        toast("Kopyalandı.");
      } catch {
        toast("Kopyalamaq mümkün olmadı. Mətni seçib kopyalayın.", true);
      }
    };
  });
  if (!editable) return;
  const form = main.querySelector("[data-order-form]");
  form.onsubmit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    const submit = form.querySelector('[type="submit"]');
    const save = async () => {
      submit.disabled = true;
      try {
        await api(path, { method: "PATCH", body });
        toast("Sifariş yeniləndi.");
        if (ctx.current()) await ctx.refresh();
      } finally {
        submit.disabled = false;
      }
    };
    if (
      body.status !== o.status &&
      ["cancelled", "failed", "refund_pending", "completed"].includes(
        body.status,
      )
    )
      return confirm(
        "Sifarişin statusu",
        `DGN-${o.number} üçün “${labels[body.status]}” statusunu təsdiqləyirsiniz?`,
        save,
      );
    try {
      await save();
    } catch (e) {
      toast(e.message, true);
    }
  };
}
