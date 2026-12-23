import {
  api,
  adminPath,
  esc,
  money,
  date,
  icon,
  labels,
} from "./api.js?v=30c70c0169cd";
import { asset, empty, toast, confirm, modal } from "./ui.js?v=bfeb11417de5";
const subscriptions = {
  active: "Aktiv",
  expiring: "7 günədək",
  expired: "Vaxtı bitib",
  suspended: "Dayandırılıb",
  cancelled: "Ləğv edilib",
};
const subscriptionIcons = {
  active: "circle-check",
  expiring: "clock",
  expired: "info",
  suspended: "pause",
  cancelled: "x",
};
const gifts = {
  pending: "Gözləyir",
  ready: "Göndərilib",
  claimed: "Qəbul edilib",
  cancelled: "Ləğv edilib",
  failed: "Uğursuz",
  refunded: "Geri ödənilib",
};
const tag = (status, title) =>
  `<span class="sw-tag" data-state="${esc(status)}">${esc(title)}</span>`;
const pick = (options, value) =>
  Object.entries(options)
    .map(
      ([k, v]) =>
        `<option value="${esc(k)}" ${value === k ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("");
const pic = (p) =>
  `<img loading="lazy" alt="" width="40" height="40" src="${esc(/^[a-z0-9-]+$/.test(p.image || "") ? "/assets/images/products/" + p.image + "-400.webp" : asset(p.image))}">`;
const person = (name, email, id) =>
  `<strong>${esc(name || "Hələ seçilməyib")}</strong><small>${esc(email || "")} ${id ? "· #" + esc(id) : ""}</small>`;
const action = (id, title, key) =>
  `<button type="button" class="a-button" data-sw="${id}" aria-label="${esc(title)}" title="${esc(title)}">${icon(key)}</button>`;
const link = (ctx, id, num) =>
  ctx.allowed("orders")
    ? `<a data-route href="${adminPath("orders/" + id)}">DGN-${esc(num)}</a>`
    : `DGN-${esc(num)}`;
const paidHistory = (ctx, r) =>
  r.history
    .map(
      (h) =>
        `<li>${link(ctx, h.order_id, h.number)}<small>${date(h.starts_at)} – ${date(h.ends_at)}</small>${h.refunded_at ? "Geri ödənilib · " + date(h.refunded_at) : ""}</li>`,
    )
    .join("");
function subRow(r, write) {
  const remaining = Math.max(0, +new Date(r.expires_at) - Date.now()),
    duration = Math.max(1, new Date(r.expires_at) - new Date(r.started_at)),
    pct = Math.max(0, Math.min(100, Math.round((100 * remaining) / duration))),
    daysLeft = remaining ? Math.ceil(remaining / 86400000) : 0,
    tone = !daysLeft ? "danger" : daysLeft <= 7 ? "warn" : "ok";
  return `<td><div class="sw-item">${pic(r)}<div><strong>${esc(r.name)}</strong><small>${esc(r.variant_name)} · Yer ${r.seat}</small></div></div></td>
  <td>${person(r.customer_name, r.customer_email, r.customer_number)}</td>
  <td><div class="sw-expiry"><b>${date(r.expires_at)}</b><small>Başlayıb · ${date(r.started_at)}</small>${r.status === "active" ? `<div class="sw-progress" data-tone="${tone}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><small class="sw-remaining" data-tone="${tone}">${daysLeft ? daysLeft + " gün qalıb" : r.access_status === "suspended" ? "Giriş dayandırılıb" : "Müddət bitib"}</small>` : ""}</div></td>
  <td>${tag(r.current_status, subscriptions[r.current_status])}</td><td><div class="sw-price"><b>${money(r.renewal_cents)}</b><small>${r.duration} ${labels[r.duration_unit]} · ${r.auto_renew_available ? "Avtomatik mümkündür" : "Manual"}</small></div></td>
  <td><div class="sw-actions">${action("events", "Tarixçə", "history")}${write ? `${r.status === "active" ? action("extend", "Müddəti uzat", "plus") : ""}${action("edit", "Redaktə et", "sliders-horizontal")}${action("notify", "Bildiriş göndər", "send")}${r.status !== "active" ? action("active", "Aktiv et", "play") : action("suspended", "Dayandır", "pause")}${r.status !== "cancelled" ? action("cancelled", "Abunəliyi ləğv et", "x") : ""}` : ""}</div></td>`;
}
function giftRow(r, ctx) {
  return `<td>${link(ctx, r.order_id, r.number)}<small>${date(r.created_at)}</small></td>
  <td>${person(r.sender, r.sender_email, r.sender_number)}${r.anonymous ? "<small>Alıcı üçün anonim</small>" : ""}</td>
  <td>${person(r.recipient, r.recipient_email, r.recipient_number)}<small>${r.mode === "link" ? "Keçidlə" : "Hesaba"}</small></td>
  <td><div class="sw-item">${pic(r.items[0])}<div>${esc(r.items[0].name)} ${r.items.length > 1 ? "+" + (r.items.length - 1) : ""}<small>${money(r.total_cents)}</small></div></div></td>
  <td>${tag(r.status, gifts[r.status])}</td><td>${action("gift", "Hədiyyə detalları", "eye")}</td>`;
}
function giftDetail(r, ctx) {
  const events = [
    { time: r.created_at, title: "Hədiyyə yaradılıb" },
    ...(r.history || []).map((h) => ({
      time: h.time,
      title: labels[h.status] || h.status,
    })),
    { time: r.ready_at, title: "Göndərilib" },
    { time: r.claimed_at, title: "Qəbul edilib" },
  ]
    .filter((e) => e.time)
    .sort((a, b) => new Date(a.time) - new Date(b.time));
  return modal(
    "Hədiyyə · DGN-" + r.number,
    `<div class="sw-details"><div>Göndərən · ${person(r.sender, r.sender_email, r.sender_number)}</div>
    <div>Qəbul edən · ${person(r.recipient, r.recipient_email, r.recipient_number)}</div>
    <div>${r.items.map((i) => `<p>${i.quantity} × ${esc(i.name)} ${esc(i.variant)} · ${money(i.cents * i.quantity)}</p>`).join("")}
    <b>${money(r.total_cents)} · ${esc(labels[r.payment_status] || r.payment_status)}</b> · ${link(ctx, r.order_id, r.number)}</div>
    <ol>${events.map((e) => `<li>${esc(e.title)}<small>${date(e.time)}</small></li>`).join("")}</ol></div>`,
  );
}
async function subAction(r, key, path, ctx, reload) {
  const url = path + "/" + r.id;
  if (key === "events") {
    const events = {
      subscription_notified: "Müştəriyə bildiriş göndərildi",
      subscription_extended: "Müddət uzadıldı",
      subscription_edited: "Abunəlik dəyişdirildi",
      status_changed: "Status dəyişdirildi",
    };
    const done = modal(
      "Abunəlik tarixçəsi",
      `<div class="sw-details"><div class="sw-modal-head"><strong>${esc(r.name)}</strong><small>${esc(r.customer_name)}${r.customer_email ? " · " + esc(r.customer_email) : ""}</small></div><div class="sw-timeline-group"><span class="sw-section-label">Ödəniş tarixçəsi</span><ol class="sw-timeline">${paidHistory(ctx, r) || "<li>Qeyd yoxdur</li>"}</ol></div><div class="sw-timeline-group"><span class="sw-section-label">İdarəetmə tarixçəsi</span><ol class="sw-timeline" data-events></ol><button class="a-button" data-more>Daha çox</button></div></div>`,
    );
    let page = 1;
    const more = document.querySelector("[data-dialog] [data-more]"),
      list = more.previousElementSibling;
    more.onclick = async () => {
      more.disabled = true;
      try {
        const data = await api(url + "/events?page=" + page);
        list.insertAdjacentHTML(
          "beforeend",
          data.rows
            .map((e) => {
              const d = e.details;
              const detail =
                e.action === "subscription_extended"
                  ? `+${d.days} gün · ${date(d.to)}`
                  : e.action === "status_changed"
                    ? subscriptions[d.to]
                    : e.action === "subscription_edited"
                      ? money(d.renewalCents) +
                        " · " +
                        d.duration +
                        " " +
                        labels[d.unit]
                      : "";
              return `<li>${esc(events[e.action] || e.action)} ${esc(detail)}<small>${esc(e.actor_name)} · ${date(e.created_at)}</small></li>`;
            })
            .join("") || "<li>Qeyd yoxdur</li>",
        );
        page++;
        more.hidden = !data.hasMore;
      } catch (e) {
        toast(e.message, true);
      } finally {
        more.disabled = false;
      }
    };
    more.click();
    return done;
  }
  const save = async (body) => {
    const notify = key === "notify";
    await api(url + (notify ? "/notify" : ""), {
      method: notify ? "POST" : "PATCH",
      body,
    });
    toast(
      notify
        ? "Müştərinin hesabına bildiriş göndərildi."
        : "Abunəlik yeniləndi.",
    );
    if (!notify) await reload();
  };
  const title = r.name + " · " + r.customer_name;
  if (key in subscriptions)
    return confirm(
      title,
      "Yeni statusu təsdiqləyin — " + subscriptions[key],
      () => save({ status: key }),
    );
  const form =
    key === "extend"
      ? `<label>Əlavə gün sayı<input name="days" type="number" min="1" max="3650" required value="30"></label><small>Ödəniş tutulmur. Müddət bitibsə, uzatma bu gündən hesablanır.</small>`
      : key === "notify"
        ? `<label>Hesaba göndəriləcək bildiriş<textarea name="message" required maxlength="500" rows="5">${esc(r.name)} abunəliyinizin bitmə tarixi ${date(r.expires_at)}.</textarea></label>`
        : `<label>Yenilənmə qiyməti (₼)<input type="number" name="price" min="0.01" step="0.01" max="1000000" required value="${r.renewal_cents / 100}"></label>
   <div class="sw-form-grid"><label>Müddət<input type="number" name="duration" required min="1" max="3650" value="${r.duration}"></label>
   <label>Dövr<select name="unit">${pick({ day: "Gün", week: "Həftə", month: "Ay", year: "İl" }, r.duration_unit)}</select></label></div>
   <label>Müddət bitəndə<select name="expiryAction">${pick({ expired: "Bitmiş kimi göstər", suspended: "Girişi dayandır" }, r.expiry_action)}</select></label>
   <label class="sw-check"><input name="autoRenew" type="checkbox" ${r.auto_renew_available ? "checked" : ""}><span>Avtomatik yenilənməyə uyğundur</span></label><small>Yeni şərtlər növbəti yenilənməyə tətbiq edilir.</small>`;
  const done = modal(
    title,
    `<form class="sw-details" data-sub-form>${form}</form>`,
    [
      { label: "Bağla" },
      {
        label:
          key === "notify" ? "Göndər" : key === "extend" ? "Uzat" : "Saxla",
        style: "a-button--primary",
        run: async (d) => {
          const f = d.querySelector("[data-sub-form]");
          if (!f.reportValidity()) return false;
          const b = Object.fromEntries(new FormData(f));
          await save(
            key === "extend"
              ? { extendDays: +b.days }
              : key === "notify"
                ? b
                : {
                    duration: +b.duration,
                    unit: b.unit,
                    renewalCents: Math.round(+b.price * 100),
                    expiryAction: b.expiryAction,
                    autoRenew: !!b.autoRenew,
                  },
          );
        },
      },
    ],
  );
  const dialog = document.querySelector("[data-dialog]");
  dialog.querySelector("[data-sub-form]").onsubmit = (e) => {
    e.preventDefault();
    dialog.querySelector('[data-modal-action="1"]').click();
  };
  return done;
}

function expiryChart(days) {
  if (!days?.length) return "";
  const peak = Math.max(1, ...days.map((d) => d.count));
  const sum = days.reduce((n, d) => n + d.count, 0);
  return `<section class="sw-forecast a-panel" aria-label="Abunəliklərin bitmə qrafiki">
    <header class="sw-forecast-head">
      <div class="sw-forecast-title">
        <span class="sw-forecast-icon">${icon("clock")}</span>
        <div>
          <h2>Növbəti 14 gündə bitəcək abunəliklər</h2>
          <small>Aktiv abunəliklərin gündəlik bitmə proqnozu</small>
        </div>
      </div>
      <span class="sw-forecast-total">${sum} abunəlik</span>
    </header>
    <div class="sw-forecast-scroll">
      <div class="sw-forecast-bars">${days
        .map((d, i) => {
          const pct = d.count ? Math.max(10, Math.round((d.count / peak) * 100)) : 0;
          return `<div class="sw-forecast-col${d.count ? " is-active" : ""}${i === 0 ? " is-today" : ""}" title="${esc(d.day)} · ${d.count} abunəlik">
            <b class="sw-forecast-val">${d.count}</b>
            <div class="sw-forecast-track"><span class="sw-forecast-bar" style="height:${pct}%"></span></div>
            <small class="sw-forecast-day">${esc(d.day)}</small>
          </div>`;
        })
        .join("")}</div>
    </div>
  </section>`;
}
export async function salesPage(main, headingHtml, module, ctx) {
  const id = module.id,
    sub = id === "product-subscriptions",
    write = ctx.allowed(id, "update");
  const path = "admin/" + (sub ? id : "extensions/" + id);
  if (id === "upsell") return offerEditor(main, headingHtml, ctx, path, write);
  const stateKey = "sw-" + ctx.user.id + "-" + id;
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(stateKey) || "{}");
  } catch {}
  const statuses = sub ? subscriptions : gifts;
  const headers = sub
    ? [
        "Məhsul",
        "Müştəri",
        "Bitmə tarixi",
        "Status",
        "Yenilənmə",
        "Əməliyyatlar",
      ]
    : ["Sifariş", "Göndərən", "Qəbul edən", "Məhsul", "Status", "Detallar"];
  main.innerHTML =
    headingHtml +
    `<div class="sw"><div class="sw-cards"></div><div data-sales-insights></div><section class="a-panel">
    <form class="sw-filters"><div class="sw-search">${icon("search")}<input name="q" type="search" aria-label="Axtarış" placeholder="Məhsul, müştəri, e-poçt, ID" value="${esc(ctx.query || saved.q)}"></div>
    <select name="status" aria-label="Status">${pick({ "": "Bütün statuslar", ...statuses }, saved.status)}</select>
    ${
      sub
        ? ""
        : `<select name="direction" aria-label="İstiqamət">${pick({ "": "Bütün əməliyyatlar", sent: "Göndərilən", received: "Qəbul edilən" }, saved.direction)}</select>
      <select name="mode" aria-label="Üsul">${pick({ "": "Bütün üsullar", link: "Keçidlə", account: "Hesaba" }, saved.mode)}</select>`
    }
    ${action("reset", "Filtrləri təmizlə", "x")}<div data-export-host></div></form>
    <div data-sales-content aria-live="polite"></div></section></div>`;
  const root = main.querySelector(".sw"),
    form = root.querySelector("form"),
    content = root.querySelector("[data-sales-content]"),
    cards = root.querySelector(".sw-cards");
  const selected = new Set(),
    filter = () => Object.fromEntries(new FormData(form));
  ctx.exportButton(root.querySelector("[data-export-host]"), id, filter, () => [
    ...selected,
  ]);
  let page = 1,
    generation = 0,
    timer,
    controller;
  async function load() {
    if (!ctx.current()) return;
    const version = ++generation;
    controller?.abort();
    controller = new AbortController();
    content.setAttribute("aria-busy", "true");
    if (!content.innerHTML)
      content.innerHTML = '<div class="sw-skeleton"></div>';
    try {
      const data = await api(
        path + "?" + new URLSearchParams({ ...filter(), page }),
        { signal: controller.signal },
      );
      if (!ctx.current() || version !== generation) return;
      const { rows, total, stats, settings } = data;
      const summary=data.summary || {};
      root.querySelector("[data-sales-insights]").innerHTML = sub ? expiryChart(data.forecast) :
        `<div class="sw-gift-metrics">${[["send","Göndərilib",summary.sent||0],["gift","Qəbul edilib",summary.received||0],["wallet-cards","Ödənilmiş dəyər",money(summary.paid)]].map(([symbol,text,value])=>`<article>${icon(symbol)}<span>${text}</span><strong>${value}</strong></article>`).join("")}</div>`;
      if (!rows.length && page > 1) {
        page = Math.max(1,Math.ceil(total/25));
        return load();
      }
      if (sub) {
        const sum = Object.values(stats).reduce((a, b) => a + b, 0);
        cards.innerHTML = Object.entries(subscriptions)
          .map(([k, label]) => {
            const count = stats[k] || 0;
            const pct = sum ? Math.round((count / sum) * 100) : 0;
            return `<button type="button" data-state="${k}" aria-pressed="${form.elements.status.value === k}">
              <div class="sw-card-top"><span>${label}</span><span class="sw-card-icon">${icon(subscriptionIcons[k] || "circle-dot")}</span></div>
              <div class="sw-card-num"><strong>${count}</strong><em>${pct}%</em></div>
              <div class="sw-card-bar"><span style="width:${pct}%"></span></div>
            </button>`;
          })
          .join("");
        cards.onclick = (e) => {
          const k = e.target.closest("button")?.dataset.state;
          if (k) {
            form.elements.status.value = filter().status === k ? "" : k;
            reset();
          }
        };
      } else {
        cards.innerHTML = `<div class="sw-config">${icon("gift")} <b>Hədiyyə göndərmə</b> ${tag(settings.enabled ? "active" : "cancelled", settings.enabled ? "Aktiv" : "Deaktiv")}${write ? `<button class="a-button">${settings.enabled ? "Deaktiv et" : "Aktiv et"}</button>` : ""}</div>`;
        if (write)
          cards.querySelector("button").onclick = () =>
            confirm(
              "Hədiyyə göndərmə",
              settings.enabled
                ? "Yeni hədiyyə sifarişlərini dayandırmaq istəyirsiniz?"
                : "Hədiyyə göndərmə aktiv edilsin?",
              async () => {
                await api(path, {
                  method: "PATCH",
                  body: { enabled: !settings.enabled },
                });
                await load();
              },
            );
      }
      content.innerHTML =
        (rows.length
          ? `<div class="sw-scroll"><table class="a-table"><thead><tr><th><input type="checkbox" data-all aria-label="Səhifəni seç"></th>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
       <tbody>${rows.map((r, i) => `<tr data-index="${i}"><td><input type="checkbox" data-one aria-label="Sətri seç" ${selected.has(r.id) ? "checked" : ""}></td>${sub ? subRow(r, write) : giftRow(r, ctx)}</tr>`).join("")}</tbody></table></div>`
          : empty(
              "Nəticə tapılmadı",
              "Axtarış sözünü və filtrləri yoxlayın.",
            )) +
        `<div class="sw-pager"><span>${total} nəticə · Səhifə ${page} <span data-count></span></span><button class="a-button" data-page="-1" ${page <= 1 ? "disabled" : ""}>Əvvəlki</button><button class="a-button" data-page="1" ${total <= page * 25 ? "disabled" : ""}>Növbəti</button></div>`;
      for (const row of content.querySelectorAll("tbody tr")) {
        for (const cell of row.cells) {
          if (cell.cellIndex)
            cell.dataset.swLabel = headers[cell.cellIndex - 1];
        }
      }
      const sync = () => {
        const all = content.querySelector("[data-all]");
        if (!all) return;
        all.checked = rows.every((r) => selected.has(r.id));
        all.indeterminate =
          !all.checked && rows.some((r) => selected.has(r.id));
        content.querySelector("[data-count]").textContent = selected.size
          ? " · " + selected.size + " seçildi"
          : "";
      };
      sync();
      content.onchange = (e) => {
        const t = e.target;
        if (!t.matches("[data-all],[data-one]")) return;
        for (const n of t.matches("[data-all]")
          ? content.querySelectorAll("[data-one]")
          : [t]) {
          n.checked = t.checked;
          selected[t.checked ? "add" : "delete"](
            rows[n.closest("tr").dataset.index].id,
          );
        }
        sync();
      };
      content.onclick = (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.page) {
          page += +b.dataset.page;
          return load();
        }
        const r = rows[b.closest("tr").dataset.index];
        if (!sub) return giftDetail(r, ctx);
        subAction(r, b.dataset.sw, path, ctx, load).catch((e) =>
          toast(e.message, true),
        );
      };
    } catch (e) {
      if (controller.signal.aborted || version !== generation || !ctx.current())
        return;
      content.innerHTML =
        empty("Yükləmək alınmadı", e.message) +
        '<button class="a-button">Yenidən cəhd et</button>';
      content.onclick = () => load();
    } finally {
      if (version === generation) content.removeAttribute("aria-busy");
    }
  }
  function reset() {
    clearTimeout(timer);
    page = 1;
    selected.clear();
    try {
      sessionStorage.setItem(stateKey, JSON.stringify(filter()));
    } catch {}
    load();
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    reset();
  };
  form.elements.q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(reset, 320);
  };
  form.querySelectorAll("select").forEach((s) => (s.onchange = reset));
  form.querySelector("[data-sw=reset]").onclick = () => {
    for (const el of form.querySelectorAll("input,select")) el.value = "";
    reset();
  };
  await load();
}

function localTime(time) {
  if (!time) return "";
  const date = new Date(time);
  return new Date(+date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
async function offerEditor(main, heading, ctx, path, write) {
  const data = await api(path);
  if (!ctx.current()) return;
  const catalog = new Map(data.selected.map((p) => [p.id, p])),
    stats = new Map(data.stats.map((s) => [s.id, s]));
  const settings = data.settings,
    rules = settings.offers || [],
    preferred = new Set(settings.productIds);
  const product = (id) =>
    catalog.get(id) || {
      name: "Silinmiş məhsul · " + id,
      price: 0,
      active: "false",
    };
  const description = (p) =>
    `<div class="sw-item">${pic(p)}<div><b>${esc(p.name)}</b><small>${money(Math.round(p.price * 100))}${p.active === "false" ? " · Deaktiv" : ""}</small></div></div>`;
  let selected = rules[0]?.mainId,
    page = 1,
    mode = "main",
    drag = null,
    generation = 0;
  main.innerHTML =
    heading +
    `<div class="sw sw-offers">
    <form class="a-panel sw-settings">
      <div class="sw-settings-row">
        <label class="sw-toggle-pill"><input type="checkbox" name="enabled" ${settings.enabled ? "checked" : ""}><span>Təkliflər aktivdir</span></label>
        <label class="sw-toggle-pill"><input type="checkbox" name="automatic" ${settings.automatic === false ? "" : "checked"}><span>Avtomatik təkliflər</span></label>
        <div class="sw-range-group">
          <label>Min. ₼ <input type="number" name="minPrice" required min="0.01" max="1000" step="0.01" value="${settings.minPrice}"></label>
          <label>Maks. ₼ <input type="number" name="maxPrice" required min="0.01" max="1000" step="0.01" value="${settings.maxPrice}"></label>
        </div>
        ${write ? `<button class="a-button a-button--primary">${icon("check")} Dəyişiklikləri saxla</button>` : ""}
      </div>
      <small>Qiymət aralığı yalnız avtomatik təkliflərə aiddir. Eyni əlavə məhsul üçün ilk uyğun qayda tətbiq edilir. Tarixlər cihazın yerli vaxtı ilə göstərilir.</small>
    </form>
    <div class="sw-layout">
    ${
      write
        ? `<aside class="a-panel sw-picker">
      <div class="sw-picker-head"><h3>Məhsul seçici</h3><small>Əsas və ya əlavə məhsul əlavə edin</small></div>
      <select aria-label="Seçim növü"><option value="main">Əsas məhsul seç</option><option value="target">Əlavə məhsul seç</option><option value="auto">Avtomatik təklif siyahısı</option></select>
      <div class="sw-search">${icon("search")}<input type="search" placeholder="Ad və ya ID ilə axtar" aria-label="Məhsul axtar"></div>
      <div data-list></div><div class="sw-pager"><button class="a-button" data-prev>Əvvəlki</button><button class="a-button" data-next>Növbəti</button></div>
    </aside>`
        : ""
    }
    <div class="sw-right"><section class="a-panel sw-studio">
      <div class="sw-studio-block">
        <div class="sw-studio-head"><h2>Əsas məhsul</h2><span class="sw-studio-hint">Önizləmə üçün seçilmiş</span></div>
        <div data-main></div>
      </div>
      <div class="sw-studio-block">
        <div class="sw-studio-head"><h2>Səbətdə önizləmə</h2><span class="sw-preview-badge">Canlı görünüş</span></div>
        <div data-preview></div>
      </div>
    </section>
    <section class="a-panel sw-studio"><div class="sw-studio-head"><h2>Qaydalar və satışlar</h2><span class="sw-studio-count" data-rules-count>${rules.length} qayda</span></div><small>Ödənilmiş sifarişlərdəki uyğun məhsulların sayı və kuponlardan əvvəlki dəyəri göstərilir. Qaydaları sürüşdürərək prioriteti dəyişin.</small><div data-rules></div></section></div>
    </div></div>`;
  const root = main.querySelector(".sw"),
    get = (s) => root.querySelector(s),
    form = get("form"),
    list = get("[data-list]"),
    board = get("[data-rules]"),
    selector = get(".sw-picker select"),
    q = get(".sw-picker input");
  if (!write) {
    root.querySelectorAll("input").forEach((n) => (n.disabled = true));
    get(".sw-layout").classList.add("sw-single");
  }
  function preview() {
    const now = Date.now();
    const visible = rules
      .filter(
        (r) =>
          r.mainId === selected &&
          r.enabled &&
          (!r.startsAt || Date.parse(r.startsAt) <= now) &&
          (!r.endsAt || Date.parse(r.endsAt) > now) &&
          product(r.productId).active !== "false",
      )
      .slice(0, 3);
    get("[data-preview]").innerHTML =
      `<div class="sw-cart"><div class="sw-cart-head"><div><b>Alışını tamamla</b><small>Uyğun əlavə məhsullar</small></div><span class="sw-cart-tag">${icon("sparkles")} Təklif</span></div>${
        form.elements.enabled.checked && visible.length
          ? `<div class="sw-cart-items">${visible
              .map((r) => {
                const p = product(r.productId),
                  normal = Math.round(p.price * 100);
                const price = Math.min(
                  normal,
                  Math.max(
                    1,
                    Math.round(
                      r.kind === "price"
                        ? r.value * 100
                        : r.kind === "percent"
                          ? normal * (1 - r.value / 100)
                          : normal,
                    ),
                  ),
                );
                return `<div class="sw-item">${pic(p)}<div><strong>${esc(p.name)}</strong><small>${price < normal ? `<s>${money(normal)}</s> ` : ""}${money(price)}</small></div></div>`;
              })
              .join("")}</div>`
          : '<p class="sw-cart-empty">Aktiv xüsusi təklif yoxdur.</p>'
      }</div><small>Önizləmə kataloq qiymətinə əsaslanır. Mağaza mövcud stoku, variantları və cari endirimləri nəzərə alır.</small>`;
  }
  function draw() {
    const mainIds = [...new Set(rules.map((r) => r.mainId))];
    get("[data-main]").innerHTML =
      `<div class="sw-main-card">${selected ? description(product(selected)) : '<p class="sw-empty-inline">Soldakı siyahıdan əsas məhsul seçin.</p>'}</div>` +
      (mainIds.length
        ? `<div class="sw-main-pills">${mainIds.map((id) => `<button type="button" class="a-button" data-main-id="${esc(id)}" aria-pressed="${id === selected}">${esc(product(id).name)}</button>`).join("")}</div>`
        : "") +
      `<details class="sw-auto-list"><summary><span>Avtomatik təklif siyahısı</span><b>${preferred.size || "Bütün məhsullar"}</b></summary><div class="sw-auto-items">${preferred.size ? [...preferred].map((id) => `<div class="sw-auto-row">${description(product(id))}${write ? `<button type="button" class="a-button" data-drop="${esc(id)}" aria-label="Siyahıdan çıxar">${icon("x")}</button>` : ""}</div>`).join("") : '<p class="sw-empty-inline">Xüsusi seçim edilməyib — qiymət aralığına uyğun bütün məhsullar göstərilir.</p>'}</div></details>`;
    const rc = get("[data-rules-count]");
    if (rc) rc.textContent = rules.length + " qayda";
    preview();
    board.innerHTML =
      rules
        .map((r, i) => {
          const s = stats.get(r.id);
          const [state, stateCode] = !r.enabled
            ? ["Deaktiv", "cancelled"]
            : r.endsAt && Date.parse(r.endsAt) <= Date.now()
              ? ["Bitib", "expired"]
              : r.startsAt && Date.parse(r.startsAt) > Date.now()
                ? ["Planlanıb", "pending"]
                : ["Aktiv", "active"];
          return `<article class="sw-rule" draggable="${write}" data-rule="${i}">
      <div class="sw-rule-top">
        <span class="sw-rule-index" title="Prioritet">${i + 1}</span>
        <div class="sw-rule-pair">${description(product(r.mainId))}<span class="sw-rule-arrow">${icon("arrow-right")}</span>${description(product(r.productId))}</div>
        ${tag(stateCode, state)}
      </div>
      <fieldset ${write ? "" : "disabled"}><label>Qiymət<select name="kind">${pick({ standard: "Kataloq", percent: "Endirim (%)", price: "Xüsusi (₼)" }, r.kind)}</select></label>
      <label>Dəyər<input name="value" type="number" step="0.01" min="0.01" max="${r.kind === "percent" ? 99.99 : 1000000}" required value="${r.value}" ${r.kind === "standard" ? "disabled" : ""}></label>
      ${["startsAt", "endsAt"].map((k) => `<label>${k === "startsAt" ? "Başlayır" : "Bitir"}<input type="datetime-local" name="${k}" value="${localTime(r[k])}"></label>`).join("")}</fieldset>
      <div class="sw-rule-foot"><label class="sw-rule-toggle"><input name="enabled" type="checkbox" ${r.enabled ? "checked" : ""} ${write ? "" : "disabled"}><span>${state}</span></label>
      <div class="sw-rule-stats"><span>${s?.orders || 0} sifariş</span><span>${s?.units || 0} ədəd</span><b>${money(s?.cents)}</b></div>
      <div class="sw-actions">${write ? `${i ? action("up", "Yuxarı", "arrow-up") : ""}${i < rules.length - 1 ? action("down", "Aşağı", "arrow-down") : ""}${action("delete", "Sil", "trash-2")}` : ""}</div></div></article>`;
        })
        .join("") ||
      empty(
        "Xüsusi təklif yoxdur",
        "Əsas məhsulu, sonra əlavə məhsulları seçin.",
      );
    if (write) picker();
  }
  let batch = data;
  function picker() {
    list.innerHTML =
      batch.rows
        .map((p) => {
          catalog.set(p.id, p);
          const chosen =
            mode === "auto"
              ? preferred.has(p.id)
              : mode === "main"
                ? p.id === selected
                : rules.some(
                    (r) => r.mainId === selected && r.productId === p.id,
                  );
          const disabled =
            mode === "target" && (!selected || p.id === selected || chosen);
          return `<button type="button" data-pick="${esc(p.id)}" aria-pressed="${chosen}" ${disabled ? "disabled" : ""}>${description(p)}${icon(chosen ? "check" : "plus")}</button>`;
        })
        .join("") || empty("Məhsul tapılmadı", "Axtarışı dəyişin.");
    get("[data-prev]").disabled = page === 1;
    get("[data-next]").disabled = !batch.hasMore;
  }
  draw();
  get("[data-main]").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.mainId) selected = b.dataset.mainId;
    else if (write) preferred.delete(b.dataset.drop);
    draw();
  };
  if (!write) return;
  async function search(n) {
    const g = ++generation;
    try {
      const result = await api(
        path + "?" + new URLSearchParams({ picker: 1, q: q.value, page: n }),
      );
      if (g !== generation || !ctx.current()) return;
      page = n;
      batch = result;
      picker();
    } catch (e) {
      toast(e.message, true);
    }
  }
  let timer;
  q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => search(1), 300);
  };
  get("[data-prev]").onclick = () => search(page - 1);
  get("[data-next]").onclick = () => search(page + 1);
  selector.onchange = () => {
    mode = selector.value;
    picker();
  };
  list.onclick = (e) => {
    const id = e.target.closest("[data-pick]")?.dataset.pick;
    if (!id) return;
    if (mode === "main") {
      selected = id;
      mode = selector.value = "target";
      if (q.value) {
        q.value = "";
        search(1);
      }
    } else if (mode === "auto")
      preferred.has(id) ? preferred.delete(id) : preferred.add(id);
    else
      rules.push({
        id: crypto.randomUUID(),
        mainId: selected,
        productId: id,
        enabled: true,
        kind: "standard",
        value: 0,
        startsAt: null,
        endsAt: null,
      });
    draw();
  };
  function move(from, to) {
    if (from === null || from === to) return;
    rules.splice(to, 0, rules.splice(from, 1)[0]);
    drag = null;
    draw();
  }
  board.ondragstart = (e) => {
    drag = +e.target.closest("article").dataset.rule;
    e.dataTransfer.setData("text/plain", String(drag));
  };
  board.ondragend = () => (drag = null);
  board.ondragover = (e) => {
    if (drag !== null) e.preventDefault();
  };
  board.ondrop = (e) => {
    e.preventDefault();
    const row = e.target.closest("article");
    if (row) move(drag, +row.dataset.rule);
  };
  board.onclick = (e) => {
    const b = e.target.closest("[data-sw]");
    if (!b) return;
    const i = +b.closest("article").dataset.rule;
    if (b.dataset.sw === "delete")
      return confirm(
        "Təklifi sil",
        "Bu təklif saxlandıqdan sonra siyahıdan çıxarılsın?",
        () => {
          rules.splice(i, 1);
          draw();
        },
      );
    move(i, i + (b.dataset.sw === "up" ? -1 : 1));
  };
  board.oninput = (e) => {
    const t = e.target,
      r = rules[t.closest("article").dataset.rule];
    r[t.name] =
      t.type === "datetime-local"
        ? t.value
          ? new Date(t.value).toISOString()
          : null
        : t.type === "checkbox"
          ? t.checked
          : t.type === "number"
            ? +t.value
            : t.value;
    selected = r.mainId;
    if (t.name === "kind")
      r.value =
        t.value === "standard"
          ? 0
          : t.value === "price"
            ? Number(product(r.productId).price) || 1
            : 10;
    if (t.name === "kind" || t.type === "checkbox") draw();
    else preview();
  };
  form.onchange = preview;
  form.onsubmit = async (e) => {
    e.preventDefault();
    for (const n of board.querySelectorAll("input"))
      if (!n.reportValidity()) return;
    if (rules.some((r) => r.endsAt && r.startsAt && r.endsAt <= r.startsAt))
      return toast("Bitmə tarixi başlanğıcdan sonra olmalıdır.", true);
    const f = form.elements;
    const body = {
      offers: rules,
      productIds: [...preferred],
      enabled: f.enabled.checked,
      automatic: f.automatic.checked,
      minPrice: +f.minPrice.value,
      maxPrice: +f.maxPrice.value,
    };
    const save = async () => {
      const b = form.querySelector("button");
      b.disabled = true;
      try {
        await api(path, { method: "PATCH", body });
        toast("Təkliflər saxlanıldı.");
        settings.enabled = body.enabled;
      } catch (e) {
        toast(e.message, true);
      } finally {
        b.disabled = false;
      }
    };
    if (!body.enabled && settings.enabled)
      return confirm(
        "Təklifləri söndür",
        "Bütün əlavə məhsul təklifləri deaktiv edilsin?",
        save,
      );
    await save();
  };
}
