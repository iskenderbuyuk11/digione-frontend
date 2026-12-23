import { api, esc, date } from "./api.js?v=30c70c0169cd";
import { toast, confirm } from "./ui.js?v=bfeb11417de5";

const get = (path) => api("admin/mail" + path);
const post = (path, body, method = "POST") =>
  api("admin/mail/" + path, { method, body });
const btn = (id, text, primary = false) =>
  `<button type="button" class="a-button ${primary ? "a-button--primary" : ""}" data-mc="${id}">${esc(text)}</button>`;
const options = (pairs, value) =>
  pairs
    .map(
      ([k, v]) =>
        `<option value="${esc(k)}" ${k === value ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("");
const input = (id, label, value = "", type = "text", extra = "") =>
  `<label>${esc(label)}<input data-field="${id}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const select = (id, label, pairs, value) =>
  `<label>${label}<select data-field="${id}">${options(pairs, value)}</select></label>`;
const check = (id, label, checked) =>
  `<label class="mc-check"><input type="checkbox" data-field="${id}" ${checked ? "checked" : ""}>${esc(label)}</label>`;
const pill = (status, label) =>
  `<span class="mc-pill mc-${esc(status)}">${esc(label)}</span>`;
const stamp = (value) =>
  value
    ? new Date(
        new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 16)
    : "";
const modes = [
  ["email", "E-poçt ünvanı"],
  ["ids", "İstifadəçi ID-si və ya seçim"],
  ["all", "Bütün müştərilər"],
  ["verified", "E-poçtu təsdiqlənənlər"],
  ["product", "Məhsulu alanlar"],
  ["active", "Aktiv hesablar"],
  ["inactive", "Qeyri-aktiv hesablar"],
  ["loyalty", "Loyallıq səviyyəsi"],
];
const statuses = {
  queued: "Gözləmədə",
  sent: "Göndərildi",
  failed: "Uğursuz oldu",
  blocked: "Bloklandı",
};
const tabs = {
  compose: "Yeni mail",
  templates: "Mail şablonları",
  history: "Göndərilən maillər",
  stats: "Mail statistikası",
  settings: "Mail parametrləri",
};

export async function mailPage(main, heading, access) {
  let meta = await get("");
  if (!access.current()) return;
  main.innerHTML =
    heading +
    `<section class="mc"><nav>${Object.entries(tabs)
      .filter(([k]) => access.create || k !== "compose")
      .map(([k, v]) => btn(k, v))
      .join("")}</nav><div class="mc-panel"></div></section>`;
  const root = main.querySelector(".mc"),
    panel = root.querySelector(".mc-panel");
  const $ = (q) => panel.querySelector(q),
    field = (id) => $(`[data-field="${id}"]`);
  const val = (id) => field(id)?.value.trim();
  let tab,
    rev = 0,
    handlers = {};
  const on = (id, fn) => {
    handlers[id] = fn;
  };
  root.onclick = async (e) => {
    const b = e.target.closest("button[data-mc]");
    if (!b || b.disabled) return;
    const id = b.dataset.mc;
    b.disabled = true;
    try {
      if (Object.hasOwn(tabs, id)) await open(id);
      else await handlers[id]?.();
    } catch (err) {
      toast(err.message, true);
    } finally {
      b.disabled = false;
    }
  };
  async function open(next, refresh = false) {
    const current = ++rev;
    tab = next;
    handlers = {};
    root
      .querySelectorAll("nav button")
      .forEach((b) =>
        b.setAttribute("aria-current", String(b.dataset.mc === tab)),
      );
    panel.innerHTML = '<div class="a-skeleton"></div>';
    if (refresh) meta = await get("");
    if (current !== rev || !access.current()) return;
    if (tab === "history") return history();
    if (tab === "stats") return stats();
    if (tab === "templates") return templates();
    if (tab === "settings") return settings();
    editor();
  }
  function templates() {
    panel.innerHTML = `<div class="mc-row"><h2>Şablonlar</h2>${access.update ? btn("new", "Yeni şablon", true) : ""}</div>
      <div class="mc-cards">${meta.templates.map((t, i) => `<article><div class="mc-row">${pill(t.enabled ? "sent" : "blocked", t.enabled ? "Aktiv" : "Deaktiv")}<small>${t.builtin ? "Avtomatik" : "Manual"}</small></div><h3>${esc(t.name)}</h3><p>${esc(t.content.subject)}</p>${btn("edit" + i, access.update ? "Redaktə et" : "Bax")}</article>`).join("")}</div>`;
    on("new", () => editor(null, {}));
    meta.templates.forEach((t, i) => on("edit" + i, () => editor(null, t)));
  }
  function editor(draft = null, t = null) {
    const c = { ...(draft || t)?.content },
      a = draft?.audience || { mode: "email" };
    const requestId = crypto.randomUUID();
    const example = t?.builtin ? t.id : "message";
    let draftId = draft?.id;
    const enabled = meta.templates.filter((x) => x.enabled);
    const form = t
      ? `<div class="mc-row">${input("name", "Şablonun adı", t.name)}${check("enabled", "Aktiv", t.enabled !== false)}</div>`
      : `<div class="mc-grid">${select("draft", "Qaralamalar", [["", "Yeni məktub"], ...meta.drafts.map((x) => [x.id, x.content.subject || "Adsız"])], draftId)}
      ${select("template", "Şablondan başla", [["", "Şablon seçin"], ...enabled.map((x) => [x.id, x.name])])}
      ${select(
        "category",
        "Göndəriş növü",
        [
          ["campaign", "Kampaniya"],
          ["service", "Xidmət məktubu"],
        ],
        draft?.category,
      )}
      ${select("mode", "Alıcılar", modes, a.mode)}</div>
      <div class="mc-audience"></div><small class="mc-consent"></small>
      ${meta.orders ? input("orderNumber", "Əlaqəli sifariş · istəyə görə", a.orderNumber, "text", 'placeholder="DGN-1234"') : ""}`;
    panel.innerHTML = `<div class="mc-compose"><div class="mc-form">${form}
      ${input("subject", "Mövzu", c.subject, "text", 'maxlength="200" placeholder="Məktubun mövzusu"')}
      <div class="mc-format"><div class="mc-row">${btn("bold", "Qalın")}${btn("italic", "Kursiv")}${btn("link", "Keçid")}${btn("plain", "Mətn rejimi")}</div>
      <div class="mc-edit" role="textbox" aria-label="Məktubun mətni" contenteditable="true"></div><textarea hidden aria-label="Sadə mətn"></textarea></div>
      <details><summary>Dinamik dəyişənlər</summary><p>Əlaqəli sifariş olmadıqda sifariş sahələri boş göstərilir.</p><div class="mc-row">${meta.variables.map((v) => btn("insert" + v, "{{" + v + "}}")).join("")}</div></details>
      <div class="mc-grid">${input("button", "Düymənin mətni", c.button)}${input("url", "HTTPS keçidi və ya {{order_url}}", c.url)}</div>
      ${
        t
          ? ""
          : `<div class="mc-grid">${["image", "file"].map((k) => `<label>${k === "image" ? "Şəkil" : "Fayl"} · 5 MB<input type="file" data-field="${k}" accept="image/jpeg,image/png,image/gif,image/webp${k === "file" ? ",.pdf,.txt" : ""}"><span data-asset="${k}"></span></label>`).join("")}</div>
      ${input("due", "Planlaşdırılan vaxt · yerli saat (istəyə görə)", stamp(draft?.due_at), "datetime-local")}`
      }
      ${access.create ? `<div class="mc-row">${input("testEmail", "Test ünvanı", "", "email")}${btn("test", "Test göndər")}</div>` : ""}
      <div class="mc-row">${t ? btn("back", "Geri") + (access.update ? btn("save", "Şablonu saxla", true) : "") : btn("save", "Qaralama saxla") + btn("send", "Alıcıları yoxla", true)}</div></div>
      <aside><div class="mc-row"><h3>Önizləmə</h3>${btn("desktop", "Desktop")}${btn("mobile", "Mobil")}</div><p class="mc-help">Nümunə məlumatları ilə baxmaq üçün cihaz seçin.</p>
      <iframe title="Məktubun önizləməsi" sandbox="" hidden></iframe></aside></div>`;
    const rich = $(".mc-edit"),
      plain = $("textarea");
    rich.innerHTML = c.html || "";
    rich.onpaste = (e) => {
      e.preventDefault();
      document.execCommand(
        "insertText",
        false,
        e.clipboardData.getData("text/plain"),
      );
    };
    rich.ondrop = (e) => e.preventDefault();
    rich.onkeydown = (e) => {
      if (e.key === "Enter") e.stopPropagation();
    };
    for (const action of ["bold", "italic", "link"])
      on(action, () => {
        if (rich.hidden) return toast("Vizual rejimə keçin.", true);
        const url =
          action === "link" ? window.prompt("HTTPS keçidi", "https://") : null;
        if (action === "link" && !/^https:\/\//i.test(url || "")) return;
        rich.focus();
        document.execCommand(url ? "createLink" : action, false, url);
      });
    on("plain", () => {
      if (plain.hidden) {
        plain.value = rich.innerText;
        plain.hidden = false;
        rich.hidden = true;
      } else {
        rich.innerHTML = esc(plain.value).replaceAll("\n", "<br>");
        rich.hidden = false;
        plain.hidden = true;
      }
      $('[data-mc="plain"]').textContent = plain.hidden
        ? "Mətn rejimi"
        : "Vizual rejim";
    });
    for (const v of meta.variables)
      on("insert" + v, () => {
        const token = "{{" + v + "}}";
        if (!plain.hidden)
          plain.setRangeText(
            token,
            plain.selectionStart,
            plain.selectionEnd,
            "end",
          );
        else {
          rich.focus();
          document.execCommand("insertText", false, token);
        }
      });
    const content = () => ({
      subject: val("subject"),
      html: plain.hidden
        ? rich.innerHTML
        : esc(plain.value).replaceAll("\n", "<br>"),
      button: val("button") || undefined,
      url: val("url") || undefined,
      image: c.image,
      file: c.file,
    });
    for (const device of ["mobile", "desktop"])
      on(device, async () => {
        const frame = $("iframe"),
          help = $(".mc-help");
        const data = await post("preview", { content: content(), example });
        frame.hidden = false;
        frame.style.maxWidth = device === "mobile" ? "360px" : "100%";
        frame.srcdoc = data.html;
        help.textContent = data.subject;
      });
    on("test", () => sendTest(content(), example));
    if (t) {
      on("back", templates);
      on("save", async () => {
        await post("templates", {
          id: t.id,
          name: val("name"),
          enabled: field("enabled").checked,
          content: content(),
        });
        toast("Şablon saxlanıldı.");
        await open("templates", true);
      });
      if (t.id) root.querySelector('[data-mc="desktop"]').click();
      return;
    }
    field("draft").onchange = () =>
      editor(meta.drafts.find((x) => x.id === val("draft")));
    field("template").onchange = () => {
      const tpl = enabled.find((x) => x.id === val("template"));
      if (!tpl) return;
      for (const k of ["subject", "button", "url"])
        field(k).value = tpl.content[k] || "";
      rich.innerHTML = tpl.content.html;
      plain.value = rich.innerText;
    };
    const consent = () => {
      if (field("orderNumber"))
        field("orderNumber").parentElement.hidden =
          val("category") !== "service";
      $(".mc-consent").textContent =
        val("category") === "campaign"
          ? "Yalnız marketinq razılığı olan alıcılar daxil edilir."
          : "Yalnız hesab və xidmət məlumatları üçün. Reklam göndərməyin.";
    };
    field("category").onchange = consent;
    consent();
    let loading = 0;
    for (const k of ["image", "file"]) {
      const status = $(`[data-asset="${k}"]`);
      const attached = (title) => {
        status.innerHTML = c[k]
          ? esc(title) + " " + btn("remove" + k, "Sil")
          : "";
      };
      attached("Əlavə edilib");
      on("remove" + k, () => {
        delete c[k];
        field(k).value = "";
        attached();
      });
      field(k).onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        delete c[k];
        loading++;
        status.textContent = "Yüklənir…";
        try {
          const body = new FormData();
          body.set("file", f);
          const item = await post("assets", body);
          if (k === "image" && !item.mime.startsWith("image/"))
            throw Error("Şəkil seçin.");
          c[k] = item.id;
          attached(item.filename);
        } catch (err) {
          status.textContent = err.message;
        } finally {
          loading--;
        }
      };
    }
    const ids = new Set(a.ids || []);
    function audience() {
      const mode = val("mode"),
        box = $(".mc-audience");
      box.innerHTML =
        mode === "email"
          ? input("email", "Alıcının ünvanı", a.email, "email")
          : mode === "loyalty"
            ? select(
                "tier",
                "Səviyyə",
                [
                  ["standard", "Standart"],
                  ["premium", "Premium"],
                  ["elite", "Elite"],
                  ["vip", "VIP"],
                ],
                a.tier,
              )
            : ["ids", "product"].includes(mode)
              ? `<div class="mc-row">${input("query", mode === "ids" ? "Ad, e-poçt və ya istifadəçi ID-si" : "Məhsul adı və ya ID-si")}${btn("find", "Axtar")}</div><div class="mc-finds"></div><div class="mc-selected"></div>`
              : "";
      if (!["ids", "product"].includes(mode)) return;
      const chosen = $(".mc-selected"),
        found = $(".mc-finds");
      const list = () => {
        if (mode === "product") {
          chosen.innerHTML = input("product", "Məhsul ID-si", a.product);
          return;
        }
        chosen.innerHTML = [...ids]
          .map((id) => btn("drop" + id, id + " ×"))
          .join("");
        for (const id of ids)
          on("drop" + id, () => {
            ids.delete(id);
            list();
          });
      };
      list();
      on("find", async () => {
        const r = await get(
          "/options?type=" + mode + "&q=" + encodeURIComponent(val("query")),
        );
        found.innerHTML =
          r.items
            .map((x, i) =>
              btn(
                "pick" + i,
                x.name +
                  " · " +
                  (x.email ? "#" + x.public_id + " · " + x.email : x.id),
              ),
            )
            .join("") || "Nəticə yoxdur.";
        r.items.forEach((x, i) =>
          on("pick" + i, () => {
            if (mode === "ids") {
              ids.add(x.id);
              list();
            } else field("product").value = x.id;
          }),
        );
      });
    }
    field("mode").onchange = audience;
    audience();
    function read() {
      if (loading) throw Error("Fayl yüklənir.");
      const mode = val("mode");
      return {
        content: content(),
        requestId,
        draftId,
        category: val("category"),
        orderNumber:
          val("category") === "service"
            ? val("orderNumber") || undefined
            : undefined,
        due: val("due") ? new Date(val("due")).toISOString() : undefined,
        audience: {
          mode,
          ids: mode === "ids" ? [...ids] : undefined,
          email: val("email"),
          product: val("product"),
          tier: val("tier"),
        },
      };
    }
    on("save", async () => {
      const v = read();
      draftId = (await post("drafts", v)).id;
      meta = await get("");
      toast("Qaralama saxlanıldı.");
      editor(meta.drafts.find((x) => x.id === draftId));
    });
    on("send", async () => {
      const v = read(),
        count = await post("count", v);
      if (!count.count) return toast("Uyğun alıcı yoxdur.", true);
      await confirm(
        "Göndərişi təsdiqləyin",
        `${count.count} alıcı · ${v.content.subject} · ${v.due ? date(v.due) : "İndi"}`,
        async () => {
          const r = await post("send", { ...v, ...count, confirmed: true });
          toast(r.queued + " məktub növbəyə əlavə edildi.");
          await open("history", true);
        },
      );
    });
  }
  async function sendTest(content, example) {
    await post("test", {
      email: val("testEmail"),
      content,
      example,
      requestId: crypto.randomUUID(),
    });
    toast("Test növbəyə əlavə edildi. Nəticəyə tarixçədə baxın.");
  }
  const historyKey="dg:mail-history:"+access.userId;
  let savedHistory={}, historyTimer;
  try { savedHistory=JSON.parse(sessionStorage.getItem(historyKey))||{}; } catch {}
  const params = new URL(location.href).searchParams;
  if (params.has("order")) savedHistory={page:1,q:params.get("order")};
  async function history(page = savedHistory.page||1, q = savedHistory.q||"") {
    clearTimeout(historyTimer);
    const current = ++rev;
    const data = await get(
      "/history?page=" + page + "&q=" + encodeURIComponent(q),
    );
    if (rev !== current || !access.current()) return;
    const old=field("q");
    const cursor=old && old===document.activeElement ? old.selectionStart : null;
    savedHistory={page,q};
    try{sessionStorage.setItem(historyKey,JSON.stringify(savedHistory));}catch{}
    panel.innerHTML = `<div class="mc-row">${input("q", "Ünvan, mövzu və ya ID", q)}${btn("search", "Axtar / yenilə")}</div>
      <div class="mc-scroll"><table><thead><tr><th>Alıcı</th><th>Məktub</th><th>Göndərən</th><th>Vaxt</th><th>Status</th><th></th></tr></thead><tbody>${data.items.map((x, i) => `<tr><td>${esc(x.customer_name)}<br>${esc(x.recipient)}<small>${esc(x.public_id ? "#" + x.public_id : x.customer_id)}</small></td><td>${x.is_test ? "TEST · " : ""}${esc(x.subject)}<small>${esc(x.order_number)}</small></td><td>${esc(x.actor_name || "Sistem")}</td><td>${date(x.sent_at || (x.status === "queued" ? x.due_at : x.created_at))}<small>${x.attempts} cəhd</small></td><td>${pill(x.status, statuses[x.status])}<small>${esc(x.last_error)}</small></td><td>${access.create && x.kind !== "legacy" && ["failed", "sent"].includes(x.status) ? btn("retry" + i, "Yenidən göndər") : ""}</td></tr>`).join("")}</tbody></table></div>${data.items.length ? "" : "Hələlik göndəriş yoxdur."}
      <div class="mc-row">${page > 1 ? btn("prev", "Əvvəlki") : ""} ${page} ${data.more ? btn("next", "Növbəti") : ""}</div>`;
    const search=field("q");
    search.type="search";
    if(cursor!==null){search.focus();search.setSelectionRange(cursor,cursor);}
    search.oninput=()=>{
      rev++;
      clearTimeout(historyTimer);
      historyTimer=setTimeout(()=>{
        if(tab==="history" && access.current())history(1,search.value).catch(error=>toast(error.message,true));
      },350);
    };
    on("search", () => history(1, val("q")));
    on("prev", () => history(page - 1, q));
    on("next", () => history(page + 1, q));
    data.items.forEach((x, i) =>
      on("retry" + i, () =>
        confirm(
          "Yenidən göndərilsin?",
          x.recipient + " · " + x.subject,
          async () => {
            await post("retry/" + x.id, { requestId: crypto.randomUUID() });
            await history();
          },
        ),
      ),
    );
  }
  async function stats(unit = "day") {
    const current = ++rev;
    const data = await get("/stats?unit=" + unit);
    if (rev !== current) return;
    const report = (rows) =>
      `<div class="mc-scroll"><table><thead><tr><th>Dövr / kampaniya</th><th>Cəmi</th><th>Göndərildi</th><th>Gözləyir</th><th>Uğursuz</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.period || x.subject)} ${x.due_at ? date(x.due_at) : ""}</td><td>${x.total}</td><td>${x.sent}</td><td>${x.queued}</td><td>${x.failed}</td></tr>`).join("")}</tbody></table></div>`;
    panel.innerHTML = `<div class="mc-cards">${[
      ["Cəmi", data.totals.total],
      ["Göndərildi", data.totals.sent],
      ["Uğursuz", data.totals.failed],
      ["Gözləyir", data.totals.queued],
    ]
      .map(([l, v]) => `<article>${l}<h2>${v}</h2></article>`)
      .join(
        "",
      )}</div><p>SMTP çatdırılma və açılma məlumatı təqdim etmir.</p>${select(
      "period",
      "Hesabat dövrü",
      [
        ["day", "Gündəlik"],
        ["week", "Həftəlik"],
        ["month", "Aylıq"],
      ],
      unit,
    )}${report(data.periods)}<h3>Kampaniya nəticələri</h3>${report(data.campaigns)}`;
    field("period").onchange = () =>
      stats(val("period")).catch((e) => toast(e.message, true));
  }
  function settings() {
    const s = meta.settings;
    panel.innerHTML = `<h2>SMTP</h2><div class="mc-row">${pill(meta.configured ? "sent" : "blocked", meta.configured ? "Konfiqurasiya edilib" : "Qoşulmayıb")}${access.update ? btn("check", "Bağlantı və DNS yoxlaması") : ""}</div><div class="mc-dns"></div>
      <fieldset ${access.update ? "" : "disabled"}><div class="mc-grid">${input("sender_name", "Göndərən adı", s.sender_name)}${input("sender_email", "Göndərən e-poçtu", s.sender_email, "email")}${input("reply_to", "Reply-to", s.reply_to, "email")}
      ${input("per_minute", "Bir dəqiqədə cəhd sayı", s.per_minute, "number")}${input("per_day", "24 saatda cəhd sayı", s.per_day, "number")}</div>
      ${check("automatic", "Avtomatik əməliyyat bildirişləri", s.automatic)}${check("campaigns", "Kampaniya məktubları", s.campaigns)}
      ${access.update ? btn("save", "Yadda saxla", true) : ""}</fieldset>
      ${access.create ? `<div class="mc-row">${input("testEmail", "Test ünvanı", "", "email")}${btn("test", "Test göndər")}</div>` : ""}`;
    on("check", async () => {
      const box = $(".mc-dns");
      box.textContent = "Yoxlanılır…";
      const r = await post("check", {});
      const labels = {
        missing: "Tapılmadı",
        present: "Qeyd var",
        selector: "Selektor təyin edilməyib",
        multiple: "Bir neçə qeyd",
        connected: "Bağlantı uğurludur",
        failed: "Bağlantı xətası",
        unknown: "Məlum deyil",
      };
      box.innerHTML = `<p>${esc(r.domain)}</p>${["smtp", "spf", "dkim", "dmarc"].map((k) => pill(["connected", "present"].includes(r[k]) ? "sent" : "blocked", k.toUpperCase() + " · " + labels[r[k]])).join(" ")}`;
    });
    on("save", async () => {
      const v = {};
      for (const k of ["sender_name", "sender_email", "reply_to"])
        v[k] = val(k);
      for (const k of ["per_day", "per_minute"]) v[k] = Number(val(k));
      for (const k of ["automatic", "campaigns"]) v[k] = field(k).checked;
      await post("settings", v, "PUT");
      toast("Saxlanıldı.");
      await open("settings", true);
    });
    on("test", () =>
      sendTest(
        {
          subject: "DIGIONE bağlantı sınağı",
          html: "<p>SMTP sınaq məktubu uğurla göndərildi.</p>",
        },
        "message",
      ),
    );
  }
  await open(params.get("tab")==="history" || !access.create ? "history" : "compose");
}
