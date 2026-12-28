import { api, esc, icon, money, date, labels, badge } from "./api.js?v=30c70c0169cd";
import { empty } from "./ui.js?v=bfeb11417de5";

const num = (v) => Number(v || 0).toLocaleString("az-AZ");
const points = (v) => `${num(v)} xal`;

function formatBucket(iso, unit) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return String(iso);
  if (unit === "hour")
    return d.toLocaleTimeString("az-AZ", { hour: "2-digit", minute: "2-digit", timeZone:"Asia/Baku" });
  if (unit === "month")
    return d.toLocaleDateString("az-AZ", { month: "2-digit", year: "2-digit", timeZone:"Asia/Baku" });
  return d.toLocaleDateString("az-AZ", { day: "2-digit", month: "2-digit", timeZone:"Asia/Baku" });
}

const reportSections = [
  ["finance", "Maliyyə"], ["orders", "Sifarişlər"], ["stock", "Məhsul və stok"],
  ["customers", "Müştərilər"], ["activity", "Son fəaliyyət"],
];

function spark(series, field) {
  const values = series.map(point => Number(point[field]));
  if (values.length < 2 || !values.every(Number.isFinite)) return "";
  const low = Math.min(...values), span = Math.max(...values) - low;
  if (!span) return "";
  const points = values.map((value,i) => `${(i*88/(values.length-1)).toFixed(1)},${(28-24*(value-low)/span).toFixed(1)}`).join(" ");
  return `<svg class="studio-spark" viewBox="0 0 90 32" aria-hidden="true"><polyline points="${points}" /></svg>`;
}

function arrangeOverview(main, state, series = []) {
  const grid = main.querySelector(".ap-kpi-grid");
  const metrics = [...grid.children];
  const period = main.querySelector(".ap-period-strip");
  const hero = document.createElement("section");
  hero.className = "studio-overview";
  hero.setAttribute("aria-label","Gəlir icmalı");
  grid.before(hero);
  hero.append(metrics[0],period);
  for (const [index, field] of [[0,"revenue"],[1,"turnover"],[4,"orders"]]) {
    metrics[index].insertAdjacentHTML("beforeend", spark(series,field));
  }
  const sections = [...main.querySelectorAll(".ap-section-label")];
  const activity = main.querySelector(".ap-charts-secondary:last-child");
  const controls = document.createElement("nav");
  controls.className = "studio-reports";
  controls.setAttribute("aria-label","Analitika bölmələri");
  grid.after(controls);
  const panels = reportSections.map(([key,title],index) => {
    const first = sections[index] || activity;
    const wrapper = document.createElement("section");
    wrapper.id = "report-"+key;
    wrapper.className = "studio-report";
    wrapper.setAttribute("aria-label",title);
    first.before(wrapper);
    let next = first;
    while(next && next !== sections[index+1] && (index===4 || next!==activity)) {
      const following = next.nextElementSibling;
      wrapper.append(next);
      next = following;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.setAttribute("aria-controls",wrapper.id);
    controls.append(button);
    button.onclick = () => select(key);
    return {key,wrapper,button};
  });
  const customers = document.createElement("div");
  customers.className = "ap-kpi-grid studio-context-metrics";
  customers.append(metrics[6],metrics[7]);
  panels[3].wrapper.prepend(customers);
  const orders = document.createElement("div");
  orders.className = "studio-order-metric";
  orders.append(metrics[5]);
  panels[1].wrapper.prepend(orders);
  function select(key) {
    state.dashboardSection = key;
    for (const panel of panels) {
      panel.wrapper.hidden = panel.key !== key;
      panel.button.setAttribute("aria-pressed",String(panel.key===key));
    }
  }
  select(panels.some(p => p.key===state.dashboardSection) ? state.dashboardSection : "finance");
}

function animateTotals(main, current, orders) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const totals = [
    [current.revenue, money], [current.turnover, money], [current.netProfit, money],
    [current.bonusSpent, points], [orders.total, num],
  ];
  const nodes = [...main.querySelectorAll(".studio-overview .ap-kpi > strong, .ap-kpi-grid--4 .ap-kpi > strong")];
  const active = nodes.flatMap((node, index) => {
    const [amount, format] = totals[index];
    if (!amount || !Number.isFinite(amount)) return [];
    const value = document.createElement("span");
    value.className = "studio-count";
    value.setAttribute("aria-hidden", "true");
    node.dataset.finalValue = node.textContent;
    node.setAttribute("aria-label", node.textContent);
    node.replaceChildren(value);
    return [{node, value, amount, format}];
  });
  if (!active.length) return;
  const start = performance.now();
  function frame(now) {
    const progress = Math.min(1, Math.max(0, (now-start)/270));
    for (const {node, value, amount, format} of active) {
      if (progress === 1) {
        node.textContent = node.dataset.finalValue;
        delete node.dataset.finalValue;
        node.removeAttribute("aria-label");
      } else {
        value.textContent = format(Math.round(amount*(1-(1-progress)**3)));
      }
    }
    if (progress < 1 && active[0].node.isConnected) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function trendBadge(val, suffix = "əvvəlki dövrlə") {
  if (val === null || val === undefined) {
    return `<span class="ap-trend ap-trend--flat">Müqayisə üçün məlumat yoxdur</span>`;
  }
  const n = Number(val);
  const cls =
    n > 0 ? "ap-trend--up" : n < 0 ? "ap-trend--down" : "ap-trend--flat";
  const arrow = n > 0 ? "↑" : n < 0 ? "↓" : "•";
  return `<span class="ap-trend ${cls}">${arrow} ${n > 0 ? "+" : ""}${n}% <em>${esc(suffix)}</em></span>`;
}

function progressBar(label, valueText, pct, tone = "gold") {
  const safe = Math.max(0, Math.min(100, Number(pct || 0)));
  return `<div class="ap-prog">
    <div class="ap-prog__head">
      <span>${esc(label)}</span>
      <strong>${esc(valueText)}</strong>
    </div>
    <div class="ap-prog__track"><span class="ap-prog__fill ap-prog__fill--${tone}" style="width:${safe}%"></span></div>
  </div>`;
}

/* ---------- 1. Revenue Area Chart (Current vs Previous Period) ---------- */
function renderRevenueAreaChart(series = [], prevSeries = [], unit = "day") {
  if (!series.length || !series.some((p) => p.revenue !== 0 || p.turnover !== 0)) {
    return empty(
      "Bu dövrdə gəlir qeydə alınmayıb",
      "Təsdiqlənmiş ödənişlər olduqda gəlir qrafiki burada görünəcək.",
    );
  }
  const W = 740,
    H = 260,
    padL = 62,
    padR = 20,
    padT = 22,
    padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = [
    ...series.map((p) => Math.max(0, p.revenue)),
    ...prevSeries.map((p) => Math.max(0, p.revenue)),
  ];
  const maxVal = Math.max(...allVals, 100);
  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;
  const xAt = (i) =>
    series.length === 1 ? padL + plotW / 2 : padL + i * stepX;
  const yAt = (v) => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = (padT + plotH * (1 - f)).toFixed(1);
      return `<line class="ap-grid-line" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"/><text class="ap-axis-y" x="${padL - 8}" y="${Number(y) + 3}" text-anchor="end">${esc(money(Math.round(maxVal * f)))}</text>`;
    })
    .join("");

  const curPts = series.map((p, i) => [xAt(i), yAt(p.revenue)]);
  const prevPts = series.map((_, i) => [
    xAt(i),
    yAt(prevSeries[i]?.revenue || 0),
  ]);

  const toLine = (pts) =>
    pts
      .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(" ");
  const toArea = (pts) =>
    pts.length > 1
      ? `${toLine(pts)} L${pts.at(-1)[0].toFixed(1)} ${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const labelStep = Math.max(1, Math.ceil(series.length / 8));
  const xLabels = series
    .map((p, i) =>
      i === 0 || i === series.length - 1 || (i % labelStep === 0 && series.length - 1 - i >= labelStep * 0.75)
        ? `<text class="ap-axis-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(formatBucket(p.bucket, unit))}</text>`
        : "",
    )
    .join("");

  const hits = series
    .map((p, i) => {
      const cx = xAt(i);
      const cy = yAt(p.revenue);
      const pv = prevSeries[i]?.revenue ?? 0;
      const rows = JSON.stringify([
        ["Gəlir", money(p.revenue)],
        ["Dövriyyə", money(p.turnover)],
        ["Əvvəlki dövr", money(pv)],
      ]);
      return `<g class="ap-point-hit" tabindex="0" data-tip-title="${esc(formatBucket(p.bucket, unit))}" data-tip-rows="${esc(rows)}">
        <line class="ap-hover-guide" x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + plotH}"/>
        <circle class="ap-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4"/>
        <rect x="${(cx - Math.max(12, stepX / 2)).toFixed(1)}" y="${padT}" width="${Math.max(24, stepX).toFixed(1)}" height="${plotH}" fill="transparent"/>
      </g>`;
    })
    .join("");

  return `<div class="ap-chart-legend">
      <span><i style="background:#ffd600"></i>Cari dövr gəliri</span>
      <span><i class="is-dashed"></i>Əvvəlki dövr müqayisəsi</span>
    </div>
    <div class="ap-chart-wrap" data-ap-chart>
      <svg class="ap-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gəlirlərin zaman üzrə dəyişmə qrafiki">
        <defs>
          <linearGradient id="apRevAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffd600" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#ffd600" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${grid}
        ${prevPts.length > 1 ? `<path class="ap-chart-line ap-chart-line--prev" d="${toLine(prevPts)}"/>` : ""}
        ${toArea(curPts) ? `<path class="ap-chart-area" d="${toArea(curPts)}" fill="url(#apRevAreaGrad)"/>` : ""}
        ${curPts.length > 1 ? `<path class="ap-chart-line" d="${toLine(curPts)}"/>` : ""}
        ${xLabels}
        ${hits}
      </svg>
      <div class="ap-tooltip" data-ap-tooltip hidden></div>
    </div>`;
}

/* ---------- 2. Orders Dynamics Line + Bar Chart ---------- */
function renderOrdersLineChart(series = [], unit = "day") {
  if (!series.length || !series.some((p) => p.orders > 0)) {
    return empty(
      "Bu dövrdə sifariş qeydə alınmayıb",
      "Sifarişlər yarandıqca dinamika burada göstəriləcək.",
    );
  }
  const W = 740,
    H = 245,
    padL = 44,
    padR = 20,
    padT = 20,
    padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(...series.map((p) => p.orders), 4);
  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;
  const xAt = (i) =>
    series.length === 1 ? padL + plotW / 2 : padL + i * stepX;
  const yAt = (v) => padT + plotH - (Math.max(0, v) / maxVal) * plotH;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = (padT + plotH * (1 - f)).toFixed(1);
      return `<line class="ap-grid-line" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"/><text class="ap-axis-y" x="${padL - 8}" y="${Number(y) + 3}" text-anchor="end">${num(Math.round(maxVal * f))}</text>`;
    })
    .join("");

  const barW = Math.max(6, Math.min(22, (plotW / Math.max(series.length, 1)) * 0.44));
  const bars = series
    .map((p, i) => {
      const x = xAt(i) - barW / 2;
      const y = yAt(p.completed);
      const h = Math.max(p.completed ? 3 : 0, padT + plotH - y);
      return h
        ? `<rect class="ap-chart-bar ap-chart-bar--green" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`
        : "";
    })
    .join("");

  const pts = series.map((p, i) => [xAt(i), yAt(p.orders)]);
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");

  const labelStep = Math.max(1, Math.ceil(series.length / 8));
  const xLabels = series
    .map((p, i) =>
      i === 0 || i === series.length - 1 || (i % labelStep === 0 && series.length - 1 - i >= labelStep * 0.75)
        ? `<text class="ap-axis-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(formatBucket(p.bucket, unit))}</text>`
        : "",
    )
    .join("");

  const hits = series
    .map((p, i) => {
      const cx = xAt(i);
      const cy = yAt(p.orders);
      const rows = JSON.stringify([
        ["Ümumi sifariş", num(p.orders)],
        ["Tamamlanmış", num(p.completed)],
        ["Ləğv edilmiş", num(p.cancelled)],
      ]);
      return `<g class="ap-point-hit" tabindex="0" data-tip-title="${esc(formatBucket(p.bucket, unit))}" data-tip-rows="${esc(rows)}">
        <line class="ap-hover-guide" x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + plotH}"/>
        <circle class="ap-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.8"/>
        <rect x="${(cx - Math.max(12, stepX / 2)).toFixed(1)}" y="${padT}" width="${Math.max(24, stepX).toFixed(1)}" height="${plotH}" fill="transparent"/>
      </g>`;
    })
    .join("");

  return `<div class="ap-chart-legend">
      <span><i style="background:#ffd600"></i>Ümumi sifarişlər</span>
      <span><i style="background:#22c55e"></i>Tamamlanmış</span>
    </div>
    <div class="ap-chart-wrap" data-ap-chart>
      <svg class="ap-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sifariş dinamikası qrafiki">
        ${grid}
        ${bars}
        ${pts.length > 1 ? `<path class="ap-chart-line" d="${line}"/>` : ""}
        ${xLabels}
        ${hits}
      </svg>
      <div class="ap-tooltip" data-ap-tooltip hidden></div>
    </div>`;
}

/* ---------- 3. Customer Growth Area + Bar Chart ---------- */
function renderCustomerGrowthChart(growth = [], unit = "day") {
  if (!growth.length || !growth.some((p) => p.total > 0 || p.newCustomers > 0)) {
    return empty(
      "Müştəri artımı məlumatı yoxdur",
      "Yeni qeydiyyatlar olduqda artım qrafiki burada görünəcək.",
    );
  }
  const W = 740,
    H = 235,
    padL = 48,
    padR = 20,
    padT = 20,
    padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxTotal = Math.max(...growth.map((p) => p.total), 4);
  const maxNew = Math.max(...growth.map((p) => p.newCustomers), 1);
  const stepX = growth.length > 1 ? plotW / (growth.length - 1) : 0;
  const xAt = (i) =>
    growth.length === 1 ? padL + plotW / 2 : padL + i * stepX;
  const yTot = (v) => padT + plotH - (Math.max(0, v) / maxTotal) * plotH;
  const yNew = (v) => padT + plotH - (Math.max(0, v) / maxNew) * (plotH * 0.55);

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = (padT + plotH * (1 - f)).toFixed(1);
      return `<line class="ap-grid-line" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"/><text class="ap-axis-y" x="${padL - 8}" y="${Number(y) + 3}" text-anchor="end">${num(Math.round(maxTotal * f))}</text>`;
    })
    .join("");

  const barW = Math.max(6, Math.min(20, (plotW / Math.max(growth.length, 1)) * 0.4));
  const bars = growth
    .map((p, i) => {
      if (!p.newCustomers) return "";
      const x = xAt(i) - barW / 2;
      const y = yNew(p.newCustomers);
      const h = Math.max(3, padT + plotH - y);
      return `<rect class="ap-chart-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/>`;
    })
    .join("");

  const pts = growth.map((p, i) => [xAt(i), yTot(p.total)]);
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const area =
    pts.length > 1
      ? `${line} L${pts.at(-1)[0].toFixed(1)} ${(padT + plotH).toFixed(1)} L${pts[0][0].toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const labelStep = Math.max(1, Math.ceil(growth.length / 8));
  const xLabels = growth
    .map((p, i) =>
      i === 0 || i === growth.length - 1 || (i % labelStep === 0 && growth.length - 1 - i >= labelStep * 0.75)
        ? `<text class="ap-axis-x" x="${xAt(i).toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(formatBucket(p.bucket, unit))}</text>`
        : "",
    )
    .join("");

  const hits = growth
    .map((p, i) => {
      const cx = xAt(i);
      const cy = yTot(p.total);
      const rows = JSON.stringify([
        ["Ümumi müştəri", num(p.total)],
        ["Yeni qeydiyyat", "+" + num(p.newCustomers)],
      ]);
      return `<g class="ap-point-hit" tabindex="0" data-tip-title="${esc(formatBucket(p.bucket, unit))}" data-tip-rows="${esc(rows)}">
        <line class="ap-hover-guide" x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + plotH}"/>
        <circle class="ap-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.6"/>
        <rect x="${(cx - Math.max(12, stepX / 2)).toFixed(1)}" y="${padT}" width="${Math.max(24, stepX).toFixed(1)}" height="${plotH}" fill="transparent"/>
      </g>`;
    })
    .join("");

  return `<div class="ap-chart-legend">
      <span><i style="background:#ffd600"></i>Ümumi istifadəçi artımı</span>
      <span><i style="background:var(--a-muted)"></i>Yeni qeydiyyatlar</span>
    </div>
    <div class="ap-chart-wrap" data-ap-chart>
      <svg class="ap-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Müştəri artım qrafiki">
        <defs>
          <linearGradient id="apCustAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffd600" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#ffd600" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${grid}
        ${bars}
        ${area ? `<path class="ap-chart-area" d="${area}" fill="url(#apCustAreaGrad)"/>` : ""}
        ${pts.length > 1 ? `<path class="ap-chart-line" d="${line}"/>` : ""}
        ${xLabels}
        ${hits}
      </svg>
      <div class="ap-tooltip" data-ap-tooltip hidden></div>
    </div>`;
}

/* ---------- Generic Donut Chart ---------- */
function renderDonut(slices, centerValue, centerLabel, emptyTitle) {
  const sum = slices.reduce((a, s) => a + Number(s.value || 0), 0);
  if (!sum) return empty(emptyTitle, "Seçilən dövrdə qeydiyyat yoxdur.");

  const r = 62,
    circ = 2 * Math.PI * r;
  let offset = 0;
  const rings = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const pct = s.value / sum;
      const len = pct * circ;
      const el = `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${esc(s.label)}: ${num(s.value)} (${Math.round(pct * 100)}%)</title></circle>`;
      offset += len;
      return el;
    })
    .join("");

  return `<div class="ap-donut-layout">
    <div class="ap-donut-visual">
      <svg viewBox="0 0 180 180" class="ap-donut-svg" role="img" aria-label="${esc(centerLabel)}">
        <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--a-soft)" stroke-width="18"/>
        <g transform="rotate(-90 90 90)">${rings}</g>
      </svg>
      <div class="ap-donut-center">
        <strong>${esc(centerValue)}</strong>
        <span>${esc(centerLabel)}</span>
      </div>
    </div>
    <ul class="ap-legend">
      ${slices
        .map((s) => {
          const pct = Math.round((s.value / sum) * 100);
          return `<li>
            <span class="ap-legend-dot" style="background:${s.color}"></span>
            <span class="ap-legend-name">${esc(s.label)}</span>
            <strong>${s.extra ? esc(s.extra) : num(s.value)}</strong>
            <small>${pct}%</small>
          </li>`;
        })
        .join("")}
    </ul>
  </div>`;
}

/* ---------- Ranked Bar Chart (Products, Categories, Sources) ---------- */
function renderProductBars(items = [], sortBy = "quantity", emptyTitle = "Satış qeydə alınmayıb") {
  if (!items.length)
    return empty(emptyTitle, "Ödənilmiş sifarişlər olduqda burada görünəcək.");
  const metric = (x) => (sortBy === "revenue" ? Number(x.value || 0) : Number(x.quantity || 0));
  const max = Math.max(...items.map(metric), 1);
  return `<ul class="ap-rank-list">${items
    .map((item, idx) => {
      const pct = Math.max(4, Math.round((metric(item) / max) * 100));
      return `<li>
        <div class="ap-rank-top">
          <span class="ap-rank-num">${String(idx + 1).padStart(2, "0")}</span>
          <strong class="ap-rank-name">${esc(item.name)}</strong>
          <span class="ap-rank-val">${sortBy === "revenue" ? money(item.value) : `${num(item.quantity)} ədəd`} <small>· ${sortBy === "revenue" ? `${num(item.quantity)} ədəd` : money(item.value)}</small></span>
        </div>
        <div class="ap-rank-track"><span style="width:${pct}%"></span></div>
      </li>`;
    })
    .join("")}</ul>`;
}

function renderSourceBars(sources = []) {
  if (!sources.length)
    return empty("Gəlir mənbəyi yoxdur", "Təsdiqlənmiş ödənişlər əsasında bölgü görünəcək.");
  const max = Math.max(...sources.map((s) => s.amount), 1);
  const sum = sources.reduce((a, s) => a + s.amount, 0) || 1;
  return `<ul class="ap-rank-list">${sources
    .map((s, idx) => {
      const pct = Math.max(4, Math.round((s.amount / max) * 100));
      const share = Math.round((s.amount / sum) * 100);
      return `<li>
        <div class="ap-rank-top">
          <span class="ap-rank-num">${String(idx + 1).padStart(2, "0")}</span>
          <strong class="ap-rank-name">${esc(s.provider)}</strong>
          <span class="ap-rank-val">${money(s.amount)} <small>· ${num(s.count)} əməl. (${share}%)</small></span>
        </div>
        <div class="ap-rank-track"><span style="width:${pct}%"></span></div>
      </li>`;
    })
    .join("")}</ul>`;
}

function renderStockStats(stock) {
  const total = Number(stock?.total || 0);
  if (!total)
    return empty("Aktiv məhsul yoxdur", "Kataloqa məhsul əlavə edildikdə stok statistikası görünəcək.");
  const healthy = Number(stock.healthy || 0);
  const low = Number(stock.low || 0);
  const out = Number(stock.out_of_stock || 0);
  const pHealthy = Math.round((healthy / total) * 100);
  const pLow = Math.round((low / total) * 100);
  const pOut = Math.max(0, 100 - pHealthy - pLow);

  return `<div class="ap-stock-bar" aria-label="Stok bölgüsü">
      <span style="width:${pHealthy}%;background:#22c55e" title="Sağlam: ${healthy}"></span>
      <span style="width:${pLow}%;background:#ffd600" title="Azalan: ${low}"></span>
      <span style="width:${pOut}%;background:#ef4444" title="Bitmiş: ${out}"></span>
    </div>
    <div class="ap-prog-stack">
      ${progressBar("Sağlam stok", `${num(healthy)} məhsul (${pHealthy}%)`, pHealthy, "green")}
      ${progressBar("Ehtiyatı azalan", `${num(low)} məhsul (${pLow}%)`, pLow, "gold")}
      ${progressBar("Stokda olmayan", `${num(out)} məhsul (${pOut}%)`, pOut, "danger")}
    </div>`;
}

/* ---------- Interactive Hover / Focus Tooltips ---------- */
function wireTooltips(root) {
  root.querySelectorAll("[data-ap-chart]").forEach((wrap) => {
    const tip = wrap.querySelector("[data-ap-tooltip]");
    if (!tip) return;
    const show = (hit, clientX, clientY) => {
      let rows = [];
      try {
        rows = JSON.parse(hit.dataset.tipRows || "[]");
      } catch {}
      tip.innerHTML =
        `<strong>${esc(hit.dataset.tipTitle)}</strong>` +
        rows
          .map(
            ([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`,
          )
          .join("");
      tip.hidden = false;
      const rect = wrap.getBoundingClientRect();
      const left = Math.min(
        rect.width - tip.offsetWidth - 8,
        Math.max(8, clientX - rect.left + 14),
      );
      const top = Math.max(8, clientY - rect.top - tip.offsetHeight - 10);
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    };
    wrap.addEventListener("pointermove", (e) => {
      const hit = e.target.closest(".ap-point-hit");
      if (!hit) {
        tip.hidden = true;
        return;
      }
      show(hit, e.clientX, e.clientY);
    });
    wrap.addEventListener("pointerdown", (event) => {
      const hit = event.target.closest(".ap-point-hit");
      if (hit) show(hit, event.clientX, event.clientY);
    });
    wrap.addEventListener("mouseleave", () => {
      tip.hidden = true;
    });
    wrap.addEventListener("focusin", (e) => {
      const hit = e.target.closest(".ap-point-hit");
      if (!hit) return;
      const box = hit.getBoundingClientRect();
      show(hit, box.left + box.width / 2, box.top + 20);
    });
    wrap.addEventListener("focusout", () => {
      tip.hidden = true;
    });
  });
}

/* ---------- Main Entry Point ---------- */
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
  const validRanges = ["24h", "7d", "30d", "90d", "12m", "custom"];
  const rangeKey = validRanges.includes(state.period) ? state.period : "30d";
  state.period = rangeKey;

  const insParams = new URLSearchParams({ range: rangeKey });
  if (rangeKey === "custom") {
    if (state.from) insParams.set("from", state.from);
    if (state.to) insParams.set("to", state.to);
  }
  const legacyPeriod =
    rangeKey === "24h"
      ? "today"
      : rangeKey === "7d"
        ? "7"
        : rangeKey === "custom"
          ? "custom"
          : "30";
  const opsParams = new URLSearchParams({ period: legacyPeriod });
  if (legacyPeriod === "custom") {
    if (state.from) opsParams.set("from", state.from);
    if (state.to) opsParams.set("to", state.to);
  }

  const [insRes, opsRes] = await Promise.allSettled([
    api("admin/insights?" + insParams),
    api("admin/" + module.id + "?" + opsParams),
  ]);

  if (!isCurrent()) return;
  if (insRes.status === "rejected" && opsRes.status === "rejected")
    throw insRes.reason;

  const ins = insRes.status === "fulfilled" ? insRes.value : null;
  const ops = opsRes.status === "fulfilled" ? opsRes.value : null;

  const ranges = [
    ["24h", "24 saat"],
    ["7d", "7 gün"],
    ["30d", "30 gün"],
    ["90d", "90 gün"],
    ["12m", "12 ay"],
    ["custom", "Xüsusi"],
  ];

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

  // If backend hasn't deployed /admin/insights yet, display a clean notice with legacy ops data.
  if (!ins) {
    main.innerHTML =
      heading(
        module,
        "",
        "Genişləndirilmiş analitika üçün backend yenilənməsi tələb olunur (`/api/admin/insights`).",
      ) +
      `<div class="a-error">Analitika endpoint-i hələ serverdə aktiv deyil. Backend deploy edildikdən sonra bütün qrafiklər avtomatik görünəcək.</div>`;
    return;
  }

  const cur = ins.current;
  const cmp = ins.comparison;
  const per = ins.periods;
  const ord = ins.orders;
  const pay = ins.payments;
  const prod = ins.products;
  const cust = ins.customers;
  const unit = ins.range.unit;
  const productSort = state.productSort || "quantity";

  // 1. Period Revenue Strip (Today / Week / Month / Year)
  const periodStrip = `<div class="ap-period-strip">${[
    ["Bugünkü gəlir", per.today, "dünənlə"],
    ["Həftəlik gəlir", per.week, "əvvəlki 7 günlə"],
    ["Aylıq gəlir", per.month, "əvvəlki ayla"],
    ["İllik gəlir", per.year, "əvvəlki illə"],
  ]
    .map(
      ([lbl, obj, suf]) => `<article class="ap-period-card">
        <span>${esc(lbl)}</span>
        <strong>${money(obj?.value || 0)}</strong>
        ${trendBadge(obj?.change, suf)}
      </article>`,
    )
    .join("")}</div>`;

  // 2. Core Financial & Business KPIs (Strictly separated: Revenue vs Turnover vs Net Profit vs Bonus)
  const coreKpis = [
    {
      label: "Ümumi gəlir",
      value: money(cur.revenue),
      icon: "wallet-cards",
      meta: trendBadge(cmp.revenue),
      hint: ins.definitions.revenue,
      accent: "gold",
    },
    {
      label: "Ümumi dövriyyə",
      value: money(cur.turnover),
      icon: "trending-up",
      meta: trendBadge(cmp.turnover),
      hint: ins.definitions.turnover,
    },
    {
      label: "Xalis gəlir",
      value: cur.netProfit === null ? "—" : money(cur.netProfit),
      icon: "sparkles",
      meta:
        cur.netProfit === null
          ? `<span class="ap-trend ap-trend--flat">${cur.missingCosts ? cur.missingCosts + " maya dəyəri" : ""}${cur.missingCosts && cur.missingFees ? ", " : ""}${cur.missingFees ? cur.missingFees + " komissiya" : ""} göstərilməyib</span>`
          : trendBadge(cmp.netProfit),
      hint: ins.definitions.netProfit,
    },
    {
      label: "İstifadə edilən bonus",
      value: points(cur.bonusSpent),
      icon: "gift",
      meta: trendBadge(cmp.bonusSpent),
      hint: ins.definitions.bonusSpent,
    },
    {
      label: "Ümumi sifarişlər",
      value: num(ord.total),
      icon: "shopping-bag",
      meta: `<span class="ap-trend ap-trend--flat">Bu gün: <b>${num(ord.today)}</b> · Tamam.: ${num(ord.completed)}</span>`,
    },
    {
      label: "Gözləyən / Ləğv",
      value: `${num(ord.pending)} / ${num(ord.cancelled)}`,
      icon: "clock",
      meta: trendBadge(cmp.pending, "gözləyən"),
      accent: ord.pending > 0 ? "warn" : "",
    },
    {
      label: "Ümumi istifadəçilər",
      value: num(cust.total),
      icon: "users-round",
      meta: `<span class="ap-trend ap-trend--up">+${num(cust.newInRange)} yeni <em>dövrdə</em></span>`,
    },
    {
      label: "Aktiv / Təkrar alıcı",
      value: `${num(cust.activeInRange)} / ${num(cust.repeatBuyers)}`,
      icon: "user-round-plus",
      meta: `<span class="ap-trend ap-trend--flat">${cust.repeatRate === null ? "Təkrar alış yoxdur" : `Təkrar alış: ${cust.repeatRate}%`}</span>`,
    },
  ];

  // Order Status Donut Slices
  const orderSlices = [
    { label: "Tamamlanmış", value: ord.completed, color: "#22c55e" },
    { label: "Gözləyən", value: ord.pending, color: "#ffd600" },
    {
      label: "İcrada / Təsdiqlənmiş",
      value:
        (ord.statuses.payment_confirmed || 0) +
        (ord.statuses.preparing || 0) +
        (ord.statuses.delivering || 0),
      color: "#3b82f6",
    },
    { label: "Ləğv edilmiş", value: ord.cancelled, color: "#ef4444" },
    {
      label: "Geri qaytarılmış / Xəta",
      value:
        (ord.statuses.refunded || 0) +
        (ord.statuses.refund_pending || 0) +
        (ord.statuses.failed || 0),
      color: "#64748b",
    },
  ].filter((s) => s.value > 0);

  // Payment Status Donut Slices
  const ps = pay.statuses || {};
  const paymentSlices = [
    {
      label: "Uğurlu (Ödənilib)",
      value: ps.paid?.count || 0,
      extra: `${num(ps.paid?.count || 0)} (${money(ps.paid?.amount || 0)})`,
      color: "#22c55e",
    },
    {
      label: "Ödənilməmiş",
      value: ps.unpaid?.count || 0,
      extra: num(ps.unpaid?.count || 0),
      color: "#ffd600",
    },
    {
      label: "Uğursuz",
      value: ps.failed?.count || 0,
      extra: num(ps.failed?.count || 0),
      color: "#ef4444",
    },
    {
      label: "Geri qaytarılmış",
      value: ps.refunded?.count || 0,
      extra: num(ps.refunded?.count || 0),
      color: "#64748b",
    },
  ].filter((s) => s.value > 0);

  const completionRate = ord.total
    ? Math.round((ord.completed / ord.total) * 100)
    : 0;

  main.innerHTML =
    heading(
      module,
      `<div class="ap-period-pills" role="group" aria-label="Tarix aralığı">
        ${ranges
          .map(
            ([val, label]) =>
              `<button type="button" class="ap-pill ${rangeKey === val ? "is-active" : ""}" data-ap-period="${val}">${label}</button>`,
          )
          .join("")}
      </div>`,
      "",
    ) +
    `<form class="a-range ap-custom-range" data-range ${rangeKey !== "custom" ? "hidden" : ""}>
      <input type="hidden" name="period" value="custom">
      <label>Başlanğıc<input type="date" name="from" value="${esc(state.from || "")}"></label>
      <label>Son<input type="date" name="to" value="${esc(state.to || "")}"></label>
      <button class="a-button a-button--primary" type="submit">Tətbiq et</button>
    </form>` +
    periodStrip +
    `<div class="ap-kpi-grid ap-kpi-grid--4">${coreKpis
      .map(
        (k) => `<article class="a-stat ap-kpi ${k.accent ? "ap-kpi--" + k.accent : ""}" ${k.hint ? `title="${esc(k.hint)}"` : ""}>
          <div class="a-stat-top">
            <span>${esc(k.label)}</span>
            <span class="a-stat-icon">${icon(k.icon)}</span>
          </div>
          <strong>${esc(k.value)}</strong>
          ${k.meta}
        </article>`,
      )
      .join("")}</div>` +
    /* Section 1: Revenue & Finance Analytics */
    `<div class="ap-section-label"><h3>Gəlir və Maliyyə Analitikası</h3></div>
    <div class="ap-charts-primary">
      ${panel(
        "Gəlirlərin zaman üzrə dəyişməsi",
        renderRevenueAreaChart(ins.series, ins.previousSeries, unit),
        "Cari dövr gəliri və əvvəlki dövrlə müqayisə",
      )}
      ${panel(
        "Ödənişlərin uğur statistikası",
        renderDonut(
          paymentSlices,
          pay.successRate === null ? "—" : `${pay.successRate}%`,
          "Uğur faizi",
          "Ödəniş qeydi yoxdur",
        ) +
          (pay.successRate !== null
            ? `<div class="ap-divider-prog">${progressBar("Uğurlu ödəniş nisbəti", `${pay.successRate}%`, pay.successRate, "green")}</div>`
            : ""),
        "Uğurlu, ödənilməmiş, uğursuz və geri ödənişlər",
      )}
    </div>
    <div class="ap-charts-secondary">
      ${panel("Gəlir mənbələrinin müqayisəsi", renderSourceBars(pay.sources), "Ödəniş provayderləri üzrə təsdiqlənmiş gəlir")}
      ${panel(
        "Maliyyə göstəricilərinin ayrımı",
        `<div class="ap-finance-list">
          <div><span>Təsdiqlənmiş ödənişlər</span><strong>${money(cur.captured)}</strong></div>
          <div><span>Geri qaytarılan ödənişlər</span><strong>${money(cur.refunds)}</strong></div>
          <div><span>Kupon / endirim məbləği</span><strong>${money(cur.discounts)}</strong></div>
          <div><span>Ödəniş komissiyaları</span><strong>${money(cur.fees)}${cur.missingFees ? ` <small>(${cur.missingFees} boş)</small>` : ""}</strong></div>
          <div><span>Qeyd edilmiş maya dəyəri</span><strong>${money(cur.costs)}${cur.missingCosts ? ` <small>(${cur.missingCosts} boş)</small>` : ""}</strong></div>
          <div><span>Orta sifariş dəyəri</span><strong>${cur.averageOrder === null ? "—" : money(cur.averageOrder)}</strong></div>
        </div>
        <p class="ap-def-note">${esc(ins.definitions.bonusSpent)}</p>`,
        "Gəlir, dövriyyə, xalis qazanc və bonuslar ayrı hesablanır",
      )}
    </div>` +
    /* Section 2: Order Analytics */
    `<div class="ap-section-label"><h3>Sifariş Analitikası</h3></div>
    <div class="ap-charts-primary">
      ${panel(
        "Sifarişlərin dinamikası",
        renderOrdersLineChart(ins.series, unit),
        "Ümumi və tamamlanmış sifarişlər",
      )}
      ${panel(
        "Sifariş statuslarının diaqramı",
        renderDonut(orderSlices, num(ord.total), "Sifariş", "Sifariş qeydi yoxdur") +
          `<div class="ap-divider-prog">${progressBar("Sifariş tamamlanma səviyyəsi", `${completionRate}% (${num(ord.completed)} / ${num(ord.total)})`, completionRate, "gold")}</div>`,
        "Donut Chart + Progress Indicator",
      )}
    </div>` +
    /* Section 3: Product & Stock Analytics */
    `<div class="ap-section-label"><h3>Məhsul və Stok Analitikası</h3></div>
    <div class="ap-charts-primary">
      ${panel(
        productSort === "revenue" ? "Ən çox gəlir gətirən 10 məhsul" : "Ən çox satılan 10 məhsul",
        `<div data-ap-products-chart>${renderProductBars(
          productSort === "revenue" ? prod.topByRevenue : prod.topByQuantity,
          productSort,
        )}</div>`,
        "Satış sayı və gəlir müqayisəsi",
        `<div class="ap-chart-tabs" role="group" aria-label="Məhsul sıralaması">
          <button type="button" class="ap-tab ${productSort === "quantity" ? "is-active" : ""}" data-ap-prod-sort="quantity">Satış sayı (Top 10)</button>
          <button type="button" class="ap-tab ${productSort === "revenue" ? "is-active" : ""}" data-ap-prod-sort="revenue">Gəlir üzrə (Top 10)</button>
        </div>`,
      )}
      ${panel("Stok vəziyyətinin statistikası", renderStockStats(prod.stock), `Cəmi ${num(prod.stock?.total || 0)} aktiv məhsul`)}
    </div>
    <div class="ap-charts-secondary">
      ${panel("Ən populyar kateqoriyalar", renderProductBars(prod.categories, "revenue", "Kateqoriya satışı yoxdur"), "Kateqoriyalar üzrə gəlir və satış sayı")}
      ${panel(
        "Ehtiyatı azalan məhsullar",
        simpleList(
          ops?.lowStock || [],
          (r) =>
            `<div><strong>${esc(r.name)}</strong><small>${labels[r.delivery] || "Manual"} çatdırılma</small></div><span class="a-badge ${Number(r.stock) <= 0 ? "is-danger" : "is-warn"}">${num(r.stock)} ədəd</span>`,
          "Stok problemi yoxdur",
        ),
        "Kritik ehtiyat siyahısı",
        allowed("products", "read") ? `<a class="a-button" href="${route("products")}" data-route>Məhsullar</a>` : "",
      )}
    </div>` +
    /* Section 4: Customer Analytics */
    `<div class="ap-section-label"><h3>Müştəri Analitikası</h3></div>
    <div class="ap-charts-primary">
      ${panel(
        "Müştəri artım qrafiki",
        renderCustomerGrowthChart(cust.growth, unit),
        "Ümumi istifadəçi bazası və yeni qeydiyyatlar",
      )}
      ${panel(
        "Müştəri aktivliyi və təkrar alış",
        `<div class="ap-cust-metrics">
          <div><span>Ümumi istifadəçi</span><strong>${num(cust.total)}</strong></div>
          <div><span>Dövrdə yeni</span><strong>+${num(cust.newInRange)}</strong></div>
          <div><span>Aktiv müştəri</span><strong>${num(cust.activeInRange)}</strong></div>
          <div><span>Təkrar alış edən</span><strong>${num(cust.repeatBuyers)}</strong></div>
        </div>
        <div class="ap-prog-stack">
          ${progressBar(
            "Aktiv hesab nisbəti",
            cust.total ? `${Math.round((cust.activeAccounts / cust.total) * 100)}% (${num(cust.activeAccounts)})` : "—",
            cust.total ? Math.round((cust.activeAccounts / cust.total) * 100) : 0,
            "green",
          )}
          ${progressBar(
            "Alıcıya çevrilmə (ən azı 1 alış)",
            cust.total ? `${Math.round((cust.buyers / cust.total) * 100)}% (${num(cust.buyers)})` : "—",
            cust.total ? Math.round((cust.buyers / cust.total) * 100) : 0,
            "gold",
          )}
          ${progressBar(
            "Təkrar alış nisbəti (2+ alış)",
            cust.repeatRate === null ? "Məlumat yoxdur" : `${cust.repeatRate}% (${num(cust.repeatBuyers)})`,
            cust.repeatRate || 0,
            "gold",
          )}
        </div>`,
        "Müştəri bazası üzrə",
      )}
    </div>` +
    /* Operational Footer */
    `<div class="ap-charts-secondary">
      ${panel(
        "Son sifarişlər",
        simpleList(
          ops?.recent || [],
          (r) =>
            `<div>${link("DGN-" + r.number, route("orders", r.id))}<small>${esc(r.name)} · ${date(r.created_at)}</small></div><div class="ap-list-end"><strong>${money(r.total_cents)}</strong>${badge(r.status)}</div>`,
          "Hələ sifariş yoxdur",
        ),
        "Son 5 real sifariş",
        allowed("orders", "read") ? `<a class="a-button" href="${route("orders")}" data-route>Hamısı</a>` : "",
      )}
      ${panel(
        "Son administrator fəaliyyətləri",
        simpleList(
          ops?.activity || [],
          (r) =>
            `<div><strong>${esc(r.actor_name)}</strong><small>${esc(labels[r.action] || r.action)} · ${esc(moduleBy(r.resource)?.title || r.resource)}</small></div><small class="ap-muted-time">${date(r.created_at)}</small>`,
          "Fəaliyyət qeydi yoxdur",
        ),
        "Son audit qeydləri",
        allowed("audit", "read") ? `<a class="a-button" href="${route("audit")}" data-route>Jurnal</a>` : "",
      )}
    </div>`;

  arrangeOverview(main, state, ins.series);
  animateTotals(main, cur, ord);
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

  main.querySelectorAll("[data-ap-prod-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.productSort = btn.dataset.apProdSort;
      main.querySelectorAll("[data-ap-prod-sort]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.apProdSort === state.productSort),
      );
      const host = main.querySelector("[data-ap-products-chart]");
      if (host) {
        host.innerHTML = renderProductBars(
          state.productSort === "revenue" ? prod.topByRevenue : prod.topByQuantity,
          state.productSort,
        );
      }
    });
  });
}
