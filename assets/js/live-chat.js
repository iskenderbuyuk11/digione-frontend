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
  root.innerHTML = `
    <button type="button" class="lc-launcher" aria-label="Canlı dəstəyi aç" aria-expanded="false" aria-controls="digione-live-chat">
      ${icon("messages-square")}<span class="lc-unread" hidden>0</span><span class="lc-tooltip">Sizə necə kömək edə bilərik?</span>
    </button>
    <section id="digione-live-chat" class="lc-panel" aria-label="Digione Dəstək" hidden>
      <header class="lc-header">
        <button type="button" data-lc-back aria-label="Geri qayıt">${icon("arrow-left")}</button>
        <span class="lc-mobile-avatar" aria-hidden="true"></span>
        <span class="lc-emblem"><img src="/assets/brands/digione-avatar.webp?v=gold-1" width="44" height="44" alt=""></span>
        <div><h2>Digione Dəstək</h2><p data-lc-status>Qoşulur…</p></div>
        <button type="button" data-lc-sound aria-label="Bildiriş səsləri" aria-pressed="${ui.sound.enabled}">${icon(ui.sound.enabled ? "volume-2" : "volume-x")}</button>
        <span class="lc-more">
          <button type="button" data-lc-more aria-label="Söhbət seçimləri" aria-expanded="false" aria-controls="lc-options">
            <svg class="sc-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.35"/><circle cx="12" cy="12" r="1.35"/><circle cx="12" cy="19" r="1.35"/></svg>
          </button>
          <span id="lc-options" class="lc-options" role="group" aria-label="Söhbət seçimləri" hidden>
            <button type="button" data-lc-history aria-controls="lc-history" aria-expanded="false">${icon("history")} Söhbətlərim</button>
            <button type="button" data-lc-new>${icon("plus")} Yeni söhbət</button>
          </span>
        </span>
        <button type="button" data-lc-min aria-label="Çatı kiçilt">${icon("minus")}</button>
        <button type="button" data-lc-close aria-label="Çatı bağla">${icon("x")}</button>
      </header>
      <div class="lc-connection" data-lc-connection hidden>Bağlantı kəsilib. Yenidən qoşulur…</div>
      <div id="lc-history" class="lc-threads" data-lc-threads aria-label="Söhbətlərim" role="region" hidden></div>
      <div class="lc-messages sc-messages" role="log" aria-label="Söhbət mesajları" data-lc-messages>
        <div class="sc-skeleton"></div><div class="sc-skeleton"></div>
      </div>
      <div class="lc-typing" data-lc-typing hidden><span></span><span></span><span></span><small>Yazır…</small></div>
      <div class="lc-quick" data-lc-quick></div>
      <div class="lc-notice" role="status" aria-live="polite" data-lc-notice hidden></div>
      <form class="lc-compose" data-lc-form>
        <div class="lc-pending" data-lc-files></div>
        <div class="lc-input-row">
          <button type="button" data-lc-attach aria-label="Şəkil və ya fayl əlavə et">${icon("paperclip")}</button>
          <textarea name="text" rows="1" maxlength="6000" placeholder="Mesajınızı yazın…" aria-label="Dəstəyə mesaj"></textarea>
          <button type="submit" class="lc-send" aria-label="Mesajı göndər">${icon("arrow-up")}</button>
        </div>
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" hidden data-lc-file>
        <details class="lc-privacy"><summary>${icon("shield-check")} AI və canlı dəstək · Məxfilik və qaydalar</summary>
          <div class="lc-legal-disclosure">Canlı dəstək xidməti süni intellekt və real operatorlar vasitəsilə təqdim olunur. Müraciətləriniz xidmətin göstərilməsi və təhlükəsizlik məqsədilə məxfilik siyasətimizə uyğun saxlanıla bilər. <button type="button" data-legal-read="support-terms">Dəstək qaydaları</button> · <button type="button" data-legal-read="privacy">Məxfilik siyasəti</button></div>
        </details>
      </form>
    </section>`;
  document.body.append(root);
  const $ = (s) => root.querySelector(s),
    launcher = $(".lc-launcher"),
    panel = $(".lc-panel"),
    log = $("[data-lc-messages]"),
    input = $("textarea");
  const more = $(".lc-more"),
    menuButton = $("[data-lc-more]"),
    options = $(".lc-options"),
    historyButton = $("[data-lc-history]"),
    threads = $("[data-lc-threads]");
  function setMenu(show, focus = false) {
    options.hidden = !show;
    menuButton.setAttribute("aria-expanded", String(show));
    if (focus) (show ? historyButton : menuButton).focus({ preventScroll: true });
  }
  function showHistory(show) {
    threads.hidden = !show;
    historyButton.setAttribute("aria-expanded", String(show));
    if (!show) followLatest();
  }
  menuButton.onclick = () => setMenu(options.hidden, true);
  function dismissMenu(event) {
    if (!options.hidden && !more.contains(event.target)) setMenu(false);
  }
  document.addEventListener("pointerdown", dismissMenu, true);
  document.addEventListener("focusin", dismissMenu, true);
  more.addEventListener("keydown", (event) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const last = $("[data-lc-new]");
    const target = options.hidden
      ? event.key === "ArrowUp" ? last : historyButton
      : event.target === historyButton ? last : historyButton;
    setMenu(true);
    target.focus();
  });
  const mobile = matchMedia("(max-width: 768px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)");
  const screen = document.createElement("dialog");
  screen.className = "lc-screen";
  screen.setAttribute("aria-label", "Canlı dəstək");
  const viewport = window.visualViewport;
  let savedScroll, closeTimer, viewportFrame, pinned = true;
  function updateAgent() {
    const agent = data?.conversation.status === "active" ? data.operator : null;
    const title = $(".lc-header h2");
    const avatar = $(".lc-mobile-avatar");
    title.textContent = screen.open && agent?.name ? agent.name : "Digione Dəstək";
    if (!screen.open) return;
    const source = agent?.avatar || "/assets/brands/digione-avatar.webp?v=gold-1";
    if (avatar.dataset.source !== source) {
      avatar.dataset.source = source;
      avatar.innerHTML = ui.avatar(agent?.name || "Digione Dəstək", source);
      const image = avatar.querySelector("img");
      if (image) image.onerror = () => {
        image.onerror = null;
        image.src = "/assets/brands/digione-avatar.webp?v=gold-1";
      };
    }
    if (agent?.name) $("[data-lc-status]").textContent = "Canlı dəstək";
  }
  function followLatest() {
    if (screen.open && pinned && !panel.classList.contains("lc-initial") && threads.hidden)
      log.scrollTop = log.scrollHeight;
  }
  function sizeScreen() {
    if (!screen.open) return;
    const height = viewport?.height ?? innerHeight;
    screen.style.setProperty("--lc-top", (viewport?.offsetTop ?? 0) + "px");
    screen.style.setProperty("--lc-height", height + "px");
    screen.classList.toggle("is-short", height < 460);
    followLatest();
  }
  function viewportChanged() {
    cancelAnimationFrame(viewportFrame);
    viewportFrame = requestAnimationFrame(sizeScreen);
  }
  log.addEventListener("scroll", () => {
    if (screen.open && log.clientHeight) pinned = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  }, {passive:true});
  const logResize = new ResizeObserver(followLatest);
  function enterScreen() {
    if (screen.open) return;
    savedScroll = {x:scrollX, y:scrollY};
    const html = document.documentElement;
    html.style.setProperty("--lc-scroll-offset", -savedScroll.y + "px");
    html.classList.add("lc-scroll-locked");
    root.append(screen);
    screen.append(panel);
    screen.showModal();
    pinned = true;
    updateAgent();
    sizeScreen();
    logResize.observe(log);
    viewport?.addEventListener("resize",viewportChanged);
    viewport?.addEventListener("scroll",viewportChanged);
    window.addEventListener("resize",viewportChanged);
  }
  function exitScreen() {
    if (!savedScroll) return;
    logResize.disconnect();
    viewport?.removeEventListener("resize",viewportChanged);
    viewport?.removeEventListener("scroll",viewportChanged);
    window.removeEventListener("resize",viewportChanged);
    cancelAnimationFrame(viewportFrame);
    screen.close();
    root.append(panel);
    screen.remove();
    const html = document.documentElement;
    html.classList.remove("lc-scroll-locked");
    html.style.removeProperty("--lc-scroll-offset");
    window.scrollTo({left:savedScroll.x,top:savedScroll.y,behavior:"instant"});
    savedScroll = null;
    updateAgent();
    if (data) status();
  }
  function back() {
    if (!options.hidden) return setMenu(false, true);
    if (!threads.hidden) {
      showHistory(false);
      menuButton.focus({ preventScroll: true });
      void markRead();
      return;
    }
    close();
  }
  screen.addEventListener("cancel", event => {
    event.preventDefault();
    back();
  });
  mobile.addEventListener("change", () => {
    if (opened && mobile.matches) enterScreen();
    else if (screen.open) exitScreen();
  });
  $("[data-lc-back]").onclick = back;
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
  const quickIcons = ["package-check", "coins", "shopping-bag", "wallet-cards"];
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
    panel.dataset.state = state;
    panel.classList.toggle("is-online", state === "active" || (state === "ai" && session.ai.available));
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
            : "AI hazırda əlçatan deyil"
          : labels[state];
    if (screen.open) updateAgent();
    const closed = state === "closed";
    input.disabled = closed;
    input.readOnly = busy;
    $(".lc-send").disabled = closed || busy;
    $("[data-lc-attach]").disabled = closed || busy;
    const initial = state === "ai" && !loaded.some((m) => m.sender === "customer");
    const handoff = session.settings?.operatorsEnabled !== false && session.settings?.withinHours !== false;
    $("[data-lc-quick]").innerHTML = state === "ai" && handoff
      ? `<button type="button" data-lc-quick-send="4">${icon("headset")}Operatora bağlan</button>` : "";
    panel.classList.toggle("lc-initial", initial);
  }
  function renderMessages({ prepend = false } = {}) {
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 90,
      oldHeight = log.scrollHeight,
      oldTop = log.scrollTop;
    status();
    const initial = panel.classList.contains("lc-initial");
    const first = initial && loaded[0]?.sender === "system" && !data.hasMore;
    log.innerHTML =
      (data.hasMore
        ? '<button type="button" class="sc-load" data-lc-older>Əvvəlki mesajlar</button>'
        : "") +
      (first ? `<div class="lc-welcome"><span>${icon("sparkles")}</span>
        <h3>${session.ai.available ? "Digione AI" : "Digione Dəstək"}</h3><p>${e(loaded[0].body)}</p></div>` : "") +
      loaded.slice(first ? 1 : 0)
        .map((m) =>
          messageHtml(m, {
            identity,
            readSeq: data.conversation.operator_read_seq,
            deliveredSeq: data.conversation.operator_delivered_seq,
            aiReadSeq: data.conversation.ai_read_seq,
          }),
        )
        .join("") +
      (initial && session.ai.available ? `<div class="lc-suggestions">${quick.slice(0, 4).map((x, i) =>
        `<button type="button" data-lc-quick-send="${i}">${icon(quickIcons[i])}${x}${icon("arrow-up-right")}</button>`
      ).join("")}</div>` : "");
    if (prepend) log.scrollTop = log.scrollHeight - oldHeight + oldTop;
    else if (initial) log.scrollTop = 0;
    else if (nearBottom || !log.dataset.rendered)
      log.scrollTop = log.scrollHeight;
    log.dataset.rendered = "true";
  }
  function subscribe() {
    if (thread && socket?.connected) socket.emit("subscribe", thread.id);
  }
  async function markRead() {
    if (!thread || data?.conversation.id !== thread.id) return;
    const last = loaded.findLast((m) => m.sender !== "customer");
    await ui.acknowledge(data.conversation, last?.seq, log, false, opened && threads.hidden);
  }
  ui.onReceiptView(log, markRead);
  async function badge() {
    if (!identity) return;
    try {
      const rows = (await request("chat/conversations")).items;
      const unread = rows.reduce((n, c) => n + c.unread, 0);
      const b = $(".lc-unread");
      b.hidden = !unread;
      const tab=document.querySelector("[data-mobile-chat]");
      if(tab){
        tab.classList.toggle("has-unread",unread>0);
        tab.setAttribute("aria-label",unread ? "Canlı dəstək, "+unread+" oxunmamış mesaj" : "Canlı dəstək");
      }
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
      if (result.conversation.id !== thread?.id) return;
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
    const result = await request("chat/conversations/" + id);
    if (thread?.id !== id) return;
    data = result;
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
    clearTimeout(closeTimer);
    screen.classList.remove("is-closing");
    opened = true;
    panel.hidden = false;
    if (mobile.matches) enterScreen();
    launcher.setAttribute("aria-expanded", "true");
    panel.classList.remove("is-opening");
    requestAnimationFrame(() => panel.classList.add("is-opening"));
    await ready;
    if (!opened) return;
    if (!identity) {
      ready = initialize();
      try {
        await ready;
      } catch (error) {
        notice(error.message, true);
        return;
      }
    }
    if (!opened) return;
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
    if (!opened) return;
    if (!session.ai.available && data?.conversation.status === "ai")
      notice(
        "AI hazırda əlçatan deyil. Canlı dəstəyə müraciət edə bilərsiniz.",
      );
    log.scrollTop = panel.classList.contains("lc-initial") ? 0 : log.scrollHeight;
    if (!screen.open && !matchMedia("(pointer: coarse)").matches) input.focus();
  }
  function close() {
    if (!opened) return;
    opened = false;
    setMenu(false);
    showHistory(false);
    launcher.setAttribute("aria-expanded", "false");
    function finish() {
      panel.hidden = true;
      exitScreen();
      screen.classList.remove("is-closing");
      const tab = document.querySelector("[data-mobile-chat]");
      (tab?.getClientRects().length ? tab : launcher).focus({preventScroll:true});
    }
    if (screen.open && !root.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      input.blur();
      screen.classList.add("is-closing");
      closeTimer = setTimeout(finish, 180);
    } else finish();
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
      input.style.height = "";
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
  input.addEventListener("focus", () => {
    if (!screen.open) return;
    pinned = true;
    viewportChanged();
  });
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 100) + "px";
    if (socket?.connected && thread) socket.emit("typing", thread.id);
  });
  panel.addEventListener("click", (event) => {
    const button = event.target.closest("[data-lc-quick-send]");
    if (button) send(quick[Number(button.dataset.lcQuickSend)]);
  });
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
    setMenu(false, true);
    showHistory(false);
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
  historyButton.onclick = async () => {
    setMenu(false, true);
    if (!threads.hidden) {
      showHistory(false);
      await markRead();
      return;
    }
    threads.innerHTML = "<p>Söhbətlər yüklənir…</p>";
    showHistory(true);
    const activeIdentity = identity;
    const rows = await badge();
    if (threads.hidden || identity !== activeIdentity) return;
    threads.innerHTML = rows?.length
      ? rows
          .map(
            (c) =>
              `<button type="button" data-lc-thread="${c.id}"><span>${labels[c.status]}</span><small>${ui.date(c.created_at)} · ${ui.time(c.created_at)}</small></button>`,
          )
          .join("")
      : rows ? "<p>Əvvəlki söhbət yoxdur.</p>" : "<p>Söhbətləri yükləmək mümkün olmadı.</p>";
  };
  threads.onclick = async (event) => {
    const b = event.target.closest("[data-lc-thread]");
    if (b) {
      files = [];
      nonce = null;
      showHistory(false);
      pinned = true;
      await select(b.dataset.lcThread);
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
    setMenu(false);
    showHistory(false);
    threads.innerHTML = "";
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
      event.preventDefault();
      event.stopPropagation();
      back();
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
        const changed = session.ai.available !== (settings.enabled && settings.aiAvailable) ||
          session.settings?.operatorsEnabled !== settings.operatorsEnabled ||
          session.settings?.withinHours !== settings.withinHours;
        session.settings = settings;
        session.ai.available = settings.enabled && settings.aiAvailable;
        if (changed && data) renderMessages();
      }
      root.hidden = !settings.enabled;
      document
        .querySelectorAll("[data-live-chat-open]")
        .forEach((b) => (b.hidden = !settings.enabled));
      if (!settings.enabled && opened) close();
    } catch {}
  }
  document.addEventListener("digione:support-settings", syncSettings);
  syncSettings();
  const settingsPoll = setInterval(syncSettings, 10000);
  window.addEventListener("pagehide", () => clearInterval(settingsPoll));
  window.DigioneLiveChat = Object.freeze({ open });
})();
