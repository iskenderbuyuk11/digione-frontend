(() => {
  "use strict";
  const api = window.DigioneApi;
  const esc = (value) =>
    String(value ?? "").replace(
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
    "log-in": "user-round",
    "refresh-cw": "history",
    award: "badge-check",
    flame: "zap",
    "message-square": "message-circle",
    "check-circle": "circle-check",
  };
  const icon = (name) => {
    const resolved = iconMap[name] || name || "gift";
    return `<svg aria-hidden="true" class="dg-icon"><use href="/assets/icons/lucide.svg#${esc(resolved)}"></use></svg>`;
  };
  const number = (value) => Number(value || 0).toLocaleString("az-AZ");
  const azn = (points) =>
    (Number(points || 0) / 100).toFixed(2).replace(".", ",") + " ₼";

  const sectionMeta = {
    referrals: {
      title: "Dostlarını dəvət et və mükafat qazan",
      nav: "Dəvət proqramı",
      subtitle: "Şəxsi dəvət linkini paylaş, dostların qoşulduqca və alış etdikcə bonus xalları qazan.",
      icon: "users",
    },
    daily: {
      title: "Gündəlik tapşırıqlar",
      nav: "Gündəlik tapşırıqlar",
      subtitle: "Hər gün yenilənən sadə tapşırıqları yerinə yetir və dərhal bonus topla.",
      icon: "calendar-check",
    },
    achievements: {
      title: "Nailiyyətləri tamamla",
      nav: "Nailiyyətlər",
      subtitle: "Platformadakı fəaliyyətinlə uzunmüddətli hədəfləri aç və əlavə bonuslar əldə et.",
      icon: "trophy",
    },
  };

  function showTerms(host, terms, onAccepted, focus = true) {
    host.innerHTML = `<section class="rp-terms" aria-labelledby="rp-terms-heading">
      <div class="rp-terms__head">
        <span class="rp-icon rp-icon--lg">${icon("shield-check")}</span>
        <div>
          <span class="rw-eyebrow">DIGIONE BONUS PROQRAMI</span>
          <h1 id="rp-terms-heading" tabindex="-1">${esc(terms.title)}</h1>
        </div>
      </div>
      <p class="rp-terms__lead">Mükafat mərkəzinə davam etmək üçün bonus xallarının qazanılması və istifadəsi qaydalarını oxu və təsdiqlə.</p>
      <ol class="rp-terms__list">${terms.rules.map((rule) => `<li><span>${esc(rule)}</span></li>`).join("")}</ol>
      <form class="rp-terms__form">
        <label class="rp-consent">
          <input name="confirmation" type="checkbox" required>
          <span>Bonus şərtlərini oxudum və qəbul edirəm.</span>
        </label>
        <p class="rp-terms__error" data-rp-error role="alert" hidden></p>
        <div class="rp-actions">
          <button class="rp-button rp-button--gold" type="submit">Qəbul et və davam et ${icon("arrow-right")}</button>
          <a class="rp-button" href="/">Mağazaya qayıt</a>
        </div>
      </form>
    </section>`;
    if (focus) host.querySelector("h1").focus({ preventScroll: true });
    const form = host.querySelector("form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = form.querySelector("button");
      const error = form.querySelector("[data-rp-error]");
      submit.disabled = true;
      error.hidden = true;
      try {
        await api.request("rewards/terms", {
          method: "POST",
          body: {
            version: terms.version,
            accepted: form.elements.confirmation.checked,
          },
        });
        await onAccepted();
      } catch (err) {
        error.textContent = err.message;
        error.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });
  }

  function progressLabel(rule, value) {
    return rule.signal === "spending"
      ? number(value / 100) + " ₼"
      : number(value);
  }

  function ruleState(rule, budget) {
    const target = Math.max(1, Number(rule.target || 1));
    const current = Math.max(0, Math.min(Number(rule.progress || 0), target));
    const percent = Math.round((current / target) * 100);
    const atTarget = Number(rule.progress || 0) >= target;
    const eligible = atTarget && !rule.claimed && !rule.revoked && rule.points <= budget;
    let key = "idle";
    let label = "Başlanmayıb";
    if (rule.revoked) {
      key = "revoked";
      label = "Geri alınıb";
    } else if (rule.claimed) {
      key = "claimed";
      label = "Mükafat alınıb";
    } else if (eligible) {
      key = "ready";
      label = "Götürməyə hazır";
    } else if (atTarget) {
      key = "limit";
      label = "Tamamlanıb";
    } else if (current > 0) {
      key = "progress";
      label = "Davam edir";
    }
    return { target, current, percent, atTarget, eligible, key, label };
  }

  function taskCard(rule, budget) {
    const st = ruleState(rule, budget);
    const stateClasses = [
      "rp-task",
      `rp-task--${st.key}`,
      st.atTarget || rule.claimed ? "is-complete" : "",
    ]
      .filter(Boolean)
      .join(" ");

    let footer = "";
    if (st.eligible) {
      footer = `<button class="rp-button rp-button--gold rp-task__cta" type="button" data-rp-claim="${esc(rule.id)}">${icon("gift")} Mükafatı götür</button>`;
    } else if (rule.claimed) {
      footer = `<div class="rp-task__done">${icon("circle-check")}<span>Hesabına əlavə edilib</span></div>`;
    } else if (st.atTarget && !rule.revoked) {
      footer = `<div class="rp-task__note">${icon("info")}<span>Gündəlik bonus limiti dolub.</span></div>`;
    }

    return `<article class="${stateClasses}" data-rp-task="${esc(rule.id)}" data-rp-state="${st.key}" tabindex="-1">
      <div class="rp-task-top">
        <span class="rp-icon">${icon(rule.icon)}</span>
        <div class="rp-task-badges">
          <span class="rp-status rp-status--${st.key}">${st.label}</span>
          <b class="rp-points">+${number(rule.points)} xal</b>
        </div>
      </div>
      <div class="rp-task-body">
        <h3>${esc(rule.title)}</h3>
        <p>${esc(rule.description)}</p>
      </div>
      <div class="rp-task-progress">
        <div class="rp-progress-label">
          <span>İrəliləyiş</span>
          <strong>${progressLabel(rule, st.current)} / ${progressLabel(rule, st.target)} <small>(${st.percent}%)</small></strong>
        </div>
        <div class="rp-bar" role="progressbar" aria-label="${esc(rule.title)}" aria-valuemin="0" aria-valuemax="${st.target}" aria-valuenow="${st.current}">
          <span class="rp-bar__fill" style="width:${st.percent}%"></span>
        </div>
      </div>
      ${footer}
    </article>`;
  }

  function referrals(data, settings) {
    const { code, page, totals, rules, friends } = data;
    const url = new URL("/register", location.origin);
    url.searchParams.set("ref", code);
    const totalPages = Math.max(1, Math.ceil((totals.invited || 0) / 12));

    return `<div class="rp-ref-top">
      <div class="rp-ref-share">
        <div class="rp-ref-share__head">
          <span class="rp-ref-code">Dəvət kodu: <code>${esc(code)}</code></span>
          <span class="rp-ref-cap">${icon("sparkles")} Hər dostdan maks. <strong>${number(settings.referralLimit)} xal</strong></span>
        </div>
        <label for="rp-invite">Şəxsi dəvət linkin</label>
        <div class="rp-ref-input-row">
          <input id="rp-invite" readonly value="${esc(url.href)}" aria-label="Şəxsi dəvət linkin">
          <div class="rp-actions">
            <button class="rp-button rp-button--gold" data-rp-copy type="button">${icon("copy")}<span>Linki kopyala</span></button>
            <button class="rp-button rp-button--dark-ghost" data-rp-share type="button">${icon("share-2")}<span>Paylaş</span></button>
          </div>
        </div>
      </div>

      <dl class="rp-ref-metrics">${[
        ["Dəvət", totals.invited, false],
        ["Uğurlu qeydiyyat", totals.registered, false],
        ["Alış edən dost", totals.buyers, false],
        ["Qazanılan xal", totals.points, true],
        ["Gözlənilən xal", totals.pending, false],
      ]
        .map(
          ([label, value, accent]) =>
            `<div class="${accent ? "is-accent" : ""}"><dt>${label}</dt><dd>${number(value)}</dd></div>`,
        )
        .join("")}</dl>
    </div>

    <div class="rp-ref-steps-wrap">
      <h3 class="rp-subhead">Necə qazanırsan?</h3>
      <ol class="rp-ref-rules">${rules
        .map(
          (r, idx) => `<li>
            <div class="rp-ref-rule__head">
              <span class="rp-step-num">${String(idx + 1).padStart(2, "0")}</span>
              <span class="rp-ref-rule__icon">${icon(r.icon)}</span>
              <b class="rp-points">+${number(r.points)} xal</b>
            </div>
            <strong>${esc(r.title)}</strong>
            <small>${esc(r.description)}${r.signal === "spending" ? " (" + progressLabel(r, r.target) + ")" : ""}</small>
          </li>`,
        )
        .join("")}</ol>
    </div>

    <div class="rp-ref-history-wrap">
      <div class="rp-subhead-row">
        <h3 class="rp-subhead">Dəvət tarixçəsi</h3>
        <span class="rp-count-pill">${number(totals.invited)} dost</span>
      </div>
      ${
        friends.length
          ? `<ul class="rp-friends">${friends
              .map((f) => {
                const initial = (String(f.name || "D").trim()[0] || "D").toUpperCase();
                const statusKey = f.blocked
                  ? "revoked"
                  : f.verified
                    ? "claimed"
                    : "progress";
                const statusText = f.blocked
                  ? "Dəvət dayandırılıb"
                  : f.verified
                    ? "Qeydiyyat təsdiqlənib"
                    : "Hesab təsdiqi gözlənilir";
                return `<li>
                  <div class="rp-friend-user">
                    <span class="rp-friend-avatar" aria-hidden="true">${esc(initial)}</span>
                    <div>
                      <strong>${esc(f.name)}</strong>
                      <span class="rp-status rp-status--${statusKey}">${statusText}</span>
                    </div>
                  </div>
                  <ul class="rp-friend-tasks">${f.tasks
                    .map((t, index) => {
                      const taskKey = t.points
                        ? "claimed"
                        : t.ready
                          ? "ready"
                          : "idle";
                      const taskLabel = t.points
                        ? "+" + number(t.points) + " xal"
                        : t.ready
                          ? "Təsdiq gözlənilir"
                          : "Gözləmədə";
                      return `<li><span>${esc(rules[index]?.title || "")}</span><b class="rp-friend-pill rp-friend-pill--${taskKey}">${taskLabel}</b></li>`;
                    })
                    .join("")}</ul>
                </li>`;
              })
              .join("")}</ul>`
          : `<div class="rp-empty-inline">${icon("users")}<div><strong>Hələ dəvət edilmiş dost yoxdur</strong><p>Dəvət linkini paylaş — dostların qeydiyyatdan keçdikcə burada görünəcək.</p></div></div>`
      }
      ${
        totals.invited > 12
          ? `<nav class="rp-pagination" aria-label="Dəvət tarixçəsinin səhifələri">
              <button class="rp-button" type="button" data-rp-page="${page - 1}" ${page === 1 ? "disabled" : ""}>${icon("chevron-left")} Əvvəlki</button>
              <span class="rp-pagination__meta">${page} / ${totalPages}</span>
              <button class="rp-button" type="button" data-rp-page="${page + 1}" ${page * 12 >= totals.invited ? "disabled" : ""}>Növbəti ${icon("chevron-right")}</button>
            </nav>`
          : ""
      }
    </div>`;
  }

  function wheelSpotlight(wheel) {
    const desc =
      wheel?.description ||
      "Şərtləri, mükafatları və şəxsi iştirak tarixçəni kəşf et.";
    const active = !!wheel?.enabled;
    return `<section id="rp-wheel" class="rp-section rp-wheel-spotlight">
      <div class="rp-wheel-banner">
        <div class="rp-wheel-banner__content">
          <div class="rp-wheel-banner__meta">
            <span class="rw-eyebrow">ŞANS ÇARXI</span>
            <span class="rp-status rp-status--${active ? "ready" : "idle"}">${active ? "Aktiv" : "Tezliklə"}</span>
          </div>
          <h2>Şansını sına, əlavə mükafatlar qazan</h2>
          <p>${esc(desc)}</p>
          <div class="rp-actions">
            <a class="rp-button rp-button--gold" href="/rewards/wheel">${icon("disc-3")} Çarxa bax ${icon("arrow-right")}</a>
          </div>
        </div>
        <div class="rp-wheel-banner__art" aria-hidden="true">
          <div class="rp-wheel-ring">
            <span class="rp-wheel-ring__core">${icon("disc-3")}</span>
          </div>
        </div>
      </div>
      <details class="rp-wheel-history">
        <summary>
          <span>${icon("history")} Şans çarxının iştirak tarixçəsi</span>
          <span class="rp-summary-chevron">${icon("chevron-down")}</span>
        </summary>
        <div class="rp-wheel-history__body" data-rp-wheel-history></div>
      </details>
    </section>`;
  }

  function guestSystemsPreview(systems = []) {
    if (!systems.length) return "";
    return `<div class="rp-guest-grid">${systems
      .map(
        (s) => `<article class="rp-guest-card">
          <div class="rp-guest-card__top">
            <span class="rp-icon">${icon(s.icon || "gift")}</span>
            <span class="rp-status rp-status--${s.enabled ? "ready" : "idle"}">${s.enabled ? "Aktiv" : s.id === "wheel" ? "Tezliklə" : "Deaktiv"}</span>
          </div>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.description)}</p>
          ${s.url ? `<a class="rp-guest-card__link" href="${esc(s.url)}">Ətraflı bax ${icon("arrow-up-right")}</a>` : ""}
        </article>`,
      )
      .join("")}</div>`;
  }

  function mount(host, wheel, drawWheelHistory, systems = []) {
    let data,
      page = 1,
      sequence = 0,
      timer,
      achievementFilter = "all";
    const announced = new Set();

    const topBar = (authenticated = false) => `<div class="rp-topbar">
      <a class="rw-back" href="/">${icon("arrow-left")}<span>Mağazaya qayıt</span></a>
      ${
        authenticated
          ? `<nav class="rp-shortcuts" aria-label="Sürətli keçidlər">
              <a class="rp-chip-link" href="/bonuses">${icon("history")}<span>Bonus tarixçəm</span></a>
              <button class="rp-chip-link" type="button" data-rp-terms>${icon("file-text")}<span>Bonus şərtləri</span></button>
            </nav>`
          : ""
      }
    </div>`;

    const guestHero = `<header class="rp-hero-card">
      <div class="rp-hero-card__copy">
        <span class="rp-hero-eyebrow"><i aria-hidden="true"></i>DIGIONE MÜKAFAT MƏRKƏZİ</span>
        <h1>Mükafatlar</h1>
        <p>Dostlarını dəvət et, gündəlik tapşırıqları tamamla, nailiyyətlər aç və alışlarında istifadə edə biləcəyin bonus xalları qazan.</p>
      </div>
      <div class="rp-hero-card__aside rp-hero-card__aside--guest">
        <span class="rp-hero-aside-label">100 BONUS XALI = 1,00 ₼ ENDİRİM</span>
        <strong>Hesabınla qazanmağa başla</strong>
        <p>Bonus xalları saytdaxili alışlarda istifadə olunur, real pul deyil və nağdlaşdırılmır.</p>
        <div class="rp-actions">
          <a class="rp-button rp-button--gold" href="/login?next=%2Frewards">${icon("log-in")} Hesaba daxil ol</a>
          <a class="rp-button rp-button--dark-ghost" href="/register?next=%2Frewards">Qeydiyyat</a>
        </div>
      </div>
    </header>`;

    const wheelSection = wheelSpotlight(wheel);
    let initialHashHandled = false;

    function scrollToSection(id, updateHash = true) {
      if (!id) return;
      const target =
        host.querySelector("#" + CSS.escape(id)) || document.getElementById(id);
      if (!target) return;
      const header = document.querySelector(".dg-header");
      const offset = (header ? header.getBoundingClientRect().height : 96) + 18;
      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - offset,
      );
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top, behavior: reduced ? "instant" : "smooth" });
      host.querySelectorAll(".rp-nav__item").forEach((item) => {
        item.classList.toggle("is-active", item.dataset.rpJump === id);
      });
      if (updateHash && location.hash !== "#" + id) {
        history.replaceState(
          null,
          "",
          location.pathname + location.search + "#" + id,
        );
      }
    }

    function applyAchievementFilter() {
      const grid = host.querySelector("[data-rp-ach-grid]");
      if (!grid) return;
      const cards = [...grid.querySelectorAll("[data-rp-task]")];
      let visible = 0;
      for (const card of cards) {
        const st = card.dataset.rpState;
        const show =
          achievementFilter === "all" ||
          (achievementFilter === "ready" && st === "ready") ||
          (achievementFilter === "progress" && (st === "progress" || st === "idle")) ||
          (achievementFilter === "claimed" && st === "claimed");
        card.hidden = !show;
        if (show) visible++;
      }
      const empty = host.querySelector("[data-rp-ach-empty]");
      if (empty) empty.hidden = visible > 0;
      host.querySelectorAll("[data-rp-filter]").forEach((btn) => {
        const active = btn.dataset.rpFilter === achievementFilter;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }

    function paint(program, message, priorBalance) {
      const newlyCompleted = program.achievements.filter(
        (item) =>
          item.progress >= item.target &&
          !item.claimed &&
          !item.revoked &&
          !announced.has(item.id),
      );
      for (const item of newlyCompleted) announced.add(item.id);

      const budget = Math.max(0, program.settings.dailyLimit - program.dailyEarned);
      const readyDaily = program.daily.filter((r) => ruleState(r, budget).eligible).length;
      const readyAch = program.achievements.filter((r) => ruleState(r, Infinity).eligible).length;
      const totalReady = readyDaily + readyAch;

      const status =
        message ||
        (newlyCompleted.length
          ? `${number(newlyCompleted.length)} nailiyyətin mükafatı götürməyə hazırdır.`
          : "");

      const dailyLimit = Math.max(1, Number(program.settings.dailyLimit || 1));
      const dailyPct = Math.min(100, Math.round((program.dailyEarned / dailyLimit) * 100));
      const achClaimed = program.achievements.filter((r) => r.claimed).length;
      const achTotal = program.achievements.length;
      const achPct = achTotal ? Math.round((achClaimed / achTotal) * 100) : 0;

      const hero = `<header class="rp-hero-card">
        <div class="rp-hero-card__copy">
          <span class="rp-hero-eyebrow"><i aria-hidden="true"></i>DIGIONE MÜKAFAT MƏRKƏZİ</span>
          <h1>Mükafatlar</h1>
          <p>Dostlarını dəvət et, gündəlik tapşırıqları tamamla və alışlarında istifadə edə biləcəyin bonus xalları topla.</p>
          <div class="rp-hero-meta">
            <span>${icon("coins")} 100 xal = 1,00 ₼ alış endirimi</span>
            ${
              totalReady > 0
                ? `<span class="rp-hero-ready">${icon("sparkles")} ${number(totalReady)} mükafat götürməyə hazırdır</span>`
                : `<span>${icon("shield-check")} Bonuslar real pul deyil və nağdlaşdırılmır</span>`
            }
          </div>
        </div>
        <div class="rp-hero-card__aside">
          <span class="rp-hero-aside-label">CARİ BONUS BALANSIN</span>
          <div class="rp-hero-balance">
            <strong data-rp-balance>${number(program.totals.balance)}</strong>
            <span>xal</span>
          </div>
          <small class="rp-hero-azn">≈ ${azn(program.totals.balance)} alış dəyəri</small>
          <div class="rp-hero-daily-mini">
            <div>
              <span>Bugünkü limit</span>
              <b>${number(program.dailyEarned)} / ${number(program.settings.dailyLimit)} xal</b>
            </div>
            <div class="rp-bar rp-bar--dark"><span class="rp-bar__fill" style="width:${dailyPct}%"></span></div>
          </div>
        </div>
      </header>`;

      const activeGroups = program.settings.sectionOrder.filter(
        (group) => program.settings[group],
      );
      const readyTarget =
        readyDaily > 0 && program.settings.daily
          ? "rp-daily"
          : readyAch > 0 && program.settings.achievements
            ? "rp-achievements"
            : activeGroups[0]
              ? "rp-" + activeGroups[0]
              : "rp-wheel";

      const stats = `<div class="rp-stats">${[
        ["Ümumi qazanılan xal", number(program.totals.earned), "Bütün mükafatlar üzrə", "coins", ""],
        [
          "Tamamlanmış tapşırıqlar",
          number(program.totals.tasks),
          "Gündəlik fəaliyyətlər",
          "list-checks",
          program.settings.daily ? "rp-daily" : "",
        ],
        [
          "Qazanılan nailiyyətlər",
          achTotal ? `${number(program.totals.achievements)} / ${number(achTotal)}` : number(program.totals.achievements),
          achTotal ? `${achPct}% tamamlanıb` : "Ümumi nailiyyətlər",
          "trophy",
          program.settings.achievements ? "rp-achievements" : "",
        ],
        [
          "Götürməyə hazır",
          number(totalReady),
          totalReady > 0 ? "İndi götürə bilərsən" : "Yeni hədəfləri tamamla",
          "gift",
          readyTarget,
        ],
      ]
        .map(
          ([label, value, sub, glyph, jump], idx) => `<article class="${idx === 3 && totalReady > 0 ? "is-highlight" : ""}"${jump ? ` data-rp-jump="${jump}"` : ""}>
            <span class="rp-icon">${icon(glyph)}</span>
            <div>
              <span>${label}</span>
              <strong>${value}</strong>
              <small>${sub}</small>
            </div>
          </article>`,
        )
        .join("")}</div>`;

      const quickNav = `<nav class="rp-nav" aria-label="Mükafat bölmələri">
        ${activeGroups
          .map((group) => {
            const meta = sectionMeta[group];
            const badge =
              group === "daily" && readyDaily
                ? `<span class="rp-nav-badge">${readyDaily}</span>`
                : group === "achievements" && readyAch
                  ? `<span class="rp-nav-badge">${readyAch}</span>`
                  : "";
            return `<a class="rp-nav__item" href="#rp-${group}" data-rp-jump="rp-${group}">${icon(meta.icon)}<span>${meta.nav}</span>${badge}</a>`;
          })
          .join("")}
        <a class="rp-nav__item" href="#rp-wheel" data-rp-jump="rp-wheel">${icon("disc-3")}<span>Şans çarxı</span></a>
      </nav>`;

      const panels = {
        referrals: () => referrals(program.referrals, program.settings),
        daily: () => `<div class="rp-daily-bar">
          <div class="rp-daily-bar__limit">
            <div class="rp-progress-label">
              <span>Bu gün qazanılan bonus</span>
              <strong>${number(program.dailyEarned)} / ${number(program.settings.dailyLimit)} xal <small>(Qalan: ${number(budget)} xal)</small></strong>
            </div>
            <div class="rp-bar" role="progressbar" aria-label="Gündəlik bonus limiti" aria-valuemin="0" aria-valuemax="${dailyLimit}" aria-valuenow="${program.dailyEarned}">
              <span class="rp-bar__fill" style="width:${dailyPct}%"></span>
            </div>
          </div>
          <div class="rp-countdown-pill">
            ${icon("clock")}
            <div>
              <span>Yenilənməyə qalıb (Bakı)</span>
              <b data-rp-countdown>--:--:--</b>
            </div>
          </div>
        </div>
        <div class="rp-grid">${program.daily.map((r) => taskCard(r, budget)).join("")}</div>`,

        achievements: () => `<div class="rp-ach-toolbar">
          <div class="rp-ach-summary">
            <span>Ümumi irəliləyiş: <strong>${number(achClaimed)} / ${number(achTotal)}</strong></span>
            <div class="rp-bar"><span class="rp-bar__fill" style="width:${achPct}%"></span></div>
          </div>
          <div class="rp-filters" role="group" aria-label="Nailiyyət filtri">
            <button type="button" class="rp-filter-btn" data-rp-filter="all">Hamısı (${achTotal})</button>
            <button type="button" class="rp-filter-btn" data-rp-filter="ready">Hazır (${readyAch})</button>
            <button type="button" class="rp-filter-btn" data-rp-filter="progress">Davam edən</button>
            <button type="button" class="rp-filter-btn" data-rp-filter="claimed">Alınmış (${achClaimed})</button>
          </div>
        </div>
        <div class="rp-grid" data-rp-ach-grid>${program.achievements.map((r) => taskCard(r, Infinity)).join("")}</div>
        <div class="rp-empty-inline" data-rp-ach-empty hidden>${icon("trophy")}<div><strong>Bu filtr üzrə nailiyyət yoxdur</strong><p>Digər kateqoriyaya keçərək bütün nailiyyətləri görə bilərsən.</p></div></div>`,
      };

      host.innerHTML =
        topBar(true) +
        hero +
        stats +
        quickNav +
        `<p data-rp-message role="status" class="rp-message ${status ? "is-won" : ""}">${esc(status)}</p>` +
        activeGroups
          .map((group) => {
            const meta = sectionMeta[group];
            return `<section id="rp-${group}" class="rp-section rp-section--${group}">
              <div class="rp-section-head">
                <span class="rp-icon">${icon(meta.icon)}</span>
                <div>
                  <h2>${meta.title}</h2>
                  <p>${meta.subtitle}</p>
                </div>
              </div>
              ${panels[group]()}
            </section>`;
          })
          .join("") +
        wheelSection;

      applyAchievementFilter();

      if (!initialHashHandled) {
        initialHashHandled = true;
        const hashId = location.hash.slice(1);
        if (hashId && host.querySelector("#" + CSS.escape(hashId))) {
          requestAnimationFrame(() => scrollToSection(hashId, false));
        } else {
          host.querySelector(".rp-nav__item")?.classList.add("is-active");
        }
      }

      for (const item of newlyCompleted) {
        host
          .querySelector(`[data-rp-task="${CSS.escape(item.id)}"]`)
          ?.classList.add("is-new");
      }

      const details = host.querySelector(".rp-wheel-history");
      if (details) {
        details.addEventListener("toggle", () => {
          if (details.open && !details.dataset.loaded) {
            details.dataset.loaded = "true";
            drawWheelHistory(details.querySelector("[data-rp-wheel-history]"));
          }
        });
      }

      clearInterval(timer);
      const countdown = host.querySelector("[data-rp-countdown]");
      if (countdown) {
        const deadline =
          performance.now() +
          (Date.parse(program.reset) - Date.parse(program.now));
        const tick = () => {
          const seconds = Math.max(
            0,
            Math.ceil((deadline - performance.now()) / 1000),
          );
          countdown.textContent = [
            Math.floor(seconds / 3600),
            Math.floor(seconds / 60) % 60,
            seconds % 60,
          ]
            .map((v) => String(v).padStart(2, "0"))
            .join(":");
          if (!seconds) {
            clearInterval(timer);
            load();
          }
        };
        timer = setInterval(tick, 1000);
        tick();
      }

      if (
        priorBalance !== undefined &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const balance = host.querySelector("[data-rp-balance]");
        if (balance) {
          const start = performance.now();
          const step = (now) => {
            if (!balance.isConnected) return;
            const factor = Math.min(1, (now - start) / 540);
            balance.textContent = number(
              Math.round(
                priorBalance + (program.totals.balance - priorBalance) * factor,
              ),
            );
            if (factor < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      }
    }

    async function load(message, priorBalance) {
      const request = ++sequence;
      try {
        const result = await api.request("rewards/program?page=" + page);
        if (request !== sequence) return;
        data = result;
        if (!result.program) showTerms(host, result.terms, load);
        else paint(result.program, message, priorBalance);
      } catch (error) {
        if (request !== sequence) return;
        if (error.status === 401) {
          host.innerHTML =
            topBar(false) +
            guestHero +
            (message
              ? `<p role="status" class="rp-message is-won">${esc(message)}</p>`
              : "") +
            `<section class="rp-section">
              <div class="rp-section-head">
                <span class="rp-icon">${icon("sparkles")}</span>
                <div>
                  <h2>Mükafat imkanları</h2>
                  <p>Hesabına daxil olaraq bütün bonus və tapşırıq bölmələrini aktiv şəkildə izləyə bilərsən.</p>
                </div>
              </div>
              ${guestSystemsPreview(systems)}
            </section>` +
            wheelSection;
          const details = host.querySelector(".rp-wheel-history");
          if (details) {
            details.addEventListener("toggle", () => {
              if (details.open && !details.dataset.loaded) {
                details.dataset.loaded = "true";
                details.querySelector("[data-rp-wheel-history]").innerHTML =
                  `<div class="rp-empty-inline">${icon("lock-keyhole")}<div><strong>Tarixçə hesabına özəldir</strong><p>İştirak tarixçəni görmək üçün hesabına daxil ol.</p></div></div>`;
              }
            });
          }
        } else {
          host.innerHTML =
            topBar(false) +
            guestHero +
            `<section class="rp-section rp-error-box">
              <h2>Mükafatlar yüklənmədi</h2>
              <p role="alert">${esc(error.message)}</p>
              <button class="rp-button rp-button--gold" type="button" data-rp-retry>${icon("refresh-cw")} Yenidən yoxla</button>
            </section>` +
            wheelSection;
        }
      }
    }

    host.addEventListener("click", async (event) => {
      const jump = event.target.closest("[data-rp-jump]");
      if (jump) {
        event.preventDefault();
        scrollToSection(jump.dataset.rpJump);
        return;
      }

      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      const status = host.querySelector("[data-rp-message]");

      if (button.matches("[data-rp-retry]")) return load();

      if (button.dataset.rpFilter) {
        achievementFilter = button.dataset.rpFilter;
        applyAchievementFilter();
        return;
      }

      if (button.matches("[data-rp-terms]")) {
        const dialog = document.createElement("dialog");
        dialog.className = "rp-terms rp-read-terms";
        dialog.innerHTML = `<div class="rp-terms__head">
            <span class="rp-icon">${icon("shield-check")}</span>
            <h2>${esc(data.terms.title)}</h2>
          </div>
          <ol class="rp-terms__list">${data.terms.rules.map((r) => `<li><span>${esc(r)}</span></li>`).join("")}</ol>
          <form method="dialog" class="rp-actions"><button class="rp-button rp-button--gold">Bağla</button></form>`;
        dialog.addEventListener("close", () => dialog.remove(), { once: true });
        host.append(dialog);
        dialog.showModal();
        return;
      }

      if (button.dataset.rpPage) {
        page = Number(button.dataset.rpPage);
        await load();
        host.querySelector("#rp-referrals")?.scrollIntoView({ block: "start" });
        return;
      }

      if (button.dataset.rpClaim) {
        button.disabled = true;
        try {
          const { points } = await api.request("rewards/claim", {
            method: "POST",
            body: { id: button.dataset.rpClaim, day: data.program.day },
          });
          const top = button.closest("article").getBoundingClientRect().top;
          const id = button.dataset.rpClaim;
          await load(
            points
              ? `Mükafat əlavə edildi · +${number(points)} xal`
              : "Mükafat artıq qeydə alınıb.",
            data.program.totals.balance,
          );
          const updated =
            host
              .querySelector(`[data-rp-claim="${CSS.escape(id)}"]`)
              ?.closest("article") ||
            host.querySelector(`[data-rp-task="${CSS.escape(id)}"]`);
          if (updated)
            window.scrollBy(0, updated.getBoundingClientRect().top - top);
          updated?.focus({ preventScroll: true });
        } catch (error) {
          if (status) {
            status.textContent = error.message;
            status.classList.remove("is-won");
          }
          button.disabled = false;
        }
        return;
      }

      if (button.matches("[data-rp-share], [data-rp-copy]")) {
        const input = host.querySelector("#rp-invite");
        const label = button.querySelector("span");
        try {
          if (button.matches("[data-rp-share]") && navigator.share) {
            await navigator.share({
              title: "DIGIONE dəvəti",
              url: input.value,
            });
          } else {
            await navigator.clipboard.writeText(input.value);
            if (status) {
              status.textContent = "Dəvət linki kopyalandı.";
              status.classList.add("is-won");
            }
            if (label) {
              const prev = label.textContent;
              label.textContent = "Kopyalandı";
              setTimeout(() => {
                if (label.isConnected) label.textContent = prev;
              }, 2200);
            }
          }
        } catch (error) {
          if (error.name === "AbortError") return;
          input.focus();
          input.select();
          if (status) {
            status.textContent = "Dəvət linki seçildi. Kopyalaya bilərsən.";
            status.classList.add("is-won");
          }
        }
      }
    });

    const token = new URLSearchParams(location.hash.slice(1)).get(
      "verify-referral",
    );
    if (token) {
      history.replaceState(null, "", location.pathname + location.search);
      api
        .request("rewards/referrals/verify", {
          method: "POST",
          body: { token },
        })
        .then(
          () => load("Dəvət hesabı təsdiqləndi."),
          (error) => load(error.message),
        );
    } else {
      load();
    }
  }

  window.DigioneRewardProgram = Object.freeze({ showTerms, mount });
})();
