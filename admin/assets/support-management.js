import { api, esc, icon, date } from "./api.js?v=buykon-server-1";
import {
  modal,
  confirm,
  toast,
  fieldsMarkup,
  wireFields,
  readFields,
  asset,
  empty,
} from "./ui.js?v=batch-20261203";
export async function operatorsPage(main, heading) {
  const { items } = await api("admin/support-operators");
  main.innerHTML =
    heading +
    `<section class="a-panel"><div class="a-panel-header"><h2>Dəstək komandası</h2><button class="a-button a-button--primary" data-operator-new>${icon("plus")} Operator əlavə et</button></div><div class="a-panel-body"><p>Operator yalnız dəstək panelinə daxil olur. Hər giriş Digione şifrəsi və təyin edilmiş Google hesabı ilə təsdiqlənir.</p>${items.length ? `<div class="a-table-wrap"><table class="a-table"><thead><tr><th>Operator</th><th>Status</th><th>Cavablandırılmış müraciətlər</th><th>Son aktivlik</th><th>Əməliyyatlar</th></tr></thead><tbody>${items.map((o) => `<tr><td>${o.avatar ? `<img src="${esc(asset(o.avatar))}" width="40" height="40" alt="">` : ""}<strong>${esc(o.name)}</strong><small>${esc(o.email)}</small></td><td>${o.active ? "Aktiv" : "Deaktiv"}</td><td>${o.answered}</td><td>${o.last_seen_at ? date(o.last_seen_at) : "Hələ daxil olmayıb"}</td><td><button class="a-button" data-operator-edit="${o.id}">Redaktə / şifrə</button><button class="a-button a-button--danger" data-operator-delete="${o.id}">Sil</button></td></tr>`).join("")}</tbody></table></div>` : empty("Operator yoxdur", "İlk operatoru əlavə edin.")}</div></section>`;
  const refresh = () => operatorsPage(main, heading);
  async function edit(o = {}) {
    const fields = [
      { key: "name", label: "Ad və soyad", type: "text", required: true },
      {
        key: "email",
        label: "Google hesabı — Gmail",
        type: "email",
        required: true,
      },
      {
        key: "password",
        label: o.id
          ? "Yeni şifrə (dəyişmirsə boş saxlayın)"
          : "İlkin şifrə (minimum 14 simvol)",
        type: "password",
      },
      { key: "avatar", label: "Profil şəkli", type: "image" },
      { key: "active", label: "Aktiv", type: "boolean" },
    ];
    const pending = modal(
      o.id ? "Operatoru redaktə et" : "Yeni dəstək operatoru",
      `<form class="a-form" data-operator-form>${fieldsMarkup({ fields }, { ...o, active: o.active !== false })}</form>`,
      [
        { label: "Ləğv et" },
        {
          label: "Yadda saxla",
          style: "a-button--primary",
          run: async (d) => {
            const form = d.querySelector("form");
            if (!form.reportValidity()) return false;
            const value = readFields(form, { fields });
            if (!value.password) delete value.password;
            await api("admin/support-operators" + (o.id ? "/" + o.id : ""), {
              method: o.id ? "PUT" : "POST",
              body: value,
            });
            toast("Operator məlumatları yadda saxlanıldı.");
            refresh();
          },
        },
      ],
    );
    wireFields(document.querySelector("[data-operator-form]"), { fields });
    await pending;
  }
  main.querySelector("[data-operator-new]").onclick = () => edit();
  main
    .querySelectorAll("[data-operator-edit]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          edit(items.find((o) => o.id === b.dataset.operatorEdit))),
    );
  main.querySelectorAll("[data-operator-delete]").forEach(
    (b) =>
      (b.onclick = () =>
        confirm(
          "Operatoru sil",
          "Hesab bağlanacaq və bütün sessiyalar ləğv ediləcək. Müraciət tarixçəsi saxlanılır.",
          async () => {
            await api("admin/support-operators/" + b.dataset.operatorDelete, {
              method: "DELETE",
            });
            refresh();
          },
        )),
  );
}
