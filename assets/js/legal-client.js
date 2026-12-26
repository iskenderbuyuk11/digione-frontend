(() => {
  "use strict";
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const url = (p) => window.DigioneRuntime?.api(p) || "/api/" + p;
  let csrf = "",
    cookieState = null,
    company = null,
    publishedDocuments = new Set(),
    choice = {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
    },
    banner,
    ensuring;
  const hooks = new Map(),
    mounted = new WeakSet();
  async function request(path, options = {}, retry = false) {
    if (options.method && !csrf)
      csrf = (
        await (await fetch(url("auth/csrf"), { credentials: "include" })).json()
      ).csrf;
    const response = await fetch(url("legal/" + path), {
      credentials: "include",
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrf,
        ...options.headers,
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    const body = await response.json();
    if (response.status === 403 && body.code === "CSRF_INVALID" && !retry) {
      csrf = "";
      return request(path, options, true);
    }
    if (!response.ok) {
      const e = new Error(body.error || "Sorğu tamamlanmadı.");
      e.status = response.status;
      throw e;
    }
    if (body.csrf) csrf = body.csrf;
    return body;
  }
  const icon = (n) =>
    `<svg aria-hidden="true"><use href="/assets/icons/lucide.svg?v=leaderboard#${n}"></use></svg>`;
  function toast(text) {
    let n = document.querySelector(".lg-toast");
    if (!n) {
      n = document.createElement("div");
      n.className = "lg-toast";
      n.setAttribute("role", "status");
      document.body.append(n);
    }
    n.textContent = text;
    n.hidden = false;
    clearTimeout(n.timer);
    n.timer = setTimeout(() => (n.hidden = true), 4000);
  }
  function dialog(title, content) {
    const previous = document.activeElement,
      d = document.createElement("dialog");
    d.className = "lg-dialog";
    d.setAttribute("aria-label", title);
    d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="lg-icon-button" data-lg-close aria-label="Bağla">${icon("x")}</button></header><div class="lg-dialog-body">${content}</div>`;
    document.body.append(d);
    d.querySelector("[data-lg-close]").onclick = () => d.close();
    d.addEventListener("close", () => {
      d.remove();
      previous?.isConnected && previous.focus();
    });
    d.addEventListener("click", (e) => {
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          d.close();
      }
    });
    d.showModal();
    return d;
  }
  function sanitize(html) {
    if (window.DOMPurify) return window.DOMPurify.sanitize(html);
    const t = document.createElement("template");
    t.innerHTML = html;
    for (const el of [...t.content.querySelectorAll("*")]) {
      if (
        ![
          "P",
          "H2",
          "H3",
          "H4",
          "STRONG",
          "EM",
          "U",
          "A",
          "UL",
          "OL",
          "LI",
          "BR",
          "BLOCKQUOTE",
          "TABLE",
          "THEAD",
          "TBODY",
          "TR",
          "TH",
          "TD",
        ].includes(el.tagName)
      ) {
        el.replaceWith(...el.childNodes);
        continue;
      }
      for (const a of [...el.attributes])
        if (
          !["id", "href", "title"].includes(a.name) ||
          (a.name === "href" && !/^(https?:|mailto:|\/|#)/i.test(a.value))
        )
          el.removeAttribute(a.name);
    }
    return t.innerHTML;
  }
  async function read(slug, versionId) {
    const d = dialog(
      "Sənəd oxunur",
      `<div class="lg-skeleton"></div><div class="lg-skeleton"></div>`,
    );
    try {
      const { document: v } = await request(
        "documents/" +
          encodeURIComponent(slug) +
          (versionId ? "?version=" + encodeURIComponent(versionId) : ""),
      );
      if (!d.isConnected) return;
      d.querySelector("h2").textContent = v.title;
      d.setAttribute("aria-label", v.title);
      d.querySelector(".lg-dialog-body").innerHTML =
        `<p class="lg-meta">Versiya ${esc(v.version)} · ${new Date(v.effective_at).toLocaleDateString("az-AZ")}</p><article class="lg-prose">${sanitize(v.body_html)}</article><a class="lg-button" href="${esc(url("legal/documents/" + slug + "/pdf?version=" + v.id))}">${icon("download")} PDF yüklə</a>`;
    } catch (e) {
      d.querySelector(".lg-dialog-body").textContent = e.message;
    }
  }
  const groupLabels = {
    account:
      "İstifadə şərtlərini və İstifadəçi qeydiyyat müqaviləsini oxudum və qəbul edirəm.",
    privacy:
      "Məxfilik siyasəti və fərdi məlumatlarımın emalı barədə məlumatla tanış oldum.",
    sale: "Məsafədən satış müqaviləsini və ödəniş şərtlərini oxudum və qəbul edirəm.",
    delivery:
      "Rəqəmsal məhsulların çatdırılması və geri ödəniş qaydaları ilə tanış oldum.",
    topup:
      "Balans artırma, balansdan istifadə və geri ödəniş qaydalarını oxudum və qəbul edirəm.",
    wheel:
      "Şans çarxında iştirak şərtlərini və mükafatlandırma qaydalarını oxudum və qəbul edirəm.",
    streamer:
      "Yayımçı qeydiyyat müqaviləsini və Digione Streamer tərəfdaşlıq şərtlərini oxudum və qəbul edirəm.",
    widget:
      "Reklam widgetlərindən və Digione brend materiallarından istifadə qaydalarını qəbul edirəm.",
    support:
      "Canlı dəstək, AI və məlumatların saxlanılması barədə məlumatla tanış oldum.",
  };
  async function mount(
    container,
    context,
    { idRequired = false, legacyName = false } = {},
  ) {
    container.classList.add("lg-consents");
    container.dataset.legalContext = context;
    container.innerHTML = '<div class="lg-skeleton"></div>';
    const [r, docs] = await Promise.all([
      request("requirements?context=" + context),
      context === "registration" ? request("documents").catch(() => null) : null,
    ]);
    container._legal = r;
    if (!r.enabled && context !== "registration") {
      container.innerHTML = "";
      container.hidden = true;
      return r;
    }
    const missing = r.items.filter((i) => !i.accepted);
    const order = [
      "account",
      "streamer",
      "sale",
      "topup",
      "wheel",
      "widget",
      "delivery",
      "privacy",
      "support",
    ];
    r.groups.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    container.innerHTML = r.groups
      .map(
        (g, index) =>
          `<div class="lg-consent-row"><label class="lg-check"><input type="checkbox" data-lg-group="${esc(g)}" ${legacyName && index === 0 ? 'name="terms"' : ""} required><span>${esc(missing.find((i) => i.group === g)?.label || groupLabels[g] || "Sənəddə göstərilən məqsəd üzrə ayrıca razılıq verirəm.")}</span></label><div class="lg-document-links">${missing
            .filter((i) => i.group === g)
            .map(
              (i) =>
                `<button type="button" data-legal-read="${esc(i.slug)}">${esc(i.title)} <small>v${esc(i.version)}</small></button>`,
            )
            .join("")}</div></div>`,
      )
      .join("");
    if (r.earlyPerformance)
      container.insertAdjacentHTML(
        "beforeend",
        `<label class="lg-check"><input type="checkbox" data-lg-early required><span>${esc(r.earlyPerformance.text)}</span></label>`,
      );
    if (idRequired)
      container.insertAdjacentHTML(
        "beforeend",
        '<label class="lg-check"><input type="checkbox" data-lg-id required><span>Daxil etdiyim oyunçu ID-sinin və digər hesab məlumatlarının düzgün olduğunu təsdiqləyirəm.</span></label>',
      );
    if (context === "registration") {
      const notice = docs?.items?.find((item) => item.slug === "email-notification-policy");
      container._marketing = notice;
      const byEmail = !notice && window.DigioneSite?.integrations?.emailAvailable === true;
      const hint = notice ? "İstəyə bağlıdır"
        : byEmail ? "İstəyə bağlıdır. Abunəliyi e-poçtuna gələn keçidlə təsdiqlə."
        : "İstəyə bağlıdır. Seçimin saxlanacaq. Məktublar yalnız e-poçt təsdiqindən sonra göndəriləcək.";
      container.insertAdjacentHTML(
        "afterbegin",
        `<div class="lg-consent-row">
          <label class="lg-check">
            <input type="checkbox" data-lg-marketing autocomplete="off">
            <span>E-poçt vasitəsilə kampaniyalardan və təkliflərdən xəbərdar olmaq istəyirəm.<small>${hint}</small></span>
          </label>
          ${notice ? '<div class="lg-document-links"><button type="button" data-legal-read="email-notification-policy">Bildiriş siyasəti</button></div>' : ""}
        </div>`,
      );
    }
    return r;
  }
  function collect(container) {
    if (container && !container._legal)
      throw new Error("Sənədlər yüklənir. Bir az gözləyin.");
    const r = container?._legal;
    const optIn = container?.querySelector("[data-lg-marketing]:checked:enabled");
    if (!r?.enabled && !optIn) return { items: [], page: location.pathname };
    for (const n of container.querySelectorAll("input[required]"))
      if (!n.checked) {
        n.reportValidity();
        throw new Error("Tələb olunan sənədləri təsdiqləyin.");
      }
    return {
      items: r.items
        .filter((i) => !i.accepted)
        .map((i) => ({
          versionId: i.version_id,
          hash: i.content_hash,
          accepted: !!container.querySelector(`[data-lg-group="${i.group}"]`)
            ?.checked,
        })),
      page: location.pathname,
      earlyPerformance: !!container.querySelector("[data-lg-early]")?.checked,
      earlyPerformanceHash: r.earlyPerformance?.hash,
      idConfirmed: !!container.querySelector("[data-lg-id]")?.checked,
      marketing: !!(optIn && container._marketing),
      ...(optIn && !container._marketing ? { newsletterConfirmation: true } : {}),
      marketingNotice: optIn && container._marketing
        ? {
            versionId: container._marketing.version_id,
            hash: container._marketing.content_hash,
          }
        : null,
    };
  }
  async function ensure(context, { idRequired = false, save = false } = {}) {
    if (ensuring) return ensuring;
    ensuring = (async () => {
      const r = await request("requirements?context=" + context);
      if (
        !r.enabled ||
        (!r.groups.length && !idRequired && !r.earlyPerformance)
      )
        return { items: [], page: location.pathname };
      return new Promise((resolve, reject) => {
        const d = dialog(
          "Müqavilələr və qaydalar",
          `<p>${context === "support" ? "Canlı dəstək süni intellekt və real operatorlar vasitəsilə təqdim olunur. Müraciətləriniz xidmətin göstərilməsi və təhlükəsizlik məqsədilə məxfilik siyasətinə uyğun saxlanıla bilər." : "Davam etməzdən əvvəl sənədləri oxuyub seçimlərinizi bildirin."}</p><div data-lg-mount></div><p class="lg-error" role="alert"></p><div class="lg-actions"><button type="button" class="lg-button" data-lg-confirm>Təsdiqlə və davam et</button><button type="button" class="lg-button lg-secondary" data-lg-cancel>Geri qayıt</button></div><a href="/legal">Hüquqi məlumatlar</a> · <a href="/profile?tab=legal">Məlumat hüquqları</a>`,
        );
        let done = false;
        mount(d.querySelector("[data-lg-mount]"), context, {
          idRequired,
        }).catch((e) => (d.querySelector(".lg-error").textContent = e.message));
        d.querySelector("[data-lg-cancel]").onclick = () => d.close();
        d.querySelector("[data-lg-confirm]").onclick = async () => {
          try {
            const proof = collect(d.querySelector("[data-lg-mount]"));
            if (save)
              await request("accept", {
                method: "POST",
                body: { context, legal: proof },
              });
            done = true;
            d.close();
            resolve(proof);
          } catch (e) {
            d.querySelector(".lg-error").textContent = e.message;
          }
        };
        d.addEventListener(
          "close",
          () => {
            if (!done) reject(new Error("Müqavilə təsdiqi tamamlanmadı."));
          },
          { once: true },
        );
      });
    })();
    try {
      return await ensuring;
    } finally {
      ensuring = null;
    }
  }
  function contextFor(path, body = {}) {
    let context;
    if (
      path === "auth/customer/register" ||
      (path === "auth/google/start" && body.mode === "register")
    )
      context = "registration";
    else if (["customer/orders", "customer/sandbox-payments", "demo/orders"].includes(path))
      context = "checkout";
    else if (path === "legal/topups" || path === "customer/wallet/topup") context = "topup";
    else if (path === "wheel/spin") context = "wheel";
    else if (path === "streamer/register") context = "streamer-registration";
    else if (path === "streamer/widgets") context = "widget";
    else if (path === "chat/conversations") context = "support";
    return context;
  }
  async function prepareRequest(path, body = {}) {
    const context = contextFor(path, body);
    if (!context) return body;
    const container = [
      ...document.querySelectorAll("[data-legal-context]"),
    ].find((n) => n.dataset.legalContext === context && n.isConnected);
    const proof = container
      ? collect(container)
      : await ensure(context, {
          idRequired:
            context === "checkout" &&
            !!(body.playerId || body.gameAccount?.playerId || Object.values(body.gameAccounts || {}).some(a => a?.playerId)),
          save: false,
        });
    return { ...body, legal: proof };
  }
  async function recover(path, body = {}) {
    const context = contextFor(path, body);
    if (!["registration", "streamer-registration", "support"].includes(context))
      await ensure(path.startsWith("streamer/") ? "streamer-login" : "login", {
        save: true,
      });
    if (context)
      return {
        ...body,
        legal: await ensure(context, {
          save: false,
          idRequired:
            context === "checkout" &&
            !!(body.playerId || body.gameAccount?.playerId || Object.values(body.gameAccounts || {}).some(a => a?.playerId)),
        }),
      };
    return body;
  }
  function applyChoices(next) {
    const previous = choice;
    choice = { necessary: true, ...next };
    for (const [category, set] of hooks)
      for (const hook of set)
        if (choice[category] && !previous[category]) hook.start();
        else if (!choice[category] && previous[category]) hook.stop?.();
    if (!choice.functional)
      for (const k of [
        "digione-theme",
        "dg-streamer-theme",
        "digione-music-volume",
        "digione-notification-muted",
        "digione-support-sound-v1",
        "dg-streamer-sidebar",
        "digione-admin-theme",
      ])
        try {
          localStorage.removeItem(k);
        } catch {}
    window.dispatchEvent(
      new CustomEvent("digione:consent", { detail: { ...choice } }),
    );
  }
  async function saveCookies(next) {
    await request("cookies", {
      method: "POST",
      body: {
        version: cookieState.version,
        functional: !!next.functional,
        analytics: !!next.analytics,
        marketing: !!next.marketing,
      },
    });
    cookieState.choices = { ...next };
    applyChoices(next);
    banner?.remove();
    toast("Cookie seçimləri saxlanıldı.");
  }
  function cookiePreferences() {
    const d = dialog(
      "Cookie seçimləri",
      `<p>Zəruri texniki vasitələr həmişə aktivdir. Digər kateqoriyaları sərbəst seçə bilərsiniz.</p><div class="lg-cookie-options">${[
        [
          "necessary",
          "Zəruri",
          "Giriş, təhlükəsizlik və tələb etdiyiniz səbət funksiyaları.",
        ],
        [
          "functional",
          "Funksional",
          "Görünüş və səs seçimlərinin yadda saxlanması.",
        ],
        [
          "analytics",
          "Analitik",
          "İstifadə statistikası. Hazırda əlavə analitik xidmət qoşulmayıb.",
        ],
        [
          "marketing",
          "Marketinq",
          "Reklam ölçməsi. Hazırda əlavə izləmə xidməti qoşulmayıb.",
        ],
      ]
        .map(
          ([k, t, b]) =>
            `<label class="lg-check"><input type="checkbox" name="${k}" ${choice[k] ? "checked" : ""} ${k === "necessary" ? "disabled" : ""}><span><b>${t}</b><small>${b}</small></span></label>`,
        )
        .join(
          "",
        )}</div><details><summary>Texniki inventar</summary>${(cookieState?.inventory || []).map((i) => `<p><b>${esc(i.name)}</b> · ${esc(i.purpose)}<br><small>${esc(i.duration)}</small></p>`).join("")}</details><div class="lg-actions"><button class="lg-button" type="button" data-lg-cookie-save>Seçimləri saxla</button><button class="lg-button lg-secondary" type="button" data-lg-cookie-necessary>Yalnız zəruri olanlar</button></div><button type="button" class="lg-link" data-legal-read="cookie-policy">Cookie siyasəti</button>`,
    );
    d.classList.add("lg-cookie-dialog");
    const save = async (next) => {
      try {
        await saveCookies(next);
        d.close();
      } catch (e) {
        toast(e.message);
      }
    };
    d.querySelector("[data-lg-cookie-save]").onclick = () =>
      save(
        Object.fromEntries(
          ["functional", "analytics", "marketing"].map((k) => [
            k,
            d.querySelector(`[name="${k}"]`).checked,
          ]),
        ),
      );
    d.querySelector("[data-lg-cookie-necessary]").onclick = () =>
      save({ functional: false, analytics: false, marketing: false });
  }
  function cookieBanner() {
    banner = document.createElement("aside");
    banner.className = "lg-cookie-banner";
    banner.setAttribute("aria-label", "Cookie seçimləri");
    banner.setAttribute("aria-describedby", "lg-cookie-description");
    banner.innerHTML = `<div class="lg-cookie-heading"><span class="lg-cookie-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 12.7A9 9 0 1 1 11.3 3a4 4 0 0 0 5.2 5.2 4 4 0 0 0 4.3 4.5Z"/><path d="M7.5 8h.01M7 14h.01M12 17h.01M12 11h.01M16 14h.01" stroke-width="3"/></svg></span><div><span class="lg-cookie-eyebrow">SEÇİM SİZİNDİR</span><strong>Məxfiliyiniz önəmlidir.</strong></div></div><p id="lg-cookie-description">Saytın işləməsi üçün zəruri cookie-lərdən istifadə edirik. Görünüş, analitika və marketinq seçimlərini özünüz idarə edə bilərsiniz.</p><div class="lg-cookie-buttons"><button type="button" class="lg-button" data-cookies="all">Hamısını qəbul et</button><button type="button" class="lg-button lg-secondary" data-cookies="necessary">Yalnız zəruri olanlar</button></div><div class="lg-cookie-footer"><button type="button" class="lg-link" data-legal-read="cookie-policy">Cookie siyasəti</button><button type="button" class="lg-cookie-customize" data-cookies="custom">Seçimləri fərdiləşdir <span aria-hidden="true">↗</span></button></div>`;
    document.body.append(banner);
    banner.onclick = async (e) => {
      const value = e.target.closest("[data-cookies]")?.dataset.cookies;
      if (!value) return;
      if (value === "custom") return cookiePreferences();
      try {
        await saveCookies({
          functional: value === "all",
          analytics: value === "all",
          marketing: value === "all",
        });
      } catch (err) {
        toast(err.message);
      }
    };
  }
  async function profile(container, { streamer = false } = {}) {
    const names = {
      access: "Məlumatların əldə edilməsi",
      rectification: "Düzəliş",
      erasure: "Silinmə",
      objection: "Emala etiraz",
      received: "Qəbul edilib",
      verifying: "Şəxsiyyət yoxlanılır",
      processing: "Araşdırılır",
      completed: "Tamamlanıb",
      declined: "Əsaslandırılmış imtina",
      contract: "Müqavilə qəbulu",
      acknowledgement: "Məlumatla tanışlıq",
      consent: "Ayrıca razılıq",
      login: "Hesaba giriş",
      registration: "Qeydiyyat",
      checkout: "Sifariş",
      topup: "Balans artırma",
      wheel: "Şans çarxı",
      widget: "Widget lisenziyası",
      support: "Canlı dəstək",
      "streamer-login": "Yayımçı girişi",
      "streamer-registration": "Yayımçı qeydiyyatı",
    };

    container.innerHTML = '<div class="lg-skeleton"></div>';
    try {
      const d = await request("me" + (streamer ? "?audience=streamer" : ""));
      const update = d.requirements.items.some(i => !i.accepted);
      const cookies = '<button class="lg-button lg-secondary" type="button" data-cookie-preferences>Cookie seçimləri</button>';
      const review = update ? '<button type="button" class="lg-button" data-lg-update>Yenilənmiş sənədlərə bax</button>' : "";
      container.innerHTML = streamer ? `<section class="lg-profile"><h2>Müqavilələr və məxfilik</h2>
        <p>Qəbul tarixçəniz, cari sənədlər və məxfilik seçimləriniz.</p>${review}
        <div class="lg-table-wrap"><table><thead><tr><th>Sənəd</th><th>Versiya</th><th>Qəbul tarixi</th><th>Əməliyyat</th></tr></thead><tbody>${d.items.map((i) => `<tr><td><button type="button" data-legal-read="${esc(i.slug)}" data-legal-version="${i.version_id}">${esc(i.title)}</button><small>${esc(names[i.kind] || i.kind)}</small></td><td>${esc(i.version)}</td><td>${new Date(i.accepted_at).toLocaleString("az-AZ")}</td><td>${esc(i.operation_id || names[i.context] || i.context)}</td></tr>`).join("") || '<tr><td colspan="4">Hələ qəbul qeydi yoxdur.</td></tr>'}</tbody></table></div>${cookies}</section>` :
        `<div class="cd-privacy">
          <section class="cd-surface cd-documents">
            <h2>${icon("file-check")}Qəbul tarixçəsi <span>${d.items.length}</span></h2>
            ${review}
            ${d.items.length ? `<ul>${d.items.map(i => `<li>
              <button type="button" data-legal-read="${esc(i.slug)}" data-legal-version="${esc(i.version_id)}">
                <span class="cd-tile">${icon("file-text")}</span>
                <span><b>${esc(i.title)}</b>
                  <small>${esc(names[i.kind] || i.kind)} · Versiya ${esc(i.version)}</small>
                  <small>${new Date(i.accepted_at).toLocaleString("az-AZ",{timeZone:"Asia/Baku"})} · ${esc(i.operation_id || names[i.context] || i.context)}</small>
                </span>${icon("chevron-right")}
              </button>
            </li>`).join("")}</ul>` : "<p>Hələ qəbul qeydi yoxdur.</p>"}
            <a class="cd-button cd-button--soft" href="/legal">Bütün hüquqi sənədlər ${icon("arrow-up-right")}</a>
          </section>
          <div class="cd-privacy-side">
            <section class="cd-surface">
              <h2>${icon("sliders-horizontal")}Məxfilik seçimləri</h2>
              <label class="cd-consent"><input type="checkbox" data-profile-marketing ${d.preferences?.allowed ? "checked" : ""}>
                <span>Kampaniya və yeniliklər barədə e-poçt almaq istəyirəm.</span>
              </label>
              <div class="cd-privacy-actions">${cookies}<button type="button" class="lg-button lg-secondary" data-legal-read="email-notification-policy">Bildiriş siyasəti</button></div>
            </section>
            <section class="cd-surface">
              <h2>${icon("lock-keyhole")}Məlumat hüquqları</h2>
              <details><summary>${icon("send")}Yeni müraciət ${icon("chevron-down")}</summary>
                <p>Müraciət hesabınıza bağlanır. Silinmə və saxlama öhdəlikləri fərdi araşdırılır.</p>
                <form data-rights-form>
                  <label>Müraciətin növü<select name="kind">
                    <option value="access">Məlumatlarımın əldə edilməsi</option>
                    <option value="rectification">Düzəliş</option>
                    <option value="erasure">Silinmə</option>
                    <option value="objection">Etiraz / emalın məhdudlaşdırılması</option>
                  </select></label>
                  <label>İzah<textarea name="message" required minlength="10" maxlength="4000" rows="4" placeholder="Ən azı 10 simvol"></textarea></label>
                  <button class="cd-button cd-button--primary">Müraciət göndər</button>
                </form>
              </details>
              ${d.requests.map(r => `<article><strong>${esc(names[r.kind] || r.kind)}</strong>
                <small>${esc(names[r.status] || r.status)} · ${new Date(r.created_at).toLocaleDateString("az-AZ")}</small>
                <p>${esc(r.response)}</p></article>`).join("")}
            </section>
          </div>
        </div>`;
      container
        .querySelector("[data-lg-update]")
        ?.addEventListener("click", async () => {
          try {
            await ensure(streamer ? "streamer-login" : "login", { save: true });
            profile(container, { streamer });
          } catch (e) {
            toast(e.message);
          }
        });
      container
        .querySelector("[data-profile-marketing]")
        ?.addEventListener("change", async (e) => {
          const allowed = e.target.checked;
          e.target.disabled = true;
          try {
            const notice = allowed
              ? (await request("documents")).items.find(
                  (i) => i.slug === "email-notification-policy",
                )
              : null;
            await request("me/marketing", {
              method: "POST",
              body: {
                allowed,
                versionId: notice?.version_id,
                hash: notice?.content_hash,
              },
            });
            toast(
              allowed
                ? "Marketinq seçimi saxlanıldı."
                : "Marketinq razılığı geri götürüldü.",
            );
          } catch (err) {
            e.target.checked = !allowed;
            toast(err.message);
          } finally {
            e.target.disabled = false;
          }
        });
      container
        .querySelector("[data-rights-form]")
        ?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          if (!f.reportValidity()) return;
          const b = f.querySelector("button");
          b.disabled = true;
          try {
            const r = await request("me/requests", {
              method: "POST",
              body: Object.fromEntries(new FormData(f)),
            });
            toast("Müraciət qeydə alındı: " + r.request.id);
            await profile(container, { streamer });
          } catch (err) {
            toast(err.message);
          } finally {
            b.disabled = false;
          }
        });
    } catch (e) {
      container.textContent = e.message;
    }
  }
  function footerTraderMarkup(company) {
    if (!company) return "";
    const present = value => typeof value === "string" && value.trim();
    const copyButton = (label, value) =>
      `<button type="button" data-lg-requisite-copy="${esc(value)}" aria-label="${label} kopyala" title="${label} kopyala">${icon("copy")}</button>`;
    const extra = [
      ["Hüquqi status", company.status, "file-text", false],
      ["Ünvan", company.address, "map-pin", true],
      ["E-poçt", company.email, "mail", true],
      ["Telefon", company.phone, "phone", true],
    ].filter(([, value]) => present(value));
    return `<section class="lg-footer-trader" aria-label="Satıcı rekvizitləri">
      <h4>Rekvizitlər</h4>
      <div class="lg-trader-identity">
        ${present(company.legalName) ? `<span class="lg-trader-name">${esc(company.legalName)}</span>` : ""}
        ${present(company.taxId) ? `<div class="lg-trader-tax"><span>VÖEN <strong>${esc(company.taxId)}</strong></span>${copyButton("VÖEN", company.taxId)}</div>` : ""}
      </div>
      <details class="lg-trader-details">
        <summary>Ətraflı rekvizitlər ${icon("chevron-down")}</summary>
        ${extra.length ? `<dl>${extra.map(([label, value, glyph, copy]) =>
          `<div><dt>${icon(glyph)}${label}</dt><dd><span>${esc(value)}</span>${copy ? copyButton(label, value) : ""}</dd></div>`
        ).join("")}</dl>` : ""}
        <a href="/legal#sahibkar">Tam rekvizitlər ${icon("arrow-up-right")}</a>
      </details>
      <p data-lg-copy-status role="status"></p>
    </section>`;
  }
  function enhance() {
    for (const form of document.querySelectorAll(
      "form[data-checkout-form],form[data-demo-form],form[data-funding],form[data-qb-details]",
    )) {
      if (mounted.has(form)) continue;
      mounted.add(form);
      const context = form.matches("[data-demo-form],[data-funding]") ? "topup" : "checkout",
        old = form.querySelector(".qb-terms");
      const container = document.createElement("div");
      const submit = form.querySelector('[type="submit"]');
      if (!submit) continue;
      submit.before(container);
      const disabled = submit.disabled;
      const checkoutForm = form.matches("[data-checkout-form],[data-funding]");
      if (checkoutForm) form.dataset.checkoutLegalLoading = "true";
      submit.disabled = true;
      mount(container, context, {
        idRequired:
          !!form.elements.playerId ||
          !!document.querySelector(".pg-lookup input[required]"),
        legacyName: !!old,
      })
        .then((r) => {
          if (r.enabled) old?.remove();
          else container.remove();
          if (checkoutForm) {
            delete form.dataset.checkoutLegalLoading;
            submit.disabled = form.dataset.checkoutReady !== "true";
          } else submit.disabled = disabled;
        })
        .catch((e) => {
          container.innerHTML =
            '<p class="lg-error">' + esc(e.message) + "</p>";
        });
    }

    // Only the page's actual footer can receive legal information. A nested
    // account panel, dialog or card may also contain a semantic footer.
    const footer =
      document.querySelector(
        "[data-site-footer], footer.dg-site-footer, footer.community-footer, footer.dg-footer, footer.site-footer",
      ) || document.querySelector("body > footer");
    if (footer && !footer.querySelector("[data-legal-footer]")) {
      const col = document.createElement("section");
      col.dataset.legalFooter = "";
      col.className = "lg-footer";
      col.innerHTML = `<h3>Hüquqi məlumatlar</h3><nav>${[
        ["terms", "İstifadə şərtləri"],
        ["privacy", "Məxfilik siyasəti"],
        ["registration-agreement", "Qeydiyyat müqaviləsi"],
        ["sales-agreement", "Məsafədən satış müqaviləsi"],
        ["refund-policy", "Geri ödəniş siyasəti"],
        ["cookie-policy", "Cookie siyasəti"],
        ["campaign-rules", "Kampaniya qaydaları"],
      ]
        .filter(([slug]) => publishedDocuments.has(slug))
        .map(([s, t]) => `<a href="/legal/${s}">${t}</a>`)
        .join(
          "",
        )}<a href="/legal">Bütün hüquqi sənədlər</a><button type="button" data-cookie-preferences>Cookie seçimləri</button></nav>${footerTraderMarkup(company)}`;
      const grid = footer.querySelector(".dc-footer-grid");
      if (grid) {
        col.classList.add("lg-footer--column");
        grid.append(col);
      } else footer.append(col);
    }
    for (const form of document.querySelectorAll(
      'form[data-account-auth],form[data-auth="register"]',
    )) {
      const register =
        form.dataset.accountAuth === "register" ||
        form.dataset.auth === "register";
      if (!register || mounted.has(form)) continue;
      mounted.add(form);
      const old = form
        .querySelector('input[name="terms"]')
        ?.closest(".dg-auth-consent, .check-label");
      if (!old) continue;
      const c = document.createElement("div");
      old.before(c);
      const buttons = [
        ...form.querySelectorAll('button[type="submit"],button:not([type])'),
      ].map((b) => ({ b, disabled: b.disabled }));
      buttons.forEach(({ b }) => (b.disabled = true));
      mount(
        c,
        form.dataset.auth === "register"
          ? "streamer-registration"
          : "registration",
        { legacyName: true },
      )
        .then((r) => {
          if (r.enabled) old.remove();
          else if (c.dataset.legalContext !== "registration") c.remove();
        })
        .catch((e) => {
          c.innerHTML = `<p class="lg-error">${esc(e.message)}. Səhifəni yeniləyin.</p>`;
        })
        .finally(() =>
          buttons.forEach(({ b, disabled }) => (b.disabled = disabled)),
        );
    }
  }
  let companyRequest;
  function companyDetails() {
    return (companyRequest ??= request("company").catch((error) => {
      companyRequest = null;
      throw error;
    }));
  }
  window.DigioneLegal = Object.freeze({
    companyDetails,
    request,
    url,
    esc,
    icon,
    read,
    mount,
    collect,
    ensure,
    prepareRequest,
    recover,
    profile,
    toast,
    dialog,
    sanitize,
    cookiePreferences,
    allows: (category) => choice[category] === true,
    register(category, start, stop) {
      if (!["functional", "analytics", "marketing"].includes(category))
        throw new Error("Unknown consent category");
      const h = { start, stop };
      if (!hooks.has(category)) hooks.set(category, new Set());
      hooks.get(category).add(h);
      if (choice[category]) start();
      return () => {
        hooks.get(category).delete(h);
        stop?.();
      };
    },
  });
  document.addEventListener("click", async (e) => {
    const copy = e.target.closest("[data-lg-requisite-copy]");
    if (copy) {
      const status = copy.closest(".lg-footer-trader").querySelector("[data-lg-copy-status]");
      try {
        await navigator.clipboard.writeText(copy.dataset.lgRequisiteCopy);
        status.textContent = "Kopyalandı.";
        status.removeAttribute("data-error");
        copy.innerHTML = icon("circle-check");
        copy.dataset.copied = "true";
        clearTimeout(copy.copyFeedbackTimer);
        copy.copyFeedbackTimer = setTimeout(() => {
          copy.innerHTML = icon("copy");
          delete copy.dataset.copied;
        }, 1600);
      } catch {
        status.textContent = "Kopyalama mümkün olmadı. Mətni seçib kopyalayın.";
        status.dataset.error = "true";
      }
      return;
    }
    const readButton = e.target.closest("[data-legal-read]");
    if (readButton) {
      e.preventDefault();
      read(readButton.dataset.legalRead, readButton.dataset.legalVersion);
    }
    if (e.target.closest("[data-cookie-preferences]")) {
      e.preventDefault();
      cookiePreferences();
    }
  });
  async function init() {
    try {
      cookieState = await request("cookies");
      applyChoices(cookieState.choices || choice);
      if (!cookieState.choices) cookieBanner();
      const c = await companyDetails();
      company = c.company;
      publishedDocuments = new Set(c.documentSlugs || []);
      enhance();
      let scheduled = false;
      new MutationObserver(() => {
        if (!scheduled) {
          scheduled = true;
          requestAnimationFrame(() => {
            scheduled = false;
            enhance();
          });
        }
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {
      toast("Məxfilik seçimləri yüklənmədi. Könüllü xidmətlər bağlıdır.");
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
