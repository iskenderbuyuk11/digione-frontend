import { api, esc, icon, money } from "./api.js?v=10a78a3e7a99";
import {
  toast,
  empty,
  fieldsMarkup,
  wireFields,
  readFields,
  modal,
} from "./ui.js?v=316d52710bf4";
import { registerPageGuard } from "./workspace.js?v=1cc2c976c861";
import { mountWidget } from "/streamer-assets/widget-renderer.js?v=admin-preview-20261210";
import { defaults } from "/streamer-assets/shared.js?v=part2-20261209-r1";

const formats = {
  sponsor: [
    "Animasiya sponsorluğu",
    "sparkles",
    "Brend emblemi və mətn arasında sinxron keçid.",
  ],
  logo: ["Animasiya loqosu", "play", "Yayım üçün hərəkətli DIGIONE imzası."],
  banner: [
    "Reklam banneri",
    "clapperboard",
    "Kampaniya şəkli, başlığı və dəyişən reklam mətnləri.",
  ],
  products: [
    "Məhsul vitrini",
    "shopping-bag",
    "Kataloqdakı real məhsullar və aktual qiymətlər.",
  ],
  qr: ["QR reklamı", "grid-2x2", "Mağazaya keçid üçün avtomatik QR kodu."],
  "lower-third": [
    "Aşağı reklam zolağı",
    "layers-2",
    "Yayımın aşağı hissəsi üçün kompakt reklam.",
  ],
  offers: [
    "Xüsusi təkliflər",
    "badge-percent",
    "Yalnız hazırda aktiv endirimi olan məhsullar.",
  ],
  badge: [
    "Sponsor nişanı",
    "badge-check",
    "Yayım küncü üçün kiçik brend nişanı.",
  ],
};
const format = (t) =>
  formats[t.id] || [
    t.name || t.id,
    "layout-grid",
    t.description || "Yayım widgetinin mərkəzi tənzimləmələri.",
  ];
const campaign = (t) => ["banner", "lower-third"].includes(t.id);
const productType = (t) => ["products", "offers"].includes(t.id);
const imageModule = (t) => ({
  id: "widget-" + t.id,
  fields: [{ key: "campaignImage", label: "Kampaniya şəkli", type: "image" }],
});
const numberField = (name, label, value, min, max, step = 1, hint = "") =>
  `<label class="a-field sw-field">${label}<input name="${name}" type="number" value="${esc(value)}" min="${min}" max="${max}" step="${step}" required>${hint ? `<small>${hint}</small>` : ""}</label>`;
function contentFields(t, products) {
  const c = t.content || {};
  if (campaign(t))
    return `<div class="sw-section-title"><h3>Kampaniya məzmunu</h3><p>Yayımda göstəriləcək şəkli və mətnləri hazırlayın.</p></div><div class="sw-form-grid"><label class="a-field sw-field sw-wide">Kampaniya başlığı<input name="campaignTitle" maxlength="150" value="${esc(c.campaignTitle || "")}" placeholder="Məsələn: Həftənin təklifləri"><small>Maksimum 150 simvol.</small></label><div class="sw-wide">${fieldsMarkup(imageModule(t), c, {})}</div><label class="a-field sw-field sw-wide">Reklam mətnləri<textarea name="texts" rows="4" maxlength="3019" placeholder="Hər sətirdə bir reklam mətni">${esc((c.texts || []).join("\n"))}</textarea><small>Ən çox 20 mətn, hər biri 150 simvol. Boş saxlanıldıqda standart mətnlər göstərilir.</small></label></div>`;
  if (productType(t)) {
    const selected = c.defaults?.productIds?.length
      ? c.defaults.productIds
      : c.productIds || [];
    return `<div class="sw-section-title"><h3>Göstəriləcək məhsullar</h3><p>${t.id === "offers" ? "Seçilmiş məhsullardan yalnız aktiv endirimə malik olanlar yayımda görünür." : "Məhsul adları, şəkillər və qiymətlər kataloqdan avtomatik götürülür."}</p></div><label class="sw-product-search">${icon("search")}<input type="search" data-product-search placeholder="Məhsul adı ilə axtar…" aria-label="Widget üçün məhsul axtar"></label><div class="sw-selection-meta"><span><b data-selected-products>${selected.length}</b> məhsul seçilib</span><button class="sw-text-button" type="button" data-clear-products>Seçimi təmizlə</button></div><div class="sw-product-list">${products.length ? products.map((p) => `<label class="sw-product-option" data-product-option="${esc(p.name.toLocaleLowerCase("az-AZ"))}"><input type="checkbox" name="productIds" value="${esc(p.id)}" ${selected.includes(p.id) ? "checked" : ""}><span>${esc(p.name)}</span>${icon("check")}</label>`).join("") : empty("Məhsul yoxdur", "Kataloqa məhsul əlavə etdikdə burada görünəcək.")}<p class="sw-product-empty" data-product-empty hidden>Axtarışa uyğun məhsul tapılmadı.</p></div><p class="sw-field-note">${icon("info")}Seçim boş olduqda bütün uyğun məhsullar avtomatik göstərilir.</p>`;
  }
  if (t.id === "sponsor") {
    const s = c.defaults?.sponsor || {};
    return `<div class="sw-section-title"><h3>Sponsor kompozisiyası</h3><p>Emblem və DIGIONE mətninin ölçülərini uyğunlaşdırın.</p></div><div class="sw-form-grid">${numberField("sponsor.imageSize", "Emblem ölçüsü", s.imageSize ?? 116, 24, 320, 1, "24–320 px")}${numberField("sponsor.textSize", "Mətn ölçüsü", s.textSize ?? 64, 16, 160, 1, "16–160 px")}${numberField("sponsor.lightIntensity", "İşıq intensivliyi", s.lightIntensity ?? 0.55, 0, 1, 0.05, "0–1 aralığında, zəifdən güclüyə")}</div>`;
  }
  const text =
    t.id === "qr"
      ? "QR kodu mağazanın ünvanından avtomatik yaradılır. Burada ayrıca keçid və ya reklam mətni daxil etmək lazım deyil."
      : t.id === "badge"
        ? "Nişan saytın brend loqosundan istifadə edir. “Rəsmi sponsor” yazısı yalnız tərəfdaşlığı təsdiqlənmiş yayımçılarda görünür."
        : "Bu format saytın brend loqosundan istifadə edir. Keçid effektini və göstərilmə vaxtını “Animasiya” tabında tənzimləyin.";
  return `<div class="sw-format-info">${icon(format(t)[1])}<h3>${format(t)[0]}</h3><p>${text}</p><span>${icon("shield-check")}Brend məlumatları avtomatik alınır</span></div>`;
}
function timingFields(t) {
  const c = t.content?.defaults || {};
  if (t.id === "sponsor")
    return `<div class="sw-section-title"><h3>Keçid ritmi</h3><p>Emblem və mətn mərhələlərinin müddətini təyin edin.</p></div><div class="sw-form-grid">${numberField("sponsor.imageDuration", "Emblemin göstərilmə müddəti", c.sponsor?.imageDuration ?? 2, 0.5, 30, 0.1, "Saniyə ilə")}${numberField("sponsor.textDuration", "Mətnin göstərilmə müddəti", c.sponsor?.textDuration ?? 3, 0.5, 30, 0.1, "Saniyə ilə")}${numberField("speed", "Animasiya sürəti", c.speed ?? 1, 0.5, 3, 0.1, "1 — normal sürət")}</div><p class="sw-field-note">${icon("volume-x")}Sponsor animasiyası səssiz işləyir.</p>`;
  return `<div class="sw-section-title"><h3>Animasiya və vaxtlama</h3><p>Widgetin yayımda görünmə ritmini müəyyən edin.</p></div><div class="sw-form-grid"><label class="a-field sw-field">Keçid effekti<select name="animation">${[
    ["slide", "Sürüşmə"],
    ["fade", "Solma"],
    ["mask", "Maska"],
    ["none", "Animasiyasız"],
  ]
    .map(
      ([v, l]) =>
        `<option value="${v}" ${v === (c.animation || "slide") ? "selected" : ""}>${l}</option>`,
    )
    .join(
      "",
    )}</select><small>Giriş və çıxış animasiyasının üslubu.</small></label>${numberField("speed", "Animasiya sürəti", c.speed ?? 1, 0.5, 3, 0.1, "1 — normal sürət")}${numberField("duration", "Göstərilmə müddəti", c.duration ?? 10, 3, 120, 1, "3–120 saniyə")}${numberField("interval", "Təkrar intervalı", c.interval ?? 20, 0, 3600, 1, "Növbəti göstərilməyədək fasilə, saniyə ilə")}</div>`;
}

export async function widgetManagement(
  main,
  heading,
  canEdit,
  current = () => true,
) {
  const [data, meta] = await Promise.all([
    api("admin/streamer-widgets"),
    api("admin/meta"),
  ]);
  if (!current()) return;
  const types = [...data.types].sort((a, b) => {
    const ids = Object.keys(formats);
    return ids.indexOf(a.id) - ids.indexOf(b.id);
  });
  if (!types.length) {
    main.innerHTML =
      heading +
      `<section class="a-panel">${empty("Widget növü yoxdur", "Mövcud widget növləri burada görünəcək.")}</section>`;
    return;
  }
  main.innerHTML =
    heading +
    `<div class="sw-studio"><div class="sw-overview"><span>${icon("layout-grid")}<b>${types.length}</b> widget formatı</span><span><i class="sw-status-dot"></i><b data-active-types>${types.filter((t) => t.enabled).length}</b> aktiv</span><p>${icon("info")}Burada saxlanılan standartlar yayımçılara ötürülür. Yayımçının fərdi seçimləri üstün tutulur.</p></div><div class="sw-workspace"><aside class="sw-type-panel"><div class="sw-type-heading"><span>WIDGET KİTABXANASI</span><small>Redaktə etmək üçün seçin</small></div><div class="sw-type-list" role="tablist" aria-label="Widget növləri">${types.map((t) => `<button class="sw-type" id="sw-type-${esc(t.id)}" data-select-type="${esc(t.id)}" type="button" role="tab" aria-selected="false" aria-controls="sw-editor-${esc(t.id)}" tabindex="-1"><span class="sw-type-icon">${icon(format(t)[1])}</span><span class="sw-type-copy"><strong>${esc(format(t)[0])}</strong><small>${esc(t.name || t.id)}</small></span><i class="sw-type-status ${t.enabled ? "is-enabled" : ""}" data-type-status="${esc(t.id)}" title="${t.enabled ? "Aktivdir" : "Dayandırılıb"}"></i><i class="sw-draft-dot" data-draft-for="${esc(t.id)}" title="Saxlanılmamış dəyişiklik" hidden></i></button>`).join("")}</div><div class="sw-library-note">${icon("sliders-horizontal")}Hər format ayrıca yadda saxlanılır.</div></aside><div class="sw-detail"><section class="a-panel sw-preview-panel"><div class="sw-preview-heading"><div><span class="sw-live-dot"></span><h2>Canlı önizləmə</h2><small data-preview-dimensions></small></div><div class="sw-preview-actions"><div class="sw-backdrops" role="group" aria-label="Önizləmə fonu"><button type="button" data-backdrop="dark" aria-label="Tünd fon" aria-pressed="true">${icon("moon")}</button><button type="button" data-backdrop="light" aria-label="Açıq fon" aria-pressed="false">${icon("sun")}</button></div><button class="a-icon-button" type="button" data-replay aria-label="Animasiyanı yenidən başlat" title="Yenidən başlat">${icon("play")}</button></div></div><div class="sw-preview-surface" data-preview-surface data-backdrop-mode="dark"><div class="sw-preview-host" data-widget-preview></div><p class="sw-preview-error" data-preview-error role="status" hidden></p></div><div class="sw-preview-caption">${icon("eye")}Dəyişikliklər önizləmədə dərhal görünür. OBS ölçülərini yayımçı ayrıca seçə bilər.</div></section>${types.map((t) => `<form class="a-panel sw-editor" id="sw-editor-${esc(t.id)}" data-widget-type="${esc(t.id)}" novalidate role="tabpanel" aria-labelledby="sw-type-${esc(t.id)}" hidden><header class="sw-editor-heading"><div><span class="sw-editor-icon">${icon(format(t)[1])}</span><div><h2>${esc(format(t)[0])}</h2><p>${esc(format(t)[2])}</p></div></div><label class="a-switch sw-enable"><span>Aktiv</span><input type="checkbox" name="enabled" ${t.enabled ? "checked" : ""}></label></header><div class="sw-editor-tabs" role="tablist" aria-label="${esc(format(t)[0])} parametrləri"><button type="button" role="tab" data-editor-tab="content" id="sw-content-tab-${esc(t.id)}" aria-controls="sw-content-${esc(t.id)}" aria-selected="true">${icon("file-text")}Məzmun</button><button type="button" role="tab" data-editor-tab="timing" id="sw-timing-tab-${esc(t.id)}" aria-controls="sw-timing-${esc(t.id)}" aria-selected="false" tabindex="-1">${icon("clock")}Animasiya</button></div><section class="sw-editor-body" role="tabpanel" id="sw-content-${esc(t.id)}" aria-labelledby="sw-content-tab-${esc(t.id)}" data-editor-pane="content">${contentFields(t, meta.products || [])}</section><section class="sw-editor-body" role="tabpanel" id="sw-timing-${esc(t.id)}" aria-labelledby="sw-timing-tab-${esc(t.id)}" data-editor-pane="timing" hidden>${timingFields(t)}</section><div class="sw-save-row"><p role="status" data-widget-result>${canEdit ? "Dəyişiklik yoxdur." : "Yalnız baxış icazəsi"}</p><div><button class="a-button" type="button" data-reset-widget disabled>Ləğv et</button><button class="a-button a-button--primary" type="submit" disabled>${icon("check")}Yadda saxla</button></div></div></form>`).join("")}</div></div></div>`;
  const shell = main.querySelector(".sw-studio"),
    forms = [...shell.querySelectorAll("[data-widget-type]")],
    baselines = new Map(),
    originals = new Map(types.map((t) => [t.id, structuredClone(t)])),
    dirtyTypes = new Set();
  let active = types[0].id,
    previewDispose,
    previewTimer,
    disposed = false;
  const surface = shell.querySelector("[data-preview-surface]"),
    container = shell.querySelector("[data-widget-preview]"),
    shadow = container.attachShadow({ mode: "open" });
  const styles = [
    "/streamer-assets/widget.css?v=aa1f06fb33a6",
    "/streamer-assets/sponsor-widget.css?v=sponsor-1",
    "/assets/css/brand-logos.css?v=4dae701c82fe",
  ];
  const stylesReady = Promise.all(
    styles.map(
      (href) =>
        new Promise((resolve) => {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = href;
          link.onload = link.onerror = resolve;
          shadow.append(link);
        }),
    ),
  );
  const previewStyle = document.createElement("style");
  previewStyle.textContent =
    ':host{display:block;width:100%;height:100%}.sw-render-host{position:relative;width:100%;height:100%;overflow:hidden}.dw-stage,.ds-stage{font-family:"Inter Admin",system-ui,sans-serif}.dw-face .dg-logo{object-fit:contain}';
  shadow.append(previewStyle);
  const host = document.createElement("div");
  host.className = "sw-render-host";
  shadow.append(host);
  const syncLogos = () => {
    host.querySelectorAll("[data-digione-logo]").forEach((img) => {
      const theme =
          img.closest("[data-logo-theme]")?.dataset.logoTheme || "dark",
        kind = img.dataset.digioneLogo === "mark" ? "mark" : "wordmark";
      const src =
        "/assets/brands/digione-" +
        kind +
        "-" +
        theme +
        ".png?v=holiday-20261209";
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
    });
  };
  const logoObserver = new MutationObserver(syncLogos);
  logoObserver.observe(host, { subtree: true, childList: true });
  const read = (form) => {
    const t = originals.get(form.dataset.widgetType),
      content = structuredClone(t.content || {}),
      config = { ...content.defaults };
    const enabled = form.elements.enabled.checked;
    if (campaign(t)) {
      Object.assign(content, readFields(form, imageModule(t)));
      content.campaignTitle = form.elements.campaignTitle.value.trim();
      content.texts = form.elements.texts.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (productType(t)) {
      content.productIds = [
        ...form.querySelectorAll("[name=productIds]:checked"),
      ].map((n) => n.value);
      config.productIds = [];
    }
    for (const key of ["animation", "speed", "duration", "interval"])
      if (form.elements[key])
        config[key] =
          key === "animation"
            ? form.elements[key].value
            : Number(form.elements[key].value);
    if (t.id === "sponsor") {
      config.sponsor = { ...config.sponsor };
      for (const key of [
        "imageSize",
        "textSize",
        "imageDuration",
        "textDuration",
        "lightIntensity",
      ])
        config.sponsor[key] = Number(form.elements["sponsor." + key].value);
    }
    content.defaults = config;
    return { enabled, content };
  };
  const preview = async () => {
    clearTimeout(previewTimer);
    await stylesReady;
    if (disposed || !current()) return;
    const t = originals.get(active),
      form = forms.find((f) => f.dataset.widgetType === active);
    let draft;
    try {
      draft = read(form);
    } catch {
      return;
    }
    const config = {
        ...defaults,
        width: t.width || 800,
        height: t.height || 200,
        ...draft.content.defaults,
      },
      selected = config.productIds?.length
        ? config.productIds
        : draft.content.productIds || [];
    const products = (data.catalog || []).filter(
      (p) =>
        (!selected.length || selected.includes(p.id)) &&
        (t.id !== "offers" || p.discount > 0),
    );
    previewDispose?.();
    try {
      previewDispose = mountWidget(
        host,
        {
          type: t.id,
          config,
          texts: draft.content.texts?.length
            ? draft.content.texts
            : data.defaultTexts || [],
          products,
          campaignImage: draft.content.campaignImage,
          campaignTitle: draft.content.campaignTitle,
          site: data.site,
        },
        { preview: true },
      );
      syncLogos();
      shell.querySelector("[data-preview-error]").hidden = true;
    } catch (e) {
      host.replaceChildren();
      shell.querySelector("[data-preview-error]").textContent =
        "Önizləməni yükləmək mümkün olmadı. Yenidən başlat düyməsini sınayın.";
      shell.querySelector("[data-preview-error]").hidden = false;
    }
    shell.querySelector("[data-preview-dimensions]").textContent =
      config.width + " × " + config.height + " px";
  };
  const update = (form) => {
    if (!shell.isConnected) return;
    let dirty = true;
    try {
      dirty =
        JSON.stringify(read(form)) !== baselines.get(form.dataset.widgetType);
    } catch {}
    dirty
      ? dirtyTypes.add(form.dataset.widgetType)
      : dirtyTypes.delete(form.dataset.widgetType);
    shell.querySelector(
      '[data-draft-for="' + form.dataset.widgetType + '"]',
    ).hidden = !dirty;
    const pending = !!form.querySelector("[data-pending=true]");
    form.querySelector("[type=submit]").disabled =
      !canEdit || !dirty || pending;
    form.querySelector("[data-reset-widget]").disabled =
      !canEdit || !dirty || pending;
    const result = form.querySelector("[data-widget-result]");
    result.className = "";
    result.textContent = pending
      ? "Şəkil yüklənir…"
      : dirty
        ? "Yadda saxlanılmamış dəyişikliklər"
        : canEdit
          ? "Dəyişiklik yoxdur."
          : "Yalnız baxış icazəsi";
    const count = form.querySelector("[data-selected-products]");
    if (count)
      count.textContent = form.querySelectorAll(
        "[name=productIds]:checked",
      ).length;
    if (form.dataset.widgetType === active) {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(preview, 180);
    }
  };
  forms.forEach((form) => {
    const t = originals.get(form.dataset.widgetType);
    baselines.set(t.id, JSON.stringify(read(form)));
    if (campaign(t)) wireFields(form, imageModule(t), () => update(form));
    form.addEventListener("input", () => update(form));
    form.addEventListener("change", () => update(form));
    if (!canEdit)
      form
        .querySelectorAll(
          "input,select,textarea,[data-choose-image],[data-image-remove]",
        )
        .forEach((n) => (n.disabled = true));
    const tabs = [...form.querySelectorAll("[data-editor-tab]")];
    tabs.forEach((button, i) => {
      button.onclick = () => {
        tabs.forEach((b) => {
          const chosen = b === button;
          b.setAttribute("aria-selected", String(chosen));
          b.tabIndex = chosen ? 0 : -1;
        });
        form
          .querySelectorAll("[data-editor-pane]")
          .forEach(
            (p) =>
              (p.hidden = p.dataset.editorPane !== button.dataset.editorTab),
          );
      };
      button.onkeydown = (e) => {
        if (["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          const next =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? tabs.length - 1
                : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                  tabs.length;
          tabs[next].click();
          tabs[next].focus();
        }
      };
    });
    const search = form.querySelector("[data-product-search]");
    if (search)
      search.oninput = () => {
        const q = search.value.trim().toLocaleLowerCase("az-AZ");
        let visible = 0;
        form.querySelectorAll("[data-product-option]").forEach((n) => {
          n.hidden = !n.dataset.productOption.includes(q);
          if (!n.hidden) visible++;
        });
        form.querySelector("[data-product-empty]").hidden = !!visible;
      };
    const clear = form.querySelector("[data-clear-products]");
    if (clear) {
      clear.disabled = !canEdit;
      clear.onclick = () => {
        form
          .querySelectorAll("[name=productIds]")
          .forEach((n) => (n.checked = false));
        update(form);
      };
    }
    form.querySelector("[data-reset-widget]").onclick = () => {
      form.reset();
      // Saved values can differ from initial HTML after a successful save.
      const saved = originals.get(t.id),
        c = saved.content || {};
      form.elements.enabled.checked = saved.enabled;
      if (campaign(t)) {
        form.elements.campaignTitle.value = c.campaignTitle || "";
        form.elements.texts.value = (c.texts || []).join("\n");
        const url = form.querySelector(
          "[data-field=campaignImage] [data-value]",
        );
        url.value = c.campaignImage || "";
        url.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (productType(t)) {
        const ids = c.defaults?.productIds?.length
          ? c.defaults.productIds
          : c.productIds || [];
        form
          .querySelectorAll("[name=productIds]")
          .forEach((n) => (n.checked = ids.includes(n.value)));
      }
      for (const key of ["animation", "speed", "duration", "interval"])
        if (form.elements[key])
          form.elements[key].value = c.defaults?.[key] ?? defaults[key];
      if (t.id === "sponsor")
        for (const key of [
          "imageSize",
          "textSize",
          "lightIntensity",
          "imageDuration",
          "textDuration",
        ])
          form.elements["sponsor." + key].value =
            c.defaults?.sponsor?.[key] ??
            {
              imageSize: 116,
              textSize: 64,
              lightIntensity: 0.55,
              imageDuration: 2,
              textDuration: 3,
            }[key];
      update(form);
      preview();
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!canEdit) return;
      const invalid = form.querySelector(":invalid");
      if (invalid) {
        const pane = invalid.closest("[data-editor-pane]");
        if (pane)
          form
            .querySelector(
              '[data-editor-tab="' + pane.dataset.editorPane + '"]',
            )
            .click();
        invalid.reportValidity();
        return;
      }
      const button = form.querySelector("[type=submit]"),
        result = form.querySelector("[data-widget-result]");
      button.disabled = true;
      try {
        const payload = read(form);
        if (
          payload.content.texts?.length > 20 ||
          payload.content.texts?.some((text) => text.length > 150)
        )
          throw new Error(
            "Ən çox 20 mətn daxil edin. Hər mətn maksimum 150 simvol ola bilər.",
          );
        result.className = "";
        result.textContent = "Yadda saxlanılır…";
        await api("admin/streamer-widgets/" + encodeURIComponent(t.id), {
          method: "PUT",
          body: payload,
        });
        originals.set(t.id, {
          ...originals.get(t.id),
          ...structuredClone(payload),
        });
        baselines.set(t.id, JSON.stringify(read(form)));
        update(form);
        result.className = "is-success";
        result.textContent =
          "Yadda saxlanıldı. Aktiv widgetlər avtomatik yenilənir.";
        const status = shell.querySelector('[data-type-status="' + t.id + '"]');
        status.classList.toggle("is-enabled", payload.enabled);
        status.title = payload.enabled ? "Aktivdir" : "Dayandırılıb";
        shell.querySelector("[data-active-types]").textContent = [
          ...originals.values(),
        ].filter((t) => t.enabled).length;
        toast("Widget parametrləri yadda saxlanıldı.");
      } catch (error) {
        result.className = "is-error";
        result.textContent = error.message;
        button.disabled = !canEdit;
        toast(error.message, true);
      }
    };
  });
  const buttons = [...shell.querySelectorAll("[data-select-type]")];
  const select = (id) => {
    active = id;
    buttons.forEach((b) => {
      const chosen = b.dataset.selectType === id;
      b.setAttribute("aria-selected", String(chosen));
      b.tabIndex = chosen ? 0 : -1;
    });
    forms.forEach((f) => (f.hidden = f.dataset.widgetType !== id));
    preview();
  };
  buttons.forEach((button, i) => {
    button.onclick = () => select(button.dataset.selectType);
    button.onkeydown = (e) => {
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Home",
          "End",
        ].includes(e.key)
      ) {
        e.preventDefault();
        const n =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : (i +
                  (["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1) +
                  buttons.length) %
                buttons.length;
        buttons[n].click();
        buttons[n].focus();
      }
    };
  });
  shell.querySelectorAll("[data-backdrop]").forEach(
    (b) =>
      (b.onclick = () => {
        surface.dataset.backdropMode = b.dataset.backdrop;
        shell
          .querySelectorAll("[data-backdrop]")
          .forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      }),
  );
  shell.querySelector("[data-replay]").onclick = preview;
  const unregister = registerPageGuard({
    dirty: () => dirtyTypes.size > 0,
    leave: async () => {
      if (shell.querySelector("[data-pending=true]")) {
        toast("Şəklin yüklənməsi tamamlanana qədər gözləyin.", true);
        return false;
      }
      if (!dirtyTypes.size) return true;
      const answer = await modal(
        "Widget dəyişiklikləri saxlanılmayıb",
        "<p>Səhifədən çıxmazdan əvvəl dəyişiklikləri yadda saxlayın və ya ləğv edin.</p>",
        [
          { label: "Redaktəyə davam et", run: () => "stay" },
          {
            label: "Dəyişiklikləri ləğv et",
            style: "a-button--danger",
            run: () => "discard",
          },
        ],
      );
      if (answer !== "discard") return false;
      dirtyTypes.clear();
      return true;
    },
  });
  const cleanup = new MutationObserver(() => {
    if (!shell.isConnected) {
      disposed = true;
      clearTimeout(previewTimer);
      previewDispose?.();
      logoObserver.disconnect();
      unregister();
      cleanup.disconnect();
    }
  });
  cleanup.observe(main, { childList: true });
  select(active);
}
