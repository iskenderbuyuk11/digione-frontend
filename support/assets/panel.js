(() => {
  "use strict";
  const ui = window.DigioneSupportUI,
    { escape: e, icon, request, labels } = ui,
    $ = (s) => document.querySelector(s);
  document
    .querySelectorAll("[data-icon]")
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  let operator,
    socket,
    selected = null,
    detail = null,
    loaded = [],
    rows = [],
    filter = "all",
    offset = 0,
    query = "",
    files = [],
    sending = false,
    nonce = null,
    noncePayload = "",
    searching = false,
    refreshTimer,
    searchTimer,
    typingTimer,
    soundEnabled = ui.sound.enabled,
    refreshing = false,
    refreshAgain = false;
  $("[data-sound]").innerHTML = icon(soundEnabled ? "volume-2" : "volume-x");
  const body = document.body;
  const drawer = matchMedia("(max-width: 1040px)");
  const single = matchMedia("(max-width: 740px)");
  const inspector = matchMedia("(max-width: 1210px)");
  const closePanels = () => {
    body.classList.remove("sa-info-open", "sa-nav-open");
    $("[data-menu]").setAttribute("aria-expanded", String(!drawer.matches && !body.classList.contains("sa-compact")));
  };
  $("[data-menu]").onclick = () => {
    body.classList.remove("sa-info-open");
    const expanded = drawer.matches
      ? body.classList.toggle("sa-nav-open")
      : !body.classList.toggle("sa-compact");
    $("[data-menu]").setAttribute("aria-expanded", String(expanded));
  };
  if (matchMedia("(min-width: 1041px) and (max-width: 1420px)").matches)
    body.classList.add("sa-compact");
  closePanels();
  drawer.addEventListener("change", closePanels);
  inspector.addEventListener("change", closePanels);
  $("[data-scrim]").onclick = closePanels;
  $("[data-overview]").onclick = () => {
    closePanels();
    $("[data-empty]").hidden = false;
    $("[data-thread]").hidden = true;
    body.classList.add("sa-has-thread");
  };
  $("[data-today]").textContent = new Intl.DateTimeFormat("az-AZ", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Baku",
  }).format(new Date());
  document.querySelectorAll("[data-view]").forEach((item) => {
    item.onclick = () => $(`[data-filter="${item.dataset.view}"]`).click();
  });
  const findMessages = (show) => {
    $("[data-message-search-form]").hidden = !show;
    $("[data-find]").setAttribute("aria-expanded", String(show));
    if (show) $("[data-message-search]").focus();
    else if (searching) $("[data-clear-search]").click();
  };
  $("[data-find]").onclick = () => findMessages($("[data-message-search-form]").hidden);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (body.matches(".sa-nav-open,.sa-info-open")) closePanels();
    else if (!$("[data-templates]").hidden) $("[data-templates]").hidden = true;
    else if (!$("[data-emoji]").hidden) $("[data-emoji]").hidden = true;
    else if (!$("[data-transfer]").hidden) $("[data-transfer]").hidden = true;
    else if (!$("[data-message-search-form]").hidden) findMessages(false);
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-templates],[data-templates-toggle]")) $("[data-templates]").hidden = true;
    if (!event.target.closest("[data-emoji],[data-emoji-toggle]")) $("[data-emoji]").hidden = true;
  });
  const templates = [
    "Salam! Digione dəstəyinə xoş gəldin. Sənə necə kömək edə bilərəm?",
    "Zəhmət olmasa, sifariş nömrəsini göndər. Şifrə və kart məlumatlarını paylaşma.",
    "Məlumatı yoxlamaq üçün bir qədər vaxt lazımdır. Zəhmət olmasa, gözlə.",
    "Bizimlə əlaqə saxladığın üçün təşəkkür edirik. Başqa sualın varsa, kömək edə bilərik.",
  ];
  const emoji = [
    "1f642",
    "1f44d",
    "1f64f",
    "1f389",
    "2764",
    "2705",
    "1f44b",
    "1f60a",
  ];
  function toast(message, error = false) {
    const n = document.createElement("div");
    n.className = "sa-toast" + (error ? " is-error" : "");
    n.textContent = message;
    $("[data-toasts]").append(n);
    setTimeout(() => n.remove(), 6500);
  }
  function safeError(error) {
    if (error.status === 401) {
      location.assign("/support-admin/login");
      return;
    }
    toast(error.message || "Bağlantı xətası.", true);
  }
  const money = (cents) =>
    new Intl.NumberFormat("az-AZ", {
      style: "currency",
      currency: "AZN",
    }).format(Number(cents) / 100);
  function canReply() {
    return (
      operator?.canWrite &&
      detail?.conversation.status === "active" &&
      detail.conversation.assigned_to === operator.id
    );
  }
  function updateControls() {
    if (!detail) return;
    const row = detail.conversation,
      manage =
        operator.canManage &&
        (row.assigned_to === operator.id || operator.isSuper);
    $("[data-action=accept]").hidden = row.status !== "waiting";
    $("[data-action=accept]").disabled = !operator.canManage;
    $("[data-action=ai]").disabled = !manage || row.status === "closed";
    $("[data-action=close]").disabled = !manage || row.status === "closed";
    $("[data-transfer-toggle]").disabled = !manage || row.status !== "active";
    $("[data-compose] textarea").disabled = !canReply();
    $("[data-send]").disabled = !canReply() || sending;
    $("[data-attach]").disabled = !canReply() || sending;
    $("[data-compose-hint]").textContent = canReply()
      ? "Cavabın müştəriyə göndəriləcək."
      : row.status === "closed"
        ? "Söhbət tamamlanıb. Tarixçəyə baxa bilərsən."
        : "Mesaj yazmaq üçün söhbəti qəbul et.";
    $("[data-ai-draft]").disabled = !operator.canWrite;
  }
  async function overview() {
    const d = await request("support/overview");
    const { active, waiting, ai, closed } = d.counts;
    const open = active + waiting + ai, all = open + closed;
    $("[data-open-count]").textContent = open;
    let offset = 0;
    document.querySelectorAll("[data-segment]").forEach((arc) => {
      const share = all ? 100 * d.counts[arc.dataset.segment] / all : 0;
      arc.setAttribute("stroke-dasharray", `${share} 100`);
      arc.setAttribute("stroke-dashoffset", -offset);
      offset += share;
    });
    const online = d.operators.filter((op) => op.status === "online");
    $("[data-online]").textContent = online.length + " onlayn";
    $("[data-team]").innerHTML = d.operators.filter((op) => op.status !== "offline")
      .map((op) => `<div>${ui.avatar(op.name, op.avatar)}<strong>${e(op.name)}</strong>
        <small class="is-${op.status}">${e(labels[op.status])}</small></div>`).join("") ||
      '<p class="sa-subtle">Hazırda aktiv operator yoxdur.</p>';
    for (const [key, value] of Object.entries({ ...d.counts, all })) {
      document
        .querySelectorAll(`[data-count="${key}"]`)
        .forEach((n) => (n.textContent = value));
      const n = $(`[data-stat="${key}"]`);
      if (n) n.textContent = value;
    }
    $("[data-stat=average]").textContent =
      d.averageResponseSeconds === null
        ? "—"
        : d.averageResponseSeconds < 60
          ? d.averageResponseSeconds + " san"
          : Math.round(d.averageResponseSeconds / 60) + " dəq";
    $("[data-ai-status]").innerHTML =
      icon("sparkles") +
      (d.aiAvailable
        ? "AI assistent aktivdir"
        : "AI assistent aktiv deyil");
    const target = $("[data-transfer-target]"),
      value = target.value;
    target.innerHTML =
      '<option value="">Onlayn operator seç</option>' +
      d.operators
        .filter((x) => x.status === "online" && x.id !== operator.id)
        .map((x) => `<option value="${x.id}">${e(x.name)}</option>`)
        .join("");
    target.value = value;
  }
  function renderList(total) {
    const unread = rows.reduce((sum, row) => sum + Number(row.unread || 0), 0);
    $("[data-unread]").hidden = !unread;
    $("[data-unread]").textContent = `${unread} oxunmamış`;
    $("[data-unread]").title = "Yüklənmiş söhbətlərdə oxunmamış mesajlar";
    $("[data-total]").textContent = total;
    $("[data-more]").hidden = rows.length >= total;
    $("[data-list-label]").textContent = {
      all: "Son söhbətlər",
      waiting: "Canlı dəstək növbəsi",
      active: "Davam edən söhbətlər",
      ai: "AI ilə söhbətlər",
      mine: "Sənə təyin olunanlar",
      closed: "Tamamlanmış müraciətlər",
    }[filter];
    $("[data-list]").innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<button class="sa-conversation ${r.id === selected ? "is-selected" : ""} ${r.unread ? "has-unread" : ""}" type="button" data-select="${r.id}"><span class="sa-conversation-avatar">${ui.avatar(r.customer_name, r.avatar)}<i class="${r.customer_seen_at && Date.now() - Date.parse(r.customer_seen_at) < 75000 ? "is-online" : ""}"></i></span><span class="sa-conversation-copy"><span><strong>${e(r.customer_name)}</strong><time>${ui.time(r.updated_at)}</time></span><p>${e(r.last_message || "Yeni söhbət")}</p><span class="sa-conversation-meta"><small class="sa-tag is-${r.status}">${labels[r.status]}</small>${r.operator_name ? `<small>${e(r.operator_name)}</small>` : ""}${r.unread ? `<b>${r.unread > 99 ? "99+" : r.unread}</b>` : ""}</span></span></button>`,
          )
          .join("")
      : `<div class="sc-empty">${icon("inbox")}<h3>Söhbət yoxdur</h3><p>Bu filtrə uyğun müraciət daxil olduqda burada görünəcək.</p></div>`;
  }
  async function list({ append = false } = {}) {
    const result = await request(
      "support/conversations?filter=" +
        filter +
        "&q=" +
        encodeURIComponent(query) +
        "&offset=" +
        (append ? offset : 0),
    );
    if (append) rows = [...rows, ...result.items];
    else {
      rows = result.items;
      offset = 0;
    }
    renderList(result.total);
  }
  function renderMessages(prepend = false) {
    const log = $("[data-messages]"),
      near = log.scrollHeight - log.scrollTop - log.clientHeight < 100,
      old = log.scrollHeight,
      top = log.scrollTop;
    log.innerHTML =
      (!searching && detail.hasMore
        ? '<button type="button" class="sc-load" data-older>Əvvəlki mesajlar</button>'
        : "") +
      loaded
        .map((m) =>
          ui.messageHtml(m, {
            operator: true,
            identity: detail.customer,
            readSeq: detail.conversation.customer_read_seq,
            deliveredSeq: detail.conversation.customer_delivered_seq,
          }),
        )
        .join("");
    if (!loaded.length)
      log.innerHTML = '<div class="sc-empty"><p>Mesaj tapılmadı.</p></div>';
    if (prepend) log.scrollTop = log.scrollHeight - old + top;
    else if (near || !log.dataset.rendered) log.scrollTop = log.scrollHeight;
    log.dataset.rendered = "true";
  }
  function renderDetails() {
    const c = detail.customer;
    $("[data-profile]").innerHTML =
      `<div class="sa-profile">${ui.avatar(c.name, c.avatar)}<h3>${e(c.name)}</h3><span>${c.guest ? "Qonaq istifadəçi" : "Qeydiyyatlı müştəri"}</span></div><dl class="sa-profile-fields"><div><dt>E-poçt</dt><dd>${e(c.email || (c.guest ? "Hesaba daxil olmayıb" : "Səlahiyyət tələb olunur"))}</dd></div><div><dt>Telefon</dt><dd>${e(c.phone || "—")}</dd></div><div><dt>Qeydiyyat</dt><dd>${c.created_at ? ui.date(c.created_at) : "—"}</dd></div></dl><div class="sa-balances"><div><span>Cari balans</span><strong>${c.walletCents !== undefined ? money(c.walletCents) : "—"}</strong></div><div><span>Bonus balansı</span><strong>${c.bonusPoints !== undefined ? c.bonusPoints + " xal" : "—"}</strong></div></div>${!c.guest && c.walletCents === undefined ? '<p class="sa-restricted">Balans üçün maliyyə oxuma səlahiyyəti tələb olunur.</p>' : ""}`;
    $("[data-orders]").innerHTML = c.orders
      ? `<small class="sa-subtle">Cəmi ${c.orderCount} sifariş</small>` +
        c.orders
          .map(
            (o) =>
              `<button type="button" class="sa-order" data-order-id="${o.id}"><span><strong>#${o.number}</strong><small>${ui.date(o.created_at)}</small></span><span><b>${money(o.total_cents)}</b><small>${e({ pending: "Gözləyir", payment_confirmed: "Ödəniş təsdiqlənib", preparing: "Hazırlanır", completed: "Tamamlanıb", cancelled: "Ləğv edilib", refunded: "Geri qaytarılıb" }[o.status] || o.status)}</small></span></button>`,
          )
          .join("")
      : '<p class="sa-subtle">' +
        (c.guest
          ? "Şəxsi məlumat üçün hesabına daxil olmalıdır."
          : "Sifariş oxuma səlahiyyəti tələb olunur.") +
        "</p>";
    const rows = (entries) =>
      `<dl class="sa-profile-fields">${entries.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v ?? "—")}</dd></div>`).join("")}</dl>`;
    const accordion = (title, body) =>
      `<details><summary>${e(title)}</summary><div>${body}</div></details>`;
    const expanded = new Set([...document.querySelectorAll("[data-customer-extra] details[open] summary")].map(n => n.textContent));
    $("[data-customer-extra]").innerHTML = c.guest
      ? ""
      : accordion(
          "Hesab məlumatları",
          rows([
            ["İstifadəçi ID", c.id],
            [
              "Status",
              c.active === undefined ? "—" : c.active ? "Aktiv" : "Deaktiv",
            ],
            [
              "Son aktivlik",
              c.last_seen_at
                ? ui.date(c.last_seen_at) + " " + ui.time(c.last_seen_at)
                : "—",
            ],
          ]),
        ) +
        (c.totalSpentCents === undefined
          ? ""
          : accordion(
              "Alış-veriş xülasəsi",
              rows([
                ["Ümumi alış", money(c.totalSpentCents)],
                ["Sifarişlər", c.orderCount],
                ["Tamamlanan", c.completedOrders],
                ["Gözləyən", c.pendingOrders],
              ]),
            )) +
        (c.payments
          ? accordion(
              "Ödəniş tarixçəsi",
              c.payments.length
                ? c.payments
                    .map(
                      (p) =>
                        `<div class="sa-order"><span>#${p.number}<small>${ui.date(p.verified_at)} · ${e(p.provider)}</small></span><span>${money(p.amount_cents)}<small>${p.status === "paid" ? "Ödənilib" : "Geri qaytarılıb"}</small></span></div>`,
                    )
                    .join("")
                : "Ödəniş yoxdur.",
            )
          : "") +
        (c.coupons
          ? accordion(
              "Qazanılmış kuponlar",
              c.coupons.length
                ? c.coupons
                    .map(
                      (p) =>
                        `<div class="sa-order"><strong>${e(p.coupon_code)}</strong><small>${p.coupon_expires_at ? ui.date(p.coupon_expires_at) : ""}</small></div>`,
                    )
                    .join("")
                : "Kupon yoxdur.",
            )
          : "") +
        (c.walletHistory
          ? accordion(
              "Pulqabı əməliyyatları",
              c.walletHistory.length
                ? c.walletHistory
                    .map(
                      (p) =>
                        `<div class="sa-order"><span>${e(p.reason)}<small>${ui.date(p.created_at)}</small></span><strong>${money(p.amount_cents)}</strong></div>`,
                    )
                    .join("")
                : "Əməliyyat yoxdur.",
            )
          : "") +
        (c.spins
          ? accordion(
              "Şans çarxı tarixçəsi",
              c.spins.length
                ? c.spins
                    .map(
                      (p) =>
                        `<div class="sa-order"><strong>${e(p.prize?.name)}</strong><small>${ui.date(p.created_at)}</small></div>`,
                    )
                    .join("")
                : "Fırlatma yoxdur.",
            )
          : "");
    document.querySelectorAll("[data-customer-extra] details").forEach((item) => {
      item.open = expanded.has(item.querySelector("summary").textContent);
    });
    $("[data-previous]").innerHTML = detail.previous.length
      ? detail.previous
          .map(
            (c) =>
              `<button type="button" class="sa-previous" data-select="${c.id}"><span>${ui.date(c.created_at)}</span><small class="sa-tag is-${c.status}">${labels[c.status]}</small></button>`,
          )
          .join("")
      : '<p class="sa-subtle">Əvvəlki müraciət yoxdur.</p>';
    $("[data-notes]").innerHTML = detail.notes
      .map(
        (n) =>
          `<article class="sa-note"><p>${e(n.body)}</p><small>${e(n.author)} · ${ui.date(n.created_at)} ${ui.time(n.created_at)}</small></article>`,
      )
      .join("");
    $("[data-history]").innerHTML = detail.changes
      .map(
        (h) =>
          `<div class="sa-history-item"><i></i><span>${e({ created: "Söhbət açıldı", queued: "Operator növbəsinə əlavə edildi", accept: "Operator qəbul etdi", transfer: "Başqa operatora ötürüldü", ai: "AI dəstəyinə qaytarıldı", close: "Söhbət tamamlandı", note_added: "Daxili qeyd əlavə edildi" }[h.action] || h.action)}<small>${e(h.operator_name || "Sistem")} · ${ui.date(h.created_at)} ${ui.time(h.created_at)}</small></span></div>`,
      )
      .join("");
  }
  async function read() {
    if (
      !selected ||
      !loaded.length ||
      searching || !detail ||
      detail.conversation.assigned_to !== operator.id
    )
      return;
    const last = loaded.findLast((m) => m.sender === "customer");
    await ui.acknowledge(detail.conversation, last?.seq, $("[data-messages]"), true);
  }
  ui.onReceiptView($("[data-messages]"), read);
  async function select(id) {
    if (sending) return;
    closePanels();
    $("[data-transfer]").hidden = true;
    $("[data-customer-extra]").replaceChildren();
    $("[data-customer-name]").textContent = "Yüklənir…";
    $("[data-customer-avatar]").replaceChildren();
    $("[data-thread-status]").textContent = "";
    $("[data-details-content]").hidden = true;
    $("[data-details-empty]").hidden = false;
    $("[data-thread]").classList.add("is-loading");
    selected = id;
    detail = null;
    loaded = [];
    files = [];
    nonce = null;
    searching = false;
    findMessages(false);
    $("[data-message-search]").value = "";
    $("[data-clear-search]").hidden = true;
    $("[data-compose] textarea").value = "";
    $("[data-note-form] textarea").value = "";
    $("[data-draft]").hidden = true;
    $("[data-empty]").hidden = true;
    $("[data-thread]").hidden = false;
    $("[data-messages]").innerHTML =
      '<div class="sc-skeleton"></div><div class="sc-skeleton"></div>';
    $("[data-messages]").dataset.rendered = "";
    document.body.classList.add("sa-has-thread");
    renderPending();
    if (socket?.connected) socket.emit("subscribe", id);
    await refreshSelected();
    renderList(Number($("[data-total]").textContent));
  }
  async function refreshSelected() {
    if (!selected || searching) return;
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    const id = selected;
    try {
      const d = await request("support/conversations/" + id);
      if (id !== selected) return;
      detail = d;
      const map = new Map(loaded.map((m) => [m.seq, m]));
      for (const m of d.messages) map.set(m.seq, m);
      loaded = [...map.values()].sort((a, b) => Number(a.seq) - Number(b.seq));
      $("[data-customer-name]").textContent = d.customer.name;
      $("[data-customer-avatar]").innerHTML = ui.avatar(
        d.customer.name,
        d.customer.avatar,
      );
      $("[data-thread-status]").textContent =
        labels[d.conversation.status] +
        (d.operator ? " · " + d.operator.name : "");
      renderMessages();
      renderDetails();
      $("[data-details-empty]").hidden = true;
      $("[data-details-content]").hidden = false;
      $("[data-thread]").classList.remove("is-loading");
      updateControls();
      await read();
    } catch (error) {
      safeError(error);
    } finally {
      refreshing = false;
      if (refreshAgain) {
        refreshAgain = false;
        refreshSelected();
      }
    }
  }
  function schedule(event) {
    if (event?.type === "message" && event.sender === "customer")
      ui.sound.play("customer", "customer:" + event.seq);
    if (event?.type === "queued") {
      toast("Yeni müştəri operator gözləyir.");
      $("[data-list]").classList.add("sa-flash");
      setTimeout(() => $("[data-list]").classList.remove("sa-flash"), 1200);
      ui.sound.play("queue", "queue:" + event.id + ":" + event.seq);
    }
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(
      () =>
        Promise.all([overview(), list(), refreshSelected()]).catch(safeError),
      220,
    );
  }
  async function presence() {
    try {
      await request("support/presence", {
        method: "PATCH",
        body: { status: $("[data-presence]").value },
      });
    } catch (error) {
      safeError(error);
    }
  }
  function renderPending() {
    $("[data-pending-files]").innerHTML = files
      .map(
        (f) =>
          `<span>${e(f.name)}<button type="button" data-remove-file="${f.id}" aria-label="Faylı çıxar">${icon("x")}</button></span>`,
      )
      .join("");
  }
  async function send() {
    if (!canReply() || sending) return;
    const input = $("[data-compose] textarea"),
      text = input.value.trim();
    if (!text && !files.length) return;
    sending = true;
    const payload = JSON.stringify([selected, text, files.map((f) => f.id)]);
    if (!nonce || payload !== noncePayload) nonce = crypto.randomUUID();
    noncePayload = payload;
    updateControls();
    try {
      await request("support/conversations/" + selected + "/messages", {
        method: "POST",
        body: { text, fileIds: files.map((f) => f.id), nonce },
      });
      input.value = "";
      files = [];
      nonce = null;
      renderPending();
      searching = false;
      await refreshSelected();
      $("[data-messages]").scrollTop = $("[data-messages]").scrollHeight;
    } catch (error) {
      safeError(error);
    } finally {
      sending = false;
      updateControls();
    }
  }
  async function action(action, target) {
    if (!selected) return;
    try {
      await request("support/conversations/" + selected + "/action", {
        method: "POST",
        body: { action, target },
      });
      $("[data-transfer]").hidden = true;
      await Promise.all([refreshSelected(), list(), overview()]);
    } catch (error) {
      safeError(error);
    }
  }
  const orderDialog = document.querySelector("[data-order-dialog]");
  document.querySelector("[data-order-close]").onclick = () =>
    orderDialog.close();
  $("[data-orders]").addEventListener("click", async (event) => {
    const b = event.target.closest("[data-order-id]");
    if (!b || !selected) return;
    try {
      const d = await request(
        "support/conversations/" + selected + "/orders/" + b.dataset.orderId,
      );
      document.querySelector("[data-order-body]").innerHTML =
        `<h3>#${d.order.number}</h3><p>${ui.date(d.order.created_at)} · ${e({ pending: "Gözləyir", payment_confirmed: "Ödəniş təsdiqlənib", preparing: "Hazırlanır", completed: "Tamamlanıb", cancelled: "Ləğv edilib", refunded: "Geri qaytarılıb" }[d.order.status] || d.order.status)} · ${money(d.order.total_cents)}</p>${d.items.map((i) => `<div class="sa-order"><strong>${e(i.name)}</strong><span>${i.quantity} × ${money(i.unit_cents)}</span></div>`).join("")}`;
      orderDialog.showModal();
    } catch (error) {
      safeError(error);
    }
  });
  $("[data-compose]").onsubmit = (event) => {
    event.preventDefault();
    send();
  };
  $("[data-compose] textarea").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      send();
    }
  });
  $("[data-compose] textarea").addEventListener("input", () => {
    if (canReply() && socket?.connected) socket.emit("typing", selected);
  });
  document.addEventListener("click", (event) => {
    const row = event.target.closest("[data-select]");
    if (row) select(row.dataset.select);
    const a = event.target.closest("[data-action]");
    if (a) action(a.dataset.action);
    const f = event.target.closest("[data-filter]");
    if (f) {
      filter = f.dataset.filter;
      document
        .querySelectorAll("[data-filter]")
        .forEach((b) => {
          b.classList.toggle("is-active", b === f);
          b.setAttribute("aria-pressed", String(b === f));
        });
      closePanels();
      if (single.matches) body.classList.remove("sa-has-thread");
      $("[data-list]").scrollTop = 0;
      list().catch(safeError);
    }
  });
  $("[data-show-waiting]").onclick = () => $("[data-filter=waiting]").click();
  $("[data-refresh]").onclick = () => schedule();
  $("[data-more]").onclick = () => {
    offset = rows.length;
    list({ append: true }).catch(safeError);
  };
  $("[data-customer-search]").oninput = (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      query = event.target.value;
      list().catch(safeError);
    }, 250);
  };
  $("[data-transfer-toggle]").onclick = () =>
    ($("[data-transfer]").hidden = !$("[data-transfer]").hidden);
  $("[data-transfer-confirm]").onclick = () =>
    action("transfer", $("[data-transfer-target]").value);
  $("[data-note-form]").onsubmit = async (event) => {
    event.preventDefault();
    if (!selected || !operator.canWrite) return;
    const field = event.target.elements.note,
      button = event.target.querySelector("button");
    if (!field.value.trim()) return;
    button.disabled = true;
    try {
      await request("support/conversations/" + selected + "/notes", {
        method: "POST",
        body: { text: field.value },
      });
      field.value = "";
      await refreshSelected();
    } catch (error) {
      safeError(error);
    } finally {
      button.disabled = false;
    }
  };
  $("[data-message-search-form]").onsubmit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    const q = $("[data-message-search]").value.trim();
    if (!q) {
      searching = false;
      refreshSelected();
      return;
    }
    try {
      const d = await request(
        "support/conversations/" +
          selected +
          "/search?q=" +
          encodeURIComponent(q),
      );
      searching = true;
      loaded = d.messages;
      $("[data-clear-search]").hidden = false;
      renderMessages();
    } catch (error) {
      safeError(error);
    }
  };
  $("[data-clear-search]").onclick = () => {
    searching = false;
    loaded = [];
    $("[data-clear-search]").hidden = true;
    $("[data-message-search]").value = "";
    refreshSelected();
  };
  $("[data-messages]").onclick = async (event) => {
    if (!event.target.closest("[data-older]") || !loaded.length) return;
    try {
      const d = await request(
        "support/conversations/" + selected + "?before=" + loaded[0].seq,
      );
      detail.hasMore = d.hasMore;
      loaded = [...d.messages, ...loaded];
      renderMessages(true);
    } catch (error) {
      safeError(error);
    }
  };
  $("[data-ai-draft]").onclick = async () => {
    if (!selected) return;
    const id = selected,
      b = $("[data-ai-draft]");
    b.disabled = true;
    try {
      const d = await request("support/conversations/" + id + "/draft", {
        method: "POST",
        body: {},
      });
      if (id !== selected) return;
      $("[data-draft-text]").textContent = d.draft;
      $("[data-draft]").hidden = false;
    } catch (error) {
      safeError(error);
    } finally {
      b.disabled = false;
    }
  };
  $("[data-dismiss-draft]").onclick = () => ($("[data-draft]").hidden = true);
  $("[data-use-draft]").onclick = () => {
    const input = $("[data-compose] textarea");
    input.value = $("[data-draft-text]").textContent;
    $("[data-draft]").hidden = true;
    input.focus();
  };
  $("[data-templates]").innerHTML = templates
    .map(
      (t, i) => `<button type="button" data-template="${i}">${e(t)}</button>`,
    )
    .join("");
  $("[data-templates-toggle]").onclick = () =>
    ($("[data-templates]").hidden = !$("[data-templates]").hidden);
  $("[data-templates]").onclick = (event) => {
    const b = event.target.closest("[data-template]");
    if (b) {
      $("[data-compose] textarea").value =
        templates[Number(b.dataset.template)];
      $("[data-templates]").hidden = true;
    }
  };
  $("[data-emoji]").innerHTML = emoji
    .map(
      (code) =>
        `<button type="button" data-emoji-code="${code}" aria-label="Emoji ${code}">${String.fromCodePoint(parseInt(code, 16))}</button>`,
    )
    .join("");
  $("[data-emoji-toggle]").onclick = () =>
    ($("[data-emoji]").hidden = !$("[data-emoji]").hidden);
  $("[data-emoji]").onclick = (event) => {
    const b = event.target.closest("[data-emoji-code]");
    if (b) {
      $("[data-compose] textarea").value += String.fromCodePoint(
        parseInt(b.dataset.emojiCode, 16),
      );
      $("[data-emoji]").hidden = true;
    }
  };
  $("[data-attach]").onclick = () => $("[data-file]").click();
  $("[data-file]").onchange = async (event) => {
    const f = event.target.files[0];
    event.target.value = "";
    if (!f || !canReply()) return;
    if (f.size > 5242880 || files.length >= 3) {
      toast("Maksimum 5 MB və mesajda 3 fayl.", true);
      return;
    }
    const body = new FormData();
    body.append("file", f);
    sending = true;
    updateControls();
    try {
      const d = await request("support/conversations/" + selected + "/files", {
        method: "POST",
        body,
      });
      files.push(d.file);
      renderPending();
    } catch (error) {
      safeError(error);
    } finally {
      sending = false;
      updateControls();
    }
  };
  $("[data-pending-files]").onclick = (event) => {
    const b = event.target.closest("[data-remove-file]");
    if (b) {
      files = files.filter((f) => f.id !== b.dataset.removeFile);
      renderPending();
    }
  };
  $("[data-presence]").onchange = presence;
  $("[data-theme-toggle]").onclick = () => {
    const next = document.body.dataset.theme === "dark" ? "light" : "dark";
    document.body.dataset.theme = next;
    try {
      localStorage.setItem("digione-support-theme", next);
    } catch {}
  };
  try {
    document.body.dataset.theme =
      localStorage.getItem("digione-support-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch {}
  const themeIcon = () => {
    $("[data-theme-toggle]").innerHTML = icon(body.dataset.theme === "dark" ? "sun" : "moon");
  };
  themeIcon();
  $("[data-theme-toggle]").addEventListener("click", themeIcon);
  $("[data-sound]").onclick = async () => {
    soundEnabled = ui.sound.toggle();
    $("[data-sound]").innerHTML = icon(soundEnabled ? "volume-2" : "volume-x");
    $("[data-sound]").setAttribute(
      "aria-label",
      soundEnabled ? "Bildiriş səsini söndür" : "Bildiriş səsini aktiv et",
    );
    if (soundEnabled) {
      try {
        ui.sound.play("queue", "preview:" + Date.now());
      } catch {}
      toast("Yeni operator müraciətlərində səs aktivdir.");
    }
  };
  $("[data-logout]").onclick = async () => {
    try {
      await request("support/logout", { method: "POST", body: {} });
      socket?.disconnect();
      location.assign("/support-admin/login");
    } catch (error) {
      safeError(error);
    }
  };
  $("[data-back]").onclick = $("[data-board-back]").onclick = () =>
    document.body.classList.remove("sa-has-thread");
  $("[data-info]").onclick = () =>
    body.classList.toggle(inspector.matches ? "sa-info-open" : "sa-hide-details");
  $("[data-close-info]").onclick = () => {
    closePanels();
    if (!inspector.matches) body.classList.add("sa-hide-details");
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) schedule();
  });
  async function boot() {
    try {
      const session = await request("support/session");
      if (!session.operator) {
        location.replace("/support-admin/login");
        return;
      }
      operator = session.operator;
      $("[data-operator-name]").textContent = operator.name;
      $("[data-presence]").value = operator.status || "offline";
      $("[data-self]").innerHTML = ui.avatar(operator.name, operator.avatar);
      $("[data-self]").title = operator.name;
      $("[data-shell]").hidden = false;
      $("[data-boot]").hidden = true;
      await presence();
      await Promise.all([overview(), list()]);
      socket = ui.connect("support", {
        connect: () => {
          $("[data-connection]").textContent = "Canlı bağlantı";
          $("[data-connection]").classList.add("is-online");
          if (selected) socket.emit("subscribe", selected);
          schedule();
        },
        disconnect: () => {
          $("[data-connection]").textContent = "Yenidən qoşulur…";
          $("[data-connection]").classList.remove("is-online");
        },
        error: () => {
          $("[data-connection]").textContent = "Bağlantı gözlənilir";
        },
        queue: schedule,
        changed: () => refreshSelected(),
        typing: (d) => {
          if (d.id === selected && d.kind !== "operator") {
            $("[data-typing]").hidden = false;
            clearTimeout(typingTimer);
            typingTimer = setTimeout(
              () => ($("[data-typing]").hidden = true),
              3500,
            );
          }
        },
      });
      setInterval(presence, 25000);
      setInterval(() => {
        if (!document.hidden)
          Promise.all([
            overview(),
            list(),
            !socket?.connected ? refreshSelected() : Promise.resolve(),
          ]).catch(safeError);
      }, 15000);
    } catch (error) {
      $("[data-boot] p").textContent =
        "Dəstək paneli yüklənmədi. Səhifəni yeniləyin.";
      safeError(error);
    }
  }
  boot();
})();
