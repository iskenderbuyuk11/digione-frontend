import { api, esc, icon, labels, uploadImage } from "./api.js?v=30c70c0169cd";
import { productPickerMarkup, wireProductPicker } from "./product-picker.js?v=225db02dca1f";
let toastTimer;
export function toast(message, error = false) {
  const node = document.querySelector("[data-toast]");
  node.textContent = message;
  node.classList.toggle("is-error", error);
  node.hidden = false;
  const dialog = document.querySelector("[data-dialog][open]");
  let notice = dialog?.querySelector(".a-dialog-message");
  if (dialog && !notice) {
    notice = document.createElement("div");
    notice.setAttribute("role", "status");
    dialog.querySelector("[data-dialog-footer]").before(notice);
  }
  if (notice) {
    notice.className = "a-dialog-message" + (error ? " is-error" : "");
    notice.textContent = message;
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.hidden = true;
    notice?.remove();
  }, 5500);
}
export const button = (text, command, style = "") =>
  `<button class="a-button ${style}" type="button" data-command="${esc(command)}">${esc(text)}</button>`;
export const empty = (
  title = "Hələlik məlumat yoxdur",
  text = "Yeni qeydlər əlavə edildikdə burada görünəcək.",
) =>
  `<div class="a-empty">${icon("layers-2")}<strong>${esc(title)}</strong>${esc(text)}</div>`;
export const asset = (value) => {
  if (!value) return "/assets/icons/favicon.svg?v=gold-1";
  if (/^[a-z0-9-]+$/.test(value))
    return `/assets/images/hero/${value}-960.webp`;
  const url = value.startsWith("assets/") ? "/" + value : value;
  return window.DigioneRuntime?.asset(url) || url;
};
export const productImage = (value) =>
  /^[a-z0-9-]+$/.test(value || "")
    ? `/assets/images/products/${value}-400.webp`
    : asset(value);
export function modal(title, body, actions = []) {
  const dialog = document.querySelector("[data-dialog]");
  dialog.querySelector(".a-dialog-message")?.remove();
  dialog.querySelector("h2").textContent = title;
  dialog.querySelector("[data-dialog-body]").innerHTML = body;
  dialog.querySelector("[data-dialog-footer]").innerHTML = actions
    .map(
      (a, i) =>
        `<button type="button" class="a-button ${esc(a.style || "")}" data-modal-action="${i}">${esc(a.label)}</button>`,
    )
    .join("");
  const promise = new Promise((resolve) => {
    dialog.onclose = () => resolve(null);
    dialog.querySelectorAll("[data-modal-action]").forEach(
      (b, i) =>
        (b.onclick = async () => {
          b.disabled = true;
          try {
            const result = await actions[i].run?.(dialog);
            if (result !== false) {
              dialog.close();
              resolve(result ?? true);
            }
          } catch (e) {
            toast(e.message, true);
          } finally {
            b.disabled = false;
          }
        }),
    );
  });
  if (!dialog.open) dialog.showModal();
  return promise;
}
export async function confirm(title, message, run) {
  return modal(title, `<p>${esc(message)}</p>`, [
    { label: "Ləğv et" },
    { label: "Təsdiqlə", style: "a-button--danger", run },
  ]);
}
export function initializeDialog() {
  const dialog = document.querySelector("[data-dialog]");
  dialog.querySelector("[data-dialog-close]").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
}
const rowFields = {
  links: [
    ["label", "Ad"],
    ["href", "Keçid"],
  ],
  variants: [
    ["name", "Variant adı"],
    ["sku", "SKU"],
    ["price", "Qiymət", "number"],
    ["stock", "Ehtiyat", "number"],
  ],
  payments: [
    ["name", "Ödəniş üsulu"],
    ["logo", "Loqo yolu"],
    ["supported", "Dəstəklənir", "checkbox"],
    ["active", "Aktiv", "checkbox"],
  ],
  columns: [["title", "Sütun başlığı"]],
};
function repeater(kind, values = []) {
  return `<div class="a-repeater" data-repeater="${kind}">${values.map((value) => repeatRow(kind, value)).join("")}<button class="a-button" type="button" data-repeat-add="${kind}">${icon("plus")}Əlavə et</button></div>`;
}
function repeatRow(kind, value = {}) {
  return `<div class="a-repeat-row" data-repeat-row data-base="${esc(JSON.stringify(value))}">${rowFields[kind].map(([key, label, type = "text"]) => (type === "checkbox" ? `<label><input type="checkbox" data-repeat-key="${key}" ${value[key] ? "checked" : ""}>${label}</label>` : `<input type="${type}" data-repeat-key="${key}" value="${esc(value[key] ?? "")}" placeholder="${esc(label)}" aria-label="${esc(label)}" ${type === "number" ? 'step="0.01" min="0"' : ""}>`)).join("")}<button type="button" class="a-icon-button" data-repeat-remove aria-label="Sətri sil">${icon("x")}</button>${kind === "columns" ? repeater("links", value.links || []) : ""}</div>`;
}
export function categoryLabel(category, categories) {
  const names = [category.name],
    seen = new Set([category.id]);
  let parent = categories.find((item) => item.id === category.parentId);
  while (parent && !seen.has(parent.id)) {
    seen.add(parent.id);
    names.unshift(parent.name);
    parent = categories.find((item) => item.id === parent.parentId);
  }
  return names.join(" / ");
}
const fieldHints = {
  name: "Saytda və idarəetmə panelində görünən əsas ad.",
  description: "Məzmunu qısa və aydın şəkildə təqdim edin.",
  logo: "Şəffaf fonlu loqo tövsiyə olunur. Nisbətlər qorunur.",
  favicon: "Brauzer tabında görünəcək kiçik nişan.",
  brandColor: "Düymələr və əsas vurğular üçün brend rəngi.",
  brandBackground: "Müştəri saytının qaranlıq rejim fonu.",
  seoTitle: "Axtarış sistemlərində görünən səhifə başlığı.",
  seoDescription: "Axtarış nəticəsində səhifəni təsvir edən mətn.",
  seoImage: "Link paylaşılarkən göstərilən önizləmə şəkli.",
  searchConsoleVerification:
    "Google tərəfindən verilən təsdiq kodunu daxil edin.",
  registrationActive: "Yeni müştərilərin qeydiyyatını aktiv edin.",
  emailEnabled: "Sifariş və hesab e-poçtlarının göndərilməsi.",
  notificationsEnabled:
    "İdarəetmə panelində daxili bildirişlərin göstərilməsi.",
  manualPayments: "Bank köçürməsi ilə ödəniş seçiminin görünməsi.",
  demoCheckoutActive: "Demo sifariş axınını aktiv edir. Real ödəniş aparmır.",
  paymentInstructions: "Bank köçürməsi üçün müştəriyə göstərilən təlimatlar.",
  currency: "Mağazada istifadə edilən əsas valyuta.",
  heroInterval: "Bannerin avtomatik dəyişmə müddəti, millisaniyə ilə.",
  marqueeSpeed: "Reklam mətninin hərəkət sürəti, piksel/saniyə ilə.",
  marqueeTextColor: "Reklam zolağındakı mətnin rəngi.",
  marqueeBackground: "Reklam zolağının əsas fon rəngi.",
  marqueeGradient: "Reklam zolağı gradientinin ikinci rəngi.",
  marqueeFontSize: "Zolaqdakı mətnin ölçüsü, piksel ilə.",
  marqueeItalic: "Reklam mətnini maili şriftlə göstərin.",
  marqueeBold: "Reklam mətnini qalın şriftlə vurğulayın.",
  marqueeDirection: "Reklam mətninin hərəkət istiqaməti.",
  marqueeActive: "Müştəri saytında reklam zolağının görünməsi.",
  streamersActive: "Ana səhifədə “Bütün məhsullar” bölməsinin üstündə canlı yayımları göstərir.",
};
const fieldIcon = (field) =>
  field.type === "boolean"
    ? "circle-check"
    : /seo|verification/i.test(field.key)
      ? "globe"
      : /logo|image|favicon/i.test(field.key)
        ? "camera"
        : /price|payment|currency/i.test(field.key)
          ? "wallet-cards"
          : /email/i.test(field.key)
            ? "mail"
            : /color|brand|marquee/i.test(field.key)
              ? "sparkles"
              : field.type === "password"
                ? "lock-keyhole"
                : field.type === "date"
                  ? "clock"
                  : "sliders-horizontal";
function imagePreview(field, list) {
  return list
    .map((url) => {
      const image = `<img src="${esc(asset(url))}" alt="${esc(field.label)} önizləməsi" loading="lazy">`;
      const tools = `<div class="a-image-tools"><button type="button" data-image-copy="${esc(url)}" aria-label="Şəkil ünvanını kopyala" title="Ünvanı kopyala">${icon("copy")}</button><button type="button" data-image-remove="${esc(url)}" aria-label="Şəkli sil" title="Şəkli sil">${icon("trash-2")}</button></div>`;
      if (/logo/i.test(field.key))
        return `<div class="a-logo-preview"><div class="a-logo-stage">${image}<small>Açıq fon</small></div><div class="a-logo-stage">${image}<small>Tünd fon</small></div>${tools}</div>`;
      if (/favicon/i.test(field.key))
        return `<div><div class="a-favicon-preview">${image}DIGIONE<span>×</span></div>${tools}</div>`;
      return `<div>${image}${tools}</div>`;
    })
    .join("");
}
export const usesProductPicker = (module) => ["discounts", "coupons"].includes(module.id);

export function fieldsMarkup(module, values, meta) {
  return module.fields
    .map((field) => {
      const value = values[field.key] ?? field.default ?? "";
      const name = esc(field.key);
      const wide = [
        "textarea",
        "rich",
        "images",
        "variants",
        "links",
        "columns",
        "payments",
        "products",
        "categoryList",
        "audio",
      ].includes(field.type);
      let control = "";
      if (field.type === "boolean")
        control = `<label class="a-switch">${icon(fieldIcon(field))}<span>${esc(field.label)}</span><input type="checkbox" data-value ${value ? "checked" : ""}></label>`;
      else if (["select", "categories"].includes(field.type)) {
        const options =
          field.type === "categories"
            ? meta.categories
                .filter((c) => !field.rootsOnly || !c.parentId)
                .map((c) => [c.id, categoryLabel(c, meta.categories)])
            : field.options.map((o) => [o, labels[o] || o]);
        control = `<select data-value ${field.required ? "required" : ""}><option value="">Seçin</option>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
      } else if (field.type === "products" && usesProductPicker(module)) {
        control = productPickerMarkup(value);
      } else if (["products", "categoryList"].includes(field.type)) {
        const options = field.type === "products" ? meta.products : meta.categories;
        control = `<div class="a-choice-list">${options.map((o) => `<label><input type="checkbox" value="${esc(o.id)}" data-choice ${(Array.isArray(value) ? value : []).includes(o.id) ? "checked" : ""}>${esc(o.name)}</label>`).join("")}</div>`;
      } else if (
        ["variants", "links", "columns", "payments"].includes(field.type)
      )
        control = repeater(field.type, Array.isArray(value) ? value : []);
      else if (field.type === "rich")
        control = `<div class="a-rich-toolbar"><button type="button" data-rich-command="bold"><b>Qalın</b></button><button type="button" data-rich-command="italic"><i>Maili</i></button><button type="button" data-rich-command="underline">Altıxətli</button><button type="button" data-rich-command="insertUnorderedList">Siyahı</button><button type="button" data-rich-command="formatBlock" data-rich-value="h2">Başlıq</button><button type="button" data-rich-command="removeFormat">Formatı təmizlə</button></div><div class="a-rich" contenteditable="true" role="textbox" aria-label="Məqalə mətni" aria-multiline="true" data-value>${value || ""}</div>`;
      else if (field.type === "textarea")
        control = `<textarea data-value rows="4" ${field.required ? "required" : ""}>${esc(value)}</textarea>`;
      else if (field.type === "audio")
        control = `<div class="a-audio-box"><div class="a-audio-row"><input data-value type="text" value="${esc(value)}" placeholder="MP3 faylı yükləyin və ya HTTPS MP3 ünvanı yazın" maxlength="2048"><button type="button" class="a-button" data-choose-audio>${icon("music-2")}MP3 seç</button><input hidden type="file" accept="audio/mpeg,.mp3" data-audio-file aria-label="${esc(field.label)}"></div><small class="a-audio-hint">MP3 · maksimum 20 MB. Dəyişiklikdən sonra yadda saxlayın.</small><audio controls preload="none" data-audio-preview ${value ? `src="${esc(asset(value))}"` : "hidden"} aria-label="Səsin önizləməsi"></audio></div>`;
      else if (["image", "images"].includes(field.type)) {
        const list =
          field.type === "image"
            ? value
              ? [value]
              : []
            : Array.isArray(value)
              ? value
              : [];
        control = `<div class="a-upload"><div class="a-dropzone" data-dropzone>${icon("upload")}<div class="a-upload-copy"><strong>Faylı buraya sürüşdürün</strong><small>PNG, JPG, WebP, AVIF · maksimum 8 MB</small></div><button type="button" class="a-button" data-choose-image>${list.length ? "Şəkli dəyişdir" : "Şəkil seç"}</button><input hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif" ${field.type === "images" ? "multiple" : ""} aria-label="${esc(field.label)}" data-image-file></div><progress class="a-upload-progress" max="100" value="0" data-upload-progress hidden></progress><p class="a-upload-status" role="status" data-upload-status hidden></p><div class="a-image-preview" data-image-preview>${imagePreview(field, list)}</div>${field.type === "image" ? `<details class="a-upload-link"><summary>Şəkil ünvanı ilə əlavə et</summary><input type="text" data-value value="${esc(value)}" placeholder="Şəkil yolu və ya HTTPS ünvanı" aria-label="${esc(field.label)} ünvanı"></details>` : `<input type="hidden" data-value value="${esc(JSON.stringify(list))}">`}</div>`;
      } else {
        let type = ["money", "integer"].includes(field.type)
          ? "number"
          : field.type === "date"
            ? "datetime-local"
            : field.type === "color"
              ? "color"
              : field.type === "password"
                ? "password"
                : field.type === "email"
                  ? "email"
                  : "text";
        let v = value;
        if (type === "datetime-local" && value) {
          const d = new Date(value);
          v = Number.isFinite(+d)
            ? new Date(+d - d.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)
            : "";
        }
        control = `<input data-value type="${type}" value="${esc(v)}" ${["money", "integer"].includes(field.type) ? `min="0" step="${field.type === "money" ? "0.01" : "1"}"` : ""} ${field.required ? "required" : ""} maxlength="2048">`;
      }
      const id = "a-field-" + (module.id || "dialog") + "-" + field.key;
      control = control.replace("data-value", `id="${esc(id)}" data-value`);
      return `<div class="a-field ${wide ? "a-field--wide" : ""}" data-field="${name}" data-type="${field.type}">${field.type === "boolean" ? "" : `<label for="${esc(id)}">${icon(fieldIcon(field))}${esc(field.label)}${field.required ? ' <small title="Məcburi sahə">*</small>' : ""}</label>`}${fieldHints[field.key] ? `<small class="a-field-hint">${esc(fieldHints[field.key])}</small>` : ""}${control}</div>`;
    })
    .join("");
}
function readRepeater(node) {
  return [...node.children]
    .filter((n) => n.matches("[data-repeat-row]"))
    .map((row) => {
      let value = JSON.parse(row.dataset.base || "{}");
      row
        .querySelectorAll(
          ":scope > [data-repeat-key],:scope > label > [data-repeat-key]",
        )
        .forEach(
          (input) =>
            (value[input.dataset.repeatKey] =
              input.type === "checkbox"
                ? input.checked
                : input.type === "number"
                  ? Number(input.value || 0)
                  : input.value.trim()),
        );
      const child = row.querySelector(":scope > [data-repeater]");
      if (child) value.links = readRepeater(child);
      return value;
    });
}
export function readFields(form, module) {
  if (form.querySelector("[data-pending=true]"))
    throw new Error("Faylın yüklənməsi tamamlanana qədər gözləyin.");
  const result = {};
  for (const field of module.fields) {
    const node = form.querySelector(`[data-field="${field.key}"]`);
    const input = node.querySelector("[data-value]");
    let value;
    if (field.type === "boolean") value = input.checked;
    else if (field.type === "products" && usesProductPicker(module))
      value = JSON.parse(input.value);
    else if (["products", "categoryList"].includes(field.type))
      value = [...node.querySelectorAll("[data-choice]:checked")].map(
        (n) => n.value,
      );
    else if (["variants", "links", "columns", "payments"].includes(field.type))
      value = readRepeater(node.querySelector("[data-repeater]"));
    else if (field.type === "rich") value = input.innerHTML;
    else if (field.type === "images") value = JSON.parse(input.value || "[]");
    else if (["money", "integer"].includes(field.type))
      value = Number(input.value || 0);
    else if (field.type === "date")
      value = input.value ? new Date(input.value).toISOString() : "";
    else value = input.value.trim();
    result[field.key] = value;
  }
  return result;
}
export function wireFields(form, module, onChange = () => {}) {
  const fieldMap = new Map(module.fields.map((f) => [f.key, f]));
  form.querySelectorAll("[data-product-picker]").forEach((node) =>
    wireProductPicker(node, onChange),
  );
  const audioPreview = (node) => {
    const player = node.querySelector("[data-audio-preview]"),
      url = node.querySelector("[data-value]").value.trim();
    player.pause();
    player.hidden = !url;
    if (url && /^(https:\/\/|\/(?:uploads\/audio|assets\/audio)\/)/i.test(url))
      player.src = asset(url);
    else player.removeAttribute("src");
    player.load();
  };
  form.querySelectorAll("[data-audio-file]").forEach((input) =>
    input.addEventListener("change", async () => {
      const file = input.files[0],
        node = input.closest("[data-field]"),
        button = node.querySelector("[data-choose-audio]");
      if (!file) return;
      if (file.size > 20 * 1024 * 1024 || !/\.mp3$/i.test(file.name)) {
        toast("MP3 faylı seçin. Maksimum ölçü: 20 MB.", true);
        input.value = "";
        return;
      }
      node.dataset.pending = "true";
      button.disabled = true;
      try {
        const body = new FormData();
        body.set("audio", file);
        node.querySelector("[data-value]").value = (
          await api("admin/audio", { method: "POST", body })
        ).url;
        audioPreview(node);
        onChange();
        toast("Səs faylı yükləndi. Dəyişiklikləri yadda saxlayın.");
      } catch (error) {
        toast(error.message, true);
      } finally {
        delete node.dataset.pending;
        button.disabled = false;
        input.value = "";
      }
    }),
  );
  const preview = (node) => {
    const field = fieldMap.get(node.dataset.field);
    const input = node.querySelector("[data-value]");
    const list =
      field.type === "images"
        ? JSON.parse(input.value || "[]")
        : input.value
          ? [input.value]
          : [];
    node.querySelector("[data-image-preview]").innerHTML = imagePreview(
      field,
      list,
    );
    node.querySelector("[data-choose-image]").textContent = list.length
      ? "Şəkli dəyişdir"
      : "Şəkil seç";
    onChange();
  };
  const upload = async (node, files) => {
    const field = fieldMap.get(node.dataset.field);
    if (!files.length) return;
    if (node.dataset.pending === "true") return;
    if (
      files.some(
        (f) =>
          f.size > 8 * 1024 * 1024 ||
          !["image/png", "image/jpeg", "image/webp", "image/avif"].includes(
            f.type,
          ),
      )
    ) {
      toast("PNG, JPG, WebP və ya AVIF seçin. Maksimum ölçü: 8 MB.", true);
      return;
    }
    if (field.type === "image") files = files.slice(0, 1);
    node.dataset.pending = "true";
    onChange();
    const progress = node.querySelector("[data-upload-progress]"),
      status = node.querySelector("[data-upload-status]"),
      button = node.querySelector("[data-choose-image]");
    progress.hidden = false;
    progress.value = 0;
    status.hidden = false;
    status.textContent = "Yüklənir…";
    button.disabled = true;
    try {
      const urls = [];
      for (const [index, file] of files.entries()) {
        urls.push(
          (
            await uploadImage(file, (percent) => {
              progress.value = (index * 100 + percent) / files.length;
              status.textContent =
                percent === 100
                  ? "Şəkil emal olunur…"
                  : `Yüklənir · ${Math.round(progress.value)}%`;
            })
          ).url,
        );
      }
      const input = node.querySelector("[data-value]");
      input.value =
        field.type === "image"
          ? urls[0]
          : JSON.stringify([...JSON.parse(input.value || "[]"), ...urls]);
      preview(node);
      progress.value = 100;
      status.textContent = "Şəkil yükləndi · Dəyişikliyi yadda saxlayın.";
      toast("Şəkil yükləndi. Qeydi yadda saxlayın.");
    } catch (e) {
      status.textContent = e.message;
      toast(e.message, true);
    } finally {
      delete node.dataset.pending;
      button.disabled = false;
      node.querySelector("[data-image-file]").value = "";
      onChange();
    }
  };
  form.querySelectorAll("[data-dropzone]").forEach((zone) => {
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("is-over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("is-over"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("is-over");
      upload(zone.closest("[data-field]"), [...e.dataTransfer.files]);
    });
    zone
      .querySelector("input[type=file]")
      .addEventListener("change", (e) =>
        upload(zone.closest("[data-field]"), [...e.target.files]),
      );
  });
  form.addEventListener("mousedown", (e) => {
    if (e.target.closest("[data-rich-command]")) e.preventDefault();
  });
  form.addEventListener("click", (e) => {
    const copy = e.target.closest("[data-image-copy]");
    if (copy) {
      navigator.clipboard
        .writeText(copy.dataset.imageCopy)
        .then(() => toast("Şəkil ünvanı kopyalandı."))
        .catch(() => toast("Ünvanı kopyalamaq mümkün olmadı.", true));
      return;
    }
    const chooseAudio = e.target.closest("[data-choose-audio]");
    if (chooseAudio) {
      chooseAudio
        .closest("[data-field]")
        .querySelector("[data-audio-file]")
        .click();
      return;
    }
    const choose = e.target.closest("[data-choose-image]");
    if (choose) {
      choose
        .closest("[data-dropzone]")
        .querySelector("[data-image-file]")
        .click();
      return;
    }
    const add = e.target.closest("[data-repeat-add]");
    if (add) {
      add.insertAdjacentHTML("beforebegin", repeatRow(add.dataset.repeatAdd));
      onChange();
      return;
    }
    const remove = e.target.closest("[data-repeat-remove]");
    if (remove) {
      remove.closest("[data-repeat-row]").remove();
      onChange();
      return;
    }
    const image = e.target.closest("[data-image-remove]");
    if (image) {
      const node = image.closest("[data-field]"),
        input = node.querySelector("[data-value]");
      input.value =
        node.dataset.type === "images"
          ? JSON.stringify(
              JSON.parse(input.value).filter(
                (v) => v !== image.dataset.imageRemove,
              ),
            )
          : "";
      preview(node);
      return;
    }
    const rich = e.target.closest("[data-rich-command]");
    if (rich) {
      const editor = rich
        .closest("[data-field]")
        .querySelector("[contenteditable]");
      editor.focus();
      document.execCommand(
        rich.dataset.richCommand,
        false,
        rich.dataset.richValue || null,
      );
    }
  });
  form.addEventListener("input", onChange);
  form.addEventListener("change", (e) => {
    if (
      e.target.matches("[data-value]") &&
      e.target.closest("[data-field]")?.dataset.type === "audio"
    )
      audioPreview(e.target.closest("[data-field]"));
    if (
      e.target.matches("[data-value]") &&
      e.target.closest("[data-field]")?.dataset.type === "image"
    )
      preview(e.target.closest("[data-field]"));
    onChange();
  });
}
