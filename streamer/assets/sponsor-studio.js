import {
  api,
  esc,
  icon,
  copy,
  widgetLink,
  url,
} from "./shared.js?v=part2-20261209-r1";
import {
  sponsorDefaults,
  sponsorConfig,
} from "./sponsor-config.js?v=part2-20261209-r1";
import {
  mountSponsor,
  sponsorStyles,
} from "./sponsor-widget.js?v=part2-20261209-r1";

export function sponsorStudio(main, { widget, type, heading, onSaved }) {
  sponsorStyles();
  let saved = widget,
    pending,
    alive = true;
  const initial = sponsorConfig({
    ...sponsorDefaults,
    ...type.content?.defaults,
    ...widget?.config,
  });
  const range = (title, name, value, min, max, step, unit) =>
    `<label><span class="ds-range-title">${title}<output data-output="${name}" data-unit="${unit}"></output></span><input type="range" name="${name}" aria-label="${title}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`;
  main.innerHTML =
    heading(
      "PREMIUM SPONSOR",
      "Digione Animated Sponsor",
      "İki emblem. Bir axıcı imza.",
      `<div class="actions"><a class="button" href="${url("/" + (widget ? "my-widgets" : "widgets"))}" data-route>Geri</a><button class="primary" type="submit" form="sponsor-form">${icon("check")} <span data-save-label>${widget ? "Dəyişiklikləri saxla" : "Widgeti yarat"}</span></button></div>`,
    ) +
    `<div class="studio ds-studio"><form id="sponsor-form" class="panel studio-controls"><label>Widgetin adı<input name="name" maxlength="80" required value="${esc(widget?.name || type.name)}"></label><h3>Dizayn variantı</h3><label>Edition<select name="theme"><option value="dark">Black &amp; Yellow Edition</option><option value="light">White &amp; Yellow Edition</option></select></label><p class="ds-edition-note">Orijinal qara-sarı və ağ-sarı emblemlər. Sarı işıq əksi və incə Liquid Glass detalları.</p><h3>Widget ölçüsü</h3><label>Hazır ölçü<select name="preset"><option value="600x180">600 × 180 — Standart sponsor</option><option value="800x240">800 × 240 — Geniş sponsor</option><option value="1200x360">1200 × 360 — Böyük yayım</option><option value="0x0">Xüsusi ölçü</option></select></label><div class="form-grid"><label>En (px)<input name="width" type="number" min="200" max="3840" required></label><label>Hündürlük (px)<input name="height" type="number" min="80" max="3840" required></label></div><h3>Emblem və yazı</h3>${range("Şəklin ölçüsü", "imageSize", 116, 24, 320, 1, "px")}${range("DIGIONE yazısının ölçüsü", "textSize", 64, 16, 160, 1, "px")}<h3>Animasiya</h3>${range("Animasiya sürəti", "speed", 1, 0.5, 3, 0.05, "×")}${range("Şəklin göstərilmə müddəti", "imageDuration", 2, 0.5, 30, 0.1, "san.")}${range("Yazının göstərilmə müddəti", "textDuration", 3, 0.5, 30, 0.1, "san.")}<h3>İşıq və şəffaflıq</h3>${range("İşıq effektlərinin intensivliyi", "lightIntensity", 0.55, 0, 1, 0.05, "%")}${range("Arxa fon görünürlüğü", "opacity", 0, 0, 1, 0.05, "%")}<p class="ds-edition-note">0% — tam şəffaf OBS fonu. Səs effekti yoxdur.</p><button type="button" data-sponsor-reset>${icon("settings")} Standart tənzimləmələrə qaytar</button><div class="form-message" data-message role="status" aria-live="polite"></div></form><section class="panel studio-preview"><div class="preview-tools"><span>${icon("signal")} CANLI ÖNİZLƏMƏ</span><span class="ds-sponsor-tag">ANIMATED SPONSOR</span></div><div class="preview-host studio-stage ds-preview-stage" data-sponsor-preview></div><div class="ds-preview-toolbar"><button type="button" data-sponsor-background>${icon("theme")} Önizləmə fonunu dəyiş</button><button type="button" data-sponsor-replay>${icon("play")} Yenidən göstər</button><span class="muted" data-sponsor-dimensions></span></div><div class="studio-notes"><div><strong>Birbaşa OBS-ə</strong><p>Browser Source-a aşağıdakı unikal bağlantını əlavə et.</p></div><div><strong>Kəsintisiz dövr</strong><p>İki emblem sinxron 3D keçidlərlə növbələşir.</p></div></div><div class="ds-obs-link"><label>Widget bağlantısı<input readonly data-sponsor-link aria-label="OBS bağlantısı" placeholder="Bağlantını yaratmaq üçün yadda saxla"></label><button class="primary" type="button" data-sponsor-copy>${icon("copy")} Widget bağlantısını kopyala</button></div></section></div>`;
  const form = main.querySelector("#sponsor-form"),
    host = main.querySelector("[data-sponsor-preview]");
  const controls = form.elements,
    link = main.querySelector("[data-sponsor-link]");
  let renderer;
  function fill(c) {
    for (const key of ["width", "height", "theme", "speed", "opacity"])
      controls[key].value = c[key];
    for (const [key, value] of Object.entries(c.sponsor))
      controls[key].value = value;
    controls.preset.value = [...controls.preset.options].some(
      (o) => o.value === `${c.width}x${c.height}`,
    )
      ? `${c.width}x${c.height}`
      : "0x0";
  }
  function read() {
    return sponsorConfig({
      ...initial,
      width: +controls.width.value,
      height: +controls.height.value,
      theme: controls.theme.value,
      speed: +controls.speed.value,
      opacity: +controls.opacity.value,
      sponsor: Object.fromEntries(
        [
          "imageSize",
          "textSize",
          "imageDuration",
          "textDuration",
          "lightIntensity",
        ].map((key) => [key, +controls[key].value]),
      ),
    });
  }
  function update() {
    if (!controls.width.validity.valid || !controls.height.validity.valid)
      return;
    const config = read();
    form.querySelectorAll("[data-output]").forEach((output) => {
      const key = output.dataset.output,
        v = config.sponsor[key] ?? config[key];
      output.textContent = `${output.dataset.unit === "%" ? Math.round(v * 100) : Number(v.toFixed(2))} ${output.dataset.unit}`;
    });
    main.querySelector("[data-sponsor-dimensions]").textContent =
      `${config.width} × ${config.height} px`;
    if (renderer) renderer.update(config);
    else renderer = mountSponsor(host, config);
  }
  function showLink() {
    link.value = saved?.token ? widgetLink(saved.token) : "";
  }
  function message(text, error = false) {
    const node = form.querySelector("[data-message]");
    node.textContent = text;
    node.classList.toggle("error", error);
  }
  async function save() {
    if (pending) return pending;
    if (!form.reportValidity()) return null;
    const buttons = [
      ...main.querySelectorAll('[form="sponsor-form"], [data-sponsor-copy]'),
    ];
    buttons.forEach((b) => (b.disabled = true));
    pending = (async () => {
      try {
        const payload = {
          name: controls.name.value.trim(),
          config: read(),
          ...(!saved ? { type: "sponsor" } : {}),
        };
        const result = await api(saved ? `widgets/${saved.id}` : "widgets", {
          method: saved ? "PATCH" : "POST",
          body: payload,
        });
        saved = result.widget || { ...saved, ...payload };
        if (!alive) return saved;
        showLink();
        main.querySelector("[data-save-label]").textContent =
          "Dəyişiklikləri saxla";
        history.replaceState({}, "", url(`/widgets/${saved.id}/edit`));
        message("Widget yadda saxlanıldı. OBS bağlantısı hazırdır.");
        await onSaved?.();
        return saved;
      } catch (error) {
        if (alive) message(error.message, true);
        return null;
      } finally {
        pending = null;
        if (alive) buttons.forEach((b) => (b.disabled = false));
      }
    })();
    return pending;
  }
  fill(initial);
  host.classList.toggle("ds-checker-light", initial.theme === "light");
  showLink();
  update();
  form.oninput = (event) => {
    if (event.target.name === "theme")
      host.classList.toggle(
        "ds-checker-light",
        controls.theme.value === "light",
      );
    if (event.target.name !== "name") update();
  };
  controls.preset.onchange = () => {
    const [w, h] = controls.preset.value.split("x").map(Number);
    if (w) {
      controls.width.value = w;
      controls.height.value = h;
    }
    update();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    save();
  };
  main.querySelector("[data-sponsor-reset]").onclick = () => {
    fill(sponsorConfig());
    host.classList.remove("ds-checker-light");
    update();
    message("Standart tənzimləmələr bərpa edildi.");
  };
  main.querySelector("[data-sponsor-background]").onclick = () =>
    host.classList.toggle("ds-checker-light");
  main.querySelector("[data-sponsor-replay]").onclick = () => {
    renderer?.();
    renderer = null;
    update();
  };
  main.querySelector("[data-sponsor-copy]").onclick = async () => {
    const result = await save();
    if (result && alive) await copy(widgetLink(result.token));
  };
  return () => {
    alive = false;
    renderer?.();
  };
}
