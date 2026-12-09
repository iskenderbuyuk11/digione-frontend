(() => {
  "use strict";
  const key = "digione-pubg-account-v1",
    api = window.DigioneApi;
  const ready = !!window.DigioneSite?.integrations?.pubgLookupAvailable;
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
  let account = {},
    serial = 0;
  try {
    account = JSON.parse(sessionStorage.getItem(key)) || {};
  } catch {}
  function current() {
    return {
      playerId:
        typeof account.playerId === "string"
          ? account.playerId.slice(0, 20)
          : "",
      ...(account.verified &&
      typeof account.verificationToken === "string" &&
      Date.parse(account.expiresAt) > Date.now()
        ? {
            nickname: account.nickname,
            verificationToken: account.verificationToken,
            verified: true,
            expiresAt: account.expiresAt,
          }
        : { verified: false }),
    };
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
    if (!account.confirmed)
      throw new Error("Oyunçu ID-sinin düzgünlüyünü təsdiqlə.");
    if (!/^\d{5,20}$/.test(value.playerId))
      throw new Error(
        "Sifariş üçün PUBG Mobile ID-ni daxil et. ID 5–20 rəqəmdən ibarət olmalıdır.",
      );
    if (ready && !value.verified)
      throw new Error(
        "Sifarişdən əvvəl PUBG Mobile ID-ni yoxla və oyunçu adını təsdiqlə.",
      );
    return {
      playerId: value.playerId,
      ...(value.verified ? { verificationToken: value.verificationToken } : {}),
    };
  }
  function mountLookup(host, { required = false } = {}) {
    const id = "pg-player-" + ++serial,
      abort = new AbortController();
    let loading = false,
      error = "",
      request = 0;
    host.classList.add("pg-lookup");
    host.innerHTML = `<div class="pg-lookup-heading"><span>${icon("user-round-plus")}</span><div><strong>PUBG Mobile oyunçu ID-si</strong><small>${required ? "Sifariş bu oyunçu hesabı üçün hazırlanacaq." : "ID-ni yoxla, oyundakı adını gör."}</small></div></div><label for="${id}">Oyunçu ID-si${required ? ' <span aria-hidden="true">*</span>' : ""}</label><div class="pg-lookup-input"><input id="${id}" type="text" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="Oyunçu ID-ni daxil et" aria-describedby="${id}-status"><button type="button" data-pubg-check ${ready ? "" : "disabled"}>Yoxla${icon("search")}</button></div><div class="pg-lookup-status" id="${id}-status" role="status" aria-live="polite"></div><small class="pg-lookup-hint">ID-ni PUBG Mobile oyunundakı profilindən kopyala. ${ready ? "Adın düzgün olduğunu yoxladıqdan sonra sifarişə davam et." : "Ad yoxlaması hələ aktiv deyil; daxil etdiyin ID təsdiqlənməmiş olaraq sifarişə əlavə ediləcək."}</small>`;
    const confirmation = document.createElement("label");
    confirmation.className = "pg-confirm";
    confirmation.innerHTML =
      '<input type="checkbox" data-pg-confirm> Oyunçu ID-sinin düzgün olduğunu təsdiqləyirəm.';
    host.append(confirmation);
    const confirm = confirmation.querySelector("input");
    confirm.checked = !!account.confirmed;
    confirm.addEventListener(
      "change",
      () => save({ ...account, confirmed: confirm.checked }),
      { signal: abort.signal },
    );
    const help = document.createElement("button");
    help.type = "button";
    help.className = "dg-secondary";
    help.textContent = "ID-ni haradan tapmaq olar?";
    host.append(help);
    help.addEventListener(
      "click",
      () => {
        const dialog = document.createElement("dialog");
        dialog.className = "pd-gallery-dialog";
        dialog.setAttribute("aria-label", "PUBG Mobile ID təlimatı");
        dialog.innerHTML =
          '<button class="dg-secondary" data-close>Bağla ×</button><h2>Oyunçu ID-ni tap</h2><svg viewBox="0 0 480 180" width="480" role="img" aria-label="Profil səhifəsində oyunçu ID-sinin yerləşməsi"><rect x="1" y="1" width="478" height="178" rx="16" fill="#141414" stroke="#ffd600"/><rect x="24" y="28" width="76" height="76" rx="12" fill="#303030"/><text x="120" y="52" fill="white" font-size="20">Profil səhifəsi</text><rect x="116" y="72" width="302" height="42" rx="8" fill="#ffd600"/><text x="132" y="99" fill="#111" font-size="18">ID: oyundakı rəqəmləri kopyala</text><text x="24" y="151" fill="#ccc" font-size="14">Sxematik izah · oyun interfeysi dəyişə bilər</text></svg><ol><li>PUBG Mobile oyununu aç.</li><li>Sol yuxarıdakı profil şəklinə toxun.</li><li>Oyunçu ID-ni kopyalayıb buraya yapışdır.</li></ol><p>Oyun hesabının şifrəsi tələb olunmur.</p>';
        document.body.append(dialog);
        dialog.querySelector("[data-close]").onclick = () => dialog.close();
        dialog.addEventListener("close", () => dialog.remove(), { once: true });
        dialog.showModal();
      },
      { signal: abort.signal },
    );
    const input = host.querySelector("input"),
      button = host.querySelector("button"),
      status = host.querySelector(".pg-lookup-status");
    function render() {
      const value = current();
      confirm.checked = !!account.confirmed;
      if (input.value.trim() !== value.playerId) input.value = value.playerId;
      button.disabled = !ready || loading;
      button.innerHTML = loading
        ? `${icon("clock")}Yoxlanılır…`
        : `Yoxla${icon("search")}`;
      host.classList.toggle("is-verified", !!value.verified);
      status.classList.toggle("is-error", !!error);
      input.setAttribute("aria-invalid", String(!!error));
      status.innerHTML = error
        ? esc(error)
        : loading
          ? "Oyunçu adı yoxlanılır…"
          : value.verified
            ? `${icon("circle-check")}<div><strong>${esc(value.nickname)}</strong><span>ID: ${esc(value.playerId)} · Hesab tapıldı</span></div>`
            : value.playerId
              ? ready
                ? "Oyundakı adı görmək üçün Yoxla düyməsinə bas."
                : "ID sifarişə əlavə ediləcək. Oyunçu adı təsdiqlənməyib."
              : "";
    }
    input.addEventListener(
      "input",
      () => {
        request++;
        loading = false;
        error = "";
        save({ playerId: input.value.trim(), verified: false });
      },
      { signal: abort.signal },
    );
    async function check() {
      const playerId = input.value.trim();
      if (!/^\d{5,20}$/.test(playerId)) {
        error = "ID 5–20 rəqəmdən ibarət olmalıdır.";
        render();
        return;
      }
      const attempt = ++request;
      error = "";
      loading = true;
      render();
      try {
        const result = await api.request("games/pubg/player", {
          method: "POST",
          body: { playerId },
          signal: abort.signal,
        });
        if (attempt !== request || abort.signal.aborted) return;
        if (
          !result.verified ||
          result.playerId !== playerId ||
          typeof result.nickname !== "string" ||
          !result.nickname
        )
          throw new Error("Oyunçu adı təsdiqlənmədi.");
        save(result);
      } catch (e) {
        if (attempt === request && !abort.signal.aborted) error = e.message;
      } finally {
        if (attempt === request && !abort.signal.aborted) {
          loading = false;
          render();
        }
      }
    }
    button.addEventListener("click", check, { signal: abort.signal });
    input.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          if (ready && !loading) check();
        }
      },
      { signal: abort.signal },
    );
    document.addEventListener("digione:pubg-account-change", render, {
      signal: abort.signal,
    });
    render();
    return {
      destroy() {
        abort.abort();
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
