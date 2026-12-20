import { api, esc, icon } from "./api.js?v=30c70c0169cd";
import {
  fieldsMarkup,
  wireFields,
  readFields,
  toast,
  modal,
} from "./ui.js?v=bfeb11417de5";
import {
  settingSections,
  checkPageGuards,
} from "./workspace.js?v=a1fc5a866921";
let dirty = false;
export async function canLeave() {
  if (!(await checkPageGuards())) return false;
  if (document.querySelector("[data-pending=true]")) {
    toast("Faylın yüklənməsi tamamlanana qədər gözləyin.", true);
    return false;
  }
  if (!dirty) return true;
  const answer = await modal(
    "Dəyişikliklər saxlanılmayıb",
    `<p>Bu səhifədən çıxsanız, yadda saxlanılmamış dəyişikliklər itəcək.</p>`,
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
  dirty = false;
  return true;
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});

export async function settingsPage(
  root,
  heading,
  module,
  { meta, user, write, onSaved, integrations, current = () => true },
) {
  const row = await api("admin/settings/main");
  if (!current()) return;
  const sections = settingSections.filter(
    (s) => s[0] !== "integrations" || user.role_id === "super_admin",
  );
  const keys = new Set(sections.flatMap((s) => s[4]));
  const extra = module.fields.filter((f) => !keys.has(f.key));
  const options = extra.length
    ? [
        ...sections,
        [
          "other",
          "Digər parametrlər",
          "sliders-horizontal",
          "Əlavə sistem parametrləri",
          extra.map((f) => f.key),
        ],
      ]
    : sections;
  root.innerHTML =
    heading +
    `<div class="a-settings-layout"><aside class="a-settings-nav" aria-label="Tənzimləmə kateqoriyaları">${options.map(([id, title, ico]) => `<button type="button" data-settings-tab="${id}">${icon(ico)}<span>${title}</span>${icon("chevron-right")}</button>`).join("")}</aside><div class="a-settings-content"><label class="a-settings-picker"><span>Bölmə seç</span><span class="a-settings-picker-control">${icon("settings")}<select data-settings-picker>${options.map(([id, title]) => `<option value="${id}">${title}</option>`).join("")}</select></span></label><form data-settings-form novalidate>${options.map(([id, title, ico, description, fields]) => `<section class="a-settings-section a-panel" data-settings-section="${id}" hidden><div class="a-settings-heading"><span>${icon(ico)}</span><div><h2>${title}</h2><p>${description}</p></div></div><div class="a-fields">${fieldsMarkup({ ...module, fields: module.fields.filter((f) => fields.includes(f.key)) }, row.data, meta)}</div>${["email", "integrations"].includes(id) && user.role_id === "super_admin" ? `<div class="a-settings-callout">${icon(id === "email" ? "mail" : "lock-keyhole")}<div><strong>${id === "email" ? "SMTP bağlantısı" : "Server inteqrasiyaları"}</strong><p>${id === "email" ? (meta.integrations.smtp ? "SMTP konfiqurasiya edilib." : "Göndəriş üçün SMTP konfiqurasiyası tələb olunur.") : "PUBG ID provayderi və ödəniş webhook açarı. Məxfi açarlar brauzerə qaytarılmır."}</p><button type="button" class="a-button" data-settings-integrations="${id}">${icon("sliders-horizontal")}Konfiqurasiya et</button></div></div>` : ""}${id === "security" ? `<div class="a-settings-callout">${icon("shield-check")}<div><strong>Hesabın təhlükəsizliyi</strong><p>Şifrə və iki mərhələli təsdiq profil menyusundan idarə edilir.</p><button class="a-button" type="button" data-command="mfa">${icon("lock-keyhole")}İki mərhələli təsdiq</button></div></div>` : ""}</section>`).join("")}<p class="a-form-error" role="alert" data-settings-error hidden></p><div class="a-save-bar" data-save-bar hidden><span>${icon("circle-dot")}<strong>Yadda saxlanılmamış dəyişikliklər</strong></span><div><button type="button" class="a-button" data-settings-cancel>${icon("x")}Ləğv et</button><button type="submit" class="a-button a-button--primary" ${write ? "" : "disabled"}>${icon("check")}Yadda saxla</button></div></div></form><div class="a-settings-footnote">${icon("shield-check")}Dəyişikliklər serverdə yoxlanılır və fəaliyyət tarixçəsinə yazılır.</div></div></div>`;
  const form = root.querySelector("form"),
    bar = root.querySelector("[data-save-bar]");
  const baseline = JSON.stringify(readFields(form, module));
  const changed = () => {
    try {
      dirty = JSON.stringify(readFields(form, module)) !== baseline;
    } catch {
      dirty = true;
    }
    bar.hidden = !dirty;
  };
  wireFields(form, module, changed);
  const picker = root.querySelector("[data-settings-picker]");
  const setTab = (id) => {
    if (!options.some((s) => s[0] === id)) id = "general";
    picker.value = id;
    root
      .querySelectorAll("[data-settings-section]")
      .forEach((n) => (n.hidden = n.dataset.settingsSection !== id));
    root.querySelectorAll("[data-settings-tab]").forEach((n) => {
      n.classList.toggle("is-active", n.dataset.settingsTab === id);
      n.setAttribute(
        "aria-current",
        n.dataset.settingsTab === id ? "page" : "false",
      );
    });
    const u = new URL(location.href);
    u.searchParams.set("tab", id);
    history.replaceState(history.state, "", u);
    window.dispatchEvent(new Event("digione:admin-location"));
  };
  picker.addEventListener("change", () => setTab(picker.value));
  setTab(new URL(location.href).searchParams.get("tab") || "general");
  root
    .querySelectorAll("[data-settings-tab]")
    .forEach((b) => (b.onclick = () => setTab(b.dataset.settingsTab)));
  root.querySelectorAll("[data-settings-integrations]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (await canLeave()) integrations(b.dataset.settingsIntegrations);
      }),
  );
  root.querySelector("[data-settings-cancel]").onclick = async () => {
    if (!(await canLeave())) return;
    await settingsPage(root, heading, module, {
      meta,
      user,
      write,
      onSaved,
      integrations,
    });
  };
  if (!write)
    form
      .querySelectorAll(
        "input,textarea,select,[data-choose-image],[data-image-remove]",
      )
      .forEach((n) => (n.disabled = true));
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!write) return;
    const b = form.querySelector("[type=submit]"),
      error = root.querySelector("[data-settings-error]");
    b.disabled = true;
    error.hidden = true;
    try {
      await api("admin/settings/main", {
        method: "PUT",
        body: { data: readFields(form, module), version: row.version },
      });
      dirty = false;
      bar.hidden = true;
      toast("Tənzimləmələr yadda saxlanıldı.");
      await onSaved();
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
      error.scrollIntoView({ block: "center", behavior: "smooth" });
    } finally {
      b.disabled = !write;
    }
  };
}
