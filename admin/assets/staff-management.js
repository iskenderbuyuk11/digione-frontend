import { adminPath, api, badge, date, esc, icon } from "./api.js?v=30c70c0169cd";
import {
  asset,
  confirm,
  empty,
  fieldsMarkup,
  modal,
  readFields,
  toast,
  wireFields,
} from "./ui.js?v=bfeb11417de5";
import { enhanceRowActions } from "./workspace.js?v=a1fc5a866921";

const endpoint = (support, id) =>
  "admin/" +
  (support ? "support-operators" : "administrators") +
  (id ? "/" + id : "");
const button = (name, label, symbol, primary = false) =>
  `<button type="button" class="a-button ${primary ? "a-button--primary" : ""}" data-staff-command="${name}" ${name === "roles" ? "" : "disabled"}>${icon(symbol)}${label}</button>`;
const action = (name, label, symbol) =>
  `<button type="button" class="a-icon-button" data-staff-action="${name}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;

function staffEditor(member, support, roles, userId, refresh) {
  const account = member || {};
  const own = account.id === userId;
  const fields = [
    { key: "name", label: "Ad və soyad", type: "text", required: true },
    {
      key: "email",
      label: support ? "Gmail ünvanı" : "E-poçt ünvanı",
      type: "email",
      required: true,
    },
    ...(own
      ? []
      : [
          {
            key: "role_id",
            label: "Rol",
            type: "select",
            options: roles.map((r) => r.id),
            required: true,
          },
          {
            key: "password",
            label: account.id
              ? "Yeni şifrə (ixtiyari)"
              : "İlkin şifrə (ən azı 14 simvol)",
            type: "password",
            required: !account.id,
          },
        ]),
    ...(support
      ? [{ key: "avatar", label: "Profil şəkli", type: "image" }]
      : []),
    ...(own ? [] : [{ key: "active", label: "Aktiv hesab", type: "boolean" }]),
  ];
  const module = { fields };
  const values = {
    ...account,
    role_id: account.role_id || (support ? "support_operator" : ""),
    active: account.active !== false,
  };
  const title = account.id
    ? support
      ? "Operatoru redaktə et"
      : "Administratoru redaktə et"
    : support
      ? "Yeni dəstək operatoru"
      : "Yeni administrator";
  const pending = modal(
    title,
    `<form class="a-fields a-staff-editor" data-staff-editor>${fieldsMarkup(module, values, {})}${own ? '<p class="a-field-hint">E-poçt ünvanını dəyişdikdən sonra hesabınıza yenidən daxil olun.</p>' : ""}</form>`,
    [
      { label: "Ləğv et" },
      {
        label: "Yadda saxla",
        style: "a-button--primary",
        run: async (dialog) => {
          const form = dialog.querySelector("form");
          if (!form.reportValidity()) return false;
          const body = readFields(form, module);
          if (!body.password) delete body.password;
          await api(endpoint(support, account.id), {
            method: account.id ? (support ? "PUT" : "PATCH") : "POST",
            body,
          });
          toast("Heyət üzvünün məlumatları saxlanıldı.");
          if (own && account.email !== body.email.toLowerCase())
            location.assign(adminPath("login"));
          else void refresh();
        },
      },
    ],
  );
  const form = document.querySelector("[data-staff-editor]");
  const select = form.querySelector('[data-field="role_id"] select');
  if (select) {
    for (const role of roles) {
      const option = [...select.options].find((o) => o.value === role.id);
      option.textContent = role.name;
    }
  }
  const password = form.querySelector('input[type="password"]');
  if (password) {
    password.minLength = 14;
    password.maxLength = 128;
    password.autocomplete = "new-password";
  }
  wireFields(form, module);
  return pending;
}

export async function staffPage(main, heading, access, current) {
  main.innerHTML =
    heading(
      (access.createAdmin
        ? button("admin", "Administrator əlavə et", "user-round-plus", true)
        : "") +
        (access.support
          ? button("support", "Operator əlavə et", "headphones")
          : "") +
        (access.roles
          ? button("roles", "Rollar və səlahiyyətlər", "shield-check")
          : ""),
    ) +
    `<section class="a-panel a-staff">
    <form class="a-toolbar a-staff-filters" role="search" aria-label="Heyət filtrləri">
      <label class="a-filter-search">${icon("search")}<input type="search" name="q" aria-label="Heyətdə axtar" placeholder="Ad və ya e-poçt üzrə axtar" maxlength="120" value="${esc(access.initialQuery)}"></label>
      ${access.support ? '<select name="kind" aria-label="Hesab növü"><option value="">Bütün hesab növləri</option><option value="admin">Administratorlar</option><option value="support">Dəstək operatorları</option></select>' : ""}
      <select name="role" aria-label="Rola görə filtrlə"><option value="">Bütün rollar</option></select>
      <select name="status" aria-label="Statusa görə filtrlə"><option value="">Bütün statuslar</option><option value="active">Aktiv</option><option value="inactive">Deaktiv</option></select>
    </form>
    <div data-staff-list aria-live="polite"></div>
    <div class="a-pagination a-staff-pages" data-staff-pages hidden>
      <button type="button" class="a-button" data-staff-step="-1">Əvvəlki</button>
      <span data-staff-page></span>
      <button type="button" class="a-button" data-staff-step="1">Növbəti</button>
    </div>
  </section>`;
  const panel = main.querySelector(".a-staff");
  const filters = panel.querySelector("form");
  const list = panel.querySelector("[data-staff-list]");
  const pages = panel.querySelector("[data-staff-pages]");
  const stepBack = pages.querySelector('[data-staff-step="-1"]');
  const stepNext = pages.querySelector('[data-staff-step="1"]');
  const commands = main.querySelector(".a-heading-actions");
  let page = 1,
    data,
    controller,
    timer;
  if (filters.elements.kind) filters.elements.kind.value = access.initialKind;
  const filterKey="dg:staff:"+access.userId;
  let restoredRole="";
  if(!access.initialQuery&&!access.initialKind){
    try{
      const saved=JSON.parse(sessionStorage.getItem(filterKey))||{};
      for(const key of ["kind","q","status"])if(filters.elements[key])filters.elements[key].value=saved[key]||"";
      restoredRole=saved.role||"";
      page=Number(saved.page)||1;
    }catch{}
  }

  function display() {
    const lastPage = Math.max(1, Math.ceil(data.total / data.limit));
    pages.hidden = lastPage <= 1;
    stepBack.disabled = page === 1;
    stepNext.disabled = page >= lastPage;
    pages.querySelector("[data-staff-page]").textContent =
      `Səhifə ${page} / ${lastPage} · ${data.total} üzv`;
    if (!data.items.length) {
      list.innerHTML = empty(
        "Heyət üzvü tapılmadı",
        "Axtarışı və ya filtrləri dəyişin.",
      );
      return;
    }
    const cell = (label, content) =>
      `<td><span class="a-mobile-cell-label">${label}</span>${content}</td>`;
    list.innerHTML = `<div class="a-table-wrap"><table class="a-table a-card-table">
      <thead><tr><th>Heyət üzvü</th><th>Hesab növü və rol</th><th>Status</th><th>Hesab detalları</th><th>Əməliyyatlar</th></tr></thead><tbody>
      ${data.items
        .map((member) => {
          const support = member.support_only;
          const own = member.id === access.userId;
          const actions =
            (member.canUpdate
              ? action("edit", "Redaktə et", "sliders-horizontal")
              : "") +
            (member.canUpdate && !own
              ? action(
                  "toggle",
                  member.active ? "Deaktiv et" : "Aktiv et",
                  member.active ? "pause" : "play",
                )
              : "") +
            (member.canDelete ? action("delete", "Hesabı sil", "trash-2") : "");
          const details = support
            ? `<span>${member.answered} cavablandırılmış müraciət</span><small>${member.last_seen_at ? "Son aktivlik · " + date(member.last_seen_at) : "Giriş qeydə alınmayıb"}</small>`
            : `<span>2FA ${member.mfa_enabled ? "aktivdir" : "deaktivdir"}</span><small>Yaradılıb · ${date(member.created_at)}</small>`;
          return `<tr data-staff-id="${esc(member.id)}">
          <td class="a-card-title"><div class="a-cell-name a-staff-member">${member.avatar ? `<img src="${esc(asset(member.avatar))}" width="36" height="36" alt="">` : `<span class="a-staff-avatar">${icon("user-round")}</span>`}<span><strong>${esc(member.name)}</strong><small>${esc(member.email)}</small></span></div></td>
          ${cell("Rol", `<span class="a-staff-role" data-staff-kind="${support ? "support" : "admin"}">${icon(support ? "headphones" : "shield-check")}${support ? "Dəstək operatoru" : "Administrator"}</span>${member.role_name !== "Dəstək operatoru" ? `<small>${esc(member.role_name)}</small>` : ""}`)}
          ${cell("Status", badge(member.active))}
          ${cell("Hesab detalları", details)}
          <td class="a-card-actions"><span class="a-mobile-cell-label">Əməliyyatlar</span><div class="a-row-actions">${actions || "—"}</div></td>
        </tr>`;
        })
        .join("")}
      </tbody></table></div>`;
    enhanceRowActions(list);
  }

  async function refresh() {
    if (!current()) return;
    controller?.abort();
    clearTimeout(timer);
    const request = new AbortController();
    controller = request;
    list.setAttribute("aria-busy", "true");
    list.innerHTML =
      '<p class="a-staff-state" role="status">Heyət siyahısı yüklənir…</p>';
    pages.hidden = true;
    try {
      const query = new URLSearchParams(new FormData(filters));
      if(restoredRole)query.set("role",restoredRole);
      query.set("page", page);
      try{sessionStorage.setItem(filterKey,JSON.stringify(Object.fromEntries(query)));}catch{}
      const result = await api("admin/staff?" + query, {
        signal: request.signal,
      });
      if (request.signal.aborted || !current()) return;
      data = result;
      const last = Math.max(1, Math.ceil(data.total / data.limit));
      if (page > last) {
        page = last;
        return refresh();
      }
      const role = restoredRole || filters.elements.role.value;
      restoredRole="";
      filters.elements.role.innerHTML =
        '<option value="">Bütün rollar</option>' +
        data.roles
          .map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`)
          .join("");
      filters.elements.role.value = role;
      commands
        .querySelectorAll(
          '[data-staff-command]:not([data-staff-command="roles"])',
        )
        .forEach((button) => {
          button.disabled = false;
        });
      display();
    } catch (error) {
      if (request.signal.aborted || !current()) return;
      list.innerHTML = `<p class="a-error" role="alert">${esc(error.message)}</p><button class="a-button" type="button" data-staff-retry>Yenidən cəhd et</button>`;
    } finally {
      if (controller === request) list.removeAttribute("aria-busy");
    }
  }
  function filter() {
    controller?.abort();
    clearTimeout(timer);
    page = 1;
    void refresh();
  }
  filters.onsubmit = (event) => {
    event.preventDefault();
    filter();
  };
  filters.onchange = (event) => {
    if (event.target.tagName === "SELECT") filter();
  };
  filters.elements.q.oninput = () => {
    controller?.abort();
    clearTimeout(timer);
    stepBack.disabled = stepNext.disabled = true;
    timer = setTimeout(filter, 240);
  };
  pages.onclick = (event) => {
    const step = event.target.closest("[data-staff-step]:not(:disabled)");
    if (!step) return;
    page += Number(step.dataset.staffStep);
    void refresh();
  };
  const editor = (member, support) =>
    staffEditor(
      member,
      support,
      support ? data.roles.filter((r) => r.supportOnly) : data.assignable,
      access.userId,
      refresh,
    );
  commands.onclick = async (event) => {
    const command = event.target.closest("[data-staff-command]")?.dataset
      .staffCommand;
    try {
      if (command === "roles") return await access.showRoles(refresh);
      if (command && !data)
        return toast("Heyət məlumatlarının yüklənməsini gözləyin.");
      if (command === "admin" && !data.assignable.length)
        return toast("Təyin edə biləcəyiniz administrator rolu yoxdur.", true);
      if (command) await editor(null, command === "support");
    } catch (error) {
      toast(error.message, true);
    }
  };
  list.onclick = (event) => {
    if (event.target.closest("[data-staff-retry]")) return void refresh();
    const button = event.target.closest("[data-staff-action]");
    if (!button) return;
    const member = data.items.find(
      (m) => m.id === button.closest("tr").dataset.staffId,
    );
    if (!member) return;
    const url = endpoint(member.support_only, member.id);
    switch (button.dataset.staffAction) {
      case "edit":
        void editor(member, member.support_only);
        break;
      case "toggle":
        void confirm(
          member.active ? "Hesabı deaktiv et" : "Hesabı aktiv et",
          member.active
            ? `${member.name} hesabının açıq sessiyaları bağlanacaq.`
            : `${member.name} hesabına giriş yenidən açılacaq.`,
          async () => {
            await api(url, {
              method: "PATCH",
              body: { active: !member.active },
            });
            toast(
              member.active ? "Hesab deaktiv edildi." : "Hesab aktiv edildi.",
            );
            void refresh();
          },
        );
        break;
      case "delete":
        void confirm(
          "Hesabı sil",
          `${member.name} heyət siyahısından çıxarılacaq. Fəaliyyət tarixçəsi saxlanılacaq.`,
          async () => {
            await api(url, { method: "DELETE" });
            toast("Hesab silindi.");
            void refresh();
          },
        );
        break;
    }
  };
  await refresh();
}
