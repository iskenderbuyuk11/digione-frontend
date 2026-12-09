(() => {
  "use strict";
  const ui = window.DigioneSupportUI;
  if (!ui || document.querySelector(".lc-launcher")) return;
  const { escape: e, icon, request, messageHtml, labels } = ui;
  let identity,
    session,
    thread,
    data,
    socket,
    opened = false,
    busy = false,
    files = [],
    nonce = null,
    noncePayload = "",
    refreshing = false,
    refreshAgain = false,
    typingTimer,
    noticeTimer,
    loaded = [],
    poll;
  const root = document.createElement("div");
  root.className = "lc-root";
  root.innerHTML = `<button type="button" class="lc-launcher" aria-label="Canlı dəstəyi aç" aria-expanded="false" aria-controls="digione-live-chat">${icon("messages-square")}<span class="lc-unread" hidden>0</span><span class="lc-tooltip">Sizə necə kömək edə bilərik?</span></button><section id="digione-live-chat" class="lc-panel" aria-label="Digione Dəstək" hidden><header class="lc-header" data-logo-theme="dark"><img class="dg-logo " data-digione-logo="mark" src="/assets/brands/digione-mark-light.png?v=20261206" width="328" height="266" alt="Digione"><div><h2>Digione Dəstək</h2><p data-lc-status>Qoşulur…</p></div><button type="button" data-lc-sound aria-label="Dəstək bildiriş səsini dəyiş">${icon(ui.sound.enabled ? "volume-2" : "volume-x")}</button><button type="button" data-lc-min aria-label="Çatı kiçilt">${icon("minus")}</button><button type="button" data-lc-close aria-label="Çatı bağla">${icon("x")}</button></header><div class="lc-connection" data-lc-connection hidden>Bağlantı kəsilib. Yenidən qoşulur…</div><div class="lc-legal-disclosure">Canlı dəstək xidməti süni intellekt və real operatorlar vasitəsilə təqdim olunur. Müraciətləriniz xidmətin göstərilməsi və təhlükəsizlik məqsədilə məxfilik siyasətimizə uyğun saxlanıla bilər. <button type="button" data-legal-read="support-terms">Dəstək qaydaları</button> · <button type="button" data-legal-read="privacy">Məxfilik siyasəti</button></div><div class="lc-toolbar"><button type="button" data-lc-history>${icon("history")} Söhbətlərim</button><button type="button" data-lc-new>${icon("plus")} Yeni söhbət</button></div><div class="lc-threads" data-lc-threads hidden></div><div class="lc-messages sc-messages" role="log" aria-label="Söhbət mesajları" data-lc-messages><div class="sc-skeleton"></div><div class="sc-skeleton"></div></div><div class="lc-quick" data-lc-quick></div><div class="lc-typing" data-lc-typing hidden><span></span><span></span><span></span><small>Yazır…</small></div><div class="lc-notice" role="status" aria-live="polite" data-lc-notice hidden></div><form class="lc-compose" data-lc-form><div class="lc-pending" data-lc-files></div><div class="lc-input-row"><button type="button" data-lc-attach aria-label="Şəkil və ya fayl əlavə et">${icon("paperclip")}</button><textarea name="text" rows="1" maxlength="6000" placeholder="Mesajını yaz…" aria-label="Dəstəyə mesaj"></textarea><button type="submit" class="lc-send" aria-label="Mesajı göndər">${icon("arrow-up")}</button></div><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" hidden data-lc-file><small class="lc-powered">Digione · AI və canlı operator dəstəyi</small></form></section>`;
  document.body.append(root);
  const $ = (s) => root.querySelector(s),
    launcher = $(".lc-launcher"),
    panel = $(".lc-panel"),
    log = $("[data-lc-messages]"),
    input = $("textarea");
  $("[data-lc-sound]").onclick = () => {
    const enabled = ui.sound.toggle();
    $("[data-lc-sound]").innerHTML = icon(enabled ? "volume-2" : "volume-x");
    $("[data-lc-sound]").setAttribute("aria-pressed", String(enabled));
  };
  const quick = [
    "Sifarişim haradadır?",
    "Balansı necə artırım?",
    "Məhsullar haqqında məlumat",
    "Ödəniş problemi",
    "Operatora bağlan",
  ];
  function notice(text, error = false) {
    const node = $("[data-lc-notice]");
    node.textContent = text;
    node.hidden = !text;
    node.classList.toggle("is-error", error);
    clearTimeout(noticeTimer);
    if (text) noticeTimer = setTimeout(() => (node.hidden = true), 9000);
  }
  function status() {
    if (!data) return;
    const state = data.conversation.status;
    if (state === "ai") {
      $("[data-lc-typing]").hidden = !data.aiPending || !session.ai.available;
      $("[data-lc-typing] small").textContent = "AI cavabı hazırlanır…";
    } else if (state !== "active") $("[data-lc-typing]").hidden = true;
    $("[data-lc-status]").textContent =
      state === "active"
        ? (data.operator?.name || "Operator") + " · Canlı dəstək"
        : state === "ai"
          ? session.ai.available
            ? "AI assistent · Onlayn"
            : "AI konfiqurasiya edilməyib"
          : labels[state];
    const closed = state === "closed";
    input.disabled = closed;
    input.readOnly = busy;
    $(".lc-send").disabled = closed || busy;
    $("[data-lc-attach]").disabled = closed || busy;
    $("[data-lc-quick]").innerHTML =
      state === "ai" &&
      loaded.filter((m) => m.sender === "customer").length === 0
        ? quick
            .map(
              (x, i) =>
                `<button type="button" data-lc-quick-send="${i}">${i === 4 ? icon("headset") : ""}${x}</button>`,
            )
            .join("")
        : state === "ai"
          ? `<button type="button" data-lc-quick-send="4">${icon("headset")}Operatora bağlan</button>`
          : "";
  }
  function renderMessages({ prepend = false } = {}) {
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 90,
      oldHeight = log.scrollHeight,
      oldTop = log.scrollTop;
    log.innerHTML =
      (data.hasMore
        ? '<button type="button" class="sc-load" data-lc-older>Əvvəlki mesajlar</button>'
        : "") +
      loaded
        .map((m) =>
          messageHtml(m, {
            identity,
            readSeq: data.conversation.operator_read_seq,
          }),
        )
        .join("");
    if (prepend) log.scrollTop = log.scrollHeight - oldHeight + oldTop;
    else if (nearBottom || !log.dataset.rendered)
      log.scrollTop = log.scrollHeight;
    log.dataset.rendered = "true";
    status();
  }
  function subscribe() {
    if (thread && socket?.connected) socket.emit("subscribe", thread.id);
  }
  async function markRead() {
    if (opened && !document.hidden && thread && loaded.length) {
      const seq = loaded.at(-1).seq;
      if (Number(seq) > Number(data.conversation.customer_read_seq)) {
        data.conversation.customer_read_seq = seq;
        await request("chat/conversations/" + thread.id + "/read", {
          method: "POST",
          body: { seq },
        });
      }
    }
  }
  async function badge() {
    if (!identity) return;
    try {
      const rows = (await request("chat/conversations")).items;
      const unread = rows.reduce((n, c) => n + c.unread, 0);
      const b = $(".lc-unread");
      b.hidden = !unread;
      b.textContent = unread > 99 ? "99+" : unread;
      launcher.setAttribute(
        "aria-label",
        unread ? `Canlı dəstək, ${unread} oxunmamış mesaj` : "Canlı dəstəyi aç",
      );
      return rows;
    } catch {}
  }
  async function refresh() {
    if (!thread) return;
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    try {
      const result = await request("chat/conversations/" + thread.id);
      if (result.conversation.id !== thread.id) return;
      data = result;
      const map = new Map(loaded.map((x) => [x.seq, x]));
      for (const m of data.messages) map.set(m.seq, m);
      loaded = [...map.values()].sort((a, b) => Number(a.seq) - Number(b.seq));
      renderMessages();
      await markRead();
      await badge();
    } catch (error) {
      notice(error.message, true);
    } finally {
      refreshing = false;
      if (refreshAgain) {
        refreshAgain = false;
        refresh();
      }
    }
  }
  async function select(id) {
    thread = { id };
    loaded = [];
    log.dataset.rendered = "";
    data = await request("chat/conversations/" + id);
    if (thread.id !== id) return;
    loaded = data.messages;
    thread = data.conversation;
    renderMessages();
    subscribe();
    await markRead();
    await badge();
  }
  async function initialize() {
    session = await request("chat/session");
    identity = session.identity;
    const rows = await badge();
    const current = rows?.find((c) => c.status !== "closed");
    thread = current || null;
    if (current) await select(current.id);
    socket?.disconnect();
    socket = ui.connect("chat", {
      connect: () => {
        $("[data-lc-connection]").hidden = true;
        subscribe();
        if (thread) refresh();
      },
      disconnect: () => {
        $("[data-lc-connection]").hidden = false;
      },
      error: () => {
        $("[data-lc-connection]").hidden = false;
      },
      changed: (d) => {
        if (d.type === "message" && d.sender === "operator")
          ui.sound.play("operator", "operator:" + d.seq);
        if (d.id === thread?.id && d.type !== "note") refresh();
        else badge();
      },
      typing: (d) => {
        if (d.id !== thread?.id || d.kind !== "operator") return;
        $("[data-lc-typing]").hidden = false;
        $("[data-lc-typing] small").textContent =
          (d.name || "Operator") + " yazır…";
        clearTimeout(typingTimer);
        typingTimer = setTimeout(
          () => ($("[data-lc-typing]").hidden = true),
          3200,
        );
      },
    });
  }
  let ready = Promise.resolve();
  async function open() {
    try{if(window.DigioneLegal)await window.DigioneLegal.ensure("support",{save:true});}catch(error){notice(error.message,true);return;}
    if (session?.settings?.enabled === false) return;
    opened = true;
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    panel.classList.remove("is-opening");
    requestAnimationFrame(() => panel.classList.add("is-opening"));
    await ready;
    if (!identity) {
      ready = initialize();
      try {
        await ready;
      } catch (error) {
        notice(error.message, true);
        return;
      }
    }
    if (!thread) {
      try {
        const d = await request("chat/conversations", {
          method: "POST",
          body: {},
        });
        await select(d.conversation.id);
      } catch (error) {
        notice(error.message, true);
      }
    } else {
      await refresh();
    }
    if (!session.ai.available && data?.conversation.status === "ai")
      notice(
        "AI API açarı konfiqurasiya edilməyib. Operatora bağlana bilərsən.",
      );
    log.scrollTop = log.scrollHeight;
    input.focus();
  }
  function close() {
    opened = false;
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }
  async function send(text = input.value) {
    if (busy || !thread || (!text.trim() && !files.length)) return;
    busy = true;
    status();
    const submitted = text,
      attached = files.map((f) => f.id);
    const payload = JSON.stringify([thread.id, submitted, attached]);
    if (!nonce || payload !== noncePayload) nonce = crypto.randomUUID();
    noncePayload = payload;
    input.value = submitted;
    try {
      await request("chat/conversations/" + thread.id + "/messages", {
        method: "POST",
        body: { text: submitted, fileIds: attached, nonce },
      });
      nonce = null;
      input.value = "";
      files = [];
      renderFiles();
      await refresh();
      log.scrollTop = log.scrollHeight;
    } catch (error) {
      notice(
        error.message ||
          "Mesaj göndərilmədi. Mətni saxladıq; yenidən göndərə bilərsən.",
        true,
      );
    } finally {
      busy = false;
      status();
    }
  }
  function renderFiles() {
    $("[data-lc-files]").innerHTML = files
      .map(
        (f) =>
          `<span>${e(f.name)}<button type="button" data-lc-remove="${f.id}" aria-label="Faylı çıxar">${icon("x")}</button></span>`,
      )
      .join("");
  }
  launcher.onclick = () => (opened ? close() : open());
  $("[data-lc-min]").onclick = close;
  $("[data-lc-close]").onclick = close;
  $("[data-lc-form]").onsubmit = (event) => {
    event.preventDefault();
    send();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      send();
    }
  });
  input.addEventListener("input", () => {
    if (socket?.connected && thread) socket.emit("typing", thread.id);
  });
  $("[data-lc-quick]").onclick = (event) => {
    const button = event.target.closest("[data-lc-quick-send]");
    if (button) send(quick[Number(button.dataset.lcQuickSend)]);
  };
  $("[data-lc-attach]").onclick = () => $("[data-lc-file]").click();
  $("[data-lc-file]").onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || !thread) return;
    if (file.size > 5242880 || files.length >= 3) {
      notice("Hər fayl maksimum 5 MB; mesajda ən çox 3 fayl ola bilər.", true);
      return;
    }
    const form = new FormData();
    form.append("file", file);
    busy = true;
    status();
    try {
      const d = await request("chat/conversations/" + thread.id + "/files", {
        method: "POST",
        body: form,
      });
      files.push(d.file);
      renderFiles();
    } catch (error) {
      notice(error.message, true);
    } finally {
      busy = false;
      status();
    }
  };
  $("[data-lc-files]").onclick = (event) => {
    const b = event.target.closest("[data-lc-remove]");
    if (b) {
      files = files.filter((f) => f.id !== b.dataset.lcRemove);
      renderFiles();
    }
  };
  $("[data-lc-new]").onclick = async () => {
    if (data && data.conversation.status !== "closed") {
      notice(
        "Hazırkı söhbətdən davam edə bilərsən. Yeni söhbət bu müraciət tamamlandıqdan sonra açılacaq.",
      );
      return;
    }
    try {
      const d = await request("chat/conversations", {
        method: "POST",
        body: {},
      });
      files = [];
      nonce = null;
      await select(d.conversation.id);
    } catch (error) {
      notice(error.message, true);
    }
  };
  $("[data-lc-history]").onclick = async () => {
    const box = $("[data-lc-threads]");
    if (!box.hidden) {
      box.hidden = true;
      return;
    }
    const rows = await badge();
    box.innerHTML = rows?.length
      ? rows
          .map(
            (c) =>
              `<button type="button" data-lc-thread="${c.id}"><span>${labels[c.status]}</span><small>${ui.date(c.created_at)} · ${ui.time(c.created_at)}</small></button>`,
          )
          .join("")
      : "<p>Əvvəlki söhbət yoxdur.</p>";
    box.hidden = false;
  };
  $("[data-lc-threads]").onclick = async (event) => {
    const b = event.target.closest("[data-lc-thread]");
    if (b) {
      files = [];
      nonce = null;
      await select(b.dataset.lcThread);
      $("[data-lc-threads]").hidden = true;
    }
  };
  log.onclick = async (event) => {
    if (!event.target.closest("[data-lc-older]") || !loaded.length) return;
    try {
      const older = await request(
        "chat/conversations/" + thread.id + "?before=" + loaded[0].seq,
      );
      data.hasMore = older.hasMore;
      loaded = [...older.messages, ...loaded];
      renderMessages({ prepend: true });
    } catch (error) {
      notice(error.message, true);
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      badge();
      if (opened) refresh();
    }
  });
  document.addEventListener("digione:auth-change", async () => {
    thread = null;
    data = null;
    loaded = [];
    log.innerHTML = '<div class="sc-skeleton"></div>';
    $("[data-lc-threads]").innerHTML = "";
    $("[data-lc-quick]").innerHTML = "";
    input.value = "";
    files = [];
    nonce = null;
    socket?.disconnect();
    ready = initialize();
    try {
      await ready;
      if (opened) await open();
    } catch (error) {
      notice(error.message, true);
    }
  });
  document.addEventListener(
    "click",
    (event) => {
      if (
        event.target.closest(
          '[data-community-action="support"],[data-live-chat-open]',
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        open();
      }
    },
    true,
  );
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  });
  // Durable refetch fills reconnect gaps; polling also covers a reverse-proxy outage.
  poll = setInterval(() => {
    if (document.hidden) return;
    if (thread)
      request("chat/conversations/" + thread.id + "/presence", {
        method: "POST",
        body: {},
      }).catch(() => {});
    if (!socket?.connected) {
      badge();
      if (opened && thread) refresh();
    }
  }, 15000);
  window.addEventListener("pagehide", () => {
    clearInterval(poll);
    socket?.disconnect();
  });
  async function syncSettings() {
    try {
      const settings = await request("chat/settings");
      if (session) {
        session.settings = settings;
        session.ai.available = settings.enabled && settings.aiAvailable;
      }
      root.hidden = !settings.enabled;
      document
        .querySelectorAll("[data-live-chat-open]")
        .forEach((b) => (b.hidden = !settings.enabled));
      const handoff = [...root.querySelectorAll("[data-lc-quick] button")].find(
        (b) => b.textContent.includes("Operatora"),
      );
      if (handoff)
        handoff.hidden = !settings.operatorsEnabled || !settings.withinHours;
      if (!settings.enabled && opened) close();
    } catch {}
  }
  document.addEventListener("digione:support-settings", syncSettings);
  syncSettings();
  const settingsPoll = setInterval(syncSettings, 10000);
  window.addEventListener("pagehide", () => clearInterval(settingsPoll));
  window.DigioneLiveChat = Object.freeze({ open });
})();
