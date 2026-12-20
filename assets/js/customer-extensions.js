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
  const button = (label, action, id = "") =>
    '<button type="button" class="dg-secondary cx-button" data-cx-action="' +
    esc(action) +
    '" data-id="' +
    esc(id) +
    '">' +
    esc(label) +
    "</button>";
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
    host.innerHTML =
      '<section class="cx-panel"><header><h2>' +
      (kind === "family" ? "Ailəm" : "Hədiyyələrim") +
      "</h2><p>" +
      (kind === "family"
        ? "Birlikdə alış et, ortaq bonus qazan."
        : "Göndərdiyin və qəbul etdiyin rəqəmsal hədiyyələr.") +
      '</p></header><p class="cx-feedback" role="status"></p><div data-cx-content>Yüklənir…</div></section>';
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
      if (!f)
        return (
          '<div class="cx-grid">' +
          (enabled
            ? '<form class="cx-card" data-cx-form="create"><h3>Ailə yarat</h3><label>Ailə adı<input name="name" required minlength="3" maxlength="60" placeholder="Ailənizin adı"></label><button class="dg-primary">Ailə yarat</button></form><form class="cx-card" data-cx-form="join"><h3>Ailəyə qoşul</h3><label>Dəvət kodu və ya linki<input name="token" required value="' +
              esc(readInvite("family")) +
              '" autocomplete="off"></label><button class="dg-primary">Qoşul</button></form>'
            : "<p>Ailə xidməti hazırda deaktivdir.</p>") +
          "</div>"
        );
      return (
        '<div class="cx-grid"><article class="cx-card cx-balance"><span>Ortaq bonus balansı</span><strong>' +
        esc(f.balance_points) +
        " xal</strong><small>" +
        esc(bonus.enabled ? bonus.earnPercent : 0) +
        "% alış bonusu · " +
        (bonus.spendRole === "all"
          ? "Bütün üzvlər istifadə edə bilər"
          : "Yalnız ailə sahibi istifadə edə bilər") +
        "</small>" +
        (f.debt_points
          ? "<small>Geri ödəniş düzəlişi: " +
            esc(f.debt_points) +
            " xal</small>"
          : "") +
        '</article><article class="cx-card"><h3>' +
        esc(f.name) +
        "</h3><small>" +
        esc(f.id) +
        "</small><p>" +
        esc(data.members.length) +
        " üzv · " +
        (f.active && enabled ? "Aktiv" : "Deaktiv") +
        "</p>" +
        (data.isOwner && enabled && f.active
          ? button("Dəvət yarat", "invite") + button("Dəvəti ləğv et", "revoke")
          : "") +
        (invite
          ? '<label>48 saat · birdəfəlik dəvət<input readonly value="' +
            esc(link("family", invite)) +
            '"></label>' +
            button("Linki kopyala", "copy", link("family", invite))
          : "") +
        '</article></div><article class="cx-card"><h3>Ailə üzvləri</h3><ul class="cx-list">' +
        data.members
          .map(
            (m) =>
              "<li><div><strong>" +
              esc(m.name) +
              "</strong><small>" +
              date(m.joined_at) +
              (m.id === f.owner_id ? " · Sahib" : "") +
              '</small></div><div class="cx-actions">' +
              (m.id !== f.owner_id && (data.isOwner || m.id === customerId)
                ? button(
                    m.id === customerId ? "Ailədən çıx" : "Sil",
                    "remove",
                    m.id,
                  )
                : "") +
              (data.isOwner && m.id !== f.owner_id && f.active
                ? button("Sahibliyi ötür", "owner", m.id)
                : "") +
              "</div></li>",
          )
          .join("") +
        "</ul>" +
        (data.isOwner &&
        data.members.length === 1 &&
        !f.balance_points &&
        !f.debt_points
          ? button("Ailəni bağla", "close")
          : "") +
        '</article><article class="cx-card"><h3>Bonus tarixçəsi</h3>' +
        (data.ledger.length
          ? '<ul class="cx-list">' +
            data.ledger
              .map(
                (l) =>
                  "<li><div><strong>" +
                  esc(kinds[l.kind] || l.kind) +
                  "</strong><small>" +
                  esc(l.name || "") +
                  " · " +
                  date(l.created_at) +
                  (l.number ? " · DGN-" + esc(l.number) : "") +
                  '</small></div><div><b class="' +
                  (l.amount > 0 ? "cx-positive" : "") +
                  '">' +
                  (l.amount > 0 ? "+" : "") +
                  esc(l.amount) +
                  " xal</b><small>Balans: " +
                  esc(l.balance_after) +
                  "</small></div></li>",
              )
              .join("") +
            "</ul>"
          : "<p>Bonus əməliyyatı yoxdur.</p>") +
        "</article>"
      );
    }
    function giftView(data) {
      const rows = data.rows.filter(
        (g) =>
          filter === "all" || filter === g.direction || filter === g.status,
      );
      return (
        '<form class="cx-card cx-gift-claim" data-cx-form="claim"><h3>Hədiyyə qəbul et</h3><label>Hədiyyə linki və ya kodu<input name="token" required value="' +
        esc(readInvite("gift")) +
        '" autocomplete="off"></label><button class="dg-primary">Qəbul et</button></form><label class="cx-filter">Göstər <select data-cx-filter>' +
        Object.entries({
          all: "Hamısı",
          sent: "Göndərilən",
          received: "Alınan",
          ...statuses,
        })
          .map(
            ([k, v]) =>
              '<option value="' +
              esc(k) +
              '" ' +
              (filter === k ? "selected" : "") +
              ">" +
              esc(v) +
              "</option>",
          )
          .join("") +
        '</select></label><div class="cx-grid">' +
        (rows.length
          ? rows
              .map(
                (g) =>
                  '<article class="cx-card"><div class="cx-gift-head"><strong>DGN-' +
                  esc(g.number) +
                  '</strong><span class="cx-tag">' +
                  esc(statuses[g.status] || g.status) +
                  "</span></div><h3>" +
                  esc(
                    (g.items || [])
                      .map((i) => i.name + " × " + i.quantity)
                      .join(", "),
                  ) +
                  "</h3><small>" +
                  esc(
                    g.direction === "sent"
                      ? "Göndərilən"
                      : "Göndərən: " + g.senderName,
                  ) +
                  " · " +
                  date(g.created_at) +
                  "</small>" +
                  (g.message
                    ? '<p class="cx-message">' + esc(g.message) + "</p>"
                    : "") +
                  (g.token
                    ? '<label>Birdəfəlik hədiyyə linki<input readonly value="' +
                      esc(link("gift", g.token)) +
                      '"></label>' +
                      button("Linki kopyala", "copy", link("gift", g.token))
                    : "") +
                  (g.direction === "received" && g.status === "ready"
                    ? button("Hədiyyəni qəbul et", "claim-id", g.id)
                    : "") +
                  (g.direction === "received" && g.status === "claimed"
                    ? button("Kodlara bax", "codes", g.id) +
                      '<div data-cx-codes="' +
                      esc(g.id) +
                      '"></div>'
                    : "") +
                  "</article>",
              )
              .join("")
          : "<p>Bu kateqoriyada hədiyyə yoxdur.</p>") +
        "</div>"
      );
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
    async function load() {
      model = await api.request(
        path + "?" + new URLSearchParams({ page, filter }),
        { signal },
      );
      draw();
    }
    async function run(action) {
      if (busy || signal.aborted) return;
      busy = true;
      target.setAttribute("aria-busy", "true");
      target.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await action();
      } catch (e) {
        if (!signal.aborted) feedback(e.message || "Əməliyyat alınmadı.", true);
      } finally {
        busy = false;
        if (!signal.aborted) {
          target.removeAttribute("aria-busy");
          target
            .querySelectorAll("button")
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
          filter = event.target.value;
          page = 1;
          run(load);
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
          if (action === "prev" || action === "next") {
            page += action === "prev" ? -1 : 1;
            await load();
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
            !confirm("Əməliyyatı təsdiqləyirsiniz?")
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
          if (action === "close")
            await mutate("", "DELETE", undefined, "Ailə bağlandı.");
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
