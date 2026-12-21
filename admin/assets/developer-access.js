import { api, esc, icon as baseIcon } from "./api.js?v=30c70c0169cd";
import { toast, confirm } from "./ui.js?v=bfeb11417de5";
const icon = (name) =>
  baseIcon(name).replace(
    "lucide.svg?v=legal-4",
    "lucide.svg?v=developer-access-20261209",
  );
export async function developerAccessPage(
  main,
  heading,
  isCurrent = () => true,
) {
  let data = await api("admin/developer-access");
  if (!isCurrent()) return;
  let entries = data.entries.map((e) => ({ ...e })),
    busy = false,
    dirty = false,
    hostingIp = "";
  main.innerHTML =
    heading +
    `<div class="dv-shell"><section class="dv-hero"><div><span class="dv-eyebrow">DEVELOPER MƏRKƏZİ</span><h2>Yenilə. Yoxla. Hazır olanda aç.</h2><p>Sayt texniki rejimdə olarkən yalnız icazə verdiyin IP ünvanları müştəri səhifələrini görə bilər.</p><div class="dv-hero-meta"><span data-dv-saved-status></span><span>${icon("shield-check")}Yalnız super administrator</span></div></div><div class="dv-hero-art" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M33 28L13 50l20 22M67 28l20 22-20 22M58 18L42 82" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></section><div class="dv-summary"><article><span>Texniki rejim</span><strong data-dv-mode-summary></strong><small>Saytın cari giriş vəziyyəti</small></article><article><span>İcazəli ünvanlar</span><strong data-dv-count></strong><small>Aktiv IP ünvanı</small></article><article><span>Bu cihazın girişi</span><strong data-dv-current-status></strong><small data-dv-current-detail></small></article></div><div class="dv-layout"><section class="dv-panel"><div class="dv-panel-heading"><span class="dv-icon">${icon("shield-check")}</span><div><h3>Texniki yoxlama rejimi</h3><p>İctimai girişi bir yerdən idarə et.</p></div></div><label class="dv-switch-row"><span><strong>Texniki rejimi aktiv et</strong><small>Ziyarətçilərə texniki xidmət səhifəsi göstərilir.</small></span><input type="checkbox" role="switch" aria-label="Texniki yoxlama rejimi" data-dv-enabled ${data.enabled ? "checked" : ""}><i aria-hidden="true"></i></label><label class="dv-switch-row"><span><strong>Test ödəniş rejimi (əsas sayt)</strong><small>Texniki rejimdə icazəli IP-lər digione.az üzərindən ayrı test bazasına qoşulur.</small></span><input type="checkbox" role="switch" data-dv-overlay ${data.sandboxOverlay ? "checked" : ""} ${data.overlayConfigured ? "" : "disabled"}><i aria-hidden="true"></i></label><label class="dv-field">Ziyarətçilər üçün mesaj<textarea rows="4" maxlength="500" data-dv-message>${esc(data.message)}</textarea><small>Bu mətn texniki xidmət səhifəsində görünəcək.</small></label><div class="dv-note">${icon("info")}<p>Admin panelə giriş açıq qalır. Saytın baxış icazəsi IP əsasında yoxlanılır; texniki rejimdə yeni sifarişlər bağlı qalır.</p></div><div class="dv-edge"><div><span class="dv-eyebrow">HOSTİNQ QORUMASI</span><h4 data-dv-edge-title></h4><p data-dv-edge-detail></p></div><button type="button" class="a-button" data-dv-check-edge>Bağlantını yoxla</button><a class="dv-text-link" href="/ui/developer-setup.txt" target="_blank" rel="noopener">Quraşdırma təlimatı ${icon("arrow-up-right")}</a></div></section><section class="dv-panel"><div class="dv-panel-heading"><span class="dv-icon">${icon("globe")}</span><div><h3>IP ünvanı əlavə et</h3><p>Hər developer üçün ayrıca ünvan.</p></div></div><div class="dv-my-ip"><span>API-nin gördüyü IP ünvanın</span><div><code>${esc(data.currentIp || "Müəyyən edilmədi")}</code><button type="button" class="a-icon-button" aria-label="IP ünvanımı kopyala" data-dv-copy>${icon("copy")}</button></div><button type="button" class="a-button" data-dv-add-current>${icon("plus")}Mənim IP-mi əlavə et</button><div data-dv-hosting-ip></div></div><form data-dv-add-form><label class="dv-field">IP ünvanı<input name="ip" required maxlength="80" autocomplete="off" spellcheck="false" placeholder="Məsələn: 203.0.113.10"><small>IPv4 və IPv6 dəstəklənir. Hər sətirdə bir tam IP.</small></label><label class="dv-field">Ad / qeyd <span class="dv-optional">istəyə bağlı</span><input name="label" maxlength="80" autocomplete="off" placeholder="Məsələn: Developerin iş kompüteri"></label><p class="dv-error" data-dv-add-error role="alert"></p><button type="submit" class="a-button a-button--primary">${icon("plus")}IP əlavə et</button></form></section></div><section class="dv-panel dv-list-panel"><div class="dv-list-heading"><div><span class="dv-eyebrow">GİRİŞ SİYAHISI</span><h3>İcazəli developer ünvanları</h3><p>IP-ni deaktiv edə və ya siyahıdan çıxara bilərsən.</p></div><label class="dv-search">${icon("search")}<input type="search" data-dv-search aria-label="IP siyahısında axtar" placeholder="IP və ya ada görə axtar"></label></div><div data-dv-list></div></section><div class="dv-savebar"><span data-dv-dirty role="status"></span><div><button type="button" class="a-button" data-dv-reset>Dəyişiklikləri geri al</button><button type="button" class="a-button a-button--primary" data-dv-save>Yadda saxla</button></div></div><p class="dv-error" data-dv-error role="alert"></p></div>`;
  const root = main.querySelector(".dv-shell"),
    toggle = root.querySelector("[data-dv-enabled]"),
    overlay = root.querySelector("[data-dv-overlay]"),
    message = root.querySelector("[data-dv-message]"),
    add = root.querySelector("[data-dv-add-form]"),
    list = root.querySelector("[data-dv-list]");
  function markDirty() {
    dirty = true;
    summary();
  }
  function summary() {
    const active = entries.filter((e) => e.active !== false),
      mine = active.some((e) => e.ip === data.currentIp),
      enabled = toggle.checked;
    root.querySelector("[data-dv-mode-summary]").textContent = enabled
      ? "Aktiv"
      : "Deaktiv";
    root.querySelector("[data-dv-count]").textContent = active.length;
    root.querySelector("[data-dv-current-status]").textContent = !enabled
      ? "Sayt açıqdır"
      : mine
        ? "İcazə var"
        : "İcazə yoxdur";
    root.querySelector("[data-dv-current-detail]").textContent = enabled
      ? mine
        ? "Bu IP ilə saytı görə bilərsən."
        : "Sayt baxışı üçün IP-ni əlavə et."
      : "Bütün ziyarətçilər saytı görə bilir.";
    root.querySelector("[data-dv-saved-status]").innerHTML =
      `<i class="${data.enabled ? "is-on" : ""}"></i>${data.enabled ? "Texniki rejim aktivdir" : "Sayt ziyarətçilərə açıqdır"}`;
    root.querySelector("[data-dv-dirty]").textContent = busy
      ? "Yadda saxlanılır…"
      : dirty
        ? "Saxlanılmamış dəyişikliklər var."
        : "Bütün dəyişikliklər saxlanılıb.";
    root.querySelector("[data-dv-save]").disabled = busy || !dirty;
    root.querySelector("[data-dv-reset]").disabled = busy || !dirty;
    root.querySelector("[data-dv-add-current]").disabled =
      busy ||
      !data.currentIp ||
      entries.some((e) => e.ip === data.currentIp) ||
      entries.length >= 100;
    root.querySelector('[data-dv-add-form] [type="submit"]').disabled =
      busy || entries.length >= 100;
  }
  function renderList() {
    const q = root
        .querySelector("[data-dv-search]")
        .value.toLocaleLowerCase("az"),
      items = entries.filter((e) =>
        (e.ip + " " + e.label).toLocaleLowerCase("az").includes(q),
      );
    list.innerHTML = items.length
      ? `<div class="dv-table-wrap"><table class="dv-table"><thead><tr><th>Developer / qeyd</th><th>IP ünvanı</th><th>Status</th><th>Əməliyyat</th></tr></thead><tbody>${items.map((e) => `<tr><td><strong>${esc(e.label || "Adsız developer")}</strong>${e.ip === data.currentIp ? '<small class="dv-you">Bu cihazın IP-si</small>' : ""}</td><td><code>${esc(e.ip)}</code><small>${e.ip.includes(":") ? "IPv6" : "IPv4"}</small></td><td><button type="button" role="switch" aria-checked="${e.active !== false}" aria-label="${esc(e.ip)} ünvanını aktiv et və ya deaktiv et" class="dv-status-button ${e.active !== false ? "is-active" : ""}" data-dv-active="${e.id}"><i></i>${e.active !== false ? "Aktiv" : "Deaktiv"}</button></td><td><button type="button" class="a-icon-button dv-delete" aria-label="${esc(e.ip)} ünvanını sil" data-dv-delete="${e.id}">${icon("trash-2")}</button></td></tr>`).join("")}</tbody></table></div>`
      : `<div class="dv-empty">${icon("shield-check")}<h4>${entries.length ? "Uyğun IP tapılmadı" : "İlk developer IP-ni əlavə et"}</h4><p>${entries.length ? "Axtarış sözünü dəyişərək yenidən yoxla." : "Texniki rejimdə saytı görə biləcək şəxsləri bu siyahıdan idarə edəcəksən."}</p></div>`;
    summary();
  }
  function normalize(value) {
    const ip = value.trim();
    if (
      /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) &&
      ip.split(".").every((v) => String(Number(v)) === v && Number(v) <= 255)
    )
      return ip;
    if (ip.includes(":") && !ip.includes("%")) {
      try {
        return new URL("http://[" + ip + "]/").hostname.slice(1, -1);
      } catch {}
    }
    return null;
  }
  function addIp(value, label) {
    const ip = normalize(value);
    if (!ip) {
      root.querySelector("[data-dv-add-error]").textContent =
        "Düzgün IPv4 və ya IPv6 ünvanı daxil et.";
      return;
    }
    if (entries.some((e) => e.ip === ip)) {
      root.querySelector("[data-dv-add-error]").textContent =
        "Bu IP artıq siyahıdadır.";
      return;
    }
    if (entries.length >= 100) return;
    entries.push({
      id: crypto.randomUUID(),
      label: label.trim(),
      ip,
      active: true,
    });
    root.querySelector("[data-dv-add-error]").textContent = "";
    markDirty();
    renderList();
    add.reset();
  }
  add.onsubmit = (e) => {
    e.preventDefault();
    addIp(add.elements.ip.value, add.elements.label.value);
  };
  root.querySelector("[data-dv-add-current]").onclick = () =>
    addIp(data.currentIp, "Mənim cihazım");
  root.querySelector("[data-dv-copy]").onclick = async () => {
    try {
      await navigator.clipboard.writeText(data.currentIp || "");
      toast("IP ünvanı kopyalandı.");
    } catch {
      toast("IP ünvanını seçib əl ilə kopyala.", true);
    }
  };
  toggle.onchange = () => {if(!toggle.checked)overlay.checked=false;markDirty();};
  overlay.onchange = () => {if(overlay.checked)toggle.checked=true;markDirty();};
  message.oninput = markDirty;
  root.querySelector("[data-dv-search]").oninput = renderList;
  list.onclick = (e) => {
    const active = e.target.closest("[data-dv-active]"),
      del = e.target.closest("[data-dv-delete]");
    if (active) {
      const row = entries.find((r) => r.id === active.dataset.dvActive);
      if (row) {
        row.active = !row.active;
        markDirty();
        renderList();
      }
    }
    if (del) {
      const row = entries.find((r) => r.id === del.dataset.dvDelete);
      confirm(
        "IP ünvanını siyahıdan çıxar",
        `${row.ip} üçün texniki rejimdə giriş icazəsi ləğv ediləcək.`,
        () => {
          entries = entries.filter((r) => r.id !== row.id);
          markDirty();
          renderList();
        },
      );
    }
  };
  root.querySelector("[data-dv-reset]").onclick = () => {
    entries = data.entries.map((e) => ({ ...e }));
    toggle.checked = data.enabled;
    overlay.checked = data.sandboxOverlay === true;
    message.value = data.message;
    dirty = false;
    renderList();
  };
  async function save() {
    busy = true;
    summary();
    root.querySelector("[data-dv-error]").textContent = "";
    try {
      const result = await api("admin/developer-access", {
        method: "PUT",
        body: {
          enabled: toggle.checked,
          sandboxOverlay: toggle.checked && overlay.checked,
          message: message.value,
          entries,
          version: data.version,
        },
      });
      if (!root.isConnected) return;
      data = { ...data, ...result };
      entries = data.entries.map((e) => ({ ...e }));
      dirty = false;
      renderList();
      toast("Developer yoxlama ayarları saxlanıldı.");
    } catch (e) {
      if (root.isConnected)
        root.querySelector("[data-dv-error]").textContent = e.message;
    } finally {
      busy = false;
      if (root.isConnected) summary();
    }
  }
  root.querySelector("[data-dv-save]").onclick = () => {
    if (!message.value.trim()) {
      root.querySelector("[data-dv-error]").textContent =
        "Ziyarətçi mesajını daxil et.";
      return;
    }
    if (
      toggle.checked &&
      !entries.some((e) => e.active !== false && e.ip === data.currentIp)
    ) {
      confirm(
        "Texniki rejimi bu IP olmadan aktiv et",
        "Bu cihazın IP-si icazəli deyil. Admin panel açıq qalacaq, müştəri saytının baxışı isə bağlanacaq.",
        save,
      );
    } else save();
  };
  function edgeInfo() {
    root.querySelector("[data-dv-edge-title]").textContent = !data.edge.required
      ? "Lokal IP qoruması hazırdır"
      : data.edge.lastSeenAt
        ? "cPanel əlaqəsi qeydə alınıb"
        : "cPanel bağlantısını yoxla";
    root.querySelector("[data-dv-edge-detail]").textContent = !data.edge
      .required
      ? "Canlı cPanel hostinqində giriş faylı bir dəfə qoşulmalıdır."
      : !data.edge.keyConfigured
        ? "Azure və cPanel arasında şəxsi giriş açarı quraşdırılmalıdır."
        : "Rejimi açmazdan əvvəl hostinqin qoruma bağlantısı yoxlanılır.";
  }
  root.querySelector("[data-dv-check-edge]").onclick = async (e) => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      const result = await api("admin/developer-access/check-edge", {
        method: "POST",
        body: {},
      });
      if (!root.isConnected) return;
      root.querySelector("[data-dv-edge-title]").textContent = result.ok
        ? "cPanel qoruması hazırdır"
        : "Bağlantı hazır deyil";
      root.querySelector("[data-dv-edge-detail]").textContent = result.ok
        ? "IP və texniki rejim ayarları hostinqə avtomatik ötürülür."
        : result.reason;
      toast(
        result.ok ? "Hostinq bağlantısı təsdiqləndi." : result.reason,
        !result.ok,
      );
    } catch (e) {
      toast(e.message, true);
    } finally {
      button.disabled = false;
    }
  };
  async function hostingDiagnostic() {
    if (!data.edge.required) return;
    try {
      const r = await fetch(
        new URL(
          "/maintenance-gateway.php?health=1",
          data.frontendOrigin || location.origin,
        ),
        { credentials: "omit", cache: "no-store" },
      );
      const d = await r.json();
      if (!root.isConnected || !d.clientIp || d.clientIp === data.currentIp)
        return;
      hostingIp = d.clientIp;
      const host = root.querySelector("[data-dv-hosting-ip]");
      host.innerHTML = `<small>Hostinqin gördüyü IP</small><code>${esc(hostingIp)}</code><button class="a-button" type="button">Bu IP-ni də əlavə et</button>`;
      host.querySelector("button").onclick = () =>
        addIp(hostingIp, "Hostinq bağlantım");
    } catch {}
  }
  edgeInfo();
  renderList();
  hostingDiagnostic();
}
