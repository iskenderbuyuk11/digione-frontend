(() => {
  "use strict";
  const trigger = document.querySelector(".dg-luck"),
    api = window.DigioneApi;
  if (!trigger || !api) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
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
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const art = (name, classes = "") =>
    `<svg class="lw-art ${classes}" viewBox="0 0 64 64" aria-hidden="true"><use href="/assets/icons/lucky-prizes.svg#${name}"></use></svg>`;
  const dialog = document.createElement("dialog");
  dialog.className = "lw-dialog";
  dialog.id = "digione-lucky-wheel";
  dialog.setAttribute("aria-labelledby", "lw-title");
  dialog.innerHTML = `<div class="lw-heading"><div><span class="lw-eyebrow">SƏNİN İŞTİRAK ŞANSIN</span><h2 id="lw-title">Fırlat. Şansını kəşf et.</h2><p>Hər gün yeni bir fürsət, hər fırlatmada həyəcan.</p></div><button type="button" class="lw-close" data-lw-close aria-label="Şans çarxını bağla">${icon("x")}</button></div><div data-lw-body></div><div class="lw-confetti" aria-hidden="true"></div>`;
  document.body.append(dialog);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);
  let catalogData = {},
    prizes = [],
    state = null,
    customer = null,
    serial = 0,
    requesting = false,
    spinning = false,
    rotation = 0,
    revealTimer,
    countTimer,
    confettiTimer,
    catalogPromise;
  const body = dialog.querySelector("[data-lw-body]");
  const date = (value) =>
    new Date(value).toLocaleString("az-AZ", {
      timeZone: "Asia/Baku",
      dateStyle: "short",
      timeStyle: "short",
    });
  const loginUrl = "/login?next=" + encodeURIComponent("/profile?wheel=1");
  function pendingKey() {
    return `digione-wheel:${customer?.id}:${state?.day}`;
  }
  function nonce() {
    try {
      return sessionStorage.getItem(pendingKey()) || saveNonce();
    } catch {
      return crypto.randomUUID();
    }
  }
  function saveNonce() {
    const value = crypto.randomUUID();
    try {
      sessionStorage.setItem(pendingKey(), value);
    } catch {}
    return value;
  }
  function clearNonce() {
    try {
      sessionStorage.removeItem(pendingKey());
    } catch {}
  }
  function wheelSvg() {
    const paths = prizes
      .map((prize, index) => {
        const a = ((-90 - 180 / prizes.length) * Math.PI) / 180,
          b = ((-90 + 180 / prizes.length) * Math.PI) / 180,
          r = 218;
        const x1 = 250 + r * Math.cos(a),
          y1 = 250 + r * Math.sin(a),
          x2 = 250 + r * Math.cos(b),
          y2 = 250 + r * Math.sin(b);
        return `<g transform="rotate(${index * (360 / prizes.length)} 250 250)" class="${prize.active ? "" : "lw-inactive-sector"}"><path d="M250 250L${x1} ${y1}A218 218 0 0 1 ${x2} ${y2}Z" fill="${prize.color}" stroke="#f8df9b" stroke-opacity=".35" stroke-width="1"/>${prize.image ? `<image href="${esc(window.DigioneRuntime?.asset(prize.image) || prize.image)}" x="229" y="57" width="42" height="42"/>` : `<svg x="229" y="57" width="42" height="42" viewBox="0 0 64 64"><use href="/assets/icons/lucky-prizes.svg#${prize.art}"/></svg>`}<text x="250" y="119" text-anchor="middle" class="lw-sector-title">${prize.key === "iphone" ? '<tspan x="250" dy="-7">iPhone 18</tspan><tspan x="250" dy="14">Pro Max</tspan>' : esc(prize.short)}</text><text x="250" y="${prize.key === "iphone" ? 144 : 135}" text-anchor="middle" class="lw-sector-sub">${prize.active ? { bonus: "BONUS", coupon: "KUPON", uc: "PUBG MOBILE", empty: "YENİ ŞANS SABAH" }[prize.kind] || "" : "Hazırda aktiv deyil"}</text></g>`;
      })
      .join("");
    const lights = Array.from({ length: 36 }, (_, index) => {
      const angle = (index * 10 * Math.PI) / 180;
      return `<circle cx="${250 + 235 * Math.cos(angle)}" cy="${250 + 235 * Math.sin(angle)}" r="2.3" fill="#fff1b7" class="lw-rim-light"/>`;
    }).join("");
    return `<svg class="lw-wheel" viewBox="0 0 500 500" aria-hidden="true"><defs><linearGradient id="lw-rim-gradient" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0bd"/><stop offset=".35" stop-color="#aa732d"/><stop offset=".65" stop-color="#f6dc8b"/><stop offset="1" stop-color="#b78538"/></linearGradient></defs><circle cx="250" cy="250" r="242" fill="#221b35" stroke="url(#lw-rim-gradient)" stroke-width="7"/>${lights}<g class="lw-disc" style="--lw-angle:${rotation}deg">${paths}</g><circle cx="250" cy="250" r="219" fill="none" stroke="#fff0bc" stroke-opacity=".65" stroke-width="2"/><circle cx="250" cy="250" r="60" fill="#2c2242" stroke="url(#lw-rim-gradient)" stroke-width="3"/></svg>`;
  }
  function render() {
    body.innerHTML = `<div class="lw-layout"><section class="lw-play"><div class="lw-stage"><div class="lw-stage-glow"></div>${wheelSvg()}<svg class="lw-pointer" viewBox="0 0 42 54" aria-hidden="true"><path d="M5 5Q21-2 37 5L25 43Q21 54 17 43Z" fill="#efc96e" stroke="#fff2c7" stroke-width="2"/><path d="M21 8V36" stroke="#fff6d6" stroke-width="2" opacity=".5"/></svg><button class="lw-hub" type="button" data-lw-spin>${art("spin")}<strong>Fırlat</strong><small>İŞTİRAK</small></button></div><div class="lw-availability" data-lw-availability></div><p class="lw-message" data-lw-message role="status" aria-live="polite"></p></section><aside class="lw-sidebar"><div class="lw-result" data-lw-result></div><div class="lw-prizes"><h3>Çarxda nələr var?</h3><ul>${prizes.map((prize) => `<li class="${prize.active ? "" : "is-inactive"}">${art(prize.art)}<span><strong>${esc(prize.name)}</strong><small>${prize.active ? "Aktiv mükafat" : "Qazanılması mümkün deyil"}</small></span>${prize.active ? icon("gift") : icon("lock-keyhole")}</li>`).join("")}</ul></div></aside></div><div class="lw-eligibility" data-lw-eligibility></div><details class="lw-footnote"><summary>Kampaniya qaydaları və ehtimallar</summary><p>Gündəlik ${catalogData.dailyMinimum} AZN VƏ YA həftəlik ${catalogData.weeklyMinimum} AZN tamamlanmış və ödənilmiş alış-veriş tələb olunur. Balans artırma, ləğv və geri qaytarılmış sifarişlər hesablanmır.</p>${(catalogData.rules || []).map((p) => `<p>${esc(p.name)} — ${p.probability}%</p>`).join("")}<p>0% ehtimallı vitrin məhsulları qazanıla bilməz.</p></details><section class="lw-history" data-lw-history></section><p class="lw-footnote">Gündə ${catalogData.dailyLimit || 1} iştirak. Şans Bakı vaxtı ilə saat 00:00-da yenilənir. Bonus balansında 100 xal = 1 AZN. Kuponlar 30 gün qüvvədədir.</p>`;
    body.querySelector("[data-lw-spin]").onclick = spin;
    if (state?.currentSpin) {
      rotation =
        (360 - state.currentSpin.prize.index * (360 / prizes.length)) % 360;
      body
        .querySelector(".lw-disc")
        .style.setProperty("--lw-angle", rotation + "deg");
      showResult(state.currentSpin, false);
    } else
      body.querySelector("[data-lw-result]").innerHTML = customer
        ? `<span class="lw-eyebrow">HƏR GÜN BİR YENİ ŞANS</span><h3>Bu gün şans səninlə olsun.</h3><p>Fırlat düyməsinə bas, mükafatını kəşf et.</p>`
        : `<span class="lw-eyebrow">HESABINA ÖZƏL</span><h3>Şansın səni gözləyir.</h3><p>Şərtlərə uyğun iştirak üçün hesabına daxil ol.</p><a class="lw-button" href="${loginUrl}">Hesaba daxil ol</a><a class="lw-link" href="/register">Yeni hesab yarat</a>`;
    if (state?.eligibility) {
      const r = state.eligibility,
        money = (n) => (n / 100).toFixed(2) + " ₼";
      body.querySelector("[data-lw-eligibility]").innerHTML =
        `<h3>İştirak yolunuz</h3><p>İki şərtdən birini yerinə yetirmək kifayətdir.</p>${[
          [
            "Gündəlik alış-veriş",
            r.dailyCents,
            r.dailyTargetCents,
            r.dailyRemainingCents,
          ],
          [
            "Həftəlik alış-veriş",
            r.weeklyCents,
            r.weeklyTargetCents,
            r.weeklyRemainingCents,
          ],
        ]
          .map(
            ([title, current, target, remaining]) =>
              `<div class="lw-progress-card"><div><strong>${title}</strong><span>${money(current)} / ${money(target)}</span></div><progress value="${Math.min(current, target)}" max="${Math.max(1, target)}" aria-label="${title}"></progress><small>${remaining ? money(remaining) + " qalıb" : "Şərt yerinə yetirilib"}</small></div>`,
          )
          .join("")}`;
    }
    renderHistory();
    updateCountdown();
  }
  function message(text, error = false) {
    const node = body.querySelector("[data-lw-message]");
    if (node) {
      node.textContent = text;
      node.classList.toggle("is-error", error);
    }
  }
  function updateCountdown() {
    const node = body.querySelector("[data-lw-availability]"),
      button = body.querySelector("[data-lw-spin]");
    if (!node || !button) return;
    button.disabled = !customer || !state?.canSpin || requesting || spinning;
    if (!customer) {
      node.innerHTML = `${icon("lock-keyhole")}<span>İştirak üçün hesabına daxil ol.</span>`;
      return;
    }
    if (!state.enabled) {
      node.textContent = "Şans çarxı hazırda deaktivdir.";
      return;
    }
    if (!state.eligibility?.eligible) {
      node.textContent =
        "Gündəlik və ya həftəlik alış-veriş şərtini tamamlayın.";
      return;
    }
    if (state.canSpin) {
      node.innerHTML = `<span class="lw-ready-dot"></span><span>Bugünkü iştirak şansıın hazırdır.</span>`;
      return;
    }
    const remaining = Math.max(
      0,
      Date.parse(state.nextAvailableAt) -
        (Date.now() + (state.clockOffset || 0)),
    );
    const seconds = Math.ceil(remaining / 1000),
      h = String(Math.floor(seconds / 3600)).padStart(2, "0"),
      m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0"),
      s = String(seconds % 60).padStart(2, "0");
    node.innerHTML = `${icon("clock")}<span>Növbəti iştirak şansı <strong>${h}:${m}:${s}</strong></span>`;
    if (remaining === 0 && !requesting && !spinning) refreshState();
  }
  async function refreshState() {
    if (requesting || !customer || !dialog.open) return;
    requesting = true;
    try {
      const result = await api.request("wheel/state");
      state = {
        ...result,
        clockOffset: Date.parse(result.serverNow) - Date.now(),
      };
      if (dialog.open) render();
    } catch (error) {
      message(error.message, true);
    } finally {
      requesting = false;
      updateCountdown();
    }
  }
  function renderHistory() {
    const target = body.querySelector("[data-lw-history]");
    if (!customer) {
      target.innerHTML = "";
      return;
    }
    target.innerHTML = `<div class="lw-history-heading"><h3>Mükafat tarixçəm</h3><span>${state?.history.length || 0} fırlatma</span></div>${state?.history.length ? `<div class="lw-history-list">${state.history.map((row) => `<article class="lw-history-row">${art(row.prize.art)}<div class="lw-history-info"><strong>${esc(row.prize.name)}</strong><small>${date(row.createdAt)}${row.prize.kind === "bonus" ? ` · +${row.bonusPoints} xal` : ""}</small>${row.couponCode ? `<div class="lw-code"><code>${esc(row.couponCode)}</code><button type="button" data-lw-copy="${esc(row.couponCode)}" aria-label="Kupon kodunu kopyala">${icon("copy")}</button><small>Son tarix: ${date(row.couponExpiresAt)}</small></div>` : ""}${row.claimStatus === "requested" ? `<small class="lw-claim-sent">Tələb göndərilib · ID: ${esc(row.playerId)} · Çatdırılma gözlənilir</small>` : ""}<div data-lw-claim-form="${row.id}"></div></div>${row.claimStatus === "unclaimed" ? `<button class="lw-small-button" type="button" data-lw-claim="${row.id}">Tələb et</button>` : ""}</article>`).join("")}</div>` : '<p class="lw-empty-history">İlk fırlatmandan sonra mükafatların burada görünəcək.</p>'}`;
  }
  function showResult(row, celebrate) {
    const result = body.querySelector("[data-lw-result]"),
      prize = row.prize;
    result.innerHTML = `<div class="lw-result-art">${art(prize.art)}</div><span class="lw-eyebrow">${prize.kind === "empty" ? "BU DƏFƏ ALINMADI" : "TƏBRİKLƏR!"}</span><h3>${esc(prize.kind === "empty" ? "Şansın sabah yenilənir." : prize.name + " qazandın!")}</h3><p>${{ bonus: `${row.bonusPoints} xal avtomatik bonus balansına əlavə edildi.`, coupon: "Kuponun hesabına əlavə edildi. Kodu sifariş zamanı istifadə edə bilərsən.", uc: row.claimStatus === "requested" ? "UC tələbin göndərilib. Çatdırılma gözlənilir." : "Mükafatı tələb etmək üçün PUBG Mobile ID-ni göndər.", empty: "Bu gün udmadın. Sabah şərtlərə uyğun yenidən fırlada bilərsən." }[prize.kind]}</p>${row.couponCode ? `<code class="lw-result-code">${esc(row.couponCode)}</code>` : ""}${prize.kind === "bonus" ? '<a class="lw-link" href="/bonuses">Bonus balansına bax</a>' : ""}${row.claimStatus === "unclaimed" ? `<button class="lw-button" type="button" data-lw-claim="${row.id}">UC mükafatını tələb et</button>` : ""}`;
    result.classList.toggle("has-won", prize.kind !== "empty");
    if (celebrate && !motion.matches && prize.kind !== "empty") confetti();
  }
  function confetti() {
    const host = dialog.querySelector(".lw-confetti");
    host.innerHTML = Array.from(
      { length: 26 },
      (_, i) =>
        `<i style="--dx:${Math.round((Math.random() - 0.5) * 640)}px;--delay:${Math.round(Math.random() * 180)}ms;--rot:${Math.round(Math.random() * 720)}deg;background:${["#f4d487", "#a794df", "#83bbed", "#f6e4b9"][i % 4]}"></i>`,
    ).join("");
    clearTimeout(confettiTimer);
    confettiTimer = setTimeout(() => {
      host.innerHTML = "";
    }, 2100);
  }
  async function spin() {
    if (!customer || !state?.canSpin || requesting || spinning) return;
    const attempt = serial;
    requesting = true;
    updateCountdown();
    message("Şansın yoxlanılır…");
    try {
      const response = await api.request("wheel/spin", {
        method: "POST",
        body: { requestId: nonce() },
      });
      clearNonce();
      requesting = false;
      spinning = true;
      state = {
        ...state,
        canSpin: false,
        nextAvailableAt: response.nextAvailableAt,
        currentSpin: response.spin,
        clockOffset: Date.parse(response.serverNow) - Date.now(),
      };
      if (attempt !== serial || !dialog.open) {
        spinning = false;
        return;
      }
      const disc = body.querySelector(".lw-disc"),
        index = response.spin.prize.index;
      rotation +=
        7 * 360 +
        ((((360 - index * (360 / prizes.length) - (rotation % 360)) % 360) +
          360) %
          360);
      disc.style.setProperty("--lw-angle", rotation + "deg");
      body.querySelector(".lw-stage").classList.add("is-spinning");
      message("Çarx fırlanır…");
      updateCountdown();
      revealTimer = setTimeout(
        async () => {
          spinning = false;
          if (attempt !== serial || !dialog.open) return;
          body.querySelector(".lw-stage")?.classList.remove("is-spinning");
          state.history = [
            response.spin,
            ...state.history.filter((row) => row.id !== response.spin.id),
          ];
          showResult(response.spin, true);
          renderHistory();
          updateCountdown();
          message(
            response.spin.prize.kind === "empty"
              ? "Bu dəfə udmadın. Sabah yenidən şansını sına."
              : response.spin.prize.name + " qazandın!",
          );
          try {
            await api.refreshSession();
            document.dispatchEvent(new Event("digione:auth-change"));
          } catch {}
        },
        motion.matches ? 0 : 6100,
      );
    } catch (error) {
      requesting = false;
      message(error.message, true);
      if (error.status === 409) await refreshState();
      if (error.status === 401) {
        customer = null;
        state = null;
        render();
      }
    } finally {
      requesting = false;
      updateCountdown();
    }
  }
  function showClaim(id) {
    const row =
      state?.history.find((row) => row.id === id) || state?.currentSpin;
    if (!row || row.id !== id || row.claimStatus !== "unclaimed") return;
    const target = body.querySelector(
      `[data-lw-claim-form="${CSS.escape(id)}"]`,
    );
    if (!target) return;
    target.innerHTML = `<form class="lw-claim-form" data-lw-claim-submit="${id}" novalidate><label>PUBG Mobile oyunçu ID-si<input name="playerId" type="text" inputmode="numeric" maxlength="20" autocomplete="off" required placeholder="5–20 rəqəm"></label><small>UC avtomatik yüklənmir. ID-ni göndərdikdə çatdırılma tələbi qeydə alınır.</small><button type="submit" class="lw-small-button">Tələbi göndər</button><p class="lw-error" role="alert" data-lw-claim-error hidden></p></form>`;
    target.scrollIntoView({
      block: "nearest",
      behavior: motion.matches ? "auto" : "smooth",
    });
    target.querySelector("input").focus();
  }
  body.addEventListener("click", async (event) => {
    const claim = event.target.closest("[data-lw-claim]");
    if (claim) showClaim(claim.dataset.lwClaim);
    const copy = event.target.closest("[data-lw-copy]");
    if (copy) {
      try {
        await navigator.clipboard.writeText(copy.dataset.lwCopy);
        message("Kupon kodu kopyalandı.");
      } catch {
        message("Kodu seçib əl ilə kopyalaya bilərsən.");
      }
    }
  });
  body.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-lw-claim-submit]");
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector("button"),
      error = form.querySelector("[data-lw-claim-error]"),
      player = form.elements.playerId.value.trim();
    if (!/^\d{5,20}$/.test(player)) {
      error.textContent = "ID 5–20 rəqəmdən ibarət olmalıdır.";
      error.hidden = false;
      return;
    }
    if (button.disabled) return;
    button.disabled = true;
    error.hidden = true;
    try {
      await api.request(`wheel/spins/${form.dataset.lwClaimSubmit}/claim`, {
        method: "POST",
        body: { playerId: player },
      });
      await refreshState();
      message("UC tələbin qeydə alındı. Çatdırılma gözlənilir.");
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
      button.disabled = false;
    }
  });
  async function open() {
    if (dialog.open) return;
    const attempt = ++serial;
    body.innerHTML =
      '<p class="lw-loading" role="status">Şans çarxı hazırlanır…</p>';
    dialog.showModal();
    try {
      const [catalog, session] = await Promise.all([
        api.request("wheel/catalog"),
        api.refreshSession(),
      ]);
      if (attempt !== serial || !dialog.open) return;
      catalogData = catalog;
      prizes = catalog.prizes;
      customer = session;
      state = customer ? await api.request("wheel/state") : null;
      if (attempt !== serial || !dialog.open) return;
      if (state) {
        state.clockOffset = Date.parse(state.serverNow) - Date.now();
        if (state.currentSpin) clearNonce();
      }
      render();
      countTimer = setInterval(updateCountdown, 1000);
    } catch (error) {
      if (attempt === serial && dialog.open)
        body.innerHTML = `<p class="lw-error" role="alert">${esc(error.message)}</p>`;
    }
  }
  function close() {
    if (requesting) return;
    dialog.close();
  }
  trigger.addEventListener("click", open);
  dialog.querySelector("[data-lw-close]").onclick = close;
  dialog.addEventListener("cancel", (event) => {
    if (requesting) event.preventDefault();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      close();
  });
  dialog.addEventListener("close", () => {
    serial++;
    clearInterval(countTimer);
    clearTimeout(revealTimer);
    clearTimeout(confettiTimer);
    dialog.querySelector(".lw-confetti").innerHTML = "";
    spinning = false;
    trigger.focus();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && dialog.open && !spinning) refreshState();
  });
  if (new URLSearchParams(location.search).get("wheel") === "1") open();
})();
