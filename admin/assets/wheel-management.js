import { api, esc, icon, money, date } from "./api.js?v=10a78a3e7a99";
import { toast, asset } from "./ui.js?v=316d52710bf4";
export async function wheelPage(main, heading, canEdit) {
  const data = await api("admin/wheel");
  let settings = data.settings,
    prizes = settings.prizes.map((p) => ({ ...p })),
    busy = false,
    rotation = 0,
    historyPage = 1;
  const tabs = [
    ["overview", "Ümumi baxış"],
    ["prizes", "Mükafatlar"],
    ["conditions", "İştirak şərtləri"],
    ["design", "Dizayn və önizləmə"],
    ["history", "İştirak tarixçəsi"],
    ["settings", "Ümumi tənzimləmələr"],
  ];
  const field = (key, label, type = "text", extra = "") =>
    `<label class="a-field">${label}<input name="${key}" type="${type}" value="${esc(settings[key] ?? "")}" ${extra}></label>`;
  const check = (key, label) =>
    `<label class="aw-check"><input name="${key}" type="checkbox" ${settings[key] ? "checked" : ""}>${label}</label>`;
  const dt = (v) =>
    v ? new Date(Date.parse(v) + 4 * 3600000).toISOString().slice(0, 16) : "";
  main.innerHTML =
    heading +
    `<div class="aw-shell"><div class="aw-intro"><div><span class="rw-eyebrow">MÜKAFAT STUDİYASI</span><h2>Kampaniyanı bir yerdən idarə et.</h2><p>Real iştirak server tərəfində bağlıdır. Testlər balans və mükafat yaratmır.</p></div><span class="rw-tag">${data.runtime.participationReleased ? "Server aktivləşdirməsi mövcuddur" : "Hazırlıq rejimi"}</span></div><nav class="aw-tabs" role="tablist" aria-label="Şans çarxı bölmələri">${tabs.map(([id, label], i) => `<button role="tab" id="aw-tab-${id}" type="button" data-aw-tab="${id}" aria-controls="aw-pane-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${label}</button>`).join("")}</nav><form data-aw-form><section role="tabpanel" id="aw-pane-overview" aria-labelledby="aw-tab-overview" data-aw-pane="overview"><div class="aw-metrics">${[
      ["Ümumi iştirak", data.stats.spins],
      ["Bugünkü iştirak", data.stats.today],
      ["Verilmiş mükafatlar", data.stats.winners],
      ["Məlum mükafat dəyəri", money(data.stats.valued_cents)],
    ]
      .map(
        ([label, value]) =>
          `<article><small>${label}</small><strong>${value}</strong></article>`,
      )
      .join(
        "",
      )}</div><div class="aw-overview-grid"><section class="a-panel a-panel-body"><h3>Aktiv kampaniya</h3><dl class="aw-facts"><div><dt>Müştəri statusu</dt><dd>${data.runtime.enabled ? "Aktiv" : "Deaktiv · Tezliklə"}</dd></div><div><dt>Versiya</dt><dd>${settings.campaignVersion}</dd></div><div><dt>Gündəlik / həftəlik şərt</dt><dd>${settings.dailyMinimum} / ${settings.weeklyMinimum} ₼</dd></div><div><dt>Kampaniya vaxtı</dt><dd>${date(settings.startsAt)} — ${date(settings.endsAt)}</dd></div></dl><p>${data.stats.unvalued} mükafatın sabit pul dəyəri qeyd edilməyib.</p></section><section class="a-panel a-panel-body"><h3>Son iştiraklar</h3>${
      data.items
        .slice(0, 5)
        .map(
          (r) =>
            `<div class="aw-recent"><strong>${esc(r.name)}</strong><span>${esc(r.prize.name)}</span><small>${date(r.created_at)}</small></div>`,
        )
        .join("") ||
      '<div class="rw-empty"><p>Hələ iştirak yoxdur. Real tarixçə yarandıqda burada görünəcək.</p></div>'
    }</section></div></section><section role="tabpanel" id="aw-pane-prizes" aria-labelledby="aw-tab-prizes" data-aw-pane="prizes" hidden><div class="aw-section-heading"><div><h3>Mükafat kolleksiyası</h3><p>Aktiv ehtimalların cəmi 100% olmalıdır. 0% sektorlar müştəriyə göstərilmir.</p></div><button class="a-button" type="button" data-aw-add>${icon("plus")}Mükafat əlavə et</button></div><div data-aw-prizes></div></section><section role="tabpanel" id="aw-pane-conditions" aria-labelledby="aw-tab-conditions" data-aw-pane="conditions" hidden><div class="a-panel a-panel-body"><h3>İştirak şərtləri</h3><p>Yalnız tamamlanmış və ödənilmiş sifarişlər. Hesablama Bakı vaxtı ilə aparılır.</p><div class="a-form-grid">${field("dailyMinimum", "Gündəlik minimum (₼)", "number", 'min="0" max="10000" step=".01" required')}${field("weeklyMinimum", "Həftəlik minimum (₼)", "number", 'min="0" max="10000" step=".01" required')}${field("dailyLimit", "Gündəlik fırlatma limiti", "number", 'min="1" max="20" required')}${field("weeklyLimit", "Həftəlik fırlatma limiti", "number", 'min="1" max="140" required')}<label class="a-field">Hesablama qaydası<select name="eligibilityRule"><option value="any" ${settings.eligibilityRule === "any" ? "selected" : ""}>Gündəlik VƏ YA həftəlik şərt</option><option value="both" ${settings.eligibilityRule === "both" ? "selected" : ""}>Gündəlik VƏ həftəlik şərt</option></select></label><label class="a-field">Başlanğıc (Bakı vaxtı)<input type="datetime-local" name="startsAt" value="${dt(settings.startsAt)}"></label><label class="a-field">Bitmə (Bakı vaxtı)<input type="datetime-local" name="endsAt" value="${dt(settings.endsAt)}"></label>${field("legalDocument", "Hüquqi sənədin keçidi", "text", 'pattern="/legal(/[a-z0-9-]+)?" required')}</div><a href="/admin/legal-company" class="rw-link">Kampaniyanın hüquqi təsdiqini idarə et ${icon("arrow-up-right")}</a></div></section><section role="tabpanel" id="aw-pane-design" aria-labelledby="aw-tab-design" data-aw-pane="design" hidden><div class="aw-design-grid"><div class="a-panel a-panel-body"><h3>Çarxın görünüşü</h3><div class="a-form-grid">${field("title", "Başlıq", "text", 'maxlength="100" required')}${field("description", "Açıqlama", "text", 'maxlength="500"')}${field("buttonText", "Fırlatma düyməsinin mətni", "text", 'maxlength="40" required')}${field("resultText", "Nəticə modalının mətni", "text", 'maxlength="120" required')}${field("animationSeconds", "Animasiya müddəti (saniyə)", "number", 'min="2" max="15" step=".5" required')}${field("logo", "Mərkəz loqosunun yolu", "text", "required")}<label class="a-field">Loqo yüklə<input data-aw-logo type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label></div>${check("soundEnabled", "Test zamanı səs effekti")}</div><div class="a-panel a-panel-body aw-preview-panel"><span class="rw-eyebrow">CANLI ÖNİZLƏMƏ · TEST</span><div class="rw-stage"><div class="rw-pointer"></div><div data-aw-preview></div></div><button class="a-button a-button--primary" type="button" data-aw-test>Test fırlatması</button><p data-aw-test-result role="status">Test heç bir real mükafat, kupon və bonus yaratmır.</p></div></div></section><section role="tabpanel" id="aw-pane-settings" aria-labelledby="aw-tab-settings" data-aw-pane="settings" hidden><div class="a-panel a-panel-body"><h3>Ümumi tənzimləmələr</h3><p>Bu ayarların saxlanması real iştirakı açmır. Ayrıca server aktivləşdirməsi və hüquqi təsdiq tələb olunur.</p>${check("enabled", "Kampaniya konfiqurasiyası aktivdir")}<div class="a-form-grid"><label class="a-field">Kampaniya statusu<select name="status">${[
      ["coming_soon", "Tezliklə"],
      ["inactive", "Deaktiv"],
      ["maintenance", "Texniki xidmət"],
      ["active", "Aktiv — ayrıca buraxılış tələb olunur"],
    ]
      .map(
        ([v, t]) =>
          `<option value="${v}" ${settings.status === v ? "selected" : ""}>${t}</option>`,
      )
      .join(
        "",
      )}</select></label>${field("statusMessage", "İstifadəçi üçün status mesajı", "text", 'maxlength="300"')}</div></div></section><div class="aw-savebar"><p data-aw-sum role="status"></p><button class="a-button a-button--primary" type="submit">Dəyişiklikləri saxla</button></div><p data-aw-error role="alert"></p></form><section role="tabpanel" id="aw-pane-history" aria-labelledby="aw-tab-history" data-aw-pane="history" hidden><div class="aw-section-heading"><div><h3>İştirak tarixçəsi</h3><p>Əməliyyat və kampaniya versiyası ilə real qeydiyyatlar.</p></div><button type="button" class="a-button" data-aw-export>CSV ixrac et</button></div><form class="aw-history-filters" data-aw-history-form><input name="q" aria-label="İstifadəçi axtar" placeholder="Ad, e-poçt və ya istifadəçi ID-si" maxlength="120"><label>Başlanğıc<input type="date" name="from"></label><label>Bitmə<input type="date" name="to"></label><select name="prize" aria-label="Mükafat filtri"><option value="">Bütün mükafatlar</option>${prizes.map((p) => `<option value="${esc(p.key)}">${esc(p.name)}</option>`).join("")}</select><button class="a-button" type="submit">Filtrlə</button></form><div data-aw-history></div></section><dialog class="aw-result" aria-label="Test fırlatmasının nəticəsi"><span class="rw-tag">TEST · REAL MÜKAFAT DEYİL</span><h2 data-aw-result-title></h2><p data-aw-result-prize></p><p>Balans, bonus və mükafat tarixçəsi dəyişməyib.</p><button type="button" class="a-button" data-aw-result-close>Bağla</button></dialog></div>`;
  const shell = main.querySelector(".aw-shell"),
    form = shell.querySelector("[data-aw-form]"),
    container = shell.querySelector("[data-aw-prizes]"),
    preview = shell.querySelector("[data-aw-preview]");
  function draft() {
    const s = { ...settings, prizes };
    for (const k of [
      "title",
      "description",
      "buttonText",
      "resultText",
      "logo",
      "status",
      "statusMessage",
      "eligibilityRule",
      "legalDocument",
    ])
      s[k] = form.elements[k].value;
    for (const k of [
      "dailyMinimum",
      "weeklyMinimum",
      "dailyLimit",
      "weeklyLimit",
      "animationSeconds",
    ])
      s[k] = Number(form.elements[k].value);
    for (const k of ["enabled", "soundEnabled"])
      s[k] = form.elements[k].checked;
    for (const k of ["startsAt", "endsAt"])
      s[k] = form.elements[k].value
        ? new Date(form.elements[k].value + ":00+04:00").toISOString()
        : "";
    return s;
  }
  function refreshPreview() {
    const total = prizes
        .filter((p) => p.active && p.weight > 0)
        .reduce((a, p) => a + Number(p.weight || 0), 0),
      valid = Math.round(total * 100) === 10000;
    shell.querySelector("[data-aw-sum]").textContent =
      `Aktiv ehtimallar: ${total.toFixed(2)}% ${valid ? "· Uyğundur" : "· Cəm 100% olmalıdır"}`;
    shell.querySelector("[data-aw-sum]").classList.toggle("aw-invalid", !valid);
    form.querySelector("[type=submit]").disabled = !canEdit || !valid || busy;
    shell.querySelector("[data-aw-test]").disabled = !canEdit || !valid || busy;
    try {
      preview.innerHTML = window.DigioneRewards.wheelSvg(prizes, draft());
    } catch {}
  }
  function renderPrizes() {
    container.innerHTML = prizes
      .map(
        (p, i) =>
          `<fieldset class="aw-prize" data-aw-prize="${i}"><legend>${i + 1}. ${esc(p.name)}</legend><div class="aw-prize-top"><span class="rw-tag">${p.active && p.weight > 0 ? "Aktiv" : "Deaktiv · Qazanılmır"}</span><div><button type="button" class="a-button" data-aw-move="${i}" data-direction="-1" ${i === 0 ? "disabled" : ""} aria-label="Mükafatı yuxarı keçir">↑</button><button type="button" class="a-button" data-aw-move="${i}" data-direction="1" ${i === prizes.length - 1 ? "disabled" : ""} aria-label="Mükafatı aşağı keçir">↓</button><button type="button" class="a-button a-button--danger" data-aw-delete="${i}">Sil</button></div></div><div class="a-form-grid">${[
            ["name", "Ad", "text"],
            ["short", "Qısa ad", "text"],
            ["amount", "Məbləğ / faiz", "number"],
            ["valueCents", "Pul dəyəri (qəpik, istəyə bağlı)", "number"],
            ["weight", "Ehtimal (%)", "number"],
            ["quantity", "Mövcud say (boş = limitsiz)", "number"],
            ["color", "Sektor rəngi", "color"],
          ]
            .map(
              ([k, label, type]) =>
                `<label class="a-field">${label}<input type="${type}" data-key="${k}" value="${esc(p[k] ?? "")}" ${type === "number" ? 'min="0" step="' + (["quantity", "valueCents"].includes(k) ? "1" : ".01") + '"' : ""} ${["name", "short", "weight"].includes(k) ? "required" : ""}></label>`,
            )
            .join("")}<label class="a-field">Növ<select data-key="kind">${[
            ["bonus", "Bonus (AZN)"],
            ["coupon", "Kupon (%)"],
            ["uc", "PUBG UC"],
            ["empty", "Boş"],
            ["inactive", "Deaktiv vitrin"],
          ]
            .map(
              ([v, t]) =>
                `<option value="${v}" ${p.kind === v ? "selected" : ""}>${t}</option>`,
            )
            .join(
              "",
            )}</select></label><label class="a-field">İkon<select data-key="art">${["coins", "ticket", "uc", "orbit", "spin", "phone", "watch"].map((v) => `<option ${p.art === v ? "selected" : ""}>${v}</option>`).join("")}</select></label><label class="aw-check"><input type="checkbox" data-key="active" ${p.active ? "checked" : ""}>Aktiv mükafat</label><label class="a-field">Mükafat şəkli<input type="file" data-aw-image accept="image/png,image/jpeg,image/webp,image/avif">${p.image ? `<img src="${esc(asset(p.image))}" alt="${esc(p.name)}" width="60" height="60">` : ""}</label></div></fieldset>`,
      )
      .join("");
    if (!canEdit)
      container
        .querySelectorAll("input,select,button")
        .forEach((n) => (n.disabled = true));
    refreshPreview();
  }
  container.oninput = (e) => {
    const row = e.target.closest("[data-aw-prize]"),
      key = e.target.dataset.key;
    if (!row || !key) return;
    prizes[+row.dataset.awPrize][key] =
      e.target.type === "checkbox"
        ? e.target.checked
        : e.target.type === "number"
          ? e.target.value === ""
            ? key === "quantity"
              ? null
              : undefined
            : Number(e.target.value)
          : e.target.value;
    refreshPreview();
  };
  container.onclick = (e) => {
    const del = e.target.closest("[data-aw-delete]"),
      move = e.target.closest("[data-aw-move]");
    if (del) {
      if (
        !confirm(
          "Bu mükafatı konfiqurasiyadan silmək istəyirsiniz? Mövcud iştirak tarixçəsi saxlanır.",
        )
      )
        return;
      prizes.splice(+del.dataset.awDelete, 1);
      renderPrizes();
    }
    if (move) {
      const i = +move.dataset.awMove,
        j = i + Number(move.dataset.direction);
      if (j >= 0 && j < prizes.length)
        [prizes[i], prizes[j]] = [prizes[j], prizes[i]];
      renderPrizes();
    }
  };
  shell.querySelector("[data-aw-add]").onclick = () => {
    prizes.push({
      key: crypto.randomUUID().slice(0, 8),
      name: "Yeni mükafat",
      short: "Mükafat",
      kind: "empty",
      amount: 0,
      weight: 0,
      active: false,
      color: "#181818",
      art: "gift",
      quantity: null,
    });
    prizes.at(-1).art = "coins";
    renderPrizes();
  };
  async function upload(file) {
    const body = new FormData();
    body.append("image", file);
    return (await api("admin/uploads", { method: "POST", body })).url;
  }
  container.onchange = async (e) => {
    if (!e.target.matches("[data-aw-image]") || !e.target.files[0]) return;
    try {
      prizes[+e.target.closest("[data-aw-prize]").dataset.awPrize].image =
        await upload(e.target.files[0]);
      renderPrizes();
    } catch (e) {
      toast(e.message, true);
    }
  };
  shell.querySelector("[data-aw-logo]").onchange = async (e) => {
    if (!e.target.files[0]) return;
    try {
      form.elements.logo.value = await upload(e.target.files[0]);
      refreshPreview();
    } catch (e) {
      toast(e.message, true);
    }
  };
  form.addEventListener("input", (e) => {
    if (!e.target.closest("[data-aw-prize]")) refreshPreview();
  });
  form.noValidate = true;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const invalid = form.querySelector(":invalid");
    if (invalid) {
      selectTab(invalid.closest("[data-aw-pane]")?.dataset.awPane || "prizes");
      invalid.reportValidity();
      return;
    }
    busy = true;
    refreshPreview();
    try {
      const result = await api("admin/wheel", { method: "PUT", body: draft() });
      settings = result.settings;
      const filter = shell.querySelector(
          '[data-aw-history-form] select[name="prize"]',
        ),
        selection = filter.value;
      filter.innerHTML =
        '<option value="">Bütün mükafatlar</option>' +
        prizes
          .map((p) => `<option value="${esc(p.key)}">${esc(p.name)}</option>`)
          .join("");
      filter.value = prizes.some((p) => p.key === selection) ? selection : "";
      toast("Çarx ayarları yadda saxlanıldı.");
      shell.querySelector("[data-aw-error]").textContent = "";
    } catch (e) {
      shell.querySelector("[data-aw-error]").textContent = e.message;
    } finally {
      busy = false;
      refreshPreview();
    }
  };
  shell.querySelector("[data-aw-test]").onclick = async () => {
    busy = true;
    refreshPreview();
    try {
      const s = draft(),
        result = await api("admin/wheel/test-spin", {
          method: "POST",
          body: { settings: s },
        }),
        list = prizes.filter((p) => p.active && p.weight > 0),
        index = list.findIndex((p) => p.key === result.prize.key);
      rotation += 1800 + (360 - (index * 360) / list.length) - (rotation % 360);
      const disc = preview.querySelector(".rw-wheel-disc");
      preview.style.setProperty("--rw-duration", s.animationSeconds + "s");
      if (disc) disc.style.transform = `rotate(${rotation}deg)`;
      if (s.soundEnabled) {
        const audio = new Audio("/assets/audio/notification-chime.mp3");
        audio.volume = 0.25;
        audio.play().catch(() => {});
      }
      shell.querySelector("[data-aw-test-result]").textContent =
        "Test fırlanır…";
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 0
            : s.animationSeconds * 1000,
        ),
      );
      if (!shell.isConnected) return;
      shell.querySelector("[data-aw-test-result]").textContent = result.message;
      shell.querySelector("[data-aw-result-title]").textContent = s.resultText;
      shell.querySelector("[data-aw-result-prize]").textContent =
        result.prize.name;
      shell.querySelector("dialog").showModal();
    } catch (e) {
      shell.querySelector("[data-aw-test-result]").textContent = e.message;
    } finally {
      busy = false;
      if (shell.isConnected) refreshPreview();
    }
  };
  shell.querySelector("[data-aw-result-close]").onclick = () =>
    shell.querySelector("dialog").close();
  function selectTab(id) {
    shell.querySelectorAll("[data-aw-tab]").forEach((b) => {
      const active = b.dataset.awTab === id;
      b.setAttribute("aria-selected", String(active));
      b.tabIndex = active ? 0 : -1;
    });
    shell
      .querySelectorAll("[data-aw-pane]")
      .forEach((p) => (p.hidden = p.dataset.awPane !== id));
    form.querySelector(".aw-savebar").hidden = id === "history";
    if (id === "history") loadHistory();
  }
  shell.querySelectorAll("[data-aw-tab]").forEach((b) => {
    b.onclick = () => selectTab(b.dataset.awTab);
    b.onkeydown = (e) => {
      const ids = tabs.map((t) => t[0]),
        at = ids.indexOf(b.dataset.awTab);
      let next;
      if (e.key === "ArrowRight") next = (at + 1) % ids.length;
      else if (e.key === "ArrowLeft") next = (at + ids.length - 1) % ids.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = ids.length - 1;
      else return;
      e.preventDefault();
      selectTab(ids[next]);
      shell.querySelector(`[data-aw-tab="${ids[next]}"]`).focus();
    };
  });
  const historyForm = shell.querySelector("[data-aw-history-form]"),
    historyHost = shell.querySelector("[data-aw-history]");
  let historySerial = 0;
  const historyQuery = () =>
    new URLSearchParams([...new FormData(historyForm)].filter(([, v]) => v));
  async function loadHistory() {
    const serial = ++historySerial;
    historyHost.innerHTML =
      '<div class="rw-skeleton" role="status">Tarixçə yüklənir…</div>';
    try {
      const q = historyQuery();
      q.set("page", historyPage);
      const d = await api("admin/wheel/history?" + q);
      if (serial !== historySerial || !shell.isConnected) return;
      historyHost.innerHTML = d.items.length
        ? `<div class="a-table-wrap"><table class="a-table"><thead><tr><th>İstifadəçi / ID</th><th>Tarix</th><th>Mükafat</th><th>Status</th><th>Versiya</th><th>Əməliyyat ID-si</th></tr></thead><tbody>${d.items.map((r) => `<tr><td>${esc(r.name)}<small class="aw-id">${esc(r.customer_id)}</small></td><td>${date(r.created_at)}</td><td>${esc(r.prize.name)}</td><td>${esc({ none: "Qeydə alınıb", unclaimed: "Tələb gözlənilir", requested: "Tələb göndərilib" }[r.claim_status] || r.claim_status)}</td><td>${r.campaign_version ?? "Tarixi qeyd"}</td><td><code>${esc(r.id)}</code></td></tr>`).join("")}</tbody></table></div><div class="rw-pagination"><button data-history-page="${d.page - 1}" ${d.page === 1 ? "disabled" : ""}>Əvvəlki</button><span>${d.total} qeyd · Səhifə ${d.page}</span><button data-history-page="${d.page + 1}" ${d.page * d.pageSize >= d.total ? "disabled" : ""}>Növbəti</button></div>`
        : '<div class="rw-empty"><h3>Uyğun iştirak yoxdur</h3><p>Filtrləri dəyişdirin və ya ilk real iştirakı gözləyin.</p></div>';
      historyHost.querySelectorAll("[data-history-page]").forEach(
        (b) =>
          (b.onclick = () => {
            historyPage = Number(b.dataset.historyPage);
            loadHistory();
          }),
      );
    } catch (e) {
      historyHost.innerHTML = `<p role="alert">${esc(e.message)}</p><button class="a-button" data-history-retry>Yenidən yoxla</button>`;
      historyHost.querySelector("button").onclick = loadHistory;
    }
  }
  historyForm.onsubmit = (e) => {
    e.preventDefault();
    historyPage = 1;
    loadHistory();
  };
  shell.querySelector("[data-aw-export]").onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const q = historyQuery();
      q.set("format", "csv");
      const response = await fetch(
        window.DigioneRuntime?.api("admin/wheel/history?" + q) ||
          "/api/admin/wheel/history?" + q,
        { credentials: "include" },
      );
      if (!response.ok) throw new Error("CSV ixracı alınmadı.");
      const url = URL.createObjectURL(await response.blob()),
        a = document.createElement("a");
      a.href = url;
      a.download = "wheel-history.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast(e.message, true);
    } finally {
      b.disabled = false;
    }
  };
  if (!canEdit)
    form
      .querySelectorAll("input,select,button")
      .forEach((n) => (n.disabled = true));
  renderPrizes();
}
