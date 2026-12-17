import { api, esc, icon, money, date, labels, badge } from "./api.js?v=10a78a3e7a99";
import { empty } from "./ui.js?v=316d52710bf4";

const num = (v) => Number(v || 0).toLocaleString("az-AZ");
const shortDate = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(+d)) return String(v);
  return d.toLocaleDateString("az-AZ", { day: "2-digit", month: "short" });
};

function trendMarkup(val, suffix = "əvvəlki dövrlə") {
  if (val === null || val === undefined) {
    return `<span class="ap-trend ap-trend--flat">Müqayisə bazası yoxdur</span>`;
  }
  const n = Number(val);
  const cls = n > 0 ? "ap-trend--up" : n < 0 ? "ap-trend--down" : "ap-trend--flat";
  const arrow = n > 0 ? "↑" : n < 0 ? "↓" : "•";
  return `<span class="ap-trend ${cls}">${arrow} ${n > 0 ? "+" : ""}${n}% <em>${esc(suffix)}</em></span>`;
}

function buildCombinedSeries(sales = [], revenue = []) {
  const map = new Map();
  for (const r of sales) {
    const key = String(r.day).slice(0, 10);
    map.set(key, { day: r.day, count: Number(r.count || 0), amount: 0 });
  }
  for (const r of revenue) {
    const key = String(r.day).slice(0, 10);
    const cur = map.get(key) || { day: r.day, count: 0, amount: 0 };
    cur.amount = Number(r.amount || 0);
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
}

function renderMainChart(series, mode = "both") {
  if (!series.length) {
    return empty(
      "Bu dövrdə satış məlumatı yoxdur",
      "Real ödənişlər və sifarişlər qeydə alındıqda qrafik avtomatik görünəcək.",
    );
  }
  const W = 720,
    H = 260,
    padL = 58,
    padR = 24,
    padT = 22,
    padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxRev = Math.max(...series.map((p) => p.amount), 100);
  const maxCnt = Math.max(...series.map((p) => p.count), 1);

  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;
  const xAt = (i) =>
    series.length === 1 ? padL + plotW / 2 : padL + i * stepX;
  const yRev = (v) => padT + plotH - (Math.max(0, v) / maxRev) * plotH;
  const yCnt = (v) => padT + plotH - (Math.max(0, v) / maxCnt) * plotH;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = (padT + plotH * (1 - f)).toFixed(1);
      const label =
        mode === "orders"
          ? num(Math.round(maxCnt * f))
          : money(Math.round(maxRev * f));
      return `<line class="ap-grid-line" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"/><text class="ap-axis-y" x="${padL - 8}" y="${Number(y) + 3}" text-anchor="end">${esc(label)}</text>`;
    })
    .join("");

  const showRev = mode === "both" || mode === "revenue";
  const showCnt = mode === "both" || mode === "orders";

  const revPts = series.map((p, i) => [xAt(i), yRev(p.amount)]);
  const cntPts = series.map((p, i) => [xAt(i), yCnt(p.count)]);

  const linePath = (pts) =>
    pts
      .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");

  const areaPath = (pts) => {
    if (!pts.length) return "";
    const baseY = (padT + plotH).toFixed(1);
    return `${linePath(pts)} L${pts.at(-1)[0].toFixed(1)} ${baseY} L${pts[0][0].toFixed(1)} ${baseY} Z`;
  };

  const barW = Math.max(8, Math.min(26, (plotW / Math.max(series.length, 1)) * 0.42));
  const bars = showCnt
    ? series
        .map((p, i) => {
          const x = xAt(i) - barW / 2;
          const y = yCnt(p.count);
          const h = Math.max(2, padT + plotH - y);
          return `<rect class="ap-chart-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4"/>`;
        })
        .join("")
    : "";

  const labelStep = Math.max(1, Math.ceil(series.length / 7));
  const xLabels = series
    .map((p, i) => {
      if (i !== 0 && i !== series.length - 1 && i % labelStep !== 0) return "";
      return `<text class="ap-axis-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(shortDate(p.day))}</text>`;
    })
    .join("");

  const hitTargets = series
    .map((p, i) => {
      const cx = xAt(i);
      const cy = showRev ? yRev(p.amount) : yCnt(p.count);
      return `<g class="ap-point-hit" tabindex="0" data-tip-title="${esc(shortDate(p.day))}" data-tip-rev="${esc(money(p.amount))}" data-tip-cnt="${num(p.count)} sifariş">
        <line class="ap-hover-guide" x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + plotH}"/>
        ${showRev ? `<circle class="ap-dot ap-dot--rev" cx="${cx.toFixed(1)}" cy="${yRev(p.amount).toFixed(1)}" r="4.5"/>` : ""}
        ${showCnt && mode === "orders" ? `<circle class="ap-dot ap-dot--cnt" cx="${cx.toFixed(1)}" cy="${yCnt(p.count).toFixed(1)}" r="4.5"/>` : ""}
        <rect class="ap-hit-zone" x="${(cx - Math.max(14, stepX / 2)).toFixed(1)}" y="${padT}" width="${Math.max(28, stepX).toFixed(1)}" height="${plotH}" fill="transparent"/>
      </g>`;
    })
    .join("");

  return `<div class="ap-chart-wrap" data-ap-chart>
    <svg class="ap-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gəlir və sifariş qrafiki">
      <defs>
        <linearGradient id="apRevGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffd600" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#ffd600" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${gridLines}
      ${bars}
      ${showRev && revPts.length > 1 ? `<path class="ap-chart-area" d="${areaPath(revPts)}" fill="url(#apRevGrad)"/>` : ""}
      ${showRev && revPts.length > 1 ? `<path class="ap-chart-line" d="${linePath(revPts)}"/>` : ""}
      ${xLabels}
      ${hitTargets}
    </svg>
    <div class="ap-tooltip" data-ap-tooltip hidden></div>
  </div>`;
}

function renderStatusDonut(current) {
  const completed = Number(current.completed || 0);
  const pending = Number(current.pending || 0);
  const cancelled = Number(current.cancelled || 0);
  const total = Number(current.orders || 0);
  const other = Math.max(0, total - completed - pending - cancelled);

  const slices = [
    { label: "Tamamlanmış", value: completed, color: "#22c55e" },
    { label: "Gözləyən", value: pending, color: "#ffd600" },
    { label: "Ləğv edilmiş", value: cancelled, color: "#ef4444" },
    ...(other > 0 ? [{ label: "Digər / İcrada", value: other, color: "#64748b" }] : []),
  ];

  const sum = slices.reduce((a, s) => a + s.value, 0);
  if (!sum) {
    return empty("Sifariş statusu yoxdur", "Seçilən dövrdə sifariş qeydə alınmayıb.");
  }

  const r = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const rings = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const pct = s.value / sum;
      const len = pct * circ;
      const seg = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" stroke-linecap="butt"><title>${esc(s.label)}: ${num(s.value)} (${Math.round(pct * 100)}%)</title></circle>`;
      offset += len;
      return seg;
    })
    .join("");

  return `<div class="ap-donut-layout">
    <div class="ap-donut-visual">
      <svg viewBox="0 0 180 180" class="ap-donut-svg" role="img" aria-label="Sifariş statusları">
        <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--a-soft)" stroke-width="18"/>
        <g transform="rotate(-90 90 90)">${rings}</g>
      </svg>
      <div class="ap-donut-center">
        <strong>${num(total)}</strong>
        <span>Sifariş</span>
      </div>
    </div>
    <ul class="ap-legend">
      ${slices
        .map((s) => {
          const pct = sum ? Math.round((s.value / sum) * 100) : 0;
          return `<li>
            <span class="ap-legend-dot" style="background:${s.color}"></span>
            <span class="ap-legend-name">${esc(s.label)}</span>
            <strong>${num(s.value)}</strong>
            <small>${pct}%</small>
          </li>`;
        })
        .join("")}
    </ul>
  </div>`;
}

function renderRankedBars(items, valueLabel = "satış", emptyTitle = "Məlumat yoxdur") {
  if (!items || !items.length) {
    return empty(emptyTitle, "Real əməliyyatlar olduqda burada görünəcək.");
  }
  const max = Math.max(...items.map((x) => Number(x.count || x.value || 0)), 1);
  const sum = items.reduce((a, x) => a + Number(x.count || x.value || 0), 0) || 1;
  return `<ul class="ap-rank-list">${items
    .map((item, idx) => {
      const val = Number(item.count ?? item.value ?? 0);
      const pct = Math.max(4, Math.round((val / max) * 100));
      const share = Math.round((val / sum) * 100);
      return `<li>
        <div class="ap-rank-top">
          <span class="ap-rank-num">${String(idx + 1).padStart(2, "0")}</span>
          <strong class="ap-rank-name">${esc(item.name || item.label)}</strong>
          <span class="ap-rank-val">${item.formatted ? esc(item.formatted) : `${num(val)} ${valueLabel}`} <small>(${share}%)</small></span>
        </div>
        <div class="ap-rank-track"><span style="width:${pct}%"></span></div>
      </li>`;
    })
    .join("")}</ul>`;
}

function renderRegistrationChart(customers = []) {
  if (!customers.length) {
    return empty(
      "Yeni qeydiyyat yoxdur",
      "Yeni istifadəçilər qeydiyyatdan keçdikcə dinamika burada göstəriləcək.",
    );
  }
  const buckets = new Map();
  for (const c of customers) {
    if (!c.created_at) continue;
    const day = new Date(c.created_at).toISOString().slice(0, 10);
    buckets.set(day, (buckets.get(day) || 0) + 1);
  }
  const pts = [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([day, count]) => ({ day, count }));

  if (!pts.length) return empty("Qeydiyyat tarixi yoxdur");
  const max = Math.max(...pts.map((p) => p.count), 1);

  return `<div class="ap-mini-bars" role="img" aria-label="Yeni qeydiyyatlar qrafiki">
    ${pts
      .map((p) => {
        const h = Math.max(10, Math.round((p.count / max) * 100));
        return `<div class="ap-mini-bar" title="${esc(shortDate(p.day))}: ${num(p.count)} istifadəçi">
          <span class="ap-mini-bar__val">${num(p.count)}</span>
          <div class="ap-mini-bar__col"><i style="height:${h}%"></i></div>
          <small>${esc(shortDate(p.day))}</small>
        </div>`;
      })
      .join("")}
  </div>`;
}

function renderPaymentMethods(payments = []) {
  if (!payments.length) {
    return empty(
      "Ödəniş məlumatı yoxdur",
      "Təsdiqlənmiş ödənişlər əsasında metod bölgüsü burada görünəcək.",
    );
  }
  const map = new Map();
  for (const p of payments) {
    const key = String(p.provider || "Digər").trim() || "Digər";
    const cur = map.get(key) || { name: key, value: 0, amount: 0 };
    cur.value += 1;
    cur.amount += Number(p.amount_cents || 0);
    map.set(key, cur);
  }
  const items = [...map.values()]
    .sort((a, b) => b.amount - a.amount || b.value - a.value)
    .slice(0, 6)
    .map((x) => ({
      name: x.name,
      value: x.value,
      formatted: `${money(x.amount)} · ${num(x.value)} əməl.`,
    }));
  return renderRankedBars(items, "əməl.", "Ödəniş metodu yoxdur");
}

function wireTooltips(root) {
  root.querySelectorAll("[data-ap-chart]").forEach((wrap) => {
    const tip = wrap.querySelector("[data-ap-tooltip]");
    if (!tip) return;
    const show = (hit, clientX, clientY) => {
      const rect = wrap.getBoundingClientRect();
      tip.innerHTML = `<strong>${esc(hit.dataset.tipTitle)}</strong><div><span>Gəlir:</span><b>${esc(hit.dataset.tipRev)}</b></div><div><span>Sifariş:</span><b>${esc(hit.dataset.tipCnt)}</b></div>`;
      tip.hidden = false;
      const left = Math.min(
        rect.width - tip.offsetWidth - 10,
        Math.max(10, clientX - rect.left + 14),
      );
      const top = Math.max(10, clientY - rect.top - tip.offsetHeight - 10);
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    };
    wrap.addEventListener("mousemove", (e) => {
      const hit = e.target.closest(".ap-point-hit");
      if (!hit) {
        tip.hidden = true;
        return;
      }
      show(hit, e.clientX, e.clientY);
    });
    wrap.addEventListener("mouseleave", () => {
      tip.hidden = true;
    });
    wrap.addEventListener("focusin", (e) => {
      const hit = e.target.closest(".ap-point-hit");
      if (!hit) return;
      const box = hit.getBoundingClientRect();
      show(hit, box.left + box.width / 2, box.top + 24);
    });
    wrap.addEventListener("focusout", () => {
      tip.hidden = true;
    });
  });
}

export async function renderDashboardPro({
  main,
  module,
  state,
  allowed,
  moduleBy,
  route,
  link,
  heading,
  isCurrent,
  onPeriodChange,
}) {
  const params = new URLSearchParams({ period: state.period });
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);

  const needsMonth = state.period !== "month";
  const [mainRes, monthRes, payRes, custRes] = await Promise.allSettled([
    api("admin/" + module.id + "?" + params),
    needsMonth ? api("admin/" + module.id + "?period=month") : Promise.resolve(null),
    allowed("payments", "read") ? api("admin/payments?limit=100") : Promise.resolve(null),
    allowed("customers", "read") ? api("admin/customers?limit=100") : Promise.resolve(null),
  ]);

  if (!isCurrent()) return;
  if (mainRes.status === "rejected") throw mainRes.reason;

  const d = mainRes.value;
  const monthRevenue =
    state.period === "month"
      ? d.current.revenue
      : monthRes.status === "fulfilled" && monthRes.value
        ? monthRes.value.current.revenue
        : d.current.revenue;

  const paymentItems =
    payRes.status === "fulfilled" && payRes.value?.items ? payRes.value.items : [];
  const customerPayload =
    custRes.status === "fulfilled" && custRes.value ? custRes.value : null;
  const totalUsers = customerPayload?.total ?? d.current.customers;
  const regCustomers = customerPayload?.items?.length
    ? customerPayload.items
    : d.customers || [];

  const outOfStockCount = (d.lowStock || []).filter(
    (p) => Number(p.stock) <= 0,
  ).length;
  const bonusTurnover = d.finance?.bonusRedeemedCents ?? 0;
  const activeUsers = d.finance?.activeCustomers ?? 0;
  const combinedSeries = buildCombinedSeries(d.sales, d.revenue);

  const periods = [
    ["today", "Bu gün"],
    ["7", "Son 7 gün"],
    ["30", "Son 30 gün"],
    ["month", "Bu ay"],
    ["custom", "Xüsusi"],
  ];

  const kpis = [
    {
      label: "Ümumi dövriyyə",
      value: money(d.current.revenue),
      icon: "wallet-cards",
      meta: trendMarkup(d.comparison.revenue),
      accent: "gold",
    },
    {
      label: "Bugünkü satışlar",
      value: money(d.current.today),
      icon: "trending-up",
      meta: trendMarkup(d.comparison.today, "dünənlə"),
    },
    {
      label: "Bu ayın gəliri",
      value: money(monthRevenue),
      icon: "sparkles",
      meta: `<span class="ap-trend ap-trend--flat">Cari təqvim ayı</span>`,
    },
    {
      label: "Ümumi sifariş sayı",
      value: num(d.current.orders),
      icon: "shopping-bag",
      meta: trendMarkup(d.comparison.orders),
    },
    {
      label: "Gözləyən sifarişlər",
      value: num(d.current.pending),
      icon: "clock",
      meta: trendMarkup(d.comparison.pending),
      accent: d.current.pending > 0 ? "warn" : "",
    },
    {
      label: "Ümumi istifadəçilər",
      value: num(totalUsers),
      icon: "users-round",
      meta: `<span class="ap-trend ap-trend--flat">Dövrdə yeni: +${num(d.current.customers)}</span>`,
    },
    {
      label: "Aktiv istifadəçilər",
      value: num(activeUsers),
      icon: "user-round-plus",
      meta: `<span class="ap-trend ap-trend--flat">Seçilən dövrdə aktiv</span>`,
    },
    {
      label: "Məhsul sayı",
      value: num(d.current.products),
      icon: "layers-2",
      meta: `<span class="ap-trend ap-trend--flat">Kataloqda mövcud</span>`,
    },
    {
      label: "Stokda olmayan",
      value: num(outOfStockCount),
      icon: "info",
      meta: `<span class="ap-trend ${outOfStockCount > 0 ? "ap-trend--down" : "ap-trend--up"}">${outOfStockCount > 0 ? "Ehtiyat yenilənməlidir" : "Stok vəziyyəti normaldır"}</span>`,
      accent: outOfStockCount > 0 ? "danger" : "",
    },
    {
      label: "Ümumi bonus dövriyyəsi",
      value: money(bonusTurnover),
      icon: "gift",
      meta: `<span class="ap-trend ap-trend--flat">Sifarişlərdə istifadə edilən</span>`,
    },
  ];

  const chartMode = state.chartMode || "both";

  const panel = (title, body, subtitle = "", extra = "") => `<section class="a-panel ap-card">
    <div class="a-panel-header">
      <div>
        <h2>${esc(title)}</h2>
        ${subtitle ? `<small>${esc(subtitle)}</small>` : ""}
      </div>
      ${extra}
    </div>
    <div class="a-panel-body">${body}</div>
  </section>`;

  const simpleList = (rows, renderRow, emptyTitle = "Məlumat yoxdur") =>
    rows.length
      ? `<ul class="a-simple-list">${rows.map((r) => `<li>${renderRow(r)}</li>`).join("")}</ul>`
      : empty(emptyTitle, "Real əməliyyatlar baş verdikdə burada görünəcək.");

  main.innerHTML =
    heading(
      module,
      `<div class="ap-period-pills" role="group" aria-label="Tarix aralığı">
        ${periods
          .map(
            ([val, label]) =>
              `<button type="button" class="ap-pill ${state.period === val ? "is-active" : ""}" data-ap-period="${val}">${label}</button>`,
          )
          .join("")}
      </div>`,
      "Real sifariş, ödəniş, müştəri və stok göstəriciləri üzrə vahid idarəetmə mərkəzi.",
    ) +
    `<form class="a-range ap-custom-range" data-range ${state.period !== "custom" ? "hidden" : ""}>
      <input type="hidden" name="period" value="custom">
      <label>Başlanğıc<input type="date" name="from" value="${esc(state.from || "")}"></label>
      <label>Son<input type="date" name="to" value="${esc(state.to || "")}"></label>
      <button class="a-button a-button--primary" type="submit">Tətbiq et</button>
    </form>` +
    `<div class="ap-kpi-grid">${kpis
      .map(
        (k) => `<article class="a-stat ap-kpi ${k.accent ? "ap-kpi--" + k.accent : ""}">
          <div class="a-stat-top">
            <span>${esc(k.label)}</span>
            <span class="a-stat-icon">${icon(k.icon)}</span>
          </div>
          <strong>${esc(k.value)}</strong>
          ${k.meta}
        </article>`,
      )
      .join("")}</div>` +
    `<div class="ap-charts-primary">
      ${panel(
        "Gəlir və sifariş dinamikası",
        `<div data-ap-main-chart>${renderMainChart(combinedSeries, chartMode)}</div>`,
        "Təsdiqlənmiş ödənişlər və ödənilmiş sifarişlər üzrə gündəlik müqayisə",
        `<div class="ap-chart-tabs" role="group" aria-label="Qrafik rejimi">
          <button type="button" class="ap-tab ${chartMode === "both" ? "is-active" : ""}" data-ap-chart-mode="both">Müqayisə</button>
          <button type="button" class="ap-tab ${chartMode === "revenue" ? "is-active" : ""}" data-ap-chart-mode="revenue">Gəlir</button>
          <button type="button" class="ap-tab ${chartMode === "orders" ? "is-active" : ""}" data-ap-chart-mode="orders">Sifarişlər</button>
        </div>`,
      )}
      ${panel("Sifariş statusları", renderStatusDonut(d.current), "Tamamlanmış, gözləyən və ləğv edilmiş bölgü")}
    </div>` +
    `<div class="ap-charts-secondary">
      ${panel("Ən çox satılan məhsullar", renderRankedBars(d.best, "satış", "Satış qeydə alınmayıb"), "Seçilən dövr üzrə top 5 məhsul")}
      ${panel("Ən populyar kateqoriyalar", renderRankedBars(d.categories, "satış", "Kateqoriya satışı yoxdur"), "Kateqoriyalar üzrə satış payı")}
      ${panel("Yeni qeydiyyatdan keçən istifadəçilər", renderRegistrationChart(regCustomers), "Son qeydiyyatların tarix üzrə paylanması")}
      ${panel("Ödəniş metodları statistikası", renderPaymentMethods(paymentItems), "Real ödəniş əməliyyatlarına görə bölgü")}
    </div>` +
    (d.finance
      ? `<section class="a-panel ap-card ap-finance">
          <div class="a-panel-header">
            <div>
              <h2>Maliyyə xülasəsi</h2>
              <small>${esc(d.finance.note || "Real təsdiqlənmiş maliyyə göstəriciləri")}</small>
            </div>
          </div>
          <div class="a-panel-body">
            <div class="ap-finance-grid">${[
              ["Təsdiqlənmiş ödənişlər", money(d.finance.capturedCents)],
              ["Geri ödənişlər", money(d.finance.refundCents)],
              [
                "Maya dəyəri",
                money(d.finance.costCents) +
                  (d.finance.missingCostItems
                    ? ` (${d.finance.missingCostItems} boş)`
                    : ""),
              ],
              [
                "Ödəniş komissiyaları",
                money(d.finance.feeCents) +
                  (d.finance.missingPaymentFees
                    ? ` (${d.finance.missingPaymentFees} boş)`
                    : ""),
              ],
              ["İstifadə edilmiş bonus", money(d.finance.bonusRedeemedCents)],
              [
                "Xalis mənfəət",
                d.finance.netProfitCents === null
                  ? "Məlumat çatışmır"
                  : money(d.finance.netProfitCents),
              ],
            ]
              .map(
                ([lbl, val]) =>
                  `<div class="ap-finance-item"><span>${esc(lbl)}</span><strong>${esc(val)}</strong></div>`,
              )
              .join("")}</div>
          </div>
        </section>`
      : "") +
    `<div class="ap-ops-grid">
      ${panel(
        "Son sifarişlər",
        simpleList(
          d.recent || [],
          (r) =>
            `<div>${link("DGN-" + r.number, route("orders", r.id))}<small>${esc(r.name)} · ${date(r.created_at)}</small></div><div class="ap-list-end"><strong>${money(r.total_cents)}</strong>${badge(r.status)}</div>`,
          "Hələ sifariş yoxdur",
        ),
        "Son 5 sifariş",
        allowed("orders", "read") ? `<a class="a-button" href="${route("orders")}" data-route>Hamısı</a>` : "",
      )}
      ${panel(
        "Ehtiyatı azalan məhsullar",
        simpleList(
          d.lowStock || [],
          (r) =>
            `<div><strong>${esc(r.name)}</strong><small>${labels[r.delivery] || "Manual"} çatdırılma</small></div><span class="a-badge ${Number(r.stock) <= 0 ? "is-danger" : "is-warn"}">${num(r.stock)} ədəd</span>`,
          "Stok problemi yoxdur",
        ),
        "Kritik stok səviyyəsi",
        allowed("products", "read") ? `<a class="a-button" href="${route("products")}" data-route>Məhsullar</a>` : "",
      )}
      ${panel(
        "Son administrator fəaliyyətləri",
        simpleList(
          d.activity || [],
          (r) =>
            `<div><strong>${esc(r.actor_name)}</strong><small>${esc(labels[r.action] || r.action)} · ${esc(moduleBy(r.resource)?.title || r.resource)}</small></div><small class="ap-muted-time">${date(r.created_at)}</small>`,
          "Fəaliyyət qeydi yoxdur",
        ),
        "Son audit qeydləri",
        allowed("audit", "read") ? `<a class="a-button" href="${route("audit")}" data-route>Jurnal</a>` : "",
      )}
    </div>`;

  wireTooltips(main);

  main.querySelectorAll("[data-ap-period]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.apPeriod;
      if (next === "custom") {
        state.period = "custom";
        main.querySelectorAll("[data-ap-period]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.apPeriod === "custom"),
        );
        const form = main.querySelector(".ap-custom-range");
        if (form) form.hidden = false;
        return;
      }
      onPeriodChange(next);
    });
  });

  main.querySelectorAll("[data-ap-chart-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.chartMode = btn.dataset.apChartMode;
      main.querySelectorAll("[data-ap-chart-mode]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.apChartMode === state.chartMode),
      );
      const host = main.querySelector("[data-ap-main-chart]");
      if (host) {
        host.innerHTML = renderMainChart(combinedSeries, state.chartMode);
        wireTooltips(host);
      }
    });
  });
}
