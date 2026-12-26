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
  const games = {
    "pubg-mobile": "PUBG Mobile",
    "free-fire": "Free Fire",
    "mobile-legends": "Mobile Legends",
    "genshin-impact": "Genshin Impact",
    ...window.DigioneSite?.gameNames,
  };
  const numericGame = game => ["pubg-mobile","free-fire","mobile-legends","genshin-impact"].includes(game);
  const otherAccounts = new Map();
  let scope = null;
  // Never restore a previous customer's ID or verification token into another session.
  function resolveIdentity() {
    return Promise.resolve()
      .then(() => api.session?.())
      .then((user) => {
        const nextScope = user?.id || "guest";
        if (scope && scope !== nextScope) {
          account = {};
          otherAccounts.clear();
          document
            .querySelectorAll?.(".pg-saved-picker")
            .forEach((node) => node.remove());
          try {
            sessionStorage.removeItem("digione-pending-order");
          } catch {}
          document.dispatchEvent(new Event("digione:pubg-account-change"));
          document.dispatchEvent(new Event("digione:game-owner-change"));
        }
        scope = nextScope;
        try {
          sessionStorage.removeItem(key);
          for (let i = sessionStorage.length - 1; i >= 0; i--) {
            const stored = sessionStorage.key(i);
            if ((stored?.startsWith(key + ":") && stored !== key + ":" + scope) ||
                (stored?.startsWith("digione-profile:") && !stored.startsWith("digione-profile:" + scope + ":")))
              sessionStorage.removeItem(stored);
          }
          if (!account.playerId)
            account =
              JSON.parse(sessionStorage.getItem(key + ":" + scope)) || {};
        } catch {}
        return user;
      })
      .catch(() => null);
  }
  let identity = resolveIdentity();
  document.addEventListener("digione:auth-change", () => {
    identity = resolveIdentity();
  });
  function current(game = "pubg-mobile") {
    if (game !== "pubg-mobile")
      return (
        otherAccounts.get(game) || { playerId: "", serverId: "", valid: false }
      );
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
      if (scope)
        sessionStorage.setItem(key + ":" + scope, JSON.stringify(value));
    } catch {}
    document.dispatchEvent(new Event("digione:pubg-account-change"));
  }
  function orderAccount(game = "pubg-mobile") {
    if (game !== "pubg-mobile") {
      const value = current(game);
      if (!value.valid)
        throw Error("Oyunçu ID-si və tələb olunan server ID-sini daxil edin.");
      return { playerId: value.playerId, serverId: value.serverId };
    }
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
  function selection(game, id) {
    if (!scope || scope === "guest") return;
    const name = "digione-profile:" + scope + ":" + game;
    try {
      if (id === undefined) return sessionStorage.getItem(name);
      if (id) sessionStorage.setItem(name, id);
      else sessionStorage.removeItem(name);
    } catch {}
  }
  async function savedPicker(host, game, signal, choose) {
    try {
      let changed = false;
      host.addEventListener("input", e => {
        if (!e.target.matches("input")) return;
        changed = true;
        selection(game, "");
        const picker = host.querySelector(".pg-saved-picker select");
        if (picker) picker.value = "";
      }, {signal});
      const user = await identity;
      if (!user || signal.aborted || !host.isConnected) return;
      const { rows } = await api.request("customer/game-accounts", { signal });
      if (signal.aborted || !host.isConnected || scope !== user.id) return;
      const records = rows.filter((row) => row.game === game);
      if (!records.length) return;
      const picker = document.createElement("label");
      picker.className = "pg-saved-picker";
      picker.innerHTML = `Yadda saxlanılmış hesab<select><option value="">Hesab seçin</option>${records.map((r) => `<option value="${esc(r.id)}">${esc(r.label)} · ${esc(r.playerId)}${r.serverId ? " / " + esc(r.serverId) : ""}</option>`).join("")}</select>`;
      picker.querySelector("select").addEventListener(
        "change",
        (e) => {
          const row = records.find((r) => r.id === e.target.value);
          selection(game, row?.id || "");
          if (row) choose(row);
        },
        { signal },
      );
      host.prepend(picker);
      const selected = records.find(r => r.id === selection(game));
      if (!changed && selected) {
        picker.querySelector("select").value = selected.id;
        if (game !== "pubg-mobile" || !current().verified || current().playerId !== selected.playerId)
          choose(selected);
      }
    } catch {} // Manual input remains available even if saved profiles cannot load.
  }
  function mountOther(host, game, required) {
    const lifecycle = new AbortController();
    const value = current(game);
    host.classList.add("pg-lookup");
    host.innerHTML = `<div class="pg-lookup-heading"><span>${icon("gamepad-2")}</span><div><strong>${esc(games[game])}</strong><small>ID-ni oyun profilinizdən götürün. Şifrə tələb olunmur.</small></div></div><label>Oyunçu ID-si<input data-player type="text" inputmode="${numericGame(game) ? "numeric" : "text"}" autocomplete="off" maxlength="${numericGame(game) ? 20 : 100}" value="${esc(value.playerId)}" ${required ? "required" : ""}></label>${game === "mobile-legends" ? `<label>Server ID-si<input data-server type="text" inputmode="numeric" autocomplete="off" maxlength="20" value="${esc(value.serverId)}" required></label>` : ""}<small class="pg-lookup-hint">ID-nin düzgünlüyünü yoxlayın. Bu oyun üçün avtomatik ad yoxlaması yoxdur.</small>`;
    const update = () => {
      const playerId = host.querySelector("[data-player]").value.trim();
      const serverId = host.querySelector("[data-server]")?.value.trim() || "";
      otherAccounts.set(game, {
        playerId,
        serverId,
        valid:
          (numericGame(game) ? /^\d{5,20}$/.test(playerId) : playerId.length > 0 && playerId.length <= 100) &&
          (game !== "mobile-legends" || /^\d{1,20}$/.test(serverId)),
      });
      host.dispatchEvent(new Event("digione:player-state", { bubbles: true }));
    };
    host.addEventListener("input", update, { signal: lifecycle.signal });
    document.addEventListener(
      "digione:game-owner-change",
      () => {
        host.querySelector("[data-player]").value = "";
        if (host.querySelector("[data-server]"))
          host.querySelector("[data-server]").value = "";
        update();
      },
      { signal: lifecycle.signal },
    );
    savedPicker(host, game, lifecycle.signal, (row) => {
      host.querySelector("[data-player]").value = row.playerId;
      if (host.querySelector("[data-server]"))
        host.querySelector("[data-server]").value = row.serverId;
      update();
    });
    update();
    return {
      destroy() {
        lifecycle.abort();
      },
    };
  }
  function mountLookup(host, { required = false, game = "pubg-mobile" } = {}) {
    if (game !== "pubg-mobile") return mountOther(host, game, required);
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
    identity.then(() => {
      if (lifecycle.signal.aborted || input.value) return;
      input.value = current().playerId;
      schedule();
    });
    savedPicker(host, game, lifecycle.signal, (row) => {
      input.value = row.playerId;
      cancel();
      lastAttempt = "";
      save({ playerId: row.playerId, verified: false });
      schedule(true);
    });
    return {
      destroy() {
        cancel();
        clearTimeout(expiryTimer);
        lifecycle.abort();
      },
    };
  }
  function forgetProfile(row) {
    if (!row || selection(row.game) !== row.id) return;
    selection(row.game, "");
    if (row.game === "pubg-mobile" && current().playerId === row.playerId) save({});
    otherAccounts.delete(row.game);
  }
  function gameView(game) {
    const categories = window.DigioneCategories || [];
    const matches = categories.filter(c => c.game === game || c.slug === game || c.slug?.startsWith(game + "-"));
    const main = matches.find(c => !c.parentId) || matches[0];
    const shop = window.DigioneShop;
    const product = shop?.products?.find(p => p.game === game && p.requiresPlayerId);
    const target = product && categories.find(c => c.id === product.categoryId);
    return {
      url: target?.url || (product && shop.productUrl(product)) || main?.url,
      banner: main?.banner || main?.image || product?.image,
      logo: main?.logo || target?.logo,
    };
  }
  function profileCard(r) {
    const {url, banner, logo} = gameView(r.game);
    const id = esc(r.id);
    return `<article class="ga-card" data-game="${esc(r.game)}">
      <div class="ga-cover">${banner ? `<img src="${esc(banner)}" alt="" loading="lazy">` : ""}
        <span>${logo ? `<img src="${esc(logo)}" alt="">` : icon("gamepad-2")}</span>
        <div><small>${esc(games[r.game])}</small><h3>${esc(r.label)}</h3></div></div>
      <div class="ga-info">
        <div class="dx-field"><small>${icon("crosshair")}Oyunçu ID-si</small>
          <div><b>${esc(r.playerId)}</b><button class="dx-copy" data-copy="${id}" aria-label="Oyunçu ID-sini kopyala">${icon("copy")}</button></div></div>
        ${r.playerName ? `<div class="ga-row">${icon("user-round")}Oyunçu <b>${esc(r.playerName)}</b></div>` : ""}
        ${r.serverId ? `<div class="ga-row">${icon("layers-2")}Server <b>${esc(r.serverId)}</b></div>` : ""}
      </div>
      <div class="ga-actions">
        <button class="cd-button cd-button--primary" data-buy="${id}" ${url ? "" : "disabled"}>${icon("shopping-bag")}${url ? "Alış et" : "Satışda deyil"}</button>
        <button class="cd-button cd-button--soft" data-edit="${id}">Redaktə</button>
        <button class="cd-button cd-button--soft" data-delete="${id}" aria-label="Hesabı sil" title="Sil">${icon("trash-2")}</button>
      </div></article>`;
  }
  function mountProfiles(host) {
    const lifecycle = new AbortController(),
      signal = lifecycle.signal;
    let records = [],
      editing = null;
    host.innerHTML = `<section class="ga-panel"><div class="ga-bar"><h2>${icon("gamepad-2")}Saxlanmış hesablar</h2><button class="cd-button cd-button--primary" data-add>${icon("plus")}Hesab əlavə et</button></div><form class="pg-profile-form"><label>Oyun<select name="game">${Object.entries(
      games,
    )
      .map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`)
      .join(
        "",
      )}</select></label><label>Hesab adı<input name="label" required maxlength="60" placeholder="Məsələn, əsas hesabım"></label>
      <label>Oyunçu ID-si və ya hesab identifikatoru<input name="playerId" required inputmode="numeric" maxlength="20" pattern="[0-9]{5,20}"></label>
      <label>Oyunçu adı (istəyə görə)<input name="playerName" maxlength="80"></label><label data-server-field hidden>Server ID-si<input name="serverId" inputmode="numeric" maxlength="20" pattern="[0-9]{1,20}"></label>
      <div class="pg-profile-actions"><button type="submit" class="cd-button cd-button--primary">Hesab əlavə et</button><button type="button" class="cd-button cd-button--soft" data-cancel hidden>Ləğv et</button></div></form>
      <p role="status" aria-live="polite" data-game-feedback></p></section>
      <section><div class="ga-list" data-game-list></div></section>`;
    const form = host.querySelector("form"),
      feedback = host.querySelector("[data-game-feedback]"),
      list = host.querySelector("[data-game-list]");
    const server = () => {
      const numeric = numericGame(form.elements.game.value);
      form.elements.playerId.maxLength = numeric ? 20 : 100;
      form.elements.playerId.inputMode = numeric ? "numeric" : "text";
      form.elements.playerId.pattern = numeric ? "[0-9]{5,20}" : ".{1,100}";
      const show = form.elements.game.value === "mobile-legends";
      form.querySelector("[data-server-field]").hidden = !show;
      form.elements.serverId.required = show;
      form.elements.serverId.disabled = !show;
    };
    const reset = () => {
      editing = null;
      form.hidden = true;
      if (!records.length) list.hidden = false;
      form.reset();
      server();
      form.querySelector('[type="submit"]').textContent = "Hesab əlavə et";
      form.querySelector("[data-cancel]").hidden = true;
    };
    host.querySelector("[data-add]").addEventListener("click", () => {
      reset();
      feedback.textContent = "";
      form.hidden = false;
      form.querySelector("[data-cancel]").hidden = false;
      if (!records.length) list.hidden = true;
      form.elements.game.focus();
    }, {signal});
    function render() {
      host.querySelector(".ga-bar").hidden = !records.length;
      list.innerHTML = records.length ? records.map(profileCard).join("") :
        `<div class="ga-empty"><span>${icon("gamepad-2")}</span><h3>İlk oyun hesabını əlavə et</h3>
        <p>Oyunçu ID-ni bir dəfə saxla, növbəti alışda hesabını seç.</p>
        <button class="cd-button cd-button--soft" data-start>${icon("plus")}Hesab əlavə et</button></div>`;
    }
    async function load() {
      try {
        const result = await api.request("customer/game-accounts", { signal });
        if (!signal.aborted) {
          records = result.rows;
          render();
        }
      } catch (e) {
        if (!signal.aborted) feedback.textContent = e.message;
      }
    }
    form.elements.game.addEventListener("change", server, { signal });
    form
      .querySelector("[data-cancel]")
      .addEventListener("click", reset, { signal });
    form.addEventListener(
      "submit",
      async (e) => {
        e.preventDefault();
        const submit = form.querySelector('[type="submit"]');
        submit.disabled = true;
        try {
          const previous = records.find(r => r.id === editing);
          const saved = await api.request(
            "customer/game-accounts" + (editing ? "/" + editing : ""),
            {
              method: editing ? "PATCH" : "POST",
              body: {
                game: form.elements.game.value,
                label: form.elements.label.value,
                playerName: form.elements.playerName.value,
                playerId: form.elements.playerId.value,
                serverId: form.elements.serverId.disabled
                  ? ""
                  : form.elements.serverId.value,
              },
              signal,
            },
          );
          if (!signal.aborted) {
            if (previous && ["game","playerId","serverId"].some(k => previous[k] !== saved[k]))
              forgetProfile(previous);
            reset();
            feedback.textContent = "Hesab yadda saxlanıldı.";
            await load();
          }
        } catch (error) {
          if (!signal.aborted) feedback.textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      },
      { signal },
    );
    list.addEventListener(
      "click",
      async (e) => {
        const edit = e.target.closest("[data-edit]"),
          del = e.target.closest("[data-delete]");
        if (e.target.closest("[data-start]")) host.querySelector("[data-add]").click();
        const action = e.target.closest("[data-buy],[data-copy]");
        if (action) {
          const row = records.find(r => r.id === (action.dataset.buy || action.dataset.copy));
          if (!row) return;
          if (action.dataset.buy) {
            const { url } = gameView(row.game);
            if (!url) return;
            selection(row.game, row.id);
            if (row.game === "pubg-mobile" && current().playerId !== row.playerId) save({});
            location.assign(url);
          } else {
            try {
              await navigator.clipboard.writeText(row.playerId);
              action.innerHTML = icon("circle-check");
              feedback.textContent = "Oyunçu ID-si kopyalandı.";
              setTimeout(() => action.innerHTML = icon("copy"), 1800);
            } catch { feedback.textContent = "Kopyalama mümkün olmadı."; }
          }
        }
        if (edit) {
          const row = records.find((r) => r.id === edit.dataset.edit);
          if (!row) return;
          editing = row.id;
          feedback.textContent = "";
          form.hidden = false;
          for (const field of ["game", "label", "playerId", "serverId", "playerName"])
            form.elements[field].value = row[field] || "";
          server();
          form.querySelector('[type="submit"]').textContent =
            "Dəyişiklikləri saxla";
          form.querySelector("[data-cancel]").hidden = false;
          form.elements.label.focus();
        }
        if (del && (await window.DigioneConfirm("Bu oyun hesabı silinsin?"))) {
          del.disabled = true;
          try {
            await api.request("customer/game-accounts/" + del.dataset.delete, {
              method: "DELETE",
              signal,
            });
            const removed = records.find(r => r.id === del.dataset.delete);
            forgetProfile(removed);
            if (editing === del.dataset.delete) reset();
            feedback.textContent = "Hesab silindi.";
            await load();
          } catch (error) {
            if (!signal.aborted) feedback.textContent = error.message;
          } finally {
            del.disabled = false;
          }
        }
      },
      { signal },
    );
    reset();
    load();
    return {
      destroy() {
        lifecycle.abort();
      },
    };
  }
  window.DigioneGame = Object.freeze({
    ready,
    current,
    orderAccount,
    mountLookup,
    mountProfiles,
  });
})();
