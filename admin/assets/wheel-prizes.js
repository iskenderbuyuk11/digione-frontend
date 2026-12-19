import { api, esc, icon, money } from "./api.js?v=10a78a3e7a99";
import { asset, confirm, empty, modal, toast } from "./ui.js?v=c7d6574ec37d";

const kinds = {
  bonus: ["Bonus", "wallet-cards"],
  coupon: ["Endirim kuponu", "badge-percent"],
  uc: ["PUBG UC", "gamepad-2"],
  empty: ["Mükafatsız sektor", "circle-dot"],
  inactive: ["Vitrin", "gift"],
};
const art = {
  coins: "Qəpiklər",
  ticket: "Kupon",
  uc: "UC",
  orbit: "Orbit",
  spin: "Çarx",
  phone: "Telefon",
  watch: "Saat",
};
const number = new Intl.NumberFormat("az-AZ", { maximumFractionDigits: 2 });
export const isActivePrize = (prize) => prize.active && prize.weight > 0;
const hasAmount = (kind) => ["bonus", "coupon", "uc"].includes(kind);

function prizeError(p) {
  if (!isActivePrize(p)) return "";
  if (p.quantity === 0) return "Aktiv sektor üçün ehtiyat sıfır ola bilməz.";
  if (p.kind === "inactive") return "Vitrin sektorunu deaktiv edin.";
  if (hasAmount(p.kind) && !(p.amount > 0))
    return "Mükafatın məbləği sıfırdan böyük olmalıdır.";
  if (p.kind === "bonus" && p.amount > 1000)
    return "Bonus məbləği 1 000 ₼-dən çox ola bilməz.";
  if (p.kind === "coupon" && p.amount > 100)
    return "Endirim 100%-dən çox ola bilməz.";
  if (p.kind === "uc" && !Number.isInteger(p.amount))
    return "UC miqdarı tam ədəd olmalıdır.";
  return "";
}

export function prizeProbability(prizes) {
  const active = prizes.filter(isActivePrize);
  const total = active.reduce((sum, p) => sum + Math.round(p.weight * 100), 0);
  let warning = "";
  if (prizes.length < 2 || prizes.length > 24)
    warning = "Çarxda 2–24 mükafat olmalıdır.";
  else {
    const invalid = active.find(prizeError);
    if (invalid) warning = `${invalid.name}: ${prizeError(invalid)}`;
    else if (total !== 10000)
      warning =
        total < 10000
          ? `${number.format((10000 - total) / 100)} faiz bəndi çatışmır.`
          : `Cəm 100%-i ${number.format((total - 10000) / 100)} faiz bəndi keçir.`;
  }
  return {
    label: `${number.format(total / 100)}%`,
    warning,
    active: active.length,
  };
}

const prizeValue = (p) => {
  if (hasAmount(p.kind) && p.amount != null) {
    const unit = { bonus: " ₼", coupon: "%", uc: " UC" }[p.kind];
    return number.format(p.amount) + unit;
  }
  return p.valueCents != null ? money(p.valueCents) : "—";
};
const tooltip = (name, info) =>
  `<details class="aw-prize-tip"><summary aria-label="${name} barədə məlumat" title="${name} barədə məlumat">${icon("info")}<span>İzah</span></summary><p>${info}</p></details>`;
const options = (values, current) =>
  Object.entries(values)
    .map(
      ([value, label]) =>
        `<option value="${value}" ${current === value ? "selected" : ""}>${esc(label)}</option>`,
    )
    .join("");

async function editPrize(prize, onApply) {
  const p = prize || {
    key: crypto.randomUUID().slice(0, 8),
    name: "",
    short: "",
    kind: "empty",
    weight: 0,
    active: false,
    color: "#181818",
    art: "orbit",
    quantity: null,
  };
  const field = (key, title, type, constraints = "") =>
    `<label class="a-field">${title}<input name="${key}" type="${type}" value="${esc(p[key] ?? "")}" ${constraints}></label>`;
  const task = modal(
    prize ? "Mükafatı redaktə et" : "Yeni mükafat",
    `<form class="aw-prize-form" data-aw-prize-editor>
      <fieldset><legend>Mükafat məlumatı</legend><div class="a-form-grid">
        ${field("name", "Mükafatın adı", "text", 'maxlength="100" required')}
        ${field("short", "Çarxda görünən qısa ad", "text", 'maxlength="24" required')}
        <label class="a-field">Mükafat növü<select name="kind">${options(Object.fromEntries(Object.entries(kinds).map(([id, [label]]) => [id, label])), p.kind)}</select></label>
        ${field("amount", "<span data-aw-amount-label>Məbləğ</span>", "number", 'min="0" max="100000" step="0.01"')}
        ${field("valueCents", "Hesabat dəyəri (qəpik, ixtiyari)", "number", 'min="0" max="100000000" step="1"')}
      </div>${tooltip("Hesabat dəyəri", "Maliyyə hesabatında istifadə olunan sabit dəyərdir. 100 qəpik = 1 ₼.")}</fieldset>
      <fieldset><legend>Ehtimal və mövcud say</legend><div class="a-form-grid">
        ${field("weight", "Qazanılma ehtimalı (%)", "number", 'min="0" max="100" step="0.01" required')}
        ${field("quantity", "Mövcud say", "number", 'min="0" max="1000000" step="1" placeholder="Limitsiz"')}
      </div><label class="aw-check"><input name="active" type="checkbox" ${p.active ? "checked" : ""}>Sektor fırlatmada iştirak etsin</label>
      <p class="aw-prize-hint">Aktiv sektorların ehtimalları birlikdə 100% olmalıdır. Boş say sahəsi limitsiz ehtiyat deməkdir.</p>
      ${tooltip("Ehtimal", "0% ehtimallı və deaktiv sektorlar fırlatmada iştirak etmir. Vitrin növü təqdimat üçündür və qazanılmır.")}
      <p data-aw-prize-form-warning class="aw-invalid" role="status" hidden></p></fieldset>
      <fieldset><legend>Çarxda görünüş</legend><div class="a-form-grid">
        ${field("color", "Sektorun rəngi", "color")}
        <label class="a-field">İkon<select name="art">${options(art, p.art)}</select></label>
        <label class="a-field">Mükafat şəkli<input type="file" data-aw-prize-image accept="image/png,image/jpeg,image/webp,image/avif"></label>
        <div class="aw-prize-image" data-aw-prize-image-preview></div>
      </div></fieldset>
    </form>`,
    [
      { label: "Ləğv et" },
      {
        label: "Qaralamaya tətbiq et",
        style: "a-button--primary",
        run: (dialog) => {
          const form = dialog.querySelector("[data-aw-prize-editor]");
          if (!form.reportValidity()) return false;
          if (uploading) {
            toast("Şəklin yüklənməsini gözləyin.", true);
            return false;
          }
          const result = read();
          if (!result.name || !result.short) {
            toast("Mükafatın adını və qısa adını yazın.", true);
            return false;
          }
          const warning = prizeError(result);
          if (warning) {
            toast(warning, true);
            return false;
          }
          onApply(result);
          toast(
            "Mükafat qaralamada saxlanıldı. Çarxın dəyişikliklərini yadda saxlayın.",
          );
        },
      },
    ],
  );
  const form = document.querySelector("[data-aw-prize-editor]");
  const file = form.querySelector("[data-aw-prize-image]");
  const imagePreview = form.querySelector("[data-aw-prize-image-preview]");
  const warning = form.querySelector("[data-aw-prize-form-warning]");
  let image = p.image || "",
    uploading = false;
  function read() {
    const controls = form.elements;
    const optionalNumber = (key, fallback) =>
      controls[key].value === "" ? fallback : Number(controls[key].value);
    return {
      ...p,
      name: controls.name.value.trim(),
      short: controls.short.value.trim(),
      kind: controls.kind.value,
      amount: optionalNumber("amount", undefined),
      weight: Number(controls.weight.value),
      active: controls.active.checked && Number(controls.weight.value) > 0,
      quantity: optionalNumber("quantity", null),
      valueCents: optionalNumber("valueCents", undefined),
      art: controls.art.value,
      color: controls.color.value,
      image,
    };
  }
  function updateFields() {
    const item = read();
    const amounts = {
      bonus: ["Bonus məbləği (₼)", 1000, ".01"],
      coupon: ["Endirim (%)", 100, ".01"],
      uc: ["UC miqdarı", 100000, "1"],
    };
    const [name, max, step] = amounts[item.kind] || ["Məbləğ", 100000, ".01"];
    form.querySelector("[data-aw-amount-label]").textContent = name;
    const amount = form.elements.amount;
    amount.closest("label").hidden = !hasAmount(item.kind);
    amount.max = isActivePrize(item) ? String(max) : "100000";
    amount.step = isActivePrize(item) ? step : ".01";
    amount.disabled = !hasAmount(item.kind);
    amount.required = isActivePrize(item) && hasAmount(item.kind);
    warning.textContent =
      prizeError(item) ||
      (form.elements.active.checked && !item.active
        ? "0% ehtimalla sektor fırlatmada iştirak etməyəcək."
        : "");
    warning.hidden = !warning.textContent;
  }
  function renderImage() {
    imagePreview.innerHTML = image
      ? `<img src="${esc(asset(image))}" width="48" height="48" alt=""><button type="button" class="a-button" data-aw-remove-image>Şəkli sil</button>`
      : "";
  }
  form.oninput = updateFields;
  form.onsubmit = (event) => event.preventDefault();
  imagePreview.onclick = (event) => {
    if (!event.target.closest("[data-aw-remove-image]") || uploading) return;
    image = "";
    renderImage();
  };
  file.onchange = async () => {
    if (!file.files[0]) return;
    const body = new FormData();
    body.append("image", file.files[0]);
    uploading = file.disabled = true;
    try {
      const result = await api("admin/uploads", { method: "POST", body });
      if (!form.isConnected) return;
      image = result.url;
      renderImage();
      toast("Şəkil yükləndi.");
    } catch (error) {
      toast(error.message, true);
    } finally {
      uploading = file.disabled = false;
      file.value = "";
    }
  };
  updateFields();
  renderImage();
  await task;
}

export function wheelPrizeList(container, add, model) {
  const { canEdit, busy, prizes, change } = model;
  const tool = (act, text, symbol, disabled = false) =>
    `<button type="button" class="a-icon-button" data-aw-prize-action="${act}" aria-label="${text}" title="${text}" ${disabled ? "disabled" : ""}>${icon(symbol)}</button>`;
  function render() {
    const list = prizes(),
      summary = prizeProbability(list);
    container.innerHTML = `<div class="aw-prize-summary ${summary.warning ? "is-warning" : ""}" role="status">
      <span class="aw-prize-summary-icon">${icon(summary.warning ? "info" : "circle-check")}</span>
      <div><strong>Aktiv ehtimalların cəmi · ${summary.label}</strong><p>${summary.warning ? esc(summary.warning) : `${summary.active} aktiv sektor · Cəm 100% olmalıdır.`}</p></div>
    </div>${
      !list.length
        ? empty("Mükafat əlavə edilməyib", "Çarx üçün ilk mükafatı yaradın.")
        : `<div class="aw-prize-cards">${list
            .map((p, i) => {
              const [kind, symbol] = kinds[p.kind];
              return `<article class="aw-prize-card" data-aw-prize="${i}">
          <header><span class="aw-prize-symbol" data-aw-kind="${p.kind}">${p.image ? `<img src="${esc(asset(p.image))}" alt="">` : icon(symbol)}</span><div><h4>${esc(p.name)}</h4><span class="aw-prize-kind">${kind}</span></div><span class="aw-prize-status" data-active="${isActivePrize(p)}">${isActivePrize(p) ? "Aktiv" : "Deaktiv"}</span></header>
          <dl><div><dt>Dəyər</dt><dd>${esc(prizeValue(p))}</dd></div><div><dt>Ehtimal</dt><dd>${number.format(isActivePrize(p) ? p.weight : 0)}%</dd></div><div><dt>Mövcud say</dt><dd>${p.quantity ?? "Limitsiz"}</dd></div></dl>
          ${
            canEdit
              ? `<footer>
            <button class="a-button" type="button" data-aw-prize-action="edit">${icon("sliders-horizontal")}Redaktə et</button>
            <div>${tool("up", "Sektoru irəli çək", "arrow-up", !i)}${tool("down", "Sektoru geri çək", "arrow-down", i === list.length - 1)}${tool("delete", "Mükafatı sil", "trash-2", list.length <= 2)}</div>
          </footer>`
              : ""
          }
        </article>`;
            })
            .join("")}</div>`
    }`;
    add.hidden = !canEdit;
    add.disabled = list.length >= 24;
  }
  add.onclick = () => {
    if (!canEdit || busy() || prizes().length >= 24) return;
    void editPrize(null, (result) =>
      change([...prizes(), result], prizes().length),
    );
  };
  container.onclick = (event) => {
    const button = event.target.closest("[data-aw-prize-action]");
    if (!canEdit || busy() || !button || button.disabled) return;
    const list = [...prizes()];
    const i = Number(button.closest("[data-aw-prize]").dataset.awPrize);
    const act = button.dataset.awPrizeAction;
    if (act === "edit") {
      void editPrize(list[i], (result) => {
        list[i] = result;
        change(list, i);
      });
    } else if (act === "delete") {
      void confirm(
        "Mükafatı sil",
        "Mükafat qaralamadan çıxarılacaq. İştirak tarixçəsi saxlanılacaq.",
        () => {
          list.splice(i, 1);
          change(list, Math.min(i, list.length - 1));
        },
      );
    } else {
      const next = i + (act === "up" ? -1 : 1);
      [list[i], list[next]] = [list[next], list[i]];
      change(list, next, act);
    }
  };
  return render;
}
