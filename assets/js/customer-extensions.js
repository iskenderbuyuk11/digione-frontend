(() => {
  "use strict";
  const api = window.DigioneApi;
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
  const date = (v) => (v ? new Date(v).toLocaleDateString("az-AZ") : "—");
  const statuses = {
    pending: "Ödəniş / çatdırılma gözləyir",
    ready: "Qəbul gözləyir",
    claimed: "Qəbul edilib",
    failed: "Uğursuz",
    cancelled: "Ləğv edilib",
    refunded: "Geri qaytarılıb",
  };
  const kinds = {
    earned: "Qazanılan",
    spent: "İstifadə",
    released: "Geri qaytarılan",
    refunded: "Alışın geri ödənişi",
  };
  const validToken = /^[a-f0-9]{64}$/;
  const key = "dg-extension-invite";
  const readInvite = (kind) => {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) || "null");
      return data?.kind === kind &&
        data.expires > Date.now() &&
        validToken.test(data.token)
        ? data.token
        : "";
    } catch {
      return "";
    }
  };
  const match = location.hash.match(/^#(family|gift)=([a-f0-9]{64})$/);
  if (match) {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          kind: match[1],
          token: match[2],
          expires: Date.now() + 3600000,
        }),
      );
    } catch {}
    history.replaceState(null, "", location.pathname + location.search);
  }
  const link = (kind, token) =>
    location.origin +
    "/profile?tab=" +
    (kind === "gift" ? "gifts" : "family") +
    "#" +
    kind +
    "=" +
    token;
  const tokenFrom = (value) =>
    String(value || "")
      .trim()
      .split(/[=#]/)
      .pop();
  const icon = name => `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=leaderboard#${name}"></use></svg>`;
  const actions = {
    invite: "user-round-plus", revoke: "x", remove: "log-out", owner: "medal",
    copy: "copy", codes: "eye", close: "trash-2", "claim-id": "gift",
    prev: "chevron-left", next: "chevron-right", retry: "history",
  };
  const button = (label, action, id = "") =>
    `<button type="button" class="cd-button ${["invite","claim-id"].includes(action) ? "cd-button--primary" : "cd-button--soft"}"
      data-cx-action="${action}" data-id="${esc(id)}">${icon(actions[action])}${esc(label)}</button>`;
  const heading = (glyph, label) => `<h2>${icon(glyph)}${label}</h2>`;
  const shareLink = (label, kind, token) => {
    const url = link(kind, token);
    return `<div class="cx-share"><label>${label}<input readonly value="${esc(url)}"></label>
      ${button("Kopyala", "copy", url)}</div>`;
  };
  function mount(host, kind, customerId) {
    const abort = new AbortController(),
      { signal } = abort;
    let busy = false,
      invite = "",
      filter = "all",
      model = null,
      page = 1;
    const path =
      "customer/extensions/" + (kind === "family" ? "family" : "gifts");
    host.innerHTML = `<section class="cx-panel"><p class="cx-feedback" role="status"></p>
      <div data-cx-content><div class="cd-skeleton"></div></div></section>`;
    const target = host.querySelector("[data-cx-content]"),
      notice = host.querySelector(".cx-feedback");
    const feedback = (message, error = false) => {
      notice.textContent = message;
      notice.classList.toggle("is-error", error);
    };
    function familyView(data) {
      const f = data.family,
        enabled = data.enabled,
        bonus = data.bonus || {};
      if (!f) {
        if (!enabled) return `<div class="cd-empty">${icon("lock-keyhole")}<h3>Ailə xidməti hazırda deaktivdir.</h3></div>`;
        return `<div class="cx-grid cx-start">
          <form class="cd-surface" data-cx-form="create">
            <span class="cd-tile">${icon("house")}</span><h2>Ailə yarat</h2>
            <p>Ailənizə ad verin, sonra üzvləri dəvət edin.</p>
            <label>Ailə adı<input name="name" required minlength="3" maxlength="60" placeholder="Ailənizin adı"></label>
            <button class="cd-button cd-button--primary">${icon("plus")}Ailə yarat</button>
          </form>
          <form class="cd-surface" data-cx-form="join">
            <span class="cd-tile">${icon("user-round-plus")}</span><h2>Ailəyə qoşul</h2>
            <p>Ailə sahibinin göndərdiyi dəvəti daxil edin.</p>
            <label>Dəvət kodu və ya linki<input name="token" required value="${esc(readInvite("family"))}" autocomplete="off" placeholder="Dəvəti buraya yapışdırın"></label>
            <button class="cd-button cd-button--soft">Qoşul ${icon("arrow-right")}</button>
          </form>
        </div>`;
      }
      const manage = data.isOwner && enabled && f.active;
      return `<div class="cx-grid">
        <article class="cd-surface cx-balance">
          ${heading("coins", "Ortaq bonus balansı")}<strong>${esc(f.balance_points)} <small>xal</small></strong>
          <span>${icon("badge-percent")}${bonus.enabled ? esc(bonus.earnPercent) + "% alış bonusu" : "Bonus toplama deaktivdir"}</span>
          <p>${bonus.spendRole === "all" ? "Bütün üzvlər istifadə edə bilər." : "Yalnız ailə sahibi istifadə edə bilər."}</p>
          ${f.debt_points ? `<small>Geri ödəniş düzəlişi · ${esc(f.debt_points)} xal</small>` : ""}
        </article>
        <article class="cd-surface cx-family">
          ${heading("house",esc(f.name))}
          <small>ID · ${esc(f.id)}</small>
          <p>${data.members.length} üzv · ${f.active && enabled ? "Aktiv" : "Deaktiv"}</p>
          ${manage ? `<div class="cx-actions">${button("Dəvət yarat","invite")}${button("Dəvəti ləğv et","revoke")}</div>` : ""}
          ${manage && invite ? shareLink("48 saatlıq birdəfəlik dəvət","family",invite) : ""}
        </article>
        <article class="cd-surface">
          ${heading("user-round-plus","Ailə üzvləri")}
          <ul class="cx-list">${data.members.map(m => `<li>
            <div class="cx-person"><span class="cd-tile">${esc(Array.from(m.name || "?")[0].toLocaleUpperCase("az"))}</span>
              <div><strong>${esc(m.name)}${m.id === customerId ? " (siz)" : ""}</strong>
              <small>${m.id === f.owner_id ? "Sahib" : "Üzv"} · ${date(m.joined_at)}</small></div>
            </div>
            ${m.id !== f.owner_id && (data.isOwner || m.id === customerId) ? `<div class="cx-actions">
              ${data.isOwner && f.active ? button("Sahibliyi ötür","owner",m.id) : ""}
              ${button(m.id === customerId ? "Ailədən çıx" : "Sil","remove",m.id)}
            </div>` : ""}
          </li>`).join("")}</ul>
          ${data.isOwner && data.members.length === 1 && !f.balance_points && !f.debt_points ? button("Ailəni bağla","close") : ""}
        </article>
        <article class="cd-surface">
          ${heading("history","Bonus tarixçəsi")}
          ${data.ledger.length ? `<ul class="cx-list">${data.ledger.map(l => `<li>
            <div><strong>${esc(kinds[l.kind] || l.kind)}</strong>
              <small>${l.name ? esc(l.name) + " · " : ""}${date(l.created_at)}${l.number ? " · DGN-" + esc(l.number) : ""}</small></div>
            <div class="cx-amount"><b class="${l.amount > 0 ? "cx-positive" : ""}">${l.amount > 0 ? "+" : ""}${esc(l.amount)} xal</b><small>Balans · ${esc(l.balance_after)}</small></div>
          </li>`).join("")}</ul>` : "<p>Bonus əməliyyatı yoxdur.</p>"}
        </article>
      </div>`;
    }
    function giftView(data) {
      const filters = {all:"Hamısı", sent:"Göndərilən", received:"Alınan", ...statuses};
      return `<form class="cd-surface cx-claim" data-cx-form="claim">
        <span class="cd-tile">${icon("gift")}</span>
        <label>Hədiyyə qəbul et<input name="token" required value="${esc(readInvite("gift"))}" placeholder="Hədiyyə linki və ya kodu" autocomplete="off"></label>
        <button class="cd-button cd-button--primary">Qəbul et ${icon("arrow-right")}</button>
      </form>
      <div class="cd-bar">${heading("history","Hədiyyə tarixçəsi")}
        <label>Göstər<select data-cx-filter>${Object.entries(filters).map(([k,v]) =>
          `<option value="${k}" ${filter === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      </div>
      <div class="cx-grid">${data.rows.length ? data.rows.map(g => {
        const sent = g.direction === "sent";
        return `<article class="cd-surface cx-gift">
          <div class="cx-gift-head">
            <strong>${icon(sent ? "arrow-up-right" : "arrow-down")}${sent ? "Göndərilən" : "Alınan"}</strong>
            <span class="cd-tag" data-state="${esc(g.status)}">${esc(statuses[g.status] || g.status)}</span>
          </div>
          <div class="cd-record-head">
            <span class="cd-tile">${icon("gift")}</span>
            <div><h3>${esc((g.items || []).map(i => i.name + " × " + i.quantity).join(", "))}</h3>
              <small>DGN-${esc(g.number)} · ${date(g.created_at)}</small></div>
          </div>
          ${sent ? "" : `<p>Göndərən · ${esc(g.senderName)}</p>`}
          ${g.message ? `<blockquote>${icon("quote")}${esc(g.message)}</blockquote>` : ""}
          ${g.token ? shareLink("Birdəfəlik hədiyyə linki","gift",g.token) : ""}
          ${!sent && g.status === "ready" ? button("Hədiyyəni qəbul et","claim-id",g.id) : ""}
          ${!sent && g.status === "claimed" ? button("Kodlara bax","codes",g.id) + `<div data-cx-codes="${esc(g.id)}"></div>` : ""}
        </article>`;
      }).join("") : `<div class="cd-empty">${icon("gift")}<h3>Bu kateqoriyada hədiyyə yoxdur.</h3></div>`}</div>`;
    }
    const draw = () => {
      if (!signal.aborted && model) {
        target.innerHTML =
          kind === "family" ? familyView(model) : giftView(model);
        if (page > 1 || model.hasMore)
          target.insertAdjacentHTML(
            "beforeend",
            '<nav class="cx-actions" aria-label="Tarixçə səhifələri">' +
              (page > 1 ? button("Əvvəlki", "prev") : "") +
              "<span>Səhifə " +
              page +
              "</span>" +
              (model.hasMore ? button("Növbəti", "next") : "") +
              "</nav>",
          );
      }
    };
    async function load(nextPage = page, nextFilter = filter) {
      model = await api.request(
        path + "?" + new URLSearchParams({ page: nextPage, filter: nextFilter }),
        { signal },
      );
      page = nextPage;
      filter = nextFilter;
      draw();
    }
    async function run(action) {
      if (busy || signal.aborted) return;
      busy = true;
      target.setAttribute("aria-busy", "true");
      target.querySelectorAll("button, select").forEach((b) => (b.disabled = true));
      try {
        await action();
      } catch (e) {
        if (signal.aborted) return;
        feedback(e.message || "Əməliyyat alınmadı.", true);
        const select = target.querySelector("[data-cx-filter]");
        if (select) select.value = filter;
        if (!model) target.innerHTML = button("Yenidən yoxla", "retry");
      } finally {
        busy = false;
        if (!signal.aborted) {
          target.removeAttribute("aria-busy");
          target
            .querySelectorAll("button, select")
            .forEach((b) => (b.disabled = false));
        }
      }
    }
    const mutate = async (suffix, method, body, message) => {
      await api.request(path + suffix, { method, body, signal });
      feedback(message);
      await load();
    };
    host.addEventListener(
      "submit",
      (event) => {
        const form = event.target.closest("[data-cx-form]");
        if (!form) return;
        event.preventDefault();
        const data = new FormData(form),
          type = form.dataset.cxForm;
        run(async () => {
          switch (type) {
            case "create":
              await mutate(
                "",
                "POST",
                { name: data.get("name") },
                "Ailə yaradıldı.",
              );
              break;
            case "join":
              await mutate(
                "/join",
                "POST",
                { token: tokenFrom(data.get("token")) },
                "Ailəyə qoşuldunuz.",
              );
              sessionStorage.removeItem(key);
              break;
            case "claim":
              await mutate(
                "/claim",
                "POST",
                { token: tokenFrom(data.get("token")) },
                "Hədiyyə qəbul edildi.",
              );
              sessionStorage.removeItem(key);
              draw();
              break;
          }
        });
      },
      { signal },
    );
    host.addEventListener(
      "change",
      (event) => {
        if (event.target.matches("[data-cx-filter]")) {
          const nextFilter = event.target.value;
          run(() => load(1, nextFilter));
        }
      },
      { signal },
    );
    host.addEventListener(
      "click",
      (event) => {
        const b = event.target.closest("[data-cx-action]");
        if (!b) return;
        const id = b.dataset.id,
          action = b.dataset.cxAction;
        run(async () => {
          if (action === "retry") { feedback(""); return load(); }
          if (action === "prev" || action === "next") {
            await load(page + (action === "prev" ? -1 : 1));
            return;
          }
          if (action === "copy") {
            await navigator.clipboard.writeText(id);
            feedback("Link kopyalandı.");
            return;
          }
          if (action === "invite") {
            invite = (
              await api.request(path + "/invites", {
                method: "POST",
                body: {},
                signal,
              })
            ).token;
            draw();
            feedback("Dəvət yaradıldı.");
            return;
          }
          if (action === "revoke") {
            invite = "";
            await mutate("/invites", "DELETE", undefined, "Dəvət ləğv edildi.");
            return;
          }
          if (
            ["remove", "owner", "close"].includes(action) &&
            !(await window.DigioneConfirm("Əməliyyatı təsdiqləyirsiniz?"))
          )
            return;
          if (action === "remove")
            await mutate(
              "/members/" + id,
              "DELETE",
              undefined,
              "Üzvlük yeniləndi.",
            );
          if (action === "owner") {
            invite = "";
            await mutate("/owner/" + id, "PATCH", {}, "Sahib dəyişdirildi.");
          }
          if (action === "close") {
            invite = "";
            await mutate("", "DELETE", undefined, "Ailə bağlandı.");
          }
          if (action === "claim-id")
            await mutate("/claim", "POST", { id }, "Hədiyyə qəbul edildi.");
          if (action === "codes") {
            const { codes } = await api.request(path + "/" + id + "/codes", {
              signal,
            });
            const box = [...target.querySelectorAll("[data-cx-codes]")].find(
              (e) => e.dataset.cxCodes === id,
            );
            if (box)
              box.innerHTML = codes
                .map((c) => '<code class="cx-code">' + esc(c.code) + "</code>")
                .join("");
          }
        });
      },
      { signal },
    );
    run(load);
    return {
      destroy() {
        abort.abort();
      },
    };
  }
  window.DigioneExtensions = Object.freeze({
    mountFamily: (host, id) => mount(host, "family", id),
    mountGifts: (host) => mount(host, "gift"),
  });
})();
