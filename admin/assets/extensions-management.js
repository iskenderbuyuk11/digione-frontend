import { modal as askAction } from "./ui.js?v=bfeb11417de5";
import { api, esc, icon } from "./api.js?v=30c70c0169cd";
const fields = {
  families: { maxMembers: ["Maksimum üzv sayı", "number", 2, 50] },
  "family-bonuses": {
    earnPercent: ["Bonus faizi", "number", 0, 100],
    maxSpendPercent: ["Maksimum ödəniş faizi", "number", 0, 100],
    spendRole: ["Bonusdan kim istifadə edə bilər", "select"],
  },
  gifts: {},
  upsell: {
    minPrice: ["Minimum qiymət (AZN)", "number", 0.01, 1000],
    maxPrice: ["Maksimum qiymət (AZN)", "number", 0.01, 1000],
    productIds: ["Seçilmiş məhsul ID-ləri (boş = avtomatik)", "textarea"],
  },
  "telegram-catalog": {
    stockOut: ["Stok bitdikdə", "checkbox"],
    restock: ["Stok yeniləndikdə", "checkbox"],
    newProduct: ["Yeni məhsul", "checkbox"],
    priceChange: ["Qiymət / endirim dəyişdikdə", "checkbox"],
    campaign: ["Yeni kampaniya", "checkbox"],
  },
  "telegram-orders": {
    newOrder: ["Yeni sifariş", "checkbox"],
    statusChange: ["Status və ödəniş dəyişikliyi", "checkbox"],
    commands: ["İcazəli admin əmrləri", "checkbox"],
  },
};
const columns = {
  families: [
    ["name", "Ailə"],
    ["id", "ID"],
    ["owner", "Sahib"],
    ["member_count", "Üzvlər"],
    ["balance_points", "Bonus"],
    ["debt_points", "Düzəliş"],
    ["active", "Status"],
  ],
  "family-bonuses": [
    ["family", "Ailə"],
    ["customer", "Müştəri"],
    ["number", "Sifariş"],
    ["amount", "Xal"],
    ["kind", "Əməliyyat"],
    ["balance_after", "Balans"],
    ["debt_after", "Düzəliş"],
    ["created_at", "Tarix"],
  ],
  gifts: [
    ["number", "Sifariş"],
    ["sender", "Göndərən"],
    ["recipient", "Alıcı"],
    ["anonymous", "Anonim"],
    ["mode", "Üsul"],
    ["status", "Status"],
    ["payment_status", "Ödəniş"],
    ["created_at", "Tarix"],
    ["claimed_at", "Qəbul"],
  ],
  upsell: [
    ["name", "Məhsul"],
    ["id", "ID"],
    ["price", "Qiymət"],
    ["active", "Aktiv"],
  ],
  "telegram-catalog": [
    ["id", "ID"],
    ["event_type", "Hadisə"],
    ["status", "Status"],
    ["attempts", "Cəhd"],
    ["last_error", "Nəticə"],
    ["created_at", "Yaradılıb"],
    ["sent_at", "Göndərilib"],
  ],
  "telegram-orders": [
    ["id", "ID"],
    ["event_type", "Hadisə"],
    ["status", "Status"],
    ["attempts", "Cəhd"],
    ["last_error", "Nəticə"],
    ["created_at", "Yaradılıb"],
    ["sent_at", "Göndərilib"],
  ],
};
const labels = {
  pending: "Gözləyir",
  ready: "Qəbul gözləyir",
  claimed: "Qəbul edilib",
  failed: "Uğursuz",
  cancelled: "Ləğv edilib",
  refunded: "Geri qaytarılıb",
  queued: "Növbədə",
  sending: "Göndərilir",
  sent: "Göndərilib",
  uncertain: "Nəticə qeyri-müəyyən",
  skipped: "Buraxılıb",
  earned: "Qazanılan",
  spent: "İstifadə",
  released: "Qaytarılan",
  paid: "Ödənilib",
  unpaid: "Ödənilməyib",
  link: "Link",
  account: "Hesab",
  true: "Bəli",
  false: "Xeyr",
};
function cell(key, v) {
  if (v == null) return "—";
  if (key.endsWith("_at")) return esc(new Date(v).toLocaleString("az-AZ"));
  if (key === "id") return `<code class="a-ext-id">${esc(v)}</code>`;
  if (key === "member_count" && Number.isFinite(Number(v)))
    return `<span class="a-ext-chip">${icon("users-round")}<span>${esc(v)} üzv</span></span>`;
  if (key === "balance_points" && Number.isFinite(Number(v)))
    return `<b class="a-ext-pts">${esc(v)} xal</b>`;
  if ((key === "amount" || key === "debt_points" || key === "debt_after") && Number.isFinite(Number(v))) {
    const n = Number(v);
    const tone = n > 0 ? (key.startsWith("debt") ? "neg" : "pos") : n < 0 ? "neg" : "flat";
    return `<b class="a-ext-num" data-tone="${tone}">${n > 0 && key === "amount" ? "+" : ""}${esc(n)}</b>`;
  }
  if (key === "kind" || key === "status" || key === "active") {
    const raw = String(v);
    const label = key === "active" ? (raw === "true" ? "Aktiv" : "Deaktiv") : (labels[raw] ?? raw);
    const tone =
      raw === "earned" || raw === "sent" || raw === "claimed" || raw === "true"
        ? "ok"
        : raw === "spent" || raw === "pending" || raw === "ready" || raw === "queued"
          ? "warn"
          : raw === "failed" || raw === "cancelled" || raw === "false"
            ? "danger"
            : "muted";
    return `<span class="a-ext-pill" data-tone="${tone}">${esc(label)}</span>`;
  }
  return esc(labels[String(v)] ?? v);
}
export async function extensionsPage(
  main,
  heading,
  section,
  write,
  isCurrent,
  toast,
  userId,
) {
  const path = "admin/extensions/" + section,
    defs = { enabled: ["Sistemi aktiv et", "checkbox"], ...fields[section] };
  main.innerHTML =
    heading +
    '<div class="a-ext-summary" data-ext-summary></div><section class="a-card a-ext"><h2>Parametrlər</h2><form data-ext-settings class="a-ext-form"></form><div data-ext-config></div><p data-ext-feedback role="status"></p></section><section class="a-card a-ext"><h2>' +
    (section === "families" ? "Ailə qrupları" : "Əməliyyatlar") +
    '</h2><form data-ext-search><input type="search" name="q" aria-label="Axtarış" placeholder="' +
    (section === "families" ? "Ailə adı, sahib və ya ID ilə axtar…" : "Axtarış") +
    '" maxlength="100"><button class="a-button">' +
    icon("search") +
    'Axtar</button></form><div data-ext-list><div class="a-ext-skeleton" aria-label="Yüklənir"></div></div><div data-ext-members></div></section>';
  const form = main.querySelector("[data-ext-settings]"),
    summary = main.querySelector("[data-ext-summary]"),
    list = main.querySelector("[data-ext-list]"),
    status = main.querySelector("[data-ext-feedback]"),
    members = main.querySelector("[data-ext-members]"),
    cfg = main.querySelector("[data-ext-config]");
  let page = 1,
    q = "",
    seq = 0,
    settings = null;
  const searchForm = main.querySelector("[data-ext-search]");
  const key = "digione:extension:" + userId + ":" + section;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    q = saved?.q || "";
    page = Number(saved?.page) || 1;
    searchForm.elements.q.value = q;
  } catch {}
  let debounce;
  const feedback = (s, error = false) => {
    status.textContent = s;
    status.style.color = error ? "#e55" : "";
  };
  const disabled = write ? "" : "disabled";
  const drawForm = () => {
    form.innerHTML =
      Object.entries(defs)
        .map(([key, [label, type, min, max]]) => {
          const v = settings[key];
          const input =
            type === "checkbox"
              ? '<input name="' +
                key +
                '" type="checkbox" ' +
                (v ? "checked" : "") +
                " " +
                disabled +
                ">"
              : type === "select"
                ? '<select name="' +
                  key +
                  '" ' +
                  disabled +
                  '><option value="owner" ' +
                  (v === "owner" ? "selected" : "") +
                  '>Ailə sahibi</option><option value="all" ' +
                  (v === "all" ? "selected" : "") +
                  ">Bütün üzvlər</option></select>"
                : type === "textarea"
                  ? '<textarea name="' +
                    key +
                    '" rows="3" ' +
                    disabled +
                    ">" +
                    esc((v || []).join("\n")) +
                    "</textarea>"
                  : '<input name="' +
                    key +
                    '" type="number" step="' +
                    (key === "maxMembers" ? "1" : ".01") +
                    '" min="' +
                    min +
                    '" max="' +
                    max +
                    '" value="' +
                    esc(v) +
                    '" required ' +
                    disabled +
                    ">";
          return (
            '<label class="' +
            (type === "checkbox" ? "a-ext-check" : "") +
            '">' +
            esc(label) +
            input +
            "</label>"
          );
        })
        .join("") +
      (write
        ? '<button class="a-button a-button--primary">Saxla</button>'
        : "");
  };
  async function load(first = false) {
    if (!isCurrent()) return;
    const request = ++seq;
    try { sessionStorage.setItem(key, JSON.stringify({ q, page })); } catch {}
    try {
      const data = await api(path + "?" + new URLSearchParams({ q, page }));
      if (!isCurrent() || seq !== request) return;
      if (first || !settings) {
        settings = data.settings;
        drawForm();
      }
      if (section === "families" && summary) {
        const activeCount = data.rows.filter((r) => r.active).length;
        const memberSum = data.rows.reduce((sum, r) => sum + Number(r.member_count || 0), 0);
        const bonusSum = data.rows.reduce((sum, r) => sum + Number(r.balance_points || 0), 0);
        summary.innerHTML = [
          ["Sistem statusu", settings.enabled ? "Aktiv" : "Deaktiv", "shield-check", settings.enabled ? "ok" : "danger"],
          ["Maksimum üzv limiti", `${settings.maxMembers || 0} nəfər`, "users-round", "gold"],
          ["Aktiv ailə (bu səhifə)", `${activeCount} / ${data.rows.length}`, "house", "ok"],
          ["Ümumi üzv / bonus", `${memberSum} üzv · ${bonusSum} xal`, "sparkles", "gold"],
        ]
          .map(
            ([label, value, sym, tone]) =>
              `<article class="a-panel" data-tone="${tone}"><div class="a-ext-kpi-top"><span>${label}</span><span class="a-ext-kpi-icon">${icon(sym)}</span></div><strong>${esc(value)}</strong></article>`,
          )
          .join("");
      }
      if (data.integrations)
        cfg.innerHTML =
          "<p>Server tokeni: " +
          (data.integrations.tokenConfigured ? "təyin edilib" : "yoxdur") +
          " · Chat ID: " +
          (data.integrations.chatConfigured ? "təyin edilib" : "yoxdur") +
          (data.integrations.adminMappingConfigured !== undefined
            ? " · Admin ID xəritəsi: " +
              (data.integrations.adminMappingConfigured
                ? "təyin edilib"
                : "yoxdur")
            : "") +
          "</p><small>Məxfi token və ID konfiqurasiyası backend .env faylındadır. Telegram əmrləri ödənişi təsdiqləmir.</small>";
      const action = section === "families" || section === "upsell";
      list.innerHTML =
        '<div class="a-ext-table"><table class="a-table"><thead><tr>' +
        columns[section]
          .map(([, label]) => "<th>" + esc(label) + "</th>")
          .join("") +
        (action ? "<th>Əməliyyat</th>" : "") +
        "</tr></thead><tbody>" +
        data.rows
          .map(
            (r) =>
              "<tr>" +
              columns[section]
                .map(([key]) => "<td>" + cell(key, r[key]) + "</td>")
                .join("") +
              (section === "families"
                ? '<td><div class="a-ext-actions"><button type="button" class="a-button" data-ext-members-id="' +
                  esc(r.id) +
                  '" data-ext-family-name="' +
                  esc(r.name || "Ailə") +
                  '">' +
                  icon("users-round") +
                  'Üzvlər</button>' +
                  (write
                    ? '<button type="button" class="a-button' +
                      (r.active ? "" : " a-button--primary") +
                      '" data-ext-active="' +
                      esc(r.id) +
                      '" data-active="' +
                      !r.active +
                      '">' +
                      icon(r.active ? "pause" : "play") +
                      (r.active ? "Deaktiv et" : "Aktiv et") +
                      "</button>"
                    : "") +
                  "</div></td>"
                : section === "upsell"
                  ? "<td>" +
                    (write
                      ? '<button type="button" class="a-button" data-ext-product="' +
                        esc(r.id) +
                        '">Siyahıya əlavə et</button>'
                      : "") +
                    "</td>"
                  : "") +
              "</tr>",
          )
          .join("") +
        "</tbody></table></div>" +
        (data.rows.length ? "" : '<p class="a-ext-empty">Məlumat tapılmadı.</p>') +
        '<div class="a-sub-pagination"><span>Səhifə ' +
        page +
        '</span><button type="button" class="a-button" data-ext-page="-1" ' +
        (page === 1 ? "disabled" : "") +
        '>Əvvəlki</button><button type="button" class="a-button" data-ext-page="1" ' +
        (data.hasMore ? "" : "disabled") +
        ">Növbəti</button></div>";
    } catch (e) {
      if (isCurrent() && seq === request) list.textContent = e.message;
    }
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!write) return;
    const body = Object.fromEntries(
      Object.entries(defs).map(([key, [, type]]) => {
        const el = form.elements[key];
        return [
          key,
          type === "checkbox"
            ? el.checked
            : type === "number"
              ? Number(el.value)
              : type === "textarea"
                ? [
                    ...new Set(
                      el.value
                        .split(/[\n,]+/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    ),
                  ]
                : el.value,
        ];
      }),
    );
    const b = form.querySelector("button");
    b.disabled = true;
    try {
      const data = await api(path, { method: "PATCH", body });
      if (!isCurrent()) return;
      settings = data.settings;
      drawForm();
      feedback("Parametrlər saxlanıldı.");
      toast("Parametrlər saxlanıldı.");
      await load();
    } catch (err) {
      if (isCurrent()) feedback(err.message, true);
    } finally {
      b.disabled = false;
    }
  });
  searchForm.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      if (isCurrent()) searchForm.requestSubmit();
    }, 330);
  });
  searchForm.addEventListener("submit", (e) => {
    clearTimeout(debounce);
    e.preventDefault();
    q = e.target.elements.q.value;
    page = 1;
    load();
  });
  list.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.extPage) {
      page += Number(b.dataset.extPage);
      await load();
      return;
    }
    if (b.dataset.extProduct && write) {
      const input = form.elements.productIds;
      input.value = [
        ...new Set(
          input.value
            .split(/[\n,]+/)
            .map((v) => v.trim())
            .filter(Boolean)
            .concat(b.dataset.extProduct),
        ),
      ].join("\n");
      feedback("Məhsul seçildi. Saxla düyməsini basın.");
      return;
    }
    b.disabled = true;
    try {
      if (b.dataset.extMembersId) {
        const data = await api(
          path + "/" + b.dataset.extMembersId + "/members",
        );
        if (isCurrent()) {
          const fname = b.dataset.extFamilyName || "Ailə";
          members.innerHTML =
            '<div class="a-ext-members-card"><header><div><h3>' +
            icon("users-round") +
            '<span>' +
            esc(fname) +
            ' — üzvlər</span></h3><span class="a-ext-chip">' +
            data.rows.length +
            ' üzv</span></div><button type="button" class="a-icon-button" data-ext-members-close aria-label="Bağla">' +
            icon("x") +
            "</button></header>" +
            (data.rows.length
              ? '<ul class="a-ext-member-list">' +
                data.rows
                  .map((m) => {
                    const initial = esc((m.name || "?").trim().slice(0, 1).toUpperCase());
                    return (
                      '<li><span class="a-ext-avatar">' +
                      initial +
                      '</span><div class="a-ext-member-info"><strong>' +
                      esc(m.name || "Adsız istifadəçi") +
                      '</strong><code class="a-ext-id">' +
                      esc(m.id) +
                      '</code></div><small class="a-ext-member-date">' +
                      cell("joined_at", m.joined_at) +
                      "</small></li>"
                    );
                  })
                  .join("") +
                "</ul>"
              : '<p class="a-ext-empty">Bu ailədə hələ üzv yoxdur.</p>') +
            "</div>";
          members.querySelector("[data-ext-members-close]")?.addEventListener("click", () => {
            members.innerHTML = "";
          });
          members.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
      if (
        b.dataset.extActive &&
        write &&
        (await askAction("Ailə statusu", "<p>Ailə statusunu dəyişmək istəyirsiniz?</p>", [
          {label: "Ləğv et"}, {label: "Təsdiqlə", run: () => "yes"}
        ])) === "yes"
      ) {
        await api(path + "/" + b.dataset.extActive, {
          method: "PATCH",
          body: { active: b.dataset.active === "true" },
        });
        await load();
      }
    } catch (err) {
      if (isCurrent()) feedback(err.message, true);
    } finally {
      b.disabled = false;
    }
  });
  await load(true);
}
