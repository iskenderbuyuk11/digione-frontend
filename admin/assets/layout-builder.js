import { api, esc, icon, date, uploadImage } from "./api.js?v=30c70c0169cd";
import { asset, toast, modal, confirm } from "./ui.js?v=2";
import { registerPageGuard } from "./workspace.js?v=a1fc5a866921";

const HEADER_DEFAULTS = {
  name: "Digione.az",
  logo: "",
  logoLight: "",
  logoDark: "",
  favicon: "",
  logoHeight: 32,
  tagline: "",
  placeholder: "Məhsul axtar...",
  popularCategoryIds: [],
  links: [],
  sticky: true,
  headerHeight: 72,
  backgroundColor: "",
  textColor: "",
  accentColor: "",
  showSearch: true,
  showBonusButton: true,
  showCartButton: true,
  showThemeToggle: true,
  showSubnav: true,
  ctaEnabled: false,
  ctaLabel: "",
  ctaHref: "",
  mobileSticky: true,
  mobileShowSearch: true,
  mobileLogoHeight: 26,
};

const FOOTER_DEFAULTS = {
  about: "",
  email: "",
  phone: "",
  hours: "",
  isSample: true,
  instagram: "",
  tiktok: "",
  telegram: "",
  discord: "",
  whatsapp: "",
  columns: [],
  copyright: "© 2026 Digione.az. Bütün hüquqlar qorunur.",
  newsletterTitle: "Fürsətləri qaçırma!",
  newsletterDescription:
    "Yeni məhsullar və xüsusi kampaniyalardan ilk sən xəbərdar ol.",
  paymentMethods: [],
  showNewsletter: true,
  showBrandColumn: true,
  showSocials: true,
  showContactColumn: true,
  showSupportButton: true,
  showPayments: true,
  backgroundColor: "",
  textColor: "",
  accentColor: "",
  fontSize: 14,
  paddingY: 48,
  columnGap: 32,
  mobileAccordion: true,
  mobileCenterAlign: false,
};

const HEADER_TABS = [
  ["brand", "Brend & Loqo", "sparkles"],
  ["menu", "Menyu", "layers-2"],
  ["components", "Komponentlər", "layout-grid"],
  ["style", "Görünüş", "sliders-horizontal"],
  ["mobile", "Mobil", "smartphone"],
];

const FOOTER_TABS = [
  ["columns", "Sütunlar", "layout-grid"],
  ["brand", "Brend & Abunəlik", "sparkles"],
  ["contact", "Əlaqə & Sosial", "mail"],
  ["payments", "Ödənişlər", "wallet-cards"],
  ["style", "Görünüş & Mobil", "sliders-horizontal"],
];

const SOCIALS = [
  ["instagram", "Instagram", "https://instagram.com/digione.az"],
  ["tiktok", "TikTok", "https://tiktok.com/@digione.az"],
  ["telegram", "Telegram", "https://t.me/digioneaz"],
  ["discord", "Discord", "https://discord.gg/digione"],
  ["whatsapp", "WhatsApp", "https://wa.me/994500000000"],
];

const clone = (value) => JSON.parse(JSON.stringify(value));
const clamp = (n, min, max, fallback) => {
  const num = Number(n);
  return Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : fallback;
};

function normalizeHeader(raw = {}) {
  const d = { ...HEADER_DEFAULTS, ...raw };
  d.logoHeight = clamp(d.logoHeight, 20, 64, 32);
  d.headerHeight = clamp(d.headerHeight, 56, 104, 72);
  d.mobileLogoHeight = clamp(d.mobileLogoHeight, 18, 48, 26);
  d.popularCategoryIds = Array.isArray(d.popularCategoryIds)
    ? d.popularCategoryIds.filter(Boolean)
    : [];
  d.links = (Array.isArray(d.links) ? d.links : []).map((l) => ({
    label: String(l?.label || ""),
    href: String(l?.href || ""),
    badge: String(l?.badge || ""),
    active: l?.active !== false,
    children: (Array.isArray(l?.children) ? l.children : []).map((c) => ({
      label: String(c?.label || ""),
      href: String(c?.href || ""),
      active: c?.active !== false,
    })),
  }));
  return d;
}

function normalizeFooter(raw = {}) {
  const d = { ...FOOTER_DEFAULTS, ...raw };
  d.fontSize = clamp(d.fontSize, 12, 18, 14);
  d.paddingY = clamp(d.paddingY, 24, 96, 48);
  d.columnGap = clamp(d.columnGap, 16, 64, 32);
  d.columns = (Array.isArray(d.columns) ? d.columns : []).map((c, idx) => ({
    id: c?.id || `column-${idx}`,
    title: String(c?.title || ""),
    active: c?.active !== false,
    links: (Array.isArray(c?.links) ? c.links : []).map((l) => ({
      ...l,
      label: String(l?.label || ""),
      href: String(l?.href || ""),
      active: l?.active !== false,
    })),
  }));
  d.paymentMethods = (Array.isArray(d.paymentMethods) ? d.paymentMethods : []).map(
    (p) => ({
      ...p,
      name: String(p?.name || ""),
      logo: String(p?.logo || ""),
      supported: Boolean(p?.supported),
      active: p?.active !== false,
    }),
  );
  return d;
}

let activeCleanup = null;

export async function layoutBuilderPage(main, headingHtml, module, ctx) {
  activeCleanup?.();
  activeCleanup = null;

  const isHeader = module.id === "header";
  const write = ctx.allowed(module.id, "update");
  const tabs = isHeader ? HEADER_TABS : FOOTER_TABS;
  const normalize = isHeader ? normalizeHeader : normalizeFooter;

  main.innerHTML =
    headingHtml +
    `<div class="lb-shell">
      <div class="lb-loading">
        <div class="a-skeleton lb-sk-bar"></div>
        <div class="lb-sk-grid">
          <div class="a-skeleton lb-sk-left"></div>
          <div class="a-skeleton lb-sk-right"></div>
        </div>
      </div>
    </div>`;

  let row;
  try {
    row = await api(`admin/${module.id}/main`);
  } catch (err) {
    if (!ctx.current()) return;
    main.innerHTML =
      headingHtml +
      `<div class="a-error">${esc(err.message)}<br><button class="a-button" type="button" data-lb-retry>${icon("arrow-right")}Yenidən cəhd et</button></div>`;
    main.querySelector("[data-lb-retry]")?.addEventListener("click", () => {
      layoutBuilderPage(main, headingHtml, module, ctx);
    });
    return;
  }
  if (!ctx.current()) return;

  let version = row.version;
  let updatedAt = row.updated_at;
  let state = normalize(row.data);
  let savedSnapshot = JSON.stringify(state);
  let history = [];
  let future = [];
  let activeTab = tabs[0][0];
  let viewport = "desktop"; // desktop | tablet | mobile
  let previewTheme =
    document.documentElement.dataset.adminTheme === "dark" ? "dark" : "light";
  let focusPreview = false;
  let saving = false;
  let uploading = 0;
  let categorySearch = "";
  let openDropdownIndex = -1;
  let mobileDrawerOpen = false;
  let expandedMenus = new Set();
  let expandedFooterCols = new Set([0]);
  let previewExpandedAccordions = new Set(["brand"]);
  let typingTimer = null;
  let pendingSnapshot = null;

  const isDirty = () => JSON.stringify(state) !== savedSnapshot;

  const unregisterGuard = registerPageGuard({
    dirty: () => isDirty() || uploading > 0,
    async leave() {
      if (uploading > 0) {
        toast("Faylın yüklənməsi tamamlanana qədər gözləyin.", true);
        return false;
      }
      if (!isDirty()) return true;
      const answer = await modal(
        "Yadda saxlanılmamış dəyişikliklər",
        `<p>${isHeader ? "Header" : "Footer"} bölməsində etdiyiniz dəyişikliklər hələ dərc edilməyib. Çıxsanız, dəyişikliklər itəcək.</p>`,
        [
          { label: "Redaktəyə davam et", run: () => "stay" },
          {
            label: "Dəyişiklikləri ləğv et",
            style: "a-button--danger",
            run: () => "discard",
          },
        ],
      );
      if (answer === "discard") {
        savedSnapshot = JSON.stringify(state);
        return true;
      }
      return false;
    },
  });

  function pushSnapshot(snap) {
    if (history.length && history[history.length - 1] === snap) return;
    history.push(snap);
    if (history.length > 50) history.shift();
    future = [];
  }

  function flushTypingHistory() {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    if (pendingSnapshot !== null) {
      if (pendingSnapshot !== JSON.stringify(state)) pushSnapshot(pendingSnapshot);
      pendingSnapshot = null;
    }
  }

  function mutate(fn, { immediate = true, rerenderInspector = false } = {}) {
    if (!write) return;
    if (immediate) {
      flushTypingHistory();
      const prev = JSON.stringify(state);
      fn(state);
      if (JSON.stringify(state) !== prev) pushSnapshot(prev);
    } else {
      if (pendingSnapshot === null) pendingSnapshot = JSON.stringify(state);
      fn(state);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(flushTypingHistory, 650);
    }
    syncTopbar();
    renderPreview();
    if (rerenderInspector) renderInspector();
  }

  function undo() {
    if (!write) return;
    flushTypingHistory();
    if (!history.length) return;
    future.push(JSON.stringify(state));
    state = JSON.parse(history.pop());
    syncTopbar();
    renderInspector();
    renderPreview();
  }

  function redo() {
    if (!write) return;
    flushTypingHistory();
    if (!future.length) return;
    history.push(JSON.stringify(state));
    state = JSON.parse(future.pop());
    syncTopbar();
    renderInspector();
    renderPreview();
  }

  function onKeydown(e) {
    if (!ctx.current()) {
      cleanup();
      return;
    }
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === "s") {
      e.preventDefault();
      if (write && !saving) saveAndPublish();
    } else if (
      key === "z" &&
      !e.shiftKey &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      undo();
    } else if (
      ((key === "z" && e.shiftKey) || key === "y") &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      redo();
    }
  }

  function cleanup() {
    flushTypingHistory();
    unregisterGuard();
    window.removeEventListener("keydown", onKeydown);
  }
  window.addEventListener("keydown", onKeydown);
  activeCleanup = cleanup;

  main.innerHTML =
    headingHtml +
    `<div class="lb-shell" data-lb-root>
      <div class="lb-bar a-panel" role="toolbar" aria-label="${isHeader ? "Header" : "Footer"} idarəetmə paneli">
        <div class="lb-bar-status">
          <span class="lb-status-pill" data-lb-status></span>
          <small class="lb-saved-time" data-lb-updated></small>
        </div>
        <div class="lb-bar-actions">
          <div class="lb-history-group" role="group" aria-label="Tarixçə">
            <button type="button" class="a-icon-button" data-lb-undo title="Geri al (Ctrl+Z)" aria-label="Geri al">${icon("undo-2")}</button>
            <button type="button" class="a-icon-button" data-lb-redo title="İrəli al (Ctrl+Shift+Z)" aria-label="İrəli al">${icon("redo-2")}</button>
          </div>
          <button type="button" class="a-button" data-lb-reset ${write ? "" : "disabled"}>${icon("history")}Sıfırla</button>
          <button type="button" class="a-button" data-lb-focus aria-pressed="false">${icon("eye")}<span>Tam önizləmə</span></button>
          <button type="button" class="a-button a-button--primary" data-lb-save ${write ? "" : "disabled"}>${icon("check")}<span>Yadda saxla və dərc et</span></button>
        </div>
      </div>

      <div class="lb-alert" data-lb-error role="alert" hidden></div>

      <div class="lb-grid" data-lb-grid>
        <section class="lb-inspector a-panel" aria-label="Parametrlər redaktoru">
          <nav class="lb-tabs" role="tablist" aria-label="Bölmələr" data-lb-tabs>
            ${tabs
              .map(
                ([id, label, sym]) =>
                  `<button type="button" role="tab" data-lb-tab="${id}" aria-selected="${id === activeTab}">${icon(sym)}<span>${label}</span></button>`,
              )
              .join("")}
          </nav>
          <div class="lb-inspector-body" data-lb-inspector></div>
        </section>

        <section class="lb-stage a-panel" aria-label="Real-time canlı önizləmə">
          <div class="lb-stage-bar">
            <div class="lb-chrome-dots" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="lb-chrome-url">${icon("globe")}<span>digione.az</span></div>
            <div class="lb-viewports" role="group" aria-label="Ekran ölçüsü">
              <button type="button" data-lb-vp="desktop" aria-pressed="true" title="Kompüter görünüşü">${icon("monitor")}<span>Desktop</span></button>
              <button type="button" data-lb-vp="tablet" aria-pressed="false" title="Planşet görünüşü">${icon("tablet")}<span>Tablet</span></button>
              <button type="button" data-lb-vp="mobile" aria-pressed="false" title="Mobil görünüşü">${icon("smartphone")}<span>Mobil</span></button>
            </div>
            <button type="button" class="a-icon-button lb-theme-btn" data-lb-theme title="Önizləmə temasını dəyiş" aria-label="Önizləmə temasını dəyiş">${icon(previewTheme === "dark" ? "sun" : "moon")}</button>
          </div>
          <div class="lb-canvas-wrap" data-lb-canvas-wrap>
            <div class="lb-canvas" data-lb-canvas data-vp="desktop" data-preview-theme="${previewTheme}"></div>
          </div>
        </section>
      </div>
    </div>`;

  const root = main.querySelector("[data-lb-root]");
  const grid = root.querySelector("[data-lb-grid]");
  const statusEl = root.querySelector("[data-lb-status]");
  const updatedEl = root.querySelector("[data-lb-updated]");
  const errorEl = root.querySelector("[data-lb-error]");
  const undoBtn = root.querySelector("[data-lb-undo]");
  const redoBtn = root.querySelector("[data-lb-redo]");
  const resetBtn = root.querySelector("[data-lb-reset]");
  const focusBtn = root.querySelector("[data-lb-focus]");
  const saveBtn = root.querySelector("[data-lb-save]");
  const tabsNav = root.querySelector("[data-lb-tabs]");
  const inspector = root.querySelector("[data-lb-inspector]");
  const canvas = root.querySelector("[data-lb-canvas]");
  const themeBtn = root.querySelector("[data-lb-theme]");

  function showError(msg) {
    if (!msg) {
      errorEl.hidden = true;
      errorEl.textContent = "";
      return;
    }
    errorEl.textContent = msg;
    errorEl.hidden = false;
    errorEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function syncTopbar() {
    const dirty = isDirty();
    statusEl.dataset.state = dirty ? "dirty" : "saved";
    statusEl.innerHTML = dirty
      ? "<i></i>Yadda saxlanılmamış dəyişikliklər"
      : "<i></i>Dərc edilib";
    updatedEl.textContent = updatedAt ? `Son yenilənmə · ${date(updatedAt)}` : "";
    undoBtn.disabled = !write || history.length === 0;
    redoBtn.disabled = !write || future.length === 0;
    saveBtn.disabled = !write || saving || uploading > 0;
    saveBtn.querySelector("span").textContent = saving
      ? "Saxlanılır…"
      : "Yadda saxla və dərc et";
  }

  /* ── Reusable Inspector Field Components ── */
  const textField = (key, label, value, { placeholder = "", type = "text", hint = "", max = 2048 } = {}) =>
    `<div class="lb-field">
      <label for="lb-${key}">${esc(label)}</label>
      <input id="lb-${key}" type="${type}" data-lb-key="${key}" value="${esc(value || "")}" placeholder="${esc(placeholder)}" maxlength="${max}" ${write ? "" : "disabled"}>
      ${hint ? `<small class="lb-hint">${esc(hint)}</small>` : ""}
    </div>`;

  const areaField = (key, label, value, { placeholder = "", hint = "", rows = 3 } = {}) =>
    `<div class="lb-field">
      <label for="lb-${key}">${esc(label)}</label>
      <textarea id="lb-${key}" rows="${rows}" data-lb-key="${key}" placeholder="${esc(placeholder)}" maxlength="12000" ${write ? "" : "disabled"}>${esc(value || "")}</textarea>
      ${hint ? `<small class="lb-hint">${esc(hint)}</small>` : ""}
    </div>`;

  const toggleCard = (key, title, desc, checked, { rerender = false } = {}) =>
    `<label class="lb-toggle-card${checked ? " is-on" : ""}">
      <div class="lb-toggle-copy">
        <strong>${esc(title)}</strong>
        <small>${esc(desc)}</small>
      </div>
      <span class="lb-switch">
        <input type="checkbox" data-lb-bool="${key}" ${rerender ? "data-lb-rerender" : ""} ${checked ? "checked" : ""} ${write ? "" : "disabled"}>
        <i></i>
      </span>
    </label>`;

  const rangeField = (key, label, value, min, max, unit = "px", hint = "") =>
    `<div class="lb-field lb-range-field">
      <div class="lb-range-head">
        <label for="lb-${key}">${esc(label)}</label>
        <output class="lb-range-val" data-lb-out="${key}">${value}${unit}</output>
      </div>
      <input id="lb-${key}" type="range" min="${min}" max="${max}" value="${value}" data-lb-range="${key}" data-lb-unit="${unit}" ${write ? "" : "disabled"}>
      ${hint ? `<small class="lb-hint">${esc(hint)}</small>` : ""}
    </div>`;

  const colorField = (key, label, value, fallback, hint = "") =>
    `<div class="lb-field lb-color-field">
      <div class="lb-color-head">
        <label for="lb-hex-${key}">${esc(label)}</label>
        ${
          value
            ? `<button type="button" class="lb-reset-chip" data-lb-color-reset="${key}" ${write ? "" : "disabled"}>Tema standartı</button>`
            : `<span class="lb-default-chip">Tema standartı</span>`
        }
      </div>
      <div class="lb-color-row">
        <input type="color" value="${esc(value || fallback)}" data-lb-color-pick="${key}" aria-label="${esc(label)} seçici" ${write ? "" : "disabled"}>
        <input id="lb-hex-${key}" type="text" value="${esc(value || "")}" placeholder="${esc(fallback)} (standart)" maxlength="7" data-lb-color-hex="${key}" ${write ? "" : "disabled"}>
      </div>
      ${hint ? `<small class="lb-hint">${esc(hint)}</small>` : ""}
    </div>`;

  const imageField = (key, label, value, hint = "") =>
    `<div class="lb-field lb-upload-card" data-lb-upload-wrap="${key}">
      <div class="lb-upload-head">
        <label>${esc(label)}</label>
        ${value && write ? `<button type="button" class="lb-reset-chip" data-lb-img-clear="${key}">Sil</button>` : ""}
      </div>
      <div class="lb-upload-stage">
        <div class="lb-upload-thumb${key === "logoDark" ? " is-dark" : key === "logoLight" ? " is-light" : ""}">
          ${value ? `<img src="${esc(asset(value))}" alt="${esc(label)}">` : `<span>${icon("upload")}</span>`}
        </div>
        <div class="lb-upload-controls">
          <div class="lb-upload-btns">
            <button type="button" class="a-button" data-lb-img-choose="${key}" ${write ? "" : "disabled"}>${icon("upload")}${value ? "Dəyişdir" : "Yüklə"}</button>
            <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/avif" data-lb-img-file="${key}">
          </div>
          <input type="text" data-lb-key="${key}" value="${esc(value || "")}" placeholder="/assets/... və ya https://..." maxlength="2048" ${write ? "" : "disabled"}>
          <progress class="lb-upload-prog" max="100" value="0" data-lb-prog="${key}" hidden></progress>
        </div>
      </div>
      ${hint ? `<small class="lb-hint">${esc(hint)}</small>` : ""}
    </div>`;

  /* ── Inspector Renderers ── */
  function renderHeaderInspector() {
    if (activeTab === "brand") {
      return `<div class="lb-section">
        <div class="lb-section-head"><h3>Brend məlumatları</h3><p>Saytın adı, şüarı və axtarış bölməsinin əsas mətni.</p></div>
        <div class="lb-stack">
          ${textField("name", "Saytın adı", state.name, { placeholder: "Digione.az" })}
          ${textField("tagline", "Şüar (alt yazı)", state.tagline, { placeholder: "Rəqəmsal dünyanın bir ünvanı" })}
          ${textField("placeholder", "Axtarış qutusunun yazısı", state.placeholder, { placeholder: "Məhsul axtar..." })}
          ${rangeField("logoHeight", "Desktop loqo hündürlüyü", state.logoHeight, 20, 64, "px", "Header daxilində loqonun vizual ölçüsü.")}
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>Loqo faylları</h3><p>Şəffaf fonlu PNG, WebP və ya SVG tövsiyə olunur (maks. 8 MB).</p></div>
        <div class="lb-stack">
          ${imageField("logoLight", "İşıqlı rejim loqosu", state.logoLight, "Gündüz rejimində göstərilir.")}
          ${imageField("logoDark", "Tünd rejim loqosu", state.logoDark, "Gecə rejimində göstərilir.")}
          ${imageField("logo", "Əsas / ehtiyat loqo", state.logo, "Tema loqosu yoxdursa istifadə olunur.")}
          ${imageField("favicon", "Favicon", state.favicon, "Brauzer tabında görünən kiçik ikon.")}
        </div>
      </div>`;
    }

    if (activeTab === "menu") {
      const cats = ctx.meta?.categories || [];
      const q = categorySearch.trim().toLowerCase();
      const filteredCats = cats.filter(
        (c) => !q || String(c.name || "").toLowerCase().includes(q),
      );
      const selectedCats = new Set(state.popularCategoryIds);
      return `<div class="lb-section">
        <div class="lb-section-head lb-section-head--row">
          <div>
            <h3>Naviqasiya menyusu</h3>
            <p>Sürüşdürərək sıralayın, alt menyular (dropdown) əlavə edin.</p>
          </div>
          ${write ? `<button type="button" class="a-button a-button--primary" data-lb-add-link>${icon("plus")}Menyu əlavə et</button>` : ""}
        </div>
        <div class="lb-dnd-list" data-lb-list="links">
          ${
            state.links.length
              ? state.links
                  .map((item, i) => {
                    const expanded = expandedMenus.has(i);
                    const subCount = item.children?.length || 0;
                    return `<article class="lb-item-card${item.active ? "" : " is-muted"}" draggable="${write}" data-dnd-kind="links" data-dnd-index="${i}">
                      <div class="lb-item-head">
                        <span class="lb-drag-handle" title="Sürüşdürərək sırala">${icon("grip-vertical")}</span>
                        <div class="lb-item-title">
                          <strong>${esc(item.label || "Adsız menyu")}</strong>
                          <small>${esc(item.href || "Keçid boşdur")}${subCount ? ` · ${subCount} alt menyu` : ""}</small>
                        </div>
                        <div class="lb-item-tools">
                          <label class="lb-mini-switch" title="${item.active ? "Aktivdir" : "Gizlidir"}">
                            <input type="checkbox" data-lb-link-active="${i}" ${item.active ? "checked" : ""} ${write ? "" : "disabled"}>
                            <i></i>
                          </label>
                          ${write && i > 0 ? `<button type="button" class="a-icon-button" data-lb-move="links:${i}:-1" aria-label="Yuxarı">${icon("arrow-up")}</button>` : ""}
                          ${write && i < state.links.length - 1 ? `<button type="button" class="a-icon-button" data-lb-move="links:${i}:1" aria-label="Aşağı">${icon("arrow-down")}</button>` : ""}
                          <button type="button" class="a-icon-button" data-lb-expand-menu="${i}" aria-expanded="${expanded}" title="Redaktə et">${icon("chevron-down")}</button>
                          ${write ? `<button type="button" class="a-icon-button lb-danger-btn" data-lb-del-link="${i}" aria-label="Sil" title="Sil">${icon("trash-2")}</button>` : ""}
                        </div>
                      </div>
                      ${
                        expanded
                          ? `<div class="lb-item-body">
                              <div class="lb-two-col">
                                <div class="lb-field"><label>Menyu adı</label><input type="text" data-lb-link-field="${i}:label" value="${esc(item.label)}" placeholder="Məs: Oyunlar" ${write ? "" : "disabled"}></div>
                                <div class="lb-field"><label>Keçid (URL)</label><input type="text" data-lb-link-field="${i}:href" value="${esc(item.href)}" placeholder="/kateqoriya" ${write ? "" : "disabled"}></div>
                              </div>
                              <div class="lb-field"><label>Nişan / Badge (istəyə bağlı)</label><input type="text" data-lb-link-field="${i}:badge" value="${esc(item.badge || "")}" placeholder="Məs: Yeni, -20%" maxlength="20" ${write ? "" : "disabled"}></div>
                              <div class="lb-sub-block">
                                <div class="lb-sub-head">
                                  <span>Dropdown alt menyuları (${subCount})</span>
                                  ${write ? `<button type="button" class="a-button" data-lb-add-sub="${i}">${icon("plus")}Alt menyu</button>` : ""}
                                </div>
                                <div class="lb-sub-list" data-lb-list="sub-${i}">
                                  ${
                                    subCount
                                      ? item.children
                                          .map(
                                            (sub, si) => `<div class="lb-sub-row${sub.active ? "" : " is-muted"}" draggable="${write}" data-dnd-kind="sub-${i}" data-dnd-index="${si}">
                                              <span class="lb-drag-handle">${icon("grip-vertical")}</span>
                                              <input type="text" data-lb-sub-field="${i}:${si}:label" value="${esc(sub.label)}" placeholder="Alt menyu adı" ${write ? "" : "disabled"}>
                                              <input type="text" data-lb-sub-field="${i}:${si}:href" value="${esc(sub.href)}" placeholder="/category/..." ${write ? "" : "disabled"}>
                                              <label class="lb-mini-switch" title="${sub.active ? "Aktiv" : "Deaktiv"}">
                                                <input type="checkbox" data-lb-sub-active="${i}:${si}" ${sub.active ? "checked" : ""} ${write ? "" : "disabled"}>
                                                <i></i>
                                              </label>
                                              ${write ? `<button type="button" class="a-icon-button lb-danger-btn" data-lb-del-sub="${i}:${si}" aria-label="Alt menyunu sil">${icon("x")}</button>` : ""}
                                            </div>`,
                                          )
                                          .join("")
                                      : `<p class="lb-empty-mini">Alt menyu yoxdur. İstəsəniz dropdown açılan keçidlər əlavə edə bilərsiniz.</p>`
                                  }
                                </div>
                              </div>
                            </div>`
                          : ""
                      }
                    </article>`;
                  })
                  .join("")
              : `<div class="lb-empty-box">${icon("layers-2")}<strong>Naviqasiya elementi yoxdur</strong><p>Müştərilərin sürətli keçidi üçün menyu linkləri əlavə edin.</p></div>`
          }
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>Populyar kateqoriyalar</h3><p>Header alt zolağında vurğulanan kateqoriyaları seçin (${selectedCats.size} seçilib).</p></div>
        <div class="lb-cat-search">${icon("search")}<input type="search" data-lb-cat-search value="${esc(categorySearch)}" placeholder="Kateqoriya axtar…"></div>
        <div class="lb-cat-grid">
          ${
            filteredCats.length
              ? filteredCats
                  .map(
                    (c) => `<label class="lb-cat-pill${selectedCats.has(c.id) ? " is-on" : ""}">
                      <input type="checkbox" data-lb-cat="${esc(c.id)}" ${selectedCats.has(c.id) ? "checked" : ""} ${write ? "" : "disabled"}>
                      <span>${esc(c.name)}</span>
                    </label>`,
                  )
                  .join("")
              : `<p class="lb-empty-mini">Uyğun kateqoriya tapılmadı.</p>`
          }
        </div>
      </div>`;
    }

    if (activeTab === "components") {
      return `<div class="lb-section">
        <div class="lb-section-head"><h3>Header komponentləri</h3><p>İstədiyiniz elementi aktiv və ya deaktiv edin — dəyişiklik önizləmədə anında əks olunur.</p></div>
        <div class="lb-stack">
          ${toggleCard("showSearch", "Axtarış çubuğu", "Məhsul axtarışı və Ctrl+K qısayolu.", state.showSearch)}
          ${toggleCard("showBonusButton", "Bonuslar düyməsi", "Müştərini bonus və mükafatlar səhifəsinə yönləndirir.", state.showBonusButton)}
          ${toggleCard("showCartButton", "Səbət düyməsi", "Səbət sayğacı və sürətli səbət paneli.", state.showCartButton)}
          ${toggleCard("showThemeToggle", "Gecə / Gündüz keçidi", "İstifadəçiyə sayt temasını dəyişmək imkanı verir.", state.showThemeToggle)}
          ${toggleCard("showSubnav", "Alt naviqasiya zolağı", "Menyu keçidləri və populyar kateqoriyalar sətri.", state.showSubnav)}
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>Xüsusi vurğu düyməsi (CTA)</h3><p>Kampaniya və ya xüsusi səhifə üçün header-də sarı vurğu düyməsi.</p></div>
        <div class="lb-stack">
          ${toggleCard("ctaEnabled", "CTA düyməsini aktiv et", "Header sağ hissəsində əlavə çağırış düyməsi göstərilir.", state.ctaEnabled, { rerender: true })}
          ${
            state.ctaEnabled
              ? `<div class="lb-two-col">
                  ${textField("ctaLabel", "Düymə mətni", state.ctaLabel, { placeholder: "Məs: Endirimlər", max: 40 })}
                  ${textField("ctaHref", "Keçid ünvanı", state.ctaHref, { placeholder: "/endirimler" })}
                </div>`
              : ""
          }
        </div>
      </div>`;
    }

    if (activeTab === "style") {
      return `<div class="lb-section">
        <div class="lb-section-head"><h3>Davranış və ölçülər</h3><p>Header-in yapışqan (sticky) rejimi və hündürlük tarazlığı.</p></div>
        <div class="lb-stack">
          ${toggleCard("sticky", "Sticky Header (Səhifə sürüşəndə sabit qalsın)", "İstifadəçi aşağı endikdə header ekranın yuxarısında qalır.", state.sticky)}
          ${rangeField("headerHeight", "Header hündürlüyü", state.headerHeight, 56, 104, "px", "Standart dəyər: 72px.")}
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>Rəng palitrası</h3><p>Boş buraxıldıqda DIGIONE-un avtomatik Gündüz/Gecə rəngləri tətbiq edilir.</p></div>
        <div class="lb-stack">
          ${colorField("backgroundColor", "Header fon rəngi", state.backgroundColor, "#14161c")}
          ${colorField("textColor", "Mətn və ikon rəngi", state.textColor, "#f6f7f9")}
          ${colorField("accentColor", "Vurğu və CTA rəngi", state.accentColor, "#ffcf27")}
        </div>
      </div>`;
    }

    return `<div class="lb-section">
      <div class="lb-section-head"><h3>Mobil Header tənzimləmələri</h3><p>Telefon ekranlarında (≤ 768px) rahat naviqasiya üçün ayrıca parametrlər.</p></div>
      <div class="lb-stack">
        ${toggleCard("mobileSticky", "Mobil Sticky Header", "Mobil cihazlarda sürüşdürmə zamanı üst zolağı sabit saxlayır.", state.mobileSticky)}
        ${toggleCard("mobileShowSearch", "Mobildə axtarış çubuğu", "Mobil header altında və ya daxilində sürətli axtarış göstərir.", state.mobileShowSearch)}
        ${rangeField("mobileLogoHeight", "Mobil loqo hündürlüyü", state.mobileLogoHeight, 18, 48, "px", "Mobil ekranlarda optimal ölçü: 24–28px.")}
      </div>
      <div class="lb-tip-banner">${icon("smartphone")}<span>Sağ paneldə <strong>Mobil</strong> görünüşünə keçib hamburger menyusunu canlı sınaqdan keçirə bilərsiniz.</span></div>
    </div>`;
  }

  function renderFooterInspector() {
    if (activeTab === "columns") {
      return `<div class="lb-section">
        <div class="lb-section-head lb-section-head--row">
          <div>
            <h3>Footer sütunları</h3>
            <p>Sütunları və keçidləri sürüşdürərək sıralayın, istənilən sütunu gizlədin.</p>
          </div>
          ${write ? `<button type="button" class="a-button a-button--primary" data-lb-add-col>${icon("plus")}Sütun əlavə et</button>` : ""}
        </div>
        <div class="lb-dnd-list" data-lb-list="columns">
          ${
            state.columns.length
              ? state.columns
                  .map((col, ci) => {
                    const expanded = expandedFooterCols.has(ci);
                    const links = col.links || [];
                    return `<article class="lb-item-card${col.active ? "" : " is-muted"}" draggable="${write}" data-dnd-kind="columns" data-dnd-index="${ci}">
                      <div class="lb-item-head">
                        <span class="lb-drag-handle" title="Sütunu sürüşdür">${icon("grip-vertical")}</span>
                        <div class="lb-item-title">
                          <strong>${esc(col.title || `Sütun ${ci + 1}`)}</strong>
                          <small>${links.length} keçid · ${col.active ? "Aktiv" : "Gizli"}</small>
                        </div>
                        <div class="lb-item-tools">
                          <label class="lb-mini-switch" title="${col.active ? "Aktivdir" : "Gizlidir"}">
                            <input type="checkbox" data-lb-col-active="${ci}" ${col.active ? "checked" : ""} ${write ? "" : "disabled"}>
                            <i></i>
                          </label>
                          ${write && ci > 0 ? `<button type="button" class="a-icon-button" data-lb-move="columns:${ci}:-1" aria-label="Yuxarı">${icon("arrow-up")}</button>` : ""}
                          ${write && ci < state.columns.length - 1 ? `<button type="button" class="a-icon-button" data-lb-move="columns:${ci}:1" aria-label="Aşağı">${icon("arrow-down")}</button>` : ""}
                          <button type="button" class="a-icon-button" data-lb-expand-col="${ci}" aria-expanded="${expanded}" title="Aç / Bağla">${icon("chevron-down")}</button>
                          ${write ? `<button type="button" class="a-icon-button lb-danger-btn" data-lb-del-col="${ci}" aria-label="Sütunu sil">${icon("trash-2")}</button>` : ""}
                        </div>
                      </div>
                      ${
                        expanded
                          ? `<div class="lb-item-body">
                              <div class="lb-field"><label>Sütun başlığı</label><input type="text" data-lb-col-title="${ci}" value="${esc(col.title)}" placeholder="Məs: Məlumat" ${write ? "" : "disabled"}></div>
                              <div class="lb-sub-block">
                                <div class="lb-sub-head">
                                  <span>Keçidlər (${links.length})</span>
                                  ${write ? `<button type="button" class="a-button" data-lb-add-col-link="${ci}">${icon("plus")}Keçid əlavə et</button>` : ""}
                                </div>
                                <div class="lb-sub-list" data-lb-list="col-${ci}">
                                  ${
                                    links.length
                                      ? links
                                          .map(
                                            (l, li) => `<div class="lb-sub-row${l.active ? "" : " is-muted"}" draggable="${write}" data-dnd-kind="col-${ci}" data-dnd-index="${li}">
                                              <span class="lb-drag-handle">${icon("grip-vertical")}</span>
                                              <input type="text" data-lb-col-link="${ci}:${li}:label" value="${esc(l.label)}" placeholder="Keçid adı" ${write ? "" : "disabled"}>
                                              <input type="text" data-lb-col-link="${ci}:${li}:href" value="${esc(l.href)}" placeholder="/melumat" ${write ? "" : "disabled"}>
                                              <label class="lb-mini-switch" title="${l.active ? "Aktiv" : "Gizli"}">
                                                <input type="checkbox" data-lb-col-link-active="${ci}:${li}" ${l.active ? "checked" : ""} ${write ? "" : "disabled"}>
                                                <i></i>
                                              </label>
                                              ${write ? `<button type="button" class="a-icon-button lb-danger-btn" data-lb-del-col-link="${ci}:${li}" aria-label="Keçidi sil">${icon("x")}</button>` : ""}
                                            </div>`,
                                          )
                                          .join("")
                                      : `<p class="lb-empty-mini">Bu sütunda hələ keçid yoxdur.</p>`
                                  }
                                </div>
                              </div>
                            </div>`
                          : ""
                      }
                    </article>`;
                  })
                  .join("")
              : `<div class="lb-empty-box">${icon("layout-grid")}<strong>Footer sütunu yoxdur</strong><p>Naviqasiya və hüquqi keçidlər üçün sütunlar yaradın.</p></div>`
          }
        </div>
      </div>`;
    }

    if (activeTab === "brand") {
      return `<div class="lb-section">
        <div class="lb-section-head"><h3>Brend bloku və Müəllif hüquqları</h3><p>Footer-in sol sütunundakı təsvir və alt copyright sətri.</p></div>
        <div class="lb-stack">
          ${toggleCard("showBrandColumn", "Brend sütununu göstər", "Loqo, brend təsviri və sosial ikonları saxlayan sol blok.", state.showBrandColumn)}
          ${areaField("about", "Brend haqqında", state.about, { placeholder: "DIGIONE — Azərbaycanda rəqəmsal məhsulların etibarlı platforması." })}
          ${textField("copyright", "Copyright mətni", state.copyright, { placeholder: "© 2026 Digione.az. Bütün hüquqlar qorunur." })}
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>E-poçt abunəlik bloku</h3><p>Footer üst hissəsində yerləşən kampaniya abunəlik zolağı.</p></div>
        <div class="lb-stack">
          ${toggleCard("showNewsletter", "Abunəlik bölməsini göstər", "Müştərilərin e-poçt yeniliklərinə qoşulması üçün üst banner.", state.showNewsletter, { rerender: true })}
          ${
            state.showNewsletter
              ? `${textField("newsletterTitle", "Abunəlik başlığı", state.newsletterTitle, { placeholder: "Fürsətləri qaçırma!" })}
                 ${areaField("newsletterDescription", "Abunəlik açıqlaması", state.newsletterDescription, { rows: 2, placeholder: "Yeni məhsullar və endirimlərdən ilk sən xəbərdar ol." })}`
              : ""
          }
        </div>
      </div>`;
    }

    if (activeTab === "contact") {
      return `<div class="lb-section">
        <div class="lb-section-head"><h3>Əlaqə məlumatları</h3><p>Müştərilərin sizə müraciət edə biləcəyi kanallar.</p></div>
        <div class="lb-stack">
          ${toggleCard("showContactColumn", "Əlaqə sütununu göstər", "E-poçt, telefon, iş saatları və dəstək keçidi.", state.showContactColumn)}
          ${toggleCard("showSupportButton", "Canlı dəstək düyməsi", "Əlaqə sütununda birbaşa canlı dəstək açma düyməsi.", state.showSupportButton)}
          ${toggleCard("isSample", "Əlaqə məlumatları nümunədir", "Aktiv olduqda real əlaqə məlumatı əvəzinə hazırlıq qeydi göstərilir.", state.isSample)}
          <div class="lb-two-col">
            ${textField("email", "E-poçt ünvanı", state.email, { type: "email", placeholder: "support@digione.az" })}
            ${textField("phone", "Telefon nömrəsi", state.phone, { placeholder: "+994 50 000 00 00" })}
          </div>
          ${textField("hours", "İş saatları", state.hours, { placeholder: "Hər gün · 09:00 – 23:00" })}
        </div>
      </div>
      <div class="lb-section">
        <div class="lb-section-head"><h3>Sosial şəbəkələr</h3><p>Boş olmayan sosial keçidlər ikon şəklində göstərilir.</p></div>
        <div class="lb-stack">
          ${toggleCard("showSocials", "Sosial media ikonlarını göstər", "Brend sütununun altında sosial şəbəkə keçidləri.", state.showSocials)}
          ${SOCIALS.map(([k, label, ph]) => textField(k, label, state[k], { type: "url", placeholder: ph })).join("")}
        </div>
      </div>`;
    }

    if (activeTab === "payments") {
      return `<div class="lb-section">
        <div class="lb-section-head lb-section-head--row">
          <div>
            <h3>Ödəniş üsulları</h3>
            <p>Footer alt zolağında göstərilən təsdiqlənmiş ödəniş nişanları.</p>
          </div>
          ${write ? `<button type="button" class="a-button a-button--primary" data-lb-add-pay>${icon("plus")}Üsul əlavə et</button>` : ""}
        </div>
        <div class="lb-stack">
          ${toggleCard("showPayments", "Ödəniş metodları zolağını göstər", "Alt zolaqda təsdiqlənmiş ödəniş ikonlarını göstərir.", state.showPayments)}
          <div class="lb-tip-banner">${icon("shield-check")}<span>Yalnız serverdə təsdiqlənmiş (<code>SUPPORTED_PAYMENT_METHODS</code>) və həm <strong>Dəstəklənir</strong>, həm <strong>Aktiv</strong> olan üsullar canlı saytda dərc olunur.</span></div>
          <div class="lb-dnd-list" data-lb-list="payments">
            ${
              state.paymentMethods.length
                ? state.paymentMethods
                    .map(
                      (p, pi) => `<article class="lb-item-card${p.active ? "" : " is-muted"}" draggable="${write}" data-dnd-kind="payments" data-dnd-index="${pi}">
                        <div class="lb-item-head">
                          <span class="lb-drag-handle">${icon("grip-vertical")}</span>
                          <div class="lb-pay-thumb">${p.logo ? `<img src="${esc(asset(p.logo))}" alt="">` : icon("wallet-cards")}</div>
                          <div class="lb-item-title">
                            <strong>${esc(p.name || "Ödəniş üsulu")}</strong>
                            <small>${p.supported ? "Dəstəklənir" : "Dəstəklənmir"} · ${p.active ? "Aktiv" : "Gizli"}</small>
                          </div>
                          ${write ? `<button type="button" class="a-icon-button lb-danger-btn" data-lb-del-pay="${pi}" aria-label="Sil">${icon("trash-2")}</button>` : ""}
                        </div>
                        <div class="lb-item-body">
                          <div class="lb-two-col">
                            <div class="lb-field"><label>Üsulun adı</label><input type="text" data-lb-pay-field="${pi}:name" value="${esc(p.name)}" placeholder="Məs: Bank kartı" ${write ? "" : "disabled"}></div>
                            <div class="lb-field"><label>Loqo yolu</label><input type="text" data-lb-pay-field="${pi}:logo" value="${esc(p.logo)}" placeholder="/assets/icons/..." ${write ? "" : "disabled"}></div>
                          </div>
                          <div class="lb-pay-flags">
                            <label class="lb-flag-pill${p.supported ? " is-on" : ""}"><input type="checkbox" data-lb-pay-bool="${pi}:supported" ${p.supported ? "checked" : ""} ${write ? "" : "disabled"}><span>Dəstəklənir</span></label>
                            <label class="lb-flag-pill${p.active ? " is-on" : ""}"><input type="checkbox" data-lb-pay-bool="${pi}:active" ${p.active ? "checked" : ""} ${write ? "" : "disabled"}><span>Aktiv</span></label>
                          </div>
                        </div>
                      </article>`,
                    )
                    .join("")
                : `<div class="lb-empty-box">${icon("wallet-cards")}<strong>Ödəniş üsulu əlavə edilməyib</strong><p>Dəstəklənən ödəniş metodlarını əlavə edin.</p></div>`
            }
          </div>
        </div>
      </div>`;
    }

    return `<div class="lb-section">
      <div class="lb-section-head"><h3>Rənglər</h3><p>Boş olduqda DIGIONE-un standart tünd/işıqlı footer rəngləri tətbiq olunur.</p></div>
      <div class="lb-stack">
        ${colorField("backgroundColor", "Footer fon rəngi", state.backgroundColor, "#111216")}
        ${colorField("textColor", "Mətn rəngi", state.textColor, "#e9ebf0")}
        ${colorField("accentColor", "Vurğu rəngi", state.accentColor, "#ffcf27")}
      </div>
    </div>
    <div class="lb-section">
      <div class="lb-section-head"><h3>Şrift və boşluqlar</h3><p>Footer-in oxunaqlılığını və vizual sıxlığını tənzimləyin.</p></div>
      <div class="lb-stack">
        ${rangeField("fontSize", "Əsas şrift ölçüsü", state.fontSize, 12, 18, "px")}
        ${rangeField("paddingY", "Şaquli boşluq (yuxarı / aşağı)", state.paddingY, 24, 96, "px")}
        ${rangeField("columnGap", "Sütunlararası məsafə", state.columnGap, 16, 64, "px")}
      </div>
    </div>
    <div class="lb-section">
      <div class="lb-section-head"><h3>Mobil görünüş</h3><p>Telefon ekranlarında kompakt və rahat oxunuş.</p></div>
      <div class="lb-stack">
        ${toggleCard("mobileAccordion", "Mobildə akkordeon sütunlar", "Sütunlar mobil ekranda toxunmaqla açılıb-bağlanır.", state.mobileAccordion)}
        ${toggleCard("mobileCenterAlign", "Mobildə mərkəzləşdirilmiş görünüş", "Brend, mətnlər və alt zolağı mobil ekranda mərkəzə düzür.", state.mobileCenterAlign)}
      </div>
    </div>`;
  }

  function renderInspector() {
    inspector.innerHTML = isHeader ? renderHeaderInspector() : renderFooterInspector();
    tabsNav.querySelectorAll("[data-lb-tab]").forEach((b) => {
      b.setAttribute("aria-selected", String(b.dataset.lbTab === activeTab));
    });
  }

  /* ── Real-Time Storefront Preview Renderers ── */
  function renderHeaderPreview() {
    const isMob = viewport === "mobile";
    const isDark = previewTheme === "dark";
    const bg = state.backgroundColor || (isDark ? "#121318" : "#ffffff");
    const fg = state.textColor || (isDark ? "#f5f6f8" : "#16171c");
    const accent = state.accentColor || "#ffcf27";
    const logoSrc = (!isMob && ((isDark ? state.logoDark : state.logoLight) || state.logo))
      || `/assets/brands/digione-${isMob ? "mark" : "wordmark"}-${isDark ? "dark" : "light"}.png?v=violet-1`;
    const logoH = isMob ? state.mobileLogoHeight : state.logoHeight;
    const activeLinks = state.links.filter((l) => l.active && l.label.trim());
    const cats = (ctx.meta?.categories || []).filter((c) =>
      state.popularCategoryIds.includes(c.id),
    );
    const searchVisible = isMob ? state.mobileShowSearch : state.showSearch;
    const stickyActive = isMob ? state.mobileSticky : state.sticky;

    return `<div class="lb-pv-site" style="--pv-bg:${esc(bg)};--pv-fg:${esc(fg)};--pv-accent:${esc(accent)};--pv-h:${state.headerHeight}px;--pv-logo-h:${logoH}px">
      <div class="lb-pv-header${stickyActive ? " is-sticky" : ""}">
        <div class="lb-pv-h-main">
          ${
            isMob
              ? `<button type="button" class="lb-pv-icon-btn" data-pv-drawer aria-expanded="${mobileDrawerOpen}" title="Mobil menyunu aç">${icon(mobileDrawerOpen ? "x" : "menu")}</button>`
              : ""
          }
          <div class="lb-pv-brand">
            ${
              logoSrc
                ? `<img src="${esc(asset(logoSrc))}" alt="${esc(state.name)}">`
                : `<strong>${esc(state.name || "Digione.az")}</strong>`
            }
            ${state.tagline && !isMob ? `<small>${esc(state.tagline)}</small>` : ""}
          </div>
          ${
            !isMob && searchVisible
              ? `<div class="lb-pv-search">${icon("search")}<span>${esc(state.placeholder || "Məhsul axtar...")}</span><kbd>Ctrl K</kbd></div>`
              : ""
          }
          <div class="lb-pv-actions">
            ${!isMob && state.showBonusButton ? `<span class="lb-pv-act">${icon("gift")}<span>Bonuslar</span></span>` : ""}
            ${state.showCartButton ? `<span class="lb-pv-act">${icon("shopping-bag")}${isMob ? "" : "<span>Səbət</span>"}<b>0</b></span>` : ""}
            ${!isMob && state.showThemeToggle ? `<span class="lb-pv-icon-btn">${icon(isDark ? "sun" : "moon")}</span>` : ""}
            ${state.ctaEnabled && state.ctaLabel ? `<span class="lb-pv-cta">${esc(state.ctaLabel)}</span>` : ""}
          </div>
        </div>
        ${
          isMob && searchVisible
            ? `<div class="lb-pv-mob-search"><div class="lb-pv-search">${icon("search")}<span>${esc(state.placeholder || "Məhsul axtar...")}</span></div></div>`
            : ""
        }
        ${
          !isMob && state.showSubnav
            ? `<div class="lb-pv-subnav">
                <div class="lb-pv-nav-links">
                  ${
                    activeLinks.length
                      ? activeLinks
                          .map((l, idx) => {
                            const subs = (l.children || []).filter((c) => c.active && c.label.trim());
                            const open = openDropdownIndex === idx && subs.length > 0;
                            return `<div class="lb-pv-nav-item${open ? " is-open" : ""}">
                              <button type="button" class="lb-pv-nav-btn" data-pv-drop="${idx}">
                                <span>${esc(l.label)}</span>
                                ${l.badge ? `<em>${esc(l.badge)}</em>` : ""}
                                ${subs.length ? icon("chevron-down") : ""}
                              </button>
                              ${
                                open
                                  ? `<div class="lb-pv-dropdown">${subs.map((s) => `<span>${esc(s.label)}</span>`).join("")}</div>`
                                  : ""
                              }
                            </div>`;
                          })
                          .join("")
                      : ""
                  }
                </div>
                ${
                  cats.length
                    ? `<div class="lb-pv-cats">${cats.slice(0, 6).map((c) => `<span>${esc(c.name)}</span>`).join("")}</div>`
                    : ""
                }
              </div>`
            : ""
        }
      </div>

      ${
        isMob && mobileDrawerOpen
          ? `<div class="lb-pv-drawer">
              <div class="lb-pv-drawer-head"><strong>Mobil Menyu</strong><small>${activeLinks.length} keçid</small></div>
              <div class="lb-pv-drawer-links">
                ${
                  activeLinks.length
                    ? activeLinks
                        .map((l) => {
                          const subs = (l.children || []).filter((c) => c.active && c.label.trim());
                          return `<div class="lb-pv-drawer-item">
                            <div><strong>${esc(l.label)}</strong>${l.badge ? `<em>${esc(l.badge)}</em>` : ""}</div>
                            ${subs.length ? `<div class="lb-pv-drawer-subs">${subs.map((s) => `<span>${esc(s.label)}</span>`).join("")}</div>` : ""}
                          </div>`;
                        })
                        .join("")
                    : `<small>Menyu əlavə edilməyib.</small>`
                }
              </div>
              <div class="lb-pv-drawer-foot">
                ${state.showBonusButton ? `<span>${icon("gift")}Bonuslar</span>` : ""}
                ${state.showThemeToggle ? `<span>${icon(isDark ? "sun" : "moon")}Tema</span>` : ""}
              </div>
            </div>`
          : ""
      }

      <div class="lb-pv-body-placeholder">
        <div class="lb-pv-meta-chips">
          <span>${stickyActive ? "Sticky aktivdir" : "Standart axın"}</span>
          <span>Hündürlük: ${state.headerHeight}px</span>
          <span>Loqo: ${logoH}px</span>
        </div>
        <div class="lb-pv-skeleton-hero"></div>
        <div class="lb-pv-skeleton-cards"><i></i><i></i><i></i></div>
      </div>
    </div>`;
  }

  function renderFooterPreview() {
    const isMob = viewport === "mobile";
    const isDark = previewTheme === "dark";
    const bg = state.backgroundColor || (isDark ? "#101116" : "#15161b");
    const fg = state.textColor || "#f4f5f8";
    const accent = state.accentColor || "#ffcf27";
    const activeCols = state.columns.filter((c) => c.active);
    const activeSocials = SOCIALS.filter(([k]) => Boolean(state[k]));
    const activePays = state.paymentMethods.filter((p) => p.active && p.supported);
    const colRender = (id, title, body) => {
      const open = !isMob || !state.mobileAccordion || previewExpandedAccordions.has(id);
      return `<div class="lb-pv-fcol${open ? " is-open" : ""}">
        <button type="button" class="lb-pv-fcol-head" data-pv-acc="${esc(id)}">
          <strong>${esc(title)}</strong>
          ${isMob && state.mobileAccordion ? icon("chevron-down") : ""}
        </button>
        <div class="lb-pv-fcol-body">${body}</div>
      </div>`;
    };

    return `<div class="lb-pv-site lb-pv-site--footer" style="--pv-bg:${esc(bg)};--pv-fg:${esc(fg)};--pv-accent:${esc(accent)};--pv-fs:${state.fontSize}px;--pv-py:${state.paddingY}px;--pv-gap:${state.columnGap}px">
      <div class="lb-pv-footer${isMob && state.mobileCenterAlign ? " is-centered" : ""}">
        ${
          state.showNewsletter
            ? `<div class="lb-pv-news">
                <div>
                  <span class="lb-pv-eyebrow">${icon("sparkles")}BİR ADDIM ÖNDƏ OL</span>
                  <h3>${esc(state.newsletterTitle || "Fürsətləri qaçırma!")}</h3>
                  <p>${esc(state.newsletterDescription || "")}</p>
                </div>
                <div class="lb-pv-news-form"><span>E-poçt ünvanın</span><b>Abunə ol</b></div>
              </div>`
            : ""
        }
        <div class="lb-pv-fgrid">
          ${
            state.showBrandColumn
              ? `<div class="lb-pv-fcol lb-pv-fcol--brand is-open">
                  <strong class="lb-pv-fbrand">DIGIONE.AZ</strong>
                  <p class="lb-pv-fabout">${esc(state.about || "Brend təsviri burada görünəcək.")}</p>
                  ${
                    state.showSocials
                      ? `<div class="lb-pv-socials">${activeSocials.length ? activeSocials.map(([, label]) => `<span>${esc(label)}</span>`).join("") : "<small>Sosial keçid əlavə edilməyib</small>"}</div>`
                      : ""
                  }
                </div>`
              : ""
          }
          ${activeCols
            .map((col, idx) => {
              const links = (col.links || []).filter((l) => l.active && l.label.trim());
              return colRender(
                `col-${idx}`,
                col.title || `Sütun ${idx + 1}`,
                links.length
                  ? `<ul>${links.map((l) => `<li><span>${esc(l.label)}</span></li>`).join("")}</ul>`
                  : `<small>Keçid yoxdur</small>`,
              );
            })
            .join("")}
          ${
            state.showContactColumn
              ? colRender(
                  "contact",
                  "Əlaqə",
                  `<div class="lb-pv-contact">
                    ${
                      state.isSample
                        ? `<small class="lb-pv-sample">Nümunə rejim aktivdir — real əlaqə gizlənir.</small>`
                        : `${state.email ? `<p>${icon("mail")}<span>${esc(state.email)}</span></p>` : ""}
                           ${state.phone ? `<p>${icon("phone")}<span>${esc(state.phone)}</span></p>` : ""}
                           ${state.hours ? `<p>${icon("clock")}<span>${esc(state.hours)}</span></p>` : ""}`
                    }
                    ${state.showSupportButton ? `<span class="lb-pv-support-btn">${icon("headset")}Canlı dəstək</span>` : ""}
                  </div>`,
                )
              : ""
          }
        </div>
        <div class="lb-pv-fbottom">
          <p>${esc(state.copyright || "© 2026 Digione.az.")}</p>
          ${
            state.showPayments
              ? `<div class="lb-pv-pays">${activePays.length ? activePays.map((p) => `<span class="lb-pv-pay-chip">${p.logo ? `<img src="${esc(asset(p.logo))}" alt="">` : ""}${esc(p.name)}</span>`).join("") : "<small>Təsdiqlənmiş ödəniş yoxdur</small>"}</div>`
              : ""
          }
        </div>
      </div>
    </div>`;
  }

  function renderPreview() {
    canvas.dataset.vp = viewport;
    canvas.dataset.previewTheme = previewTheme;
    canvas.innerHTML = isHeader ? renderHeaderPreview() : renderFooterPreview();
  }

  /* ── Save & Publish ── */
  async function saveAndPublish() {
    if (!write || saving) return;
    if (uploading > 0) {
      toast("Faylın yüklənməsi tamamlanana qədər gözləyin.", true);
      return;
    }
    flushTypingHistory();
    showError("");
    saving = true;
    syncTopbar();
    try {
      const payload = clone(state);
      const res = await api(`admin/${module.id}/main`, {
        method: "PUT",
        body: { data: payload, version },
      });
      if (!ctx.current()) return;
      version = res.version ?? version + 1;
      updatedAt = res.updated_at || new Date().toISOString();
      state = normalize(res.data || payload);
      savedSnapshot = JSON.stringify(state);
      history = [];
      future = [];
      await ctx.refreshMeta?.();
      syncTopbar();
      renderInspector();
      renderPreview();
      toast(`${isHeader ? "Header" : "Footer"} uğurla yadda saxlanıldı və dərc edildi.`);
    } catch (err) {
      if (!ctx.current()) return;
      showError(err.message || "Saxlama zamanı xəta baş verdi.");
      toast(err.message || "Saxlama alınmadı.", true);
    } finally {
      saving = false;
      if (ctx.current()) syncTopbar();
    }
  }

  /* ── Reset Dialog ── */
  async function openResetDialog() {
    if (!write) return;
    const choice = await modal(
      "Parametrləri sıfırla",
      `<p>Hansı sıfırlama əməliyyatını yerinə yetirmək istəyirsiniz? Bu addım geri alına bilər (Ctrl+Z).</p>`,
      [
        { label: "Ləğv et", run: () => "" },
        { label: "Yalnız rəng və ölçüləri standart et", run: () => "style" },
        {
          label: "Son yadda saxlanılan vəziyyətə qaytar",
          style: "a-button--danger",
          run: () => "saved",
        },
      ],
    );
    if (!choice) return;
    if (choice === "saved") {
      mutate(
        () => {
          state = JSON.parse(savedSnapshot);
        },
        { immediate: true, rerenderInspector: true },
      );
      toast("Son yadda saxlanılan vəziyyət bərpa edildi.");
    } else if (choice === "style") {
      mutate(
        (s) => {
          s.backgroundColor = "";
          s.textColor = "";
          s.accentColor = "";
          if (isHeader) {
            s.logoHeight = 32;
            s.headerHeight = 72;
            s.mobileLogoHeight = 26;
          } else {
            s.fontSize = 14;
            s.paddingY = 48;
            s.columnGap = 32;
          }
        },
        { immediate: true, rerenderInspector: true },
      );
      toast("Rəng və ölçü ayarları DIGIONE standartlarına qaytarıldı.");
    }
  }

  /* ── Drag & Drop Reorder ── */
  let dragKind = null;
  let dragIndex = -1;

  function reorderList(kind, from, to) {
    if (from === to || from < 0 || to < 0) return;
    mutate(
      (s) => {
        let arr = null;
        if (kind === "links") arr = s.links;
        else if (kind === "columns") arr = s.columns;
        else if (kind === "payments") arr = s.paymentMethods;
        else if (kind.startsWith("sub-")) {
          const parentIdx = Number(kind.slice(4));
          arr = s.links[parentIdx]?.children;
        } else if (kind.startsWith("col-")) {
          const colIdx = Number(kind.slice(4));
          arr = s.columns[colIdx]?.links;
        }
        if (!Array.isArray(arr) || from >= arr.length || to >= arr.length) return;
        const [moved] = arr.splice(from, 1);
        arr.splice(to, 0, moved);
      },
      { immediate: true, rerenderInspector: true },
    );
  }

  inspector.addEventListener("dragstart", (e) => {
    if (!write) return;
    const item = e.target.closest("[data-dnd-kind]");
    if (!item) return;
    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      return;
    }
    dragKind = item.dataset.dndKind;
    dragIndex = Number(item.dataset.dndIndex);
    item.classList.add("is-dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `${dragKind}:${dragIndex}`);
  });

  inspector.addEventListener("dragend", () => {
    dragKind = null;
    dragIndex = -1;
    inspector
      .querySelectorAll(".is-dragging, .is-drop-target")
      .forEach((n) => n.classList.remove("is-dragging", "is-drop-target"));
  });

  inspector.addEventListener("dragover", (e) => {
    if (!dragKind) return;
    const target = e.target.closest(`[data-dnd-kind="${dragKind}"]`);
    if (!target) return;
    e.preventDefault();
    inspector
      .querySelectorAll(".is-drop-target")
      .forEach((n) => n.classList.remove("is-drop-target"));
    if (Number(target.dataset.dndIndex) !== dragIndex)
      target.classList.add("is-drop-target");
  });

  inspector.addEventListener("drop", (e) => {
    if (!dragKind) return;
    const target = e.target.closest(`[data-dnd-kind="${dragKind}"]`);
    if (!target) return;
    e.preventDefault();
    const to = Number(target.dataset.dndIndex);
    reorderList(dragKind, dragIndex, to);
  });

  /* ── Inspector Input & Click Delegation ── */
  inspector.addEventListener("input", (e) => {
    const t = e.target;
    if (t.matches("[data-lb-cat-search]")) {
      categorySearch = t.value;
      const pos = t.selectionStart;
      renderInspector();
      const next = inspector.querySelector("[data-lb-cat-search]");
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
      return;
    }
    if (t.dataset.lbKey) {
      mutate((s) => {
        s[t.dataset.lbKey] = t.value;
      }, { immediate: false });
      return;
    }
    if (t.dataset.lbRange) {
      const key = t.dataset.lbRange;
      const out = inspector.querySelector(`[data-lb-out="${key}"]`);
      if (out) out.textContent = `${t.value}${t.dataset.lbUnit || ""}`;
      mutate((s) => {
        s[key] = Number(t.value);
      }, { immediate: false });
      return;
    }
    if (t.dataset.lbColorPick) {
      const key = t.dataset.lbColorPick;
      const hex = inspector.querySelector(`[data-lb-color-hex="${key}"]`);
      if (hex) hex.value = t.value;
      mutate((s) => {
        s[key] = t.value;
      }, { immediate: false });
      return;
    }
    if (t.dataset.lbColorHex) {
      const key = t.dataset.lbColorHex;
      const val = t.value.trim();
      if (!val || /^#[a-f0-9]{6}$/i.test(val)) {
        const pick = inspector.querySelector(`[data-lb-color-pick="${key}"]`);
        if (pick && val) pick.value = val;
        mutate((s) => {
          s[key] = val;
        }, { immediate: false });
      }
      return;
    }
    if (t.dataset.lbLinkField) {
      const [i, field] = t.dataset.lbLinkField.split(":");
      mutate((s) => {
        if (s.links[i]) s.links[i][field] = t.value;
      }, { immediate: false });
      const card = t.closest(".lb-item-card");
      if (card) {
        const l = state.links[i];
        const strong = card.querySelector(".lb-item-title strong");
        const small = card.querySelector(".lb-item-title small");
        if (strong) strong.textContent = l.label || "Adsız menyu";
        if (small) {
          const sc = l.children?.length || 0;
          small.textContent = `${l.href || "Keçid boşdur"}${sc ? ` · ${sc} alt menyu` : ""}`;
        }
      }
      return;
    }
    if (t.dataset.lbSubField) {
      const [i, si, field] = t.dataset.lbSubField.split(":");
      mutate((s) => {
        if (s.links[i]?.children?.[si]) s.links[i].children[si][field] = t.value;
      }, { immediate: false });
      return;
    }
    if (t.dataset.lbColTitle !== undefined) {
      const ci = Number(t.dataset.lbColTitle);
      mutate((s) => {
        if (s.columns[ci]) s.columns[ci].title = t.value;
      }, { immediate: false });
      const strong = t.closest(".lb-item-card")?.querySelector(".lb-item-title strong");
      if (strong) strong.textContent = t.value || `Sütun ${ci + 1}`;
      return;
    }
    if (t.dataset.lbColLink) {
      const [ci, li, field] = t.dataset.lbColLink.split(":");
      mutate((s) => {
        if (s.columns[ci]?.links?.[li]) s.columns[ci].links[li][field] = t.value;
      }, { immediate: false });
      return;
    }
    if (t.dataset.lbPayField) {
      const [pi, field] = t.dataset.lbPayField.split(":");
      mutate((s) => {
        if (s.paymentMethods[pi]) s.paymentMethods[pi][field] = t.value;
      }, { immediate: false });
      if (field === "name") {
        const strong = t.closest(".lb-item-card")?.querySelector(".lb-item-title strong");
        if (strong) strong.textContent = t.value || "Ödəniş üsulu";
      }
    }
  });

  inspector.addEventListener("change", async (e) => {
    const t = e.target;
    if (t.dataset.lbBool) {
      const key = t.dataset.lbBool;
      const rerender = t.hasAttribute("data-lb-rerender");
      t.closest(".lb-toggle-card")?.classList.toggle("is-on", t.checked);
      mutate((s) => {
        s[key] = t.checked;
      }, { immediate: true, rerenderInspector: rerender });
      return;
    }
    if (t.dataset.lbCat) {
      const cid = t.dataset.lbCat;
      t.closest(".lb-cat-pill")?.classList.toggle("is-on", t.checked);
      mutate((s) => {
        const set = new Set(s.popularCategoryIds);
        if (t.checked) set.add(cid);
        else set.delete(cid);
        s.popularCategoryIds = [...set];
      }, { immediate: true });
      return;
    }
    if (t.dataset.lbLinkActive !== undefined) {
      const i = Number(t.dataset.lbLinkActive);
      mutate((s) => {
        if (s.links[i]) s.links[i].active = t.checked;
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (t.dataset.lbSubActive) {
      const [i, si] = t.dataset.lbSubActive.split(":").map(Number);
      mutate((s) => {
        if (s.links[i]?.children?.[si]) s.links[i].children[si].active = t.checked;
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (t.dataset.lbColActive !== undefined) {
      const ci = Number(t.dataset.lbColActive);
      mutate((s) => {
        if (s.columns[ci]) s.columns[ci].active = t.checked;
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (t.dataset.lbColLinkActive) {
      const [ci, li] = t.dataset.lbColLinkActive.split(":").map(Number);
      mutate((s) => {
        if (s.columns[ci]?.links?.[li]) s.columns[ci].links[li].active = t.checked;
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (t.dataset.lbPayBool) {
      const [pi, field] = t.dataset.lbPayBool.split(":");
      mutate((s) => {
        if (s.paymentMethods[pi]) s.paymentMethods[pi][field] = t.checked;
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (t.dataset.lbImgFile) {
      const key = t.dataset.lbImgFile;
      const file = t.files?.[0];
      if (!file) return;
      if (
        file.size > 8 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp", "image/avif"].includes(file.type)
      ) {
        toast("PNG, JPG, WebP və ya AVIF seçin (maks. 8 MB).", true);
        t.value = "";
        return;
      }
      const prog = inspector.querySelector(`[data-lb-prog="${key}"]`);
      if (prog) {
        prog.hidden = false;
        prog.value = 10;
      }
      uploading++;
      syncTopbar();
      try {
        const res = await uploadImage(file, (pct) => {
          if (prog) prog.value = pct;
        });
        if (!ctx.current()) return;
        mutate((s) => {
          s[key] = res.url;
        }, { immediate: true, rerenderInspector: true });
        toast("Şəkil yükləndi. Dərc etmək üçün yadda saxlayın.");
      } catch (err) {
        toast(err.message || "Şəkil yüklənmədi.", true);
      } finally {
        uploading = Math.max(0, uploading - 1);
        if (prog) prog.hidden = true;
        t.value = "";
        if (ctx.current()) syncTopbar();
      }
    }
  });

  inspector.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;

    if (b.dataset.lbImgChoose) {
      inspector.querySelector(`[data-lb-img-file="${b.dataset.lbImgChoose}"]`)?.click();
      return;
    }
    if (b.dataset.lbImgClear) {
      const key = b.dataset.lbImgClear;
      mutate((s) => {
        s[key] = "";
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbColorReset) {
      const key = b.dataset.lbColorReset;
      mutate((s) => {
        s[key] = "";
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbMove) {
      const [kind, idxStr, dirStr] = b.dataset.lbMove.split(":");
      const idx = Number(idxStr);
      reorderList(kind, idx, idx + Number(dirStr));
      return;
    }
    if (b.dataset.lbExpandMenu !== undefined) {
      const i = Number(b.dataset.lbExpandMenu);
      if (expandedMenus.has(i)) expandedMenus.delete(i);
      else expandedMenus.add(i);
      renderInspector();
      return;
    }
    if (b.dataset.lbExpandCol !== undefined) {
      const ci = Number(b.dataset.lbExpandCol);
      if (expandedFooterCols.has(ci)) expandedFooterCols.delete(ci);
      else expandedFooterCols.add(ci);
      renderInspector();
      return;
    }
    if (b.hasAttribute("data-lb-add-link")) {
      const idx = state.links.length;
      expandedMenus.add(idx);
      mutate((s) => {
        s.links.push({ label: "Yeni menyu", href: "/", badge: "", active: true, children: [] });
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbDelLink !== undefined) {
      const i = Number(b.dataset.lbDelLink);
      const item = state.links[i];
      const hasSub = (item?.children?.length || 0) > 0;
      const doDelete = () => {
        expandedMenus.delete(i);
        mutate((s) => {
          s.links.splice(i, 1);
        }, { immediate: true, rerenderInspector: true });
      };
      if (hasSub) {
        await confirm(
          "Menyunu sil",
          `"${item.label || "Menyu"}" elementi və onun ${item.children.length} alt menyusu silinsin?`,
          doDelete,
        );
      } else doDelete();
      return;
    }
    if (b.dataset.lbAddSub !== undefined) {
      const i = Number(b.dataset.lbAddSub);
      mutate((s) => {
        if (!s.links[i].children) s.links[i].children = [];
        s.links[i].children.push({ label: "Alt menyu", href: "/", active: true });
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbDelSub) {
      const [i, si] = b.dataset.lbDelSub.split(":").map(Number);
      mutate((s) => {
        s.links[i]?.children?.splice(si, 1);
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.hasAttribute("data-lb-add-col")) {
      const ci = state.columns.length;
      expandedFooterCols.add(ci);
      mutate((s) => {
        s.columns.push({ id: `column-${ci}`, title: `Yeni sütun ${ci + 1}`, active: true, links: [] });
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbDelCol !== undefined) {
      const ci = Number(b.dataset.lbDelCol);
      const col = state.columns[ci];
      const doDelete = () => {
        expandedFooterCols.delete(ci);
        mutate((s) => {
          s.columns.splice(ci, 1);
        }, { immediate: true, rerenderInspector: true });
      };
      if (col?.links?.length) {
        await confirm(
          "Footer sütununu sil",
          `"${col.title || "Sütun"}" və daxilindəki ${col.links.length} keçid silinsin?`,
          doDelete,
        );
      } else doDelete();
      return;
    }
    if (b.dataset.lbAddColLink !== undefined) {
      const ci = Number(b.dataset.lbAddColLink);
      mutate((s) => {
        if (!s.columns[ci].links) s.columns[ci].links = [];
        s.columns[ci].links.push({ label: "Yeni keçid", href: "/", active: true });
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbDelColLink) {
      const [ci, li] = b.dataset.lbDelColLink.split(":").map(Number);
      mutate((s) => {
        s.columns[ci]?.links?.splice(li, 1);
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.hasAttribute("data-lb-add-pay")) {
      mutate((s) => {
        s.paymentMethods.push({ name: "Bank kartı", logo: "", supported: false, active: true });
      }, { immediate: true, rerenderInspector: true });
      return;
    }
    if (b.dataset.lbDelPay !== undefined) {
      const pi = Number(b.dataset.lbDelPay);
      mutate((s) => {
        s.paymentMethods.splice(pi, 1);
      }, { immediate: true, rerenderInspector: true });
    }
  });

  /* ── Topbar, Tabs & Live Preview Interactive Controls ── */
  tabsNav.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lb-tab]");
    if (!b) return;
    activeTab = b.dataset.lbTab;
    renderInspector();
  });

  undoBtn.onclick = undo;
  redoBtn.onclick = redo;
  resetBtn.onclick = openResetDialog;
  saveBtn.onclick = saveAndPublish;

  focusBtn.onclick = () => {
    focusPreview = !focusPreview;
    grid.classList.toggle("is-preview-focus", focusPreview);
    focusBtn.setAttribute("aria-pressed", String(focusPreview));
    focusBtn.querySelector("span").textContent = focusPreview
      ? "Redaktora qayıt"
      : "Tam önizləmə";
  };

  root.querySelectorAll("[data-lb-vp]").forEach((btn) => {
    btn.onclick = () => {
      viewport = btn.dataset.lbVp;
      mobileDrawerOpen = false;
      openDropdownIndex = -1;
      root
        .querySelectorAll("[data-lb-vp]")
        .forEach((n) => n.setAttribute("aria-pressed", String(n === btn)));
      renderPreview();
    };
  });

  themeBtn.onclick = () => {
    previewTheme = previewTheme === "dark" ? "light" : "dark";
    themeBtn.innerHTML = icon(previewTheme === "dark" ? "sun" : "moon");
    renderPreview();
  };

  canvas.addEventListener("click", (e) => {
    const drawerBtn = e.target.closest("[data-pv-drawer]");
    if (drawerBtn) {
      mobileDrawerOpen = !mobileDrawerOpen;
      renderPreview();
      return;
    }
    const dropBtn = e.target.closest("[data-pv-drop]");
    if (dropBtn) {
      const idx = Number(dropBtn.dataset.pvDrop);
      openDropdownIndex = openDropdownIndex === idx ? -1 : idx;
      renderPreview();
      return;
    }
    const accBtn = e.target.closest("[data-pv-acc]");
    if (accBtn && viewport === "mobile" && state.mobileAccordion) {
      const id = accBtn.dataset.pvAcc;
      if (previewExpandedAccordions.has(id)) previewExpandedAccordions.delete(id);
      else previewExpandedAccordions.add(id);
      renderPreview();
    }
  });

  syncTopbar();
  renderInspector();
  renderPreview();
}
