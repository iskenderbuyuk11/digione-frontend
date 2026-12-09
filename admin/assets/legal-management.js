import { api, esc, date } from "./api.js?v=part2-20261209-r1";
const rootApi = (p) =>
  window.DigioneRuntime?.api("admin/legal/" + p) || "/api/admin/legal/" + p;
const statuses = {
  draft: "Qaralama",
  review: "Qaralama",
  reviewed: "Qaralama",
  published: "Yayımlanıb",
};
const button = (text, attrs = "") =>
  `<button type="button" class="lg-button lg-secondary" ${attrs}>${text}</button>`;
const field = (label, name, value = "", type = "text") =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}"></label>`;
const notify = (e) =>
  window.DigioneLegal.toast(e instanceof Error ? e.message : e);
const dt = (value) =>
  value
    ? new Date(
        new Date(value).getTime() - new Date().getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
export async function legalPage(main, heading, module) {
  main.innerHTML =
    heading +
    '<div class="lg-admin" data-lg-admin><div class="lg-skeleton"></div></div>';
  const root = main.querySelector("[data-lg-admin]");
  try {
    if (module === "legal-company") return await company(root);
    if (module === "legal-audit") return await audit(root);
    if (module === "legal-cookies") return await cookies(root);
    if (module === "legal-acceptances") return await acceptances(root);
    return await documents(root, module);
  } catch (e) {
    root.innerHTML = `<p class="lg-error">${esc(e.message)}</p>`;
  }
}
async function documents(
  root,
  module,
  initialDocument = null,
  initialVersion = null,
) {
  const d = await api("admin/legal/documents");
  let selected = null;
  root.innerHTML = `<div class="lg-admin-notice"><b>Hüquqi sənədləriniz bir yerdə.</b> Sənədləri redaktə edin, versiyaları izləyin və birbaşa yayımlayın. Yayımlanmış mətnə düzəliş üçün yeni versiya yaradın.</div><div class="lg-toolbar"><input type="search" placeholder="Sənəd axtar…" aria-label="Sənəd axtar">${d.permissions.create ? button("Yeni sənəd", "data-new-document") : ""}</div><div class="lg-admin-grid"><aside class="lg-admin-list"></aside><section class="lg-editor"><p>Sənəd və ya versiya seçin.</p></section></div>`;
  const list = root.querySelector(".lg-admin-list"),
    editor = root.querySelector(".lg-editor");
  function listing(search = "") {
    list.innerHTML = d.items
      .filter(
        (i) =>
          (module !== "legal-contracts" || i.is_contract) &&
          `${i.title} ${i.category}`.toLocaleLowerCase("az").includes(search),
      )
      .map(
        (i) =>
          `<button type="button" data-document="${i.id}" aria-current="${selected === i.id}"><b>${esc(i.title)}</b><small>${esc(i.category)} · ${i.versions.length} versiya</small><small>${i.versions[0] ? statuses[i.versions[0].status] + " · v" + esc(i.versions[0].version) : "Versiya yoxdur"}</small></button>`,
      )
      .join("");
  }
  root.querySelector("input[type=search]").oninput = (e) =>
    listing(e.target.value.trim().toLocaleLowerCase("az"));
  listing();
  list.onclick = (e) => {
    const id = e.target.closest("[data-document]")?.dataset.document;
    if (id) openDocument(id).catch(notify);
  };
  root.querySelector("[data-new-document]")?.addEventListener("click", () => {
    const dialog = window.DigioneLegal.dialog(
      "Yeni hüquqi sənəd",
      `<form data-new-doc>${field("Daimi URL adı", "slug")}${field("Başlıq", "title")}<label>Qısa açıqlama<textarea name="summary" required minlength="10"></textarea></label><label>Kateqoriya<select name="category">${d.categories.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label class="lg-check"><input type="checkbox" name="is_contract"><span>Müqavilədir</span></label><button class="lg-button">Qaralama sənəd yarat</button></form>`,
    );
    dialog.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const values = Object.fromEntries(new FormData(e.currentTarget));
        const r = await api("admin/legal/documents", {
          method: "POST",
          body: { ...values, is_contract: values.is_contract === "on" },
        });
        dialog.close();
        await documents(root, module, r.document.id);
        notify("Sənəd yaradıldı. Versiya əlavə edin.");
      } catch (err) {
        notify(err);
      }
    };
  });
  async function openDocument(id, versionId) {
    selected = id;
    listing(root.querySelector("input[type=search]").value);
    const doc = d.items.find((i) => i.id === id);
    let v = versionId
      ? (await api("admin/legal/versions/" + versionId)).version
      : doc.versions[0]
        ? (await api("admin/legal/versions/" + doc.versions[0].id)).version
        : null;
    if (!v)
      v = {
        document_id: id,
        title: doc.title,
        summary: doc.summary,
        version: "1.0",
        body_html: "<h2>1. Əhatə dairəsi</h2><p></p>",
        status: "draft",
        requires_reaccept: true,
      };
    const published = v.status === "published";
    editor.innerHTML = `<div class="lg-toolbar"><div><b>${esc(doc.title)}</b><p class="lg-meta">${statuses[v.status]} · /legal/${esc(doc.slug)}</p></div><select data-version-select aria-label="Sənəd versiyası">${doc.versions.map((i) => `<option value="${i.id}" ${i.id === v.id ? "selected" : ""}>v${esc(i.version)} — ${statuses[i.status]}</option>`).join("")}</select></div><form data-version-form><div class="lg-two-cols">${field("Başlıq", "title", v.title)}${field("Versiya", "version", v.version)}<label>Kateqoriya<select name="category">${d.categories.map((c) => `<option ${c === doc.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>${field("Qüvvəyə minmə (yerli vaxt)", "effective_at", dt(v.effective_at), "datetime-local")}</div><label>Qısa açıqlama<textarea name="summary" rows="2">${esc(v.summary)}</textarea></label><div><span>Hüquqi mətn</span><div class="lg-editor-toolbar">${[
      ["bold", "Qalın"],
      ["italic", "Kursiv"],
      ["formatBlock", "Başlıq"],
      ["insertUnorderedList", "Siyahı"],
      ["insertOrderedList", "Nömrələr"],
      ["createLink", "Keçid"],
      ["undo", "Geri al"],
      ["redo", "Yenilə"],
    ]
      .map(([cmd, t]) => button(t, `data-edit="${cmd}"`))
      .join(
        "",
      )}</div><div contenteditable="${!published}" role="textbox" aria-multiline="true" aria-label="Hüquqi mətn redaktoru" data-rich-editor>${window.DigioneLegal.sanitize(v.body_html)}</div></div><label>Dəyişiklik xülasəsi<textarea name="change_summary" rows="3">${esc(v.change_summary || "")}</textarea></label><label class="lg-check"><input name="requires_reaccept" type="checkbox" ${v.requires_reaccept ? "checked" : ""}><span>Yeni versiyanın təkrar təsdiqi tələb olunur</span></label><div class="lg-actions">${!published && d.permissions.update ? '<button class="lg-button" type="submit">Qaralama saxla</button>' : ""}${d.permissions.create ? button("Yeni versiya yarat", "data-new-version") : ""}${button("Önizləmə", "data-preview")}${v.id ? `<a class="lg-button lg-secondary" href="${rootApi("versions/" + v.id + "/pdf")}">PDF generasiya et</a>` : ""}</div></form>${v.id && !published ? `<hr><label>PDF əlavə et <input data-pdf type="file" accept="application/pdf"></label><p class="lg-meta">Kanonik mətn üzrə PDF ayrıca generasiya olunur.</p><div class="lg-actions">${d.permissions.publish ? button("Yayımla / planlaşdır", "data-publish") : ""}</div>` : ""}<p class="lg-meta">SHA-256: ${esc(v.content_hash || "Saxlanıldıqdan sonra hesablanır")}</p>`;
    const form = editor.querySelector("form"),
      rich = editor.querySelector("[data-rich-editor]");
    if (published)
      form
        .querySelectorAll("input,textarea,select")
        .forEach((n) => (n.disabled = true));
    function payload() {
      const f = new FormData(form);
      return {
        title: f.get("title") || v.title,
        summary: f.get("summary") || v.summary,
        version: f.get("version") || v.version,
        body_html: rich.innerHTML,
        change_summary: f.get("change_summary") || v.change_summary || "",
        requires_reaccept: published
          ? v.requires_reaccept
          : f.has("requires_reaccept"),
        effective_at: f.get("effective_at")
          ? new Date(f.get("effective_at")).toISOString()
          : v.effective_at || null,
      };
    }
    editor.querySelector("[data-version-select]").onchange = (e) =>
      openDocument(id, e.target.value).catch(notify);
    editor.querySelectorAll("[data-edit]").forEach((b) => {
      b.disabled = published;
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => {
        rich.focus();
        let value;
        if (b.dataset.edit === "formatBlock") value = "h2";
        if (b.dataset.edit === "createLink") {
          const selection = getSelection(),
            range = selection?.rangeCount
              ? selection.getRangeAt(0).cloneRange()
              : null;
          const link = window.DigioneLegal.dialog(
            "Keçid əlavə et",
            '<label>HTTPS ünvanı<input type="url" data-url placeholder="https://"></label><button class="lg-button" data-insert type="button">Əlavə et</button>',
          );
          link.querySelector("[data-insert]").onclick = () => {
            const href = link.querySelector("input").value;
            if (!/^https:\/\//.test(href))
              return notify("HTTPS ünvanı daxil edin.");
            link.close();
            rich.focus();
            if (range) {
              const s = getSelection();
              s.removeAllRanges();
              s.addRange(range);
            }
            document.execCommand("createLink", false, href);
          };
          return;
        }
        document.execCommand(b.dataset.edit, false, value);
      };
    });
    rich.addEventListener("paste", (e) => {
      e.preventDefault();
      document.execCommand(
        "insertHTML",
        false,
        window.DigioneLegal.sanitize(
          e.clipboardData.getData("text/html") ||
            esc(e.clipboardData.getData("text/plain")).replaceAll("\n", "<br>"),
        ),
      );
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const b = form.querySelector("[type=submit]");
      b.disabled = true;
      try {
        const data = payload();
        await api("admin/legal/documents/" + id, {
          method: "PATCH",
          body: {
            slug: doc.slug,
            title: data.title,
            summary: data.summary,
            category: form.elements.category.value,
            is_contract: doc.is_contract,
          },
        });
        const r = await api(
          "admin/legal/" +
            (v.id ? "versions/" + v.id : "documents/" + id + "/versions"),
          { method: v.id ? "PATCH" : "POST", body: data },
        );
        notify("Qaralama saxlanıldı. Hüquqi yoxlama yenidən tələb olunur.");
        await documents(root, module, id, r.id);
      } catch (err) {
        notify(err);
        b.disabled = false;
      }
    };
    editor
      .querySelector("[data-new-version]")
      ?.addEventListener("click", async () => {
        try {
          const parts = v.version.split(".").map(Number);
          const data = {
            ...payload(),
            version: `${parts[0]}.${parts[1] + 1}`,
            effective_at: null,
            change_summary: "",
          };
          const next = await api("admin/legal/documents/" + id + "/versions", {
            method: "POST",
            body: data,
          });
          notify("Yeni qaralama versiyası yaradıldı.");
          await documents(root, module, id, next.id);
        } catch (err) {
          notify(err);
        }
      });
    editor.querySelector("[data-preview]").onclick = () =>
      window.DigioneLegal.dialog(
        v.title,
        `<p class="lg-meta">${statuses[v.status]} · v${esc(v.version)}</p><article class="lg-prose">${window.DigioneLegal.sanitize(rich.innerHTML)}</article>`,
      );
    editor
      .querySelector("[data-pdf]")
      ?.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const data = new FormData();
          data.append("file", file);
          await api("admin/legal/versions/" + v.id + "/attachment", {
            method: "POST",
            body: data,
          });
          notify("PDF əlavə edildi.");
          await openDocument(id, v.id);
        } catch (err) {
          notify(err);
        }
      });
    editor.querySelector("[data-publish]")?.addEventListener("click", () => {
      const modal = window.DigioneLegal.dialog(
        "Versiyanı yayımlamaq",
        `<p><b>${esc(v.title)} · v${esc(v.version)}</b></p><p>Qüvvəyə minmə: ${date(v.effective_at)}. Sənəd dəyişməz arxivə düşəcək; əhəmiyyətli yenilik və qüvvəyə minmə barədə hüquqi məktublar növbəyə əlavə ediləcək.</p><a class="lg-button lg-secondary" href="${rootApi("versions/" + v.id + "/pdf")}">Yayımlanacaq PDF-i yoxla</a><label class="lg-check"><input type="checkbox" required data-final-confirm><span>Bu versiyanı saytda yayımlamaq istəyirəm.</span></label><button type="button" class="lg-button" data-do-publish>Yayımla</button>`,
      );
      modal.querySelector("[data-do-publish]").onclick = async () => {
        if (!modal.querySelector("input").reportValidity()) return;
        try {
          await api("admin/legal/versions/" + v.id + "/publish", {
            method: "POST",
            body: {},
          });
          modal.close();
          notify("Versiya yayımlandı.");
          await documents(root, module);
        } catch (err) {
          notify(err);
        }
      };
    });
  }

  if (module === "legal-contracts") {
    const block = document.createElement("section");
    block.className = "lg-editor";
    block.innerHTML = `<h3>Məqsədə uyğun ayrıca təsdiqlər</h3><p>Yeni emal məqsədini açıqlayan sənəd əvvəlcə yayımlanmalıdır. Hüquqi zərurəti olmayan əlavə emalı məcburi təsdiq kimi təyin etməyin.</p><form data-purpose><div class="lg-two-cols"><label>Kontekst<select name="context">${["registration", "login", "checkout", "topup", "wheel", "streamer-registration", "streamer-login", "widget", "support"].map((c) => `<option>${c}</option>`).join("")}</select></label><label>Sənəd<select name="document_slug">${d.items
      .filter((i) => i.versions.some((v) => v.status === "published"))
      .map((i) => `<option value="${i.slug}">${esc(i.title)}</option>`)
      .join(
        "",
      )}</select></label><label>Təsdiqin növü<select name="kind"><option value="consent">Məqsədə uyğun ayrıca razılıq</option><option value="contract">Müqavilənin qəbulu</option><option value="acknowledgement">Məlumatla tanışlıq</option></select></label>${field("Məqsəd identifikatoru (məs. specific-purpose)", "group_key")}</div><label>Checkbox mətni: konkret məqsəd və razılığın əhatəsi<textarea name="label" required minlength="10"></textarea></label><label>Daxili qeyd<textarea name="reviewReference" required minlength="10"></textarea></label><button class="lg-button">Tələb olunan təsdiqi saxla</button></form><details><summary>Hazırkı tələb xəritəsi</summary><div data-requirement-list></div></details>`;
    root.append(block);
    const rules = await api("admin/legal/requirements");
    block.querySelector("[data-requirement-list]").innerHTML = rules.items
      .map(
        (i) =>
          `<p>${esc(i.context)} · ${esc(i.document_slug)} · ${esc(i.kind)} · ${esc(i.group_key)}</p>`,
      )
      .join("");
    block.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("admin/legal/requirements", {
          method: "PUT",
          body: Object.fromEntries(new FormData(e.currentTarget)),
        });
        notify("Təsdiq tələbi auditlə saxlanıldı.");
        await documents(root, module);
      } catch (err) {
        notify(err);
      }
    };
  }
  if (initialDocument) await openDocument(initialDocument, initialVersion);
}
async function company(root) {
  const d = await api("admin/legal/company"),
    s = d.settings;
  const names = {
    legalName: "Hüquqi ad",
    status: "Hüquqi status",
    taxId: "VÖEN",
    address: "Hüquqi ünvan",
    email: "Əlaqə e-poçtu",
    phone: "Telefon",
    rightsEmail: "Məlumat hüquqları üçün e-poçt",
    legalNoticeBasis: "Bildiriş müddətinin hüquqi əsası",
    retentionSchedule:
      "Saxlama cədvəli: məlumat növü, müddət / meyar, hüquqi əsas, silinmə üsulu",
    processingRegistry:
      "Emal reyestri: xidmət / ölkə, məlumat, məqsəd, hüquqi əsas, ötürmə təminatı və AI təlim parametri",
  };
  root.innerHTML = `<div class="lg-admin-notice">Şirkətinizin faktiki rekvizitlərini və əlaqə məlumatlarını buradan idarə edin. Saxlanılan məlumatlar yeni yayımlanan versiyalara əlavə olunur. Sənədlər ayrıca təsdiq mərhələsi olmadan yayımlanır.</div><section class="lg-editor"><form data-company><div class="lg-two-cols">${Object.entries(
    names,
  )
    .filter(([k]) => !["retentionSchedule", "processingRegistry"].includes(k))
    .map(([k, t]) => field(t, k, s.data[k] || ""))
    .join(
      "",
    )}${field("Erkən rəqəmsal icra razılığının hüquqi əsası", "earlyPerformanceLegalBasis", s.data.earlyPerformanceLegalBasis || "")}${field("Ayrıca göstəriləcək rəqəmsal icra razılığının mətni", "earlyPerformanceText", s.data.earlyPerformanceText || "")}${field("Əhəmiyyətli dəyişiklik üçün bildiriş müddəti (gün)", "noticeDays", s.data.noticeDays ?? 0, "number")}</div>${["retentionSchedule", "processingRegistry"].map((k) => `<label>${names[k]}<textarea rows="6" name="${k}">${esc(s.data[k] || "")}</textarea></label>`).join("")}<label class="lg-check"><input type="checkbox" name="earlyPerformanceRequired" ${s.data.earlyPerformanceRequired ? "checked" : ""}><span>Hüquqi rəyə əsasən ayrıca erkən rəqəmsal icra razılığı tələb olunur. Bu seçim ümumi hüquqdan imtina yaratmamalıdır.</span></label><label class="lg-check"><input type="checkbox" name="confirmed" ${s.data.confirmed ? "checked" : ""}><span>Rekvizitlər və hüquqi reyestr yoxlanılıb.</span></label><button class="lg-button">Rekvizitləri saxla</button></form><hr><h3>Məcburi müqavilə təsdiqləməsi</h3><p>Hazırda: <b>${s.enforcement_enabled ? "Aktiv" : "Hazırlıq rejimi — qaralamalar tələb edilmir"}</b></p>${button(s.enforcement_enabled ? "Təsdiqləmə tələbini dayandır" : "Təsdiqləmə tələbini aktivləşdir", "data-enforce")}<hr><h3>Şans çarxının hüquqi təsdiqi</h3><p>Konfiqurasiya dəyişdikdə əvvəlki təsdiq etibarsız olur. Ani çarx ilə stimullaşdırıcı lotereyanın tiraj tələbi ayrıca yoxlanılmalıdır.</p><details><summary>Real kampaniya parametrləri</summary><pre style="white-space:pre-wrap">${esc(JSON.stringify(d.campaign, null, 2))}</pre></details><form data-wheel>${field("Yoxlayan hüquqşünas", "reviewer", s.wheel_review.reviewer || "")}<label>Hüquqi rəy, təsnifat və zəruri bildiriş / prosedur sübutu<textarea name="reference" minlength="20" required>${esc(s.wheel_review.reference || "")}</textarea></label><label>Təsdiqlənmiş mexanizm<textarea name="mechanism" minlength="20" required>${esc(s.wheel_review.mechanism || "")}</textarea></label><div class="lg-two-cols">${field("Başlanğıc", "startsAt", dt(s.wheel_review.startsAt), "datetime-local")}${field("Bitmə", "endsAt", dt(s.wheel_review.endsAt), "datetime-local")}${field("Mükafatın etibarlılığı və təqdim müddəti", "validity", s.wheel_review.validity || "")}</div><label class="lg-check"><input type="checkbox" name="approved" ${s.wheel_review.approved ? "checked" : ""}><span>Faktiki mexanizmin hüquqi statusu və prosedurları təsdiqlənib.</span></label><button class="lg-button">Kampaniya təsdiqini saxla</button></form></section>`;
  root.querySelector("[data-company]").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      data = Object.fromEntries(f);
    data.confirmed = f.has("confirmed");
    data.earlyPerformanceRequired = f.has("earlyPerformanceRequired");
    data.noticeDays = Number(data.noticeDays);
    try {
      await api("admin/legal/company", { method: "PUT", body: { data } });
      notify("Rekvizitlər saxlanıldı.");
    } catch (err) {
      notify(err);
    }
  };
  root.querySelector("[data-enforce]").onclick = async () => {
    try {
      await api("admin/legal/enforcement", {
        method: "POST",
        body: { enabled: !s.enforcement_enabled },
      });
      notify("Təsdiqləmə rejimi dəyişdirildi.");
      await company(root);
    } catch (e) {
      notify(e);
    }
  };
  root.querySelector("[data-wheel]").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        data = Object.fromEntries(f);
      data.approved = f.has("approved");
      data.startsAt = new Date(data.startsAt).toISOString();
      data.endsAt = new Date(data.endsAt).toISOString();
      await api("admin/legal/wheel-review", { method: "POST", body: data });
      notify("Real parametrlərin hüquqi təsdiqi saxlanıldı.");
    } catch (err) {
      notify(err);
    }
  };
}
async function audit(root) {
  const d = await api("admin/legal/audit");
  root.innerHTML = `<div class="lg-admin-notice">Audit və qəbul qeydləri dəyişməzdir. IP və cihaz məlumatı standart olaraq toplanmır.</div><div class="lg-table-wrap"><table><thead><tr><th>Tarix</th><th>İcraçı</th><th>Əməliyyat</th><th>Obyekt / məlumat</th></tr></thead><tbody>${d.items.map((i) => `<tr><td>${date(i.created_at)}</td><td>${esc(i.actor_id)}</td><td>${esc(i.action)}</td><td>${esc(i.target)}<small>${esc(JSON.stringify(i.detail))}</small></td></tr>`).join("")}</tbody></table></div>`;
}
async function cookies(root) {
  const d = await api("admin/legal/cookies");
  root.innerHTML = `<section class="lg-editor"><h3>Cookie seçimi · versiya ${d.version}</h3><p>Yeni məqsəd və ya əhəmiyyətli xidmət dəyişikliyində versiyanı artırın. Mövcud könüllü icazələr etibarsız olur və yenidən seçim tələb edilir.</p>${button("Yeni seçim versiyası tələb et", "data-cookie-version")}<div class="lg-table-wrap"><table><thead><tr><th>Tarix</th><th>Versiya</th><th>Funksional</th><th>Analitik</th><th>Marketinq</th></tr></thead><tbody>${d.items.map((i) => `<tr><td>${date(i.created_at)}</td><td>${i.version}</td><td>${i.functional ? "Bəli" : "Xeyr"}</td><td>${i.analytics ? "Bəli" : "Xeyr"}</td><td>${i.marketing ? "Bəli" : "Xeyr"}</td></tr>`).join("")}</tbody></table></div></section>`;
  root.querySelector("button").onclick = async () => {
    try {
      await api("admin/legal/cookies/version", { method: "POST", body: {} });
      await cookies(root);
      notify("Yeni seçim versiyası yaradıldı.");
    } catch (e) {
      notify(e);
    }
  };
}
async function acceptances(root) {
  const [d, requests] = await Promise.all([
    api("admin/legal/acceptances"),
    api("admin/legal/requests"),
  ]);
  root.innerHTML = `<div class="lg-toolbar"><p class="lg-meta">Son ${d.items.length} qeyd · ixrac limiti 5000. Əməliyyat, istifadəçi və kontekst üzrə API filtrləri mövcuddur.</p><div class="lg-actions"><a class="lg-button lg-secondary" href="${rootApi("acceptances?format=csv")}">CSV ixrac</a><a class="lg-button lg-secondary" href="${rootApi("acceptances?format=pdf")}">PDF ixrac</a></div></div><div class="lg-table-wrap"><table><thead><tr><th>İstifadəçi / kontekst</th><th>Sənəd</th><th>Versiya və hash</th><th>Tarix / əməliyyat</th></tr></thead><tbody>${d.items.map((i) => `<tr><td>${esc(i.actor_type)}<small>${esc(i.actor_id)} · ${esc(i.context)}</small></td><td>${esc(i.title)}</td><td>${esc(i.version)}<small>${esc(i.content_hash)}</small></td><td>${date(i.accepted_at)}<small>${esc(i.operation_id)}</small></td></tr>`).join("")}</tbody></table></div><h3>Məlumat hüquqları üzrə müraciətlər</h3>${requests.items.map((i) => `<section class="lg-editor"><p><b>${esc(i.kind)} · ${esc(i.status)}</b> · ${date(i.created_at)}</p><p>${esc(i.message)}</p><small>${esc(i.id)} · ${esc(i.customer_id)}</small><form data-request="${i.id}"><label>Status<select name="status">${["verifying", "processing", "completed", "declined"].map((s) => `<option ${i.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Əsaslandırılmış cavab<textarea name="response" minlength="10" required>${esc(i.response)}</textarea></label><p>Silinmə avtomatik aparılmır. Hüquqi saxlama, şəxsiyyət yoxlaması və ehtiyat nüsxə prosedurunu tətbiq edin.</p><button class="lg-button">Cavabı saxla</button></form></section>`).join("") || "<p>Hələ müraciət yoxdur.</p>"}`;
  root.querySelectorAll("[data-request]").forEach(
    (f) =>
      (f.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await api("admin/legal/requests/" + f.dataset.request, {
            method: "PATCH",
            body: Object.fromEntries(new FormData(f)),
          });
          notify("Cavab və hüquqi bildiriş qeydə alındı.");
          await acceptances(root);
        } catch (err) {
          notify(err);
        }
      }),
  );
}
