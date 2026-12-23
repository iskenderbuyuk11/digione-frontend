import { modal as askAction } from "./ui.js?v=bfeb11417de5";
import { adminPath, api, esc, icon, date } from "./api.js?v=30c70c0169cd";

const tabs = [
  ["overview", "Ümumi statistika", "layout-dashboard"],
  ["referrals", "Referal sistemi", "user-round-plus"],
  ["daily", "Gündəlik tapşırıqlar", "zap"],
  ["achievements", "Nailiyyətlər", "trophy"],
  ["ledger", "Bonus əməliyyatları", "wallet-cards"],
  ["history", "Mükafat tarixçəsi", "history"],
  ["security", "Təhlükəsizlik və limitlər", "shield-check"],
  ["settings", "Ümumi parametrlər", "sliders-horizontal"],
];
const signals = {
  registration: "Təsdiqlənmiş qeydiyyat", spending: "Alış məbləği", reviews: "Təsdiqlənmiş məhsul rəyi",
  login: "Giriş", likes: "Fərqli məhsul bəyənməsi", orders: "Tamamlanmış sifariş",
  views: "Fərqli məhsula baxış", all: "Bütün əsas gündəlik tapşırıqlar",
  referrals: "Təsdiqlənmiş dəvət", streak: "Ardıcıl giriş günü", tasks: "Alınmış əsas gündəlik mükafat",
};
const tabTitle = (id) => tabs.find(([key]) => key === id)?.[1] || id;
const btn = (label, attrs = "", primary = false) =>
  `<button class="a-button ${primary ? "a-button--primary" : ""}" ${attrs}>${label}</button>`;
const box = (title, body) => `<section class="a-panel a-panel-body rp-admin-panel"><h2>${title}</h2>${body}</section>`;
const input = (name, label, value, attrs = "") =>
  `<label class="a-field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const checkbox = (key, title, value) =>
  `<label class="rp-admin-check"><input type="checkbox" name="${key}" ${value ? "checked" : ""}> ${title}</label>`;

export async function rewardPage(host, heading, actions, current) {
  const base = "admin/rewards";
  let data = await api(base);
  if (!current()) return;
  let tab = "overview", q = "", page = 1, activeRequest = 0;
  host.innerHTML = heading + `<div class="rp-admin">
    <nav class="rp-admin-tabs" aria-label="Mükafat bölmələri">${tabs.map(([id, label, sym]) => btn(`${icon(sym)}<span>${label}</span>`, `type="button" data-rpa-tab="${id}" aria-pressed="false"`)).join("")}</nav>
    <p class="rp-admin-status" data-rpa-message role="status"></p><div data-rpa-content></div>
  </div>`;
  const shell = host.querySelector(".rp-admin"), content = shell.querySelector("[data-rpa-content]"), message = shell.querySelector("[data-rpa-message]");

  function settingForm() {
    const d = data.settings;
    return `<form data-rpa-settings><fieldset ${actions.update ? "" : "disabled"}>
      <div class="a-form-grid">${["referrals","daily","achievements"].map((key) => checkbox(key, tabTitle(key), d[key])).join("")}</div>
      <div class="a-form-grid">
        ${input("dailyLimit", "Gündəlik tapşırıq limiti (xal)", d.dailyLimit, 'type="number" min="1" max="10000" required')}
        ${input("referralLimit", "Hər dost üçün limit (xal)", d.referralLimit, 'type="number" min="1" max="10000" required')}
        ${input("referralsPerDay", "Bir hesab üçün günlük dəvət limiti", d.referralsPerDay, 'type="number" min="1" max="100" required')}
        ${d.sectionOrder.map((key, i) => `<label class="a-field">Bölmə sırası ${i + 1}<select name="sectionOrder">${["referrals","daily","achievements"].map((g) => `<option value="${g}" ${g === key ? "selected" : ""}>${tabTitle(g)}</option>`).join("")}</select></label>`).join("")}
      </div>${actions.update ? btn("Parametrləri saxla", 'type="submit"', true) : ""}
    </fieldset></form>`;
  }
  function definitionForm(rule, group) {
    const editable = rule ? actions.update : actions.create;
    const d = rule || { group_key: group, signal: data.signals[group][0], title: "", description: "", icon: "gift", target: 1, points: 5, position: 0, active: true };
    return `<form data-rpa-definition="${esc(rule?.id || "")}" data-rpa-group="${group}"><fieldset ${editable ? "" : "disabled"}>
      <div class="a-form-grid">
        ${input("id", "Sabit ID", d.id || "", `required maxlength="64" pattern="[a-z0-9-]+" ${rule ? "readonly" : ""}`)}
        ${input("title", "Başlıq", d.title, 'required maxlength="100"')}
        <label class="a-field">Fəaliyyət<select name="signal">${data.signals[group].map((s) => `<option ${s === d.signal ? "selected" : ""} value="${s}">${signals[s]}</option>`).join("")}</select></label>
        ${input("target", "Hədəf (alış məbləği üçün qəpik)", d.target, 'type="number" min="1" max="100000000" required')}
        ${input("points", "Mükafat xalı", d.points, 'type="number" min="1" max="10000" required')}
        ${input("position", "Sıra", d.position, 'type="number" min="0" max="10000" required')}
        ${input("icon", "Lucide ikon adı", d.icon, 'required maxlength="40" pattern="[a-z0-9-]+"')}
        <label class="a-field">Qısa açıqlama<textarea name="description" required maxlength="300" rows="2">${esc(d.description)}</textarea></label>
      </div>
      ${checkbox("active", "Aktiv", d.active)}
      <div class="rp-admin-actions">${editable ? btn(rule ? "Saxla" : "Tapşırıq əlavə et", 'type="submit"', true) : ""}
      ${rule && actions.delete ? btn("Arxivlə", `type="button" data-rpa-delete="${esc(rule.id)}"`) : ""}</div>
    </fieldset></form>`;
  }
  function definitions(group) {
    const rules = data.definitions.filter((r) => r.group_key === group);
    return box(tabTitle(group), `${rules.map((r) => `<details><summary>${icon(r.icon)}<span class="rp-rule-title">${esc(r.title)}</span><span class="rp-rule-meta"><b class="rp-pts">+${r.points} xal</b><em class="rp-state" data-active="${Boolean(r.active)}">${r.active ? "Aktiv" : "Deaktiv"}</em>${icon("chevron-down")}</span></summary>${definitionForm(r, group)}</details>`).join("")}
      ${actions.create ? `<details class="rp-rule-new"><summary>${icon("plus")}<span class="rp-rule-title">Yeni ${group === "achievements" ? "nailiyyət" : "tapşırıq"}</span><span class="rp-rule-meta">${icon("chevron-down")}</span></summary>${definitionForm(null, group)}</details>` : ""}`);
  }
  function search() {
    return `<form class="rp-admin-search" data-rpa-search>
      ${input("q","Axtarış",q,'maxlength="100" placeholder="Ad, hesab ID-si və ya əməliyyat"')}
      ${btn("Axtar", 'type="submit"')}</form><div data-rpa-records></div>`;
  }
  function progressForm() {
    return box("Müştəri irəliləyişi", `<form class="rp-admin-search" data-rpa-progress>${input("id","Müştərinin hesab ID-si","","required")}${btn("İrəliləyişə bax", 'type="submit"')}</form><div data-rpa-progress-result></div>`);
  }
  const table = (head, cells) => `<div class="rp-admin-table"><table><thead><tr>${head.map((name) => `<th scope="col">${name}</th>`).join("")}</tr></thead><tbody>${cells.map((row) => `<tr>${row.map((value) => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  async function records(kind) {
    const ticket = ++activeRequest;
    const node = content.querySelector("[data-rpa-records]");
    node.textContent = "Məlumat yüklənir…";
    try {
      const result = await api(`${base}/records/${kind}?page=${page}&q=${encodeURIComponent(q)}`);
      if (!current() || ticket !== activeRequest || !node.isConnected) return;
      const rows = result.items;
      if (!rows.length) {
        node.innerHTML = `<p>Bu səhifədə qeyd yoxdur.</p>${page > 1 ? btn("Əvvəlki", 'type="button" data-rpa-page="-1"') : ""}`;
        return;
      }
      const referral = kind === "referrals" || kind === "security";
      node.innerHTML = (referral
        ? table(["Dəvət edən", "Dəvət olunan", "Vəziyyət", "Tarix", "Əməliyyat"], rows.map((r) => [
            esc(r.inviter), `<a href="${adminPath("customers")}?q=${encodeURIComponent(r.customer)}">${esc(r.customer)}</a><small>${esc(r.invitee_id)}</small>`,
            esc(r.blocked_reason || (r.verified_at ? "Təsdiqlənib" : "Təsdiq gözlənilir")), date(r.created_at),
            kind === "security" && data.canBlockCustomer && r.customer_active
              ? btn("Hesabı blokla", `type="button" data-rpa-ban="${esc(r.invitee_id)}"`)
              : actions.update && !r.blocked_reason ? btn("Referalı dayandır", `type="button" data-rpa-block="${esc(r.invitee_id)}"`) : "—",
          ]))
        : table(["Müştəri", "Əməliyyat", "Xal", "Tarix"], rows.map((r) => [
            `${esc(r.name)}<small>${esc(r.customer_id)}</small>`,
            esc(r.title || r.reason) + (r.revoked_at ? " · geri alınıb" : ""),
            esc(r.points ?? r.amount), date(r.claimed_at || r.created_at),
          ]))) + `<div class="rp-admin-actions">${btn("Əvvəlki", `type="button" data-rpa-page="-1" ${page <= 1 ? "disabled" : ""}`)}<span>Səhifə ${page}</span>${btn("Növbəti", `type="button" data-rpa-page="1" ${result.more ? "" : "disabled"}`)}</div>`;
    } catch (error) { if (node.isConnected) node.textContent = error.message; }
  }
  function render() {
    activeRequest++;
    shell.querySelectorAll("[data-rpa-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rpaTab === tab)));
    if (tab === "overview") {
      content.innerHTML = `<div class="rp-admin-metrics">${[
        ["Dəvətlər", data.stats.referrals, "user-round-plus", "gold"], ["Verilmiş mükafatlar", data.stats.claims, "gift", "ok"], ["Mükafat xalı", data.stats.points, "sparkles", "gold"],
        ["Qayda qəbulu", data.stats.acceptances, "circle-check", "ok"], ["Dayandırılan dəvətlər", data.stats.flagged, "shield-check", "danger"],
      ].map(([label, value, sym, tone]) => `<article class="a-panel a-panel-body" data-tone="${tone}"><div class="rp-metric-top"><span>${label}</span><span class="rp-metric-icon">${icon(sym)}</span></div><strong>${value}</strong></article>`).join("")}</div>${progressForm()}`;
    } else if (tab === "daily" || tab === "achievements") {
      content.innerHTML = definitions(tab);
    } else if (tab === "settings") {
      content.innerHTML = box("Proqram parametrləri", settingForm());
    } else {
      content.innerHTML = `${tab === "referrals" ? definitions(tab) : ""}
        ${tab === "security" ? box("Proqram limitləri", settingForm()) : ""}
        ${tab === "ledger" && data.canAdjust ? box("Bonus düzəlişi", `<form data-rpa-adjust><div class="a-form-grid">
          ${input("customerId","Müştərinin hesab ID-si","","required")}
          ${input("amount","Xal (çıxarış üçün mənfi yazın)","","required type=number")}
          ${input("reason","Düzəlişin səbəbi","",'required minlength="5" maxlength="300"')}
          </div>${btn("Düzəlişi qeyd et", 'type="submit"', true)}</form>`) : ""}
        ${box(tabTitle(tab), search())}`;
      records(tab);
    }
  }
  async function refresh(text) {
    data = await api(base);
    if (!current()) return;
    message.textContent = text;
    render();
  }
  shell.addEventListener("click", async (event) => {
    const b = event.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.rpaTab) {
      tab = b.dataset.rpaTab; q = ""; page = 1; message.textContent = "";
      return render();
    }
    if (b.dataset.rpaPage) {
      page += Number(b.dataset.rpaPage);
      return records(tab);
    }
    const id = b.dataset.rpaDelete || b.dataset.rpaBlock || b.dataset.rpaBan;
    if (!id) return;
    const archive = Boolean(b.dataset.rpaDelete);
    const result = await askAction(archive ? "Tapşırıq arxivlənsin?" : "Əməliyyatı təsdiqləyin",
      archive ? "<p>Tapşırıq aktiv siyahıdan çıxarılacaq.</p>" :
        '<label class="a-field">Səbəb<textarea required data-reason maxlength="500"></textarea></label>',
      [{label:"Ləğv et"}, {label:"Təsdiqlə",style:"a-button--danger",run(dialog) {
        const input = dialog.querySelector("[data-reason]");
        if (!archive && !input.value.trim()) { input.value = ""; input.reportValidity(); return false; }
        return {confirmed:true, reason:input?.value.trim()};
      }}]);
    if (!result?.confirmed) return;
    const reason = result.reason;
    b.disabled = true;
    try {
      if (b.dataset.rpaBan) await api("admin/customers/" + encodeURIComponent(id), { method: "PATCH", body: { active: false, reason } });
      else await api(`${base}/${b.dataset.rpaDelete ? "definitions" : "referrals"}/${encodeURIComponent(id)}`,
        b.dataset.rpaDelete ? { method: "DELETE" } : { method: "PATCH", body: { reason } });
      await refresh("Dəyişiklik saxlanıldı.");
    } catch (error) { message.textContent = error.message; b.disabled = false; }
  });
  shell.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target, values = new FormData(form), v = Object.fromEntries(values);
    if (form.matches("[data-rpa-search]")) { q = v.q; page = 1; return records(tab); }
    const submit = event.submitter || form.querySelector('[type="submit"]');
    submit.disabled = true;
    message.textContent = "";
    try {
      if (form.matches("[data-rpa-progress]")) {
        const info = await api(base + "/progress/" + encodeURIComponent(v.id.trim()));
        const target = content.querySelector("[data-rpa-progress-result]");
        if (form.isConnected && target)
          target.innerHTML = `<h3>${esc(info.customer.name)}</h3>${table(["Tapşırıq", "İrəliləyiş", "Mükafat"], [...info.daily, ...info.achievements].map((r) => [esc(r.title), `${r.progress} / ${r.target}`, r.claimed ? "Alınıb" : "Gözləmədə"]))}`;
        return;
      }
      if (form.matches("[data-rpa-settings]")) {
        if (new Set(values.getAll("sectionOrder")).size !== 3) throw new Error("Hər sıra üçün fərqli bölmə seçin.");
        await api(base + "/settings", { method: "PUT", body: {
          version: data.version, sectionOrder: values.getAll("sectionOrder"),
          ...Object.fromEntries(["referrals","daily","achievements"].map((key) => [key, values.has(key)])),
          ...Object.fromEntries(["dailyLimit","referralLimit","referralsPerDay"].map((key) => [key, Number(v[key])])),
        } });
      } else if (form.matches("[data-rpa-adjust]")) {
        await api(base + "/adjustments", { method: "POST", body: { ...v, amount: Number(v.amount) } });
      } else if (form.matches("[data-rpa-definition]")) {
        const id = form.dataset.rpaDefinition;
        await api(base + "/definitions" + (id ? "/" + encodeURIComponent(id) : ""), {
          method: id ? "PUT" : "POST",
          body: { ...v, group_key: form.dataset.rpaGroup, active: values.has("active"), points: Number(v.points), position: Number(v.position), target: Number(v.target) },
        });
      }
      await refresh("Dəyişiklik saxlanıldı.");
    } catch (error) { message.textContent = error.message; }
    finally { submit.disabled = false; }
  });
  render();
}
