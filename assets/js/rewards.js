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
  const iconMap = {
    users: "user-round-plus",
    "calendar-check": "zap",
    trophy: "star",
    coins: "wallet-cards",
    "list-checks": "circle-check",
    "disc-3": "target",
    "share-2": "send",
  };
  const icon = (n) =>
    `<svg aria-hidden="true" class="dg-icon"><use href="/assets/icons/lucide.svg?v=ux-20261209#${esc(iconMap[n] || n || "gift")}"></use></svg>`;
  const money = (n) =>
    (Number(n || 0) / 100).toFixed(2).replace(".", ",") + " ₼";
  const date = (v) =>
    v
      ? new Date(v).toLocaleString("az-AZ", {
          timeZone: "Asia/Baku",
          dateStyle: "short",
          timeStyle: "short",
        })
      : "Hələ müəyyən edilməyib";
  let cached;
  const load = () =>
    (cached ??= window.DigioneApi.request("rewards").catch((e) => {
      cached = null;
      throw e;
    }));
  document.addEventListener("digione:auth-change", () => {
    cached = null;
  });
  function wheelSvg(prizes = [], settings = {}) {
    const list = prizes.filter((p) => p.active && p.weight !== 0),
      n = list.length;
    if (!n) return '<div class="rw-wheel-empty">Mükafatlar hazırlanır</div>';
    const paths = list
      .map((p, i) => {
        const a = ((-90 - 180 / n) * Math.PI) / 180,
          b = ((-90 + 180 / n) * Math.PI) / 180,
          r = 211;
        const color = /^#[a-f0-9]{6}$/i.test(p.color)
          ? p.color
          : i % 2
            ? "#191919"
            : "#ffd600";
        const rgb = color
          .slice(1)
          .match(/../g)
          .map((c) => parseInt(c, 16));
        const ink =
          rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 140
            ? "#151515"
            : "#fff";
        return `<g transform="rotate(${(i * 360) / n} 250 250)"><path d="M250 250L${250 + r * Math.cos(a)} ${250 + r * Math.sin(a)}A211 211 0 ${n === 1 ? 1 : 0} 1 ${250 + r * Math.cos(b)} ${250 + r * Math.sin(b)}Z" fill="${color}" stroke="#ffffff30"/><text x="250" y="98" fill="${ink}" text-anchor="middle" font-size="15" font-weight="800">${esc(p.short || p.name).slice(0, 40)}</text><text x="250" y="120" fill="${ink}" opacity=".7" text-anchor="middle" font-size="10">${esc({ bonus: "BONUS", coupon: "KUPON", uc: "PUBG UC", empty: "YENİ ŞANS" }[p.kind] || "MÜKAFAT")}</text></g>`;
      })
      .join("");
    const logo = /^\/(assets|uploads)\/[a-zA-Z0-9_./-]+$/.test(
      settings.logo || "",
    )
      ? settings.logo
      : "/assets/brands/digione-mark-light.png";
    return `<svg viewBox="0 0 500 500" class="rw-wheel-svg" role="img" aria-label="Şans çarxının mükafat sektorları"><circle cx="250" cy="256" r="235" fill="#080808"/><circle cx="250" cy="250" r="233" fill="#181818" stroke="#ffd600" stroke-width="6"/><g class="rw-wheel-disc">${paths}</g><circle cx="250" cy="250" r="213" fill="none" stroke="#ffd60070" stroke-width="2"/><circle cx="250" cy="250" r="53" fill="#111" stroke="#ffd600" stroke-width="4"/><image href="${esc(window.DigioneRuntime?.asset(logo) || logo)}" x="219" y="219" width="62" height="62"/>${Array.from({ length: 32 }, (_, i) => `<circle cx="${250 + 224 * Math.cos((i * Math.PI) / 16)}" cy="${250 + 224 * Math.sin((i * Math.PI) / 16)}" r="2" fill="#ffe675"/>`).join("")}</svg>`;
  }
  function cards(systems, compact = false) {
    return `<div class="rw-grid ${compact ? "rw-grid--compact" : ""}">${systems.map((s, i) => `<article class="rw-card rw-card--${i}"><div class="rw-card-art" aria-hidden="true"><span></span><span></span>${icon(s.icon)}</div><span class="rw-tag">${s.enabled ? "Aktiv" : s.id === "wheel" ? "Tezliklə" : "Deaktiv"}</span><h2>${esc(s.title)}</h2><p>${esc(s.description)}</p>${s.url || s.enabled ? `<a class="rw-link" href="${esc(s.url || "/rewards#rp-" + s.id)}">Bölməyə bax ${icon("arrow-up-right")}</a>` : ""}</article>`).join("")}</div>`;
  }
  const historyRequests = new WeakMap();
  async function history(host, page = 1) {
    const request = Symbol();
    historyRequests.set(host, request);
    host.innerHTML =
      '<div class="rw-skeleton" role="status">Tarixçə yüklənir…</div>';
    try {
      const d = await window.DigioneApi.request("rewards/history?page=" + page);
      if (!host.isConnected || historyRequests.get(host) !== request) return;
      host.innerHTML = d.items.length
        ? `<div class="rw-history-list">${d.items.map((r) => `<article><span class="rw-history-icon">${icon("gift")}</span><div><strong>${esc(r.prize.name)}</strong><small>${date(r.created_at)}</small></div><span class="rw-tag">${esc({ none: r.prize.kind === "empty" ? "Nəticə qeydə alınıb" : "Qeydə alınıb", unclaimed: "Tələb gözlənilir", requested: "Tələb göndərilib" }[r.claim_status] || r.claim_status)}</span></article>`).join("")}</div><div class="rw-pagination"><button ${page === 1 ? "disabled" : ""} data-rw-page="${page - 1}">Əvvəlki</button><span>${page} / ${Math.max(1, Math.ceil(d.total / 10))}</span><button ${page * 10 >= d.total ? "disabled" : ""} data-rw-page="${page + 1}">Növbəti</button></div>`
        : `<div class="rw-empty">${icon("gift")}<h3>İlk mükafatın üçün yer hazırdır</h3><p>Əvvəlki iştirakların və qazandığın mükafatlar burada görünəcək.</p></div>`;
      host
        .querySelectorAll("[data-rw-page]")
        .forEach(
          (b) => (b.onclick = () => history(host, Number(b.dataset.rwPage))),
        );
    } catch (e) {
      if (!host.isConnected || historyRequests.get(host) !== request) return;
      host.innerHTML = `<p role="alert">${esc(e.message)}</p><button class="rw-link" data-rw-retry>Yenidən yoxla</button>`;
      host.querySelector("button").onclick = () => history(host, page);
    }
  }
  async function mountProfile(host, isCurrent = () => true) {
    host.innerHTML =
      '<div class="rw-skeleton" role="status">Mükafatlar yüklənir…</div>';
    try {
      const d = await load();
      if (!host.isConnected || !isCurrent()) return;
      host.innerHTML = `<div class="cd-bar"><h2>${icon("trophy")}Mükafat proqramları</h2>
        <a class="cd-button cd-button--soft" href="/rewards">Bütün mükafatlara bax ${icon("arrow-up-right")}</a></div>
        ${cards(d.systems, true)}
        <section class="cd-surface"><h2>${icon("history")}Şans çarxının tarixçəsi</h2><div data-rw-history></div></section>`;
      await history(host.querySelector("[data-rw-history]"));
    } catch (e) {
      if (!host.isConnected || !isCurrent()) return;
      host.innerHTML = `<p role="alert">${esc(e.message)}</p><button class="rw-link">Yenidən yoxla</button>`;
      host.querySelector("button").onclick = () =>
        mountProfile(host, isCurrent);
    }
  }
  window.DigioneRewards = Object.freeze({
    load,
    cards,
    history,
    mountProfile,
    wheelSvg,
  });
  const root = document.querySelector("[data-rewards-root]");
  if (!root) return;
  const wheel = location.pathname.replace(/\/$/, "") === "/rewards/wheel";
  async function render() {
    root.innerHTML =
      '<div class="rw-skeleton" role="status">Mükafat mərkəzi yüklənir…</div>';
    try {
      if (!wheel && window.DigioneRewardProgram) {
        const overview = await load();
        window.DigioneRewardProgram.mount(
          root,
          overview.systems.find((s) => s.id === "wheel"),
          history,
          overview.systems,
        );
        return;
      }
      const [d, catalog] = await Promise.all([
        load(),
        wheel ? window.DigioneApi.request("wheel/catalog") : null,
      ]);
      document.title = (wheel ? "Şans çarxı" : "Mükafatlar") + " — Digione";
      const stats = `<div class="rw-stats"><div><span>Bonus balansın</span><strong>${d.authenticated ? money(d.bonusBalancePoints) : "—"}</strong><small>100 bonus xalı = 1 AZN</small></div><div><span>Qazanılmış mükafatlar</span><strong>${d.rewardCount ?? "—"}</strong><small>${d.authenticated ? "Hesabının real tarixçəsindən" : "Məlumat üçün hesabına daxil ol"}</small></div><a href="/rewards#rw-history">${icon("history")}Mükafat tarixçəsi ${icon("arrow-down")}</a></div>`;
      const header = `<header class="rw-hero"><div><span class="rw-eyebrow">DIGIONE MÜKAFATLAR</span><h1>${wheel ? esc(catalog.settings.title) : "Mükafatlar"}</h1><p>${wheel ? esc(catalog.settings.description) : "Mükafatların, bonusların və gələcək imkanların üçün vahid mərkəz."}</p><span class="rw-tag">Tezliklə</span></div><div class="rw-hero-art" aria-hidden="true">${icon(wheel ? "disc-3" : "gift")}<i></i><i></i></div></header>`;
      root.innerHTML = `<a class="rw-back" href="${wheel ? "/rewards" : "/"}">${icon("arrow-left")}${wheel ? "Mükafatlara qayıt" : "Mağazaya qayıt"}</a>${header}${wheel ? "" : stats}${wheel ? wheelContent(d, catalog) : cards(d.systems)}<section id="rw-history" class="rw-section"><div class="rw-section-head"><div><span class="rw-eyebrow">SƏNİN KOLLEKSİYAN</span><h2>Mükafat tarixçəsi</h2></div></div><div data-rw-history></div></section>${wheel ? faq() : ""}`;
      if (d.authenticated)
        await history(root.querySelector("[data-rw-history]"));
      else
        root.querySelector("[data-rw-history]").innerHTML =
          `<div class="rw-empty">${icon("lock-keyhole")}<h3>Mükafatların hesabına özəldir</h3><p>Bonus balansını və əvvəlki iştiraklarını görmək üçün daxil ol.</p><a class="rw-link rw-link--cta" href="/login?next=${encodeURIComponent(location.pathname)}">Hesabına daxil ol ${icon("arrow-right")}</a></div>`;
    } catch (e) {
      root.innerHTML = `<div class="rw-empty"><h1>Məlumat yüklənmədi</h1><p role="alert">${esc(e.message)}</p><button class="rw-link rw-link--cta">Yenidən yoxla</button></div>`;
      root.querySelector("button").onclick = () => {
        cached = null;
        render();
      };
    }
  }
  function wheelContent(d, c) {
    const s = c.settings,
      w = d.wheel,
      r = w?.eligibility;
    return `<div class="rw-wheel-layout"><section class="rw-wheel-panel"><div class="rw-stage"><div class="rw-stage-glow" aria-hidden="true"></div><div class="rw-pointer" aria-hidden="true"></div>${wheelSvg(c.prizes, s)}</div><button class="rw-spin" disabled>${icon("lock-keyhole")}${esc(s.buttonText)}</button><p class="rw-status" role="status">${esc(s.statusMessage)}</p><span class="rw-caption">Real iştirak və mükafatlandırma hazırda deaktivdir.</span></section><aside class="rw-eligibility"><span class="rw-eyebrow">İŞTİRAK BƏLƏDÇİSİ</span><h2>Növbəti imkanına hazır ol.</h2><div class="rw-allowance"><div><span>Mövcud fırlatma sayı</span><strong>0</strong></div><span class="rw-tag">Tezliklə</span></div>${[
      [
        "Gündəlik alış-veriş",
        r?.dailyCents,
        r?.dailyTargetCents ?? s.dailyMinimum * 100,
      ],
      [
        "Həftəlik alış-veriş",
        r?.weeklyCents,
        r?.weeklyTargetCents ?? s.weeklyMinimum * 100,
      ],
    ]
      .map(([label, value, target]) => {
        const safeTarget = Math.max(1, target || 1);
        const safeValue = Math.min(value || 0, safeTarget);
        const pct = Math.round((safeValue / safeTarget) * 100);
        return `<div class="rw-progress"><div><strong>${label}</strong><span>${value == null ? "—" : money(value)} / ${money(target)}</span></div><div class="rw-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${safeTarget}" aria-valuenow="${safeValue}"><span style="width:${pct}%"></span></div></div>`;
      })
      .join(
        "",
      )}<dl><div><dt>Növbəti iştirak vaxtı</dt><dd>${date(w?.nextAvailableAt || s.startsAt)}</dd></div><div><dt>Son mükafat</dt><dd>${esc(w?.lastReward?.prize.name || "Hələ yoxdur")}</dd></div><div><dt>Gündəlik / həftəlik limit</dt><dd>${s.dailyLimit} / ${s.weeklyLimit}</dd></div></dl><p>Yalnız tamamlanmış və ödənilmiş alışlar hesablanır. ${s.eligibilityRule === "both" ? "Hər iki şərt" : "Gündəlik və ya həftəlik şərtdən biri"} tələb olunur.</p><a class="rw-link rw-link--cta" href="${esc(s.legalDocument)}">Mükafatlandırma qaydaları ${icon("arrow-up-right")}</a></aside></div><section class="rw-section"><div class="rw-section-head"><div><span class="rw-eyebrow">MÜKAFAT FONDU</span><h2>Mükafatları kəşf et</h2><p>Hazırkı konfiqurasiya göstərilir. Sistem açılana qədər heç bir real mükafat verilmir.</p></div></div><div class="rw-prize-list">${c.rules.map((p) => `<article><div class="rw-prize-top"><span class="rw-prize-icon">${icon("gift")}</span><b>${p.probability}%</b></div><strong>${esc(p.name)}</strong><div class="rw-bar"><span style="width:${Math.min(100, Math.max(4, Number(p.probability || 0)))}%"></span></div></article>`).join("")}</div></section>`;
  }
  function faq() {
    return `<section class="rw-section rw-faq"><div class="rw-section-head"><div><span class="rw-eyebrow">BİLMƏK İSTƏDİKLƏRİN</span><h2>Qaydalar və suallar</h2></div></div><div class="rw-faq-list">${[
      [
        "Nə vaxt fırlada biləcəyəm?",
        "Sistem hazırda hazırlanır. Real iştirak ayrıca aktivləşdirmə və hüquqi təsdiqdən sonra açılacaq.",
      ],
      [
        "Hansı alışlar nəzərə alınır?",
        "Tamamlanmış və ödənilmiş sifarişlər. Balans artırma, ləğv edilmiş və geri qaytarılmış sifarişlər hesablanmır. Hesablama Bakı vaxtı ilə aparılır.",
      ],
      [
        "Əvvəlki mükafatlarım saxlanılır?",
        "Bəli. Mövcud mükafat və iştirak tarixçəsi qorunur.",
      ],
      [
        "Mükafat ehtimalları necə göstərilir?",
        "Yalnız aktiv, sıfırdan böyük ehtimallı mükafatlar göstərilir. Aktiv ehtimalların cəmi 100% olmalıdır.",
      ],
    ]
      .map(
        ([q, a]) =>
          `<details><summary><span>${q}</span>${icon("chevron-down")}</summary><p>${a}</p></details>`,
      )
      .join("")}</div></section>`;
  }
  const verification = new URLSearchParams(location.hash.slice(1));
  const emailToken = verification.get("verify-email");
  const legacyToken = verification.get("verify-referral");
  if (!wheel && (emailToken !== null || legacyToken !== null)) {
    document.title = "E-mail təsdiqi — Digione";
    root.innerHTML = `<section class="rw-section rp-terms"><h1>E-mail ünvanını təsdiqlə</h1>
      <p data-verify-result role="status">${legacyToken !== null ? "Köhnə dəvət linki artıq etibarlı deyil. Profilim bölməsindən yeni məktub istəyin." : "E-mail təsdiqini tamamlamaq üçün aşağıdakı düyməyə klikləyin."}</p>
      <div class="rp-actions">${legacyToken !== null ? "" : '<button type="button" class="rp-button rp-button--gold" data-confirm-email>E-maili təsdiqlə</button>'}
      <a href="/profile" class="rp-button">Profilim</a><a href="/rewards" class="rp-button">Mükafatlar</a></div></section>`;
    const confirm = root.querySelector("[data-confirm-email]");
    if (legacyToken !== null) history.replaceState(null, "", location.pathname + location.search);
    confirm?.addEventListener("click", async () => {
      confirm.disabled = true;
      const message = root.querySelector("[data-verify-result]");
      message.textContent = "Təsdiq yoxlanılır…";
      try {
        await window.DigioneApi.request("auth/customer/email-verification/confirm", { method: "POST", body: { token: emailToken } });
        history.replaceState(null, "", location.pathname + location.search);
        message.textContent = "E-mail təsdiqləndi. Uyğun dəvət mükafatları avtomatik hesablanacaq.";
        confirm.remove();
        await window.DigioneApi.refreshSession().catch(() => {});
        document.dispatchEvent(new Event("digione:auth-change"));
      } catch (error) {
        message.textContent = error.message;
        if ([404, 422].includes(error.status)) {
          history.replaceState(null, "", location.pathname + location.search);
          confirm.remove();
        } else confirm.disabled = false;
      }
    });
  } else render();
})();
