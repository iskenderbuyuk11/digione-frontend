(() => {
  "use strict";
  const key = "digione-pubg-account-v1",
    api = window.DigioneApi;
  const ready = !!window.DigioneSite?.integrations?.pubgLookupAvailable;
  const icon = window.DigioneCategoryUI.icon;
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
  let account = {},
    serial = 0;
  try {
    account = JSON.parse(sessionStorage.getItem(key)) || {};
  } catch {}
  function current() {
    const playerId =
      typeof account.playerId === "string" ? account.playerId.slice(0, 20) : "";
    return account.verified &&
      typeof account.verificationToken === "string" &&
      typeof account.nickname === "string" &&
      account.nickname &&
      Date.parse(account.expiresAt) > Date.now()
      ? {
          playerId,
          nickname: account.nickname,
          verificationToken: account.verificationToken,
          expiresAt: account.expiresAt,
          verified: true,
        }
      : { playerId, verified: false };
  }
  function save(value) {
    account = value;
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {}
    document.dispatchEvent(new Event("digione:pubg-account-change"));
  }
  function orderAccount() {
    const value = current();
    if (!/^\d{5,20}$/.test(value.playerId))
      throw Error("PUBG Mobile oyunçu ID-si 5–20 rəqəmdən ibarət olmalıdır.");
    if (!value.verified)
      throw Error(
        ready
          ? "Oyunçu ID-sinin avtomatik təsdiqlənməsini gözlə."
          : "Oyunçu yoxlama xidməti qoşulmayıb. ID təsdiqlənənədək sifariş vermək mümkün deyil.",
      );
    return {
      playerId: value.playerId,
      verificationToken: value.verificationToken,
    };
  }
  function mountLookup(host, { required = false } = {}) {
    const id = "pg-player-" + ++serial,
      lifecycle = new AbortController();
    let timer,
      expiryTimer,
      controller,
      generation = 0,
      lastAttempt = "",
      state = "idle",
      error = "";
    host.classList.add("pg-lookup");
    host.innerHTML = `<div class="pg-lookup-heading"><span>${icon("user-round")}</span><div><strong>Oyunçu məlumatları</strong><small>${required ? "Alış təsdiqlənmiş oyunçu hesabı üçün hazırlanacaq." : "ID-ni daxil et, oyunçunun adını avtomatik yoxlayaq."}</small></div><button class="pg-help" type="button" aria-label="Oyunçu ID-sini haradan tapmaq olar?">${icon("info")}</button></div><label for="${id}">PUBG Mobile oyunçu ID-si</label><div class="pg-lookup-input">${icon("user-round")}<input id="${id}" type="text" inputmode="numeric" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Oyunçu ID-nizi daxil edin" aria-describedby="${id}-status ${id}-hint" ${required ? "required" : ""}><span class="pg-input-state" aria-hidden="true"></span></div><div class="pg-lookup-status" id="${id}-status" role="status" aria-live="polite" aria-atomic="true"></div><small class="pg-lookup-hint" id="${id}-hint">Yazmağı dayandırdıqdan sonra oyunçu avtomatik yoxlanılır. Hesab şifrəsi tələb olunmur.</small>`;
    const input = host.querySelector("input"),
      status = host.querySelector(".pg-lookup-status"),
      indicator = host.querySelector(".pg-input-state");
    function cancel() {
      clearTimeout(timer);
      controller?.abort();
      controller = null;
      generation++;
    }
    function render() {
      const value = current(),
        verified = value.verified && value.playerId === input.value.trim();
      host.classList.toggle("is-verified", !!verified);
      host.classList.toggle("is-loading", state === "pending");
      host.classList.toggle(
        "is-error",
        ["invalid", "notfound"].includes(state),
      );
      host.classList.toggle(
        "is-unavailable",
        ["unavailable", "error"].includes(state),
      );
      input.setAttribute(
        "aria-invalid",
        String(["invalid", "notfound"].includes(state)),
      );
      input.setAttribute("aria-busy", String(state === "pending"));
      indicator.innerHTML =
        state === "pending"
          ? '<span class="pg-spinner"></span>'
          : verified
            ? icon("circle-check")
            : "";
      status.innerHTML = verified
        ? `${icon("circle-check")}<div><strong>Oyunçu təsdiqləndi</strong><b>${esc(value.nickname)}</b><span>ID: ${esc(value.playerId)}</span></div>`
        : error
          ? `${icon("info")}<div>${esc(error)}${state === "error" ? '<button type="button" class="pg-retry" data-pg-retry>Yenidən cəhd et</button>' : ""}</div>`
          : state === "pending"
            ? "Oyunçu məlumatları yoxlanılır…"
            : input.value
              ? "Yoxlama üçün yazmağı dayandır…"
              : "";
      clearTimeout(expiryTimer);
      if (verified)
        expiryTimer = setTimeout(
          () => {
            if (
              current().verificationToken === value.verificationToken ||
              !current().verified
            ) {
              save({ playerId: input.value.trim(), verified: false });
              schedule(true);
            }
          },
          Math.max(0, Date.parse(value.expiresAt) - Date.now() + 20),
        );
      host.dispatchEvent(new Event("digione:player-state", { bubbles: true }));
    }
    async function check(force = false) {
      const playerId = input.value.trim();
      if (!/^\d{5,20}$/.test(playerId) || lifecycle.signal.aborted) return;
      if (current().verified && current().playerId === playerId)
        return render();
      if (!ready) {
        state = "unavailable";
        error =
          "Oyunçu yoxlama xidməti hazırda qoşulmayıb. ID təsdiqlənənədək alış bağlıdır.";
        return render();
      }
      if (!force && lastAttempt === playerId) return;
      cancel();
      const attempt = generation,
        requestController = new AbortController();
      controller = requestController;
      lastAttempt = playerId;
      state = "pending";
      error = "";
      render();
      try {
        const result = await api.request("games/pubg/player", {
          method: "POST",
          body: { playerId },
          signal: requestController.signal,
        });
        if (
          attempt !== generation ||
          lifecycle.signal.aborted ||
          input.value.trim() !== playerId
        )
          return;
        if (
          !result.verified ||
          result.playerId !== playerId ||
          typeof result.nickname !== "string" ||
          !result.nickname ||
          typeof result.verificationToken !== "string" ||
          !(Date.parse(result.expiresAt) > Date.now())
        )
          throw Error(
            "Oyunçu yoxlamasından etibarlı cavab alınmadı. Yenidən cəhd et.",
          );
        state = "verified";
        save(result);
      } catch (e) {
        if (
          attempt !== generation ||
          requestController.signal.aborted ||
          lifecycle.signal.aborted
        )
          return;
        state =
          e.status === 422
            ? "notfound"
            : e.status === 503
              ? "unavailable"
              : "error";
        error =
          e.status === 422
            ? "Oyunçu tapılmadı. ID-ni yoxlayın."
            : e.status === 503
              ? "Oyunçu yoxlama xidməti hazırda əlçatan deyil. Bir az sonra yenidən cəhd et."
              : "Oyunçu yoxlama xidməti ilə əlaqə alınmadı. İnternet bağlantını yoxla və yenidən cəhd et.";
      } finally {
        if (attempt === generation && !lifecycle.signal.aborted) {
          controller = null;
          render();
        }
      }
    }
    function schedule(force = false) {
      clearTimeout(timer);
      if (!input.value.trim()) {
        state = "idle";
        error = "";
        return render();
      }
      if (!/^\d{5,20}$/.test(input.value.trim())) {
        state = "invalid";
        error = "Oyunçu ID-si 5–20 rəqəmdən ibarət olmalıdır.";
        return render();
      }
      if (current().verified && current().playerId === input.value.trim()) {
        state = "verified";
        error = "";
        return render();
      }
      state = "waiting";
      error = "";
      render();
      timer = setTimeout(() => check(force), 600);
    }
    input.value = current().playerId;
    input.addEventListener(
      "input",
      () => {
        const value = input.value.trim();
        if (value === current().playerId) return;
        cancel();
        lastAttempt = "";
        state = "idle";
        error = "";
        save({ playerId: value, verified: false });
        schedule();
      },
      { signal: lifecycle.signal },
    );
    input.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter") e.preventDefault();
      },
      { signal: lifecycle.signal },
    );
    host.addEventListener(
      "click",
      (e) => {
        if (e.target.closest("[data-pg-retry]")) check(true);
      },
      { signal: lifecycle.signal },
    );
    document.addEventListener(
      "digione:pubg-account-change",
      () => {
        if (input.value.trim() !== current().playerId) {
          cancel();
          input.value = current().playerId;
          lastAttempt = "";
          state = "idle";
          error = "";
        }
        render();
      },
      { signal: lifecycle.signal },
    );
    host.querySelector(".pg-help").addEventListener(
      "click",
      () => {
        const d = document.createElement("dialog");
        d.className = "pd-gallery-dialog pg-help-dialog";
        d.setAttribute("aria-label", "PUBG Mobile ID təlimatı");
        d.innerHTML = `<button type="button" class="dg-secondary" aria-label="Təlimatı bağla">${icon("x")}</button><span class="pd-kicker">OYUNÇU MƏLUMATLARI</span><h2>Oyunçu ID-ni haradan tapmaq olar?</h2><ol><li>PUBG Mobile oyununu aç.</li><li>Sol yuxarıdakı profil şəklinə toxun.</li><li>Profilindəki rəqəmlərdən ibarət oyunçu ID-ni kopyala.</li><li>ID-ni buraya yapışdır və göstərilən oyunçu adını yoxla.</li></ol><p>Oyun hesabının şifrəsini heç kimlə paylaşma.</p>`;
        document.body.append(d);
        d.querySelector("button").onclick = () => d.close();
        d.addEventListener("close", () => d.remove(), { once: true });
        d.showModal();
      },
      { signal: lifecycle.signal },
    );
    schedule();
    return {
      destroy() {
        cancel();
        clearTimeout(expiryTimer);
        lifecycle.abort();
      },
    };
  }
  window.DigioneGame = Object.freeze({
    ready,
    current,
    orderAccount,
    mountLookup,
  });
})();
