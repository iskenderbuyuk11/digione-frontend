(() => {
  "use strict";
  const escape = (value) =>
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
  const extraIcons = new Set([
    "arrow-right-left",
    "contact-round",
    "file-text",
    "history",
    "inbox",
    "list-filter",
    "lock-keyhole",
    "panel-right",
    "paperclip",
    "refresh-cw",
    "smile",
  ]);
  const icon = (name) =>
    `<svg class="sc-icon" aria-hidden="true"><use href="/assets/icons/${extraIcons.has(name) ? "support-lucide" : "lucide"}.svg#${escape(name)}"></use></svg>`;
  const api = (path) => window.DigioneRuntime?.api(path) || "/api/" + path;
  let csrf = "",
    csrfPending;
  async function request(route, options = {}, retry = false) {
    if (
      route === "chat/conversations" &&
      options.method === "POST" &&
      window.DigioneLegal
    )
      options = {
        ...options,
        body: await window.DigioneLegal.prepareRequest(
          route,
          options.body || {},
        ),
      };
    if (!csrf) {
      csrfPending ??= fetch(api("auth/csrf"), { credentials: "include" })
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "Bağlantı xətası.");
          csrf = d.csrf;
        })
        .finally(() => (csrfPending = null));
      await csrfPending;
    }
    const multipart = options.body instanceof FormData;
    const r = await fetch(api(route), {
      credentials: "include",
      ...options,
      headers: {
        ...(!multipart ? { "Content-Type": "application/json" } : {}),
        "X-CSRF-Token": csrf,
        ...options.headers,
      },
      ...(options.body
        ? { body: multipart ? options.body : JSON.stringify(options.body) }
        : {}),
    });
    const data = await r.json();
    if (r.status === 403 && data.code === "CSRF_INVALID" && !retry) {
      csrf = "";
      return request(route, options, true);
    }
    if (data.csrf) csrf = data.csrf;
    if (r.status === 428 && !retry && window.DigioneLegal) {
      await window.DigioneLegal.ensure("support", { save: true });
      return request(route, options, true);
    }
    if (!r.ok) {
      const e = new Error(data.error || "Sorğu tamamlanmadı.");
      e.status = r.status;
      throw e;
    }
    return data;
  }
  const time = (value) =>
    new Date(value).toLocaleTimeString("az-AZ", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Baku",
    });
  const date = (value) =>
    new Date(value).toLocaleDateString("az-AZ", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Baku",
    });
  const asset = (value) =>
    typeof value === "string" && /^(\/[^/]|https:\/\/)/.test(value)
      ? window.DigioneRuntime?.asset(value) || value
      : "";
  const avatar = (name, url, cls = "") =>
    asset(url)
      ? `<img class="sc-avatar ${cls}" src="${escape(asset(url))}" alt="" referrerpolicy="no-referrer">`
      : `<span class="sc-avatar ${cls}" aria-hidden="true">${escape(
          (name || "Q")
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join(""),
        )}</span>`;
  function receipt(seq, readSeq, deliveredSeq, aiReadSeq) {
    const human = Number(seq) <= Number(readSeq);
    const ai = !human && Number(seq) <= Number(aiReadSeq);
    const delivered = human || ai || Number(seq) <= Number(deliveredSeq);
    const label = ai ? "AI oxudu" : human ? "Oxundu" : delivered ? "Çatdı" : "Göndərildi";
    return `<span class="sc-read ${human || ai ? "is-read" : ""}">
      <svg class="sc-icon" viewBox="0 0 24 16" aria-hidden="true">
        <path d="M2 8l5 5L18 2" />${delivered ? '<path d="m11 11 2 2L23 3" />' : ""}
      </svg>${label}</span>`;
  }
  const pendingReceipts = new Set();
  async function acknowledge(conversation, seq, log, operator = false, visible = true) {
    if (!conversation || !seq) return;
    const side = operator ? "operator" : "customer";
    const seen = visible && !document.hidden && document.hasFocus() && log.clientHeight > 0 &&
      log.scrollHeight - log.scrollTop - log.clientHeight < 32;
    const field = side + (seen ? "_read_seq" : "_delivered_seq");
    if (Number(seq) <= Number(conversation[field] || 0)) return;
    const key = conversation.id + ":" + field + ":" + seq;
    if (pendingReceipts.has(key)) return;
    pendingReceipts.add(key);
    try {
      await request((operator ? "support" : "chat") + "/conversations/" + conversation.id + "/read", {
        method: "POST", body: { seq, deliveredOnly: !seen },
      });
      conversation[field] = Math.max(Number(conversation[field] || 0), Number(seq));
      if (seen) conversation[side + "_delivered_seq"] = conversation[field];
    } finally {
      pendingReceipts.delete(key);
    }
  }
  function onReceiptView(log, callback) {
    let timer;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => callback().catch(() => {}), 140);
    };
    log.addEventListener("scroll", update, { passive: true });
    window.addEventListener("focus", update);
    new ResizeObserver(update).observe(log);
  }
  const money = (value) => Number(value).toFixed(2).replace(".", ",") + " ₼";
  const destinations = new Map([
    ["/profile", ["Profilim", "user-round"]],
    ["/profile?tab=orders", ["Sifarişlərim", "package-check"]],
    ["/profile?tab=payments", ["Ödənişlərim", "wallet-cards"]],
    ["/profile?tab=security", ["Təhlükəsizlik", "lock-keyhole"]],
    ["/profile?tab=legal", ["Müqavilələr və məxfilik", "shield-check"]],
    ["/profile?tab=notifications", ["Bildirişlər", "mail"]],
    ["/profile?tab=rewards", ["Mükafatlarım", "trophy"]],
    ["/profile?tab=subscriptions", ["Abunəliklərim", "clock"]],
    ["/profile?tab=family", ["Ailəm", "user-round-plus"]],
    ["/profile?tab=gifts", ["Hədiyyələrim", "gift"]],
    ["/profile?tab=game-accounts", ["Oyun hesablarım", "gamepad-2"]],
    ["/profile?tab=loyalty", ["Hesab səviyyəm", "shield-check"]],
    ["/balance", ["Balansım", "wallet-cards"]],
    ["/bonuses", ["Bonuslarım", "badge-percent"]],
    ["/rewards", ["Mükafatlar", "trophy"]],
    ["/rewards/wheel", ["Şans çarxı", "gift"]],
    ["/favorites", ["Favorilərim", "heart"]],
    ["/cart", ["Səbətim", "shopping-cart"]],
    ["/checkout", ["Sifarişi tamamla", "shopping-bag"]],
    ["/login", ["Daxil ol", "user-round"]],
    ["/register", ["Qeydiyyatdan keç", "user-round-plus"]],
    ["/forgot-password", ["Şifrəni bərpa et", "lock-keyhole"]],
    ["/support", ["Dəstək", "headphones"]],
    ["/melumat", ["Yardım", "headphones"]],
    ["/haqqimizda", ["Haqqımızda", "file-text"]],
    ["/legal", ["Hüquqi sənədlər", "file-text"]],
    ["/kateqoriya", ["Kateqoriyalar", "layout-grid"]],
    ["/endirimler", ["Endirimlər", "badge-percent"]],
    ["/populyar", ["Populyar məhsullar", "shopping-bag"]],
    ["/siralama", ["Liderlər sıralaması", "trophy"]],
    ["/xeberler", ["Xəbərlər", "newspaper"]],
  ]);
  function aiNavigation(body) {
    const actions = new Map();
    const origin = window.DigioneRuntime?.storeOrigin || location.origin;
    // Parse old replies as well as new ones. Only storefront routes can become buttons.
    const links = /(?<![\p{L}\d_/@.:=-])(?:\[[^\]\n]{1,160}\]\(|[<(`])?(?:(?:https?:\/\/)?(?:www\.)?digione\.az)?(\/[a-z0-9%_-]+(?:\/[a-z0-9%_-]+)*\/?(?:\?tab(?:=| +)[a-z-]+|\?variant=[a-z0-9%_-]+)?)[>)`]?(?![\p{L}\d_@/?&=\\-])/giu;
    const text = String(body || "").split("\n").map(line =>
      line.replace(links, (match, raw) => {
        const path = raw.replace(/\/$/, "").replace(/^\/profil(?=\?|$)/, "/profile")
          .replace(/^\/profile\?tab +/, "/profile?tab=").replace(/^\/profile\?tab=profile$/, "/profile");
        let destination = destinations.get(path);
        if (/^\/legal\/[a-z0-9-]+$/.test(path)) destination = ["Sənədi oxu", "file-text"];
        if (/^\/category\//.test(path)) destination = ["Kataloqa bax", "layout-grid"];
        if (/^\/product\//.test(path)) destination = ["Məhsula bax", "shopping-bag"];
        if (!destination) return match;
        const [label, symbol] = destination;
        actions.set(path, `<a class="sc-action" href="${escape(origin + path)}" target="_blank" rel="noopener noreferrer">
          ${icon(symbol)}<span>${escape(label)}</span>${icon("arrow-up-right")}</a>`);
        const remainder = line.replace(match, "").trim();
        if (/^[-•*\s.:!]*$/.test(remainder)) return "";
        return `“${label}”`;
      }).replace(/^\s*[-•*:.!]+\s*$/, "")
    ).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return { text, buttons: [...actions.values()].join("") };
  }
  function productCard(p) {
    if (!/^\/(?:category|product)\/[^\\\s]+$/.test(p.url)) return "";
    const href = (window.DigioneRuntime?.storeOrigin || location.origin) + p.url;
    const img = /^[a-z0-9-]+$/.test(p.image || "")
      ? "/assets/images/products/" + p.image + "-400.webp" : asset(p.image);
    const discount = Number(p.oldPrice) > Number(p.price);
    return `<a class="sc-product" href="${escape(href)}" target="_blank" rel="noopener noreferrer">
      <span class="sc-product-main">
        <span class="sc-product-art">${icon("shopping-bag")}${img ? `<img src="${escape(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}</span>
        <span class="sc-product-info">
          <small class="${p.inStock ? "is-stock" : ""}">${p.inStock ? "Stokda var" : "Stokda yoxdur"}</small>
          <strong>${escape(p.name)}</strong>${p.variant ? `<span>${escape(p.variant)}</span>` : ""}
        </span>
      </span>
      <span class="sc-product-bottom">
        <span class="sc-price">${p.from ? "<small>Başlanğıc qiymət</small>" : discount ? `<s>${money(p.oldPrice)}</s>` : ""}${money(p.price)}</span>
        <span class="sc-product-open">Məhsula bax ${icon("arrow-up-right")}</span>
      </span>
    </a>`;
  }
  document.addEventListener("error", (event) => {
    if (event.target.matches?.(".sc-product-art img")) event.target.remove();
  }, true);
  function messageHtml(
    m,
    { operator = false, identity = {}, readSeq = 0, deliveredSeq = 0, aiReadSeq = 0 } = {},
  ) {
    if (m.sender === "system")
      return `<div class="sc-system" data-seq="${m.seq}">${escape(m.body)}<time>${time(m.created_at)}</time></div>`;
    const mine = operator ? m.sender === "operator" : m.sender === "customer";
    const name =
      m.sender === "customer"
        ? identity.name || "Sən"
        : m.sender === "ai"
          ? "Digione AI"
          : m.operator_name || "Operator";
    const picture =
      m.sender === "ai"
        ? '<span class="sc-avatar sc-avatar-ai">' + icon("sparkles") + "</span>"
        : avatar(
            name,
            m.sender === "customer" ? identity.avatar : m.operator_avatar,
          );
    const files = (m.files || [])
      .map((f) => {
        const href = api((operator ? "support" : "chat") + "/files/" + f.id);
        return `<a class="sc-file" href="${escape(href)}" target="_blank" rel="noopener noreferrer">${f.mime.startsWith("image/") ? `<img src="${escape(href)}" alt="${escape(f.name)}" loading="lazy">` : icon("file-text")}<span>${escape(f.name)}<small>${Math.ceil(f.bytes / 1024)} KB · Aç / endir</small></span></a>`;
      })
      .join("");
    const cards = m.sender === "ai" ? (m.products || []).map(productCard).join("") : "";
    const body = cards ? (m.displayBody ?? m.body) : m.body;
    const { text, buttons } = m.sender === "ai" ? aiNavigation(body) : { text: body, buttons: "" };
    const stamp = date(m.created_at);
    return `<article class="sc-message ${mine ? "is-mine" : ""} ${cards ? "has-products" : ""}" data-seq="${m.seq}">
      ${picture}<div class="sc-message-content">
        <span class="sc-sender">${escape(name)}</span>
        ${text || files ? `<div class="sc-bubble">${text ? `<p>${escape(text)}</p>` : ""}${files}</div>` : ""}
          ${buttons ? `<div class="sc-actions">${buttons}</div>` : ""}
          ${cards}
        <div class="sc-meta"><time datetime="${escape(m.created_at)}">${stamp === date(Date.now()) ? "" : stamp + " · "}${time(m.created_at)}</time>
          ${mine ? receipt(m.seq, readSeq, deliveredSeq, aiReadSeq) : ""}
        </div>
      </div></article>`;
  }
  function connect(role, handlers = {}) {
    if (!window.io) {
      handlers.error?.();
      return null;
    }
    const socket = io(window.DigioneRuntime?.apiOrigin || location.origin, {
      path: "/support-socket",
      withCredentials: true,
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
      auth: async (callback) => {
        try {
          const d = await request(role + "/socket-ticket", {
            method: "POST",
            body: {},
          });
          callback({ ticket: d.ticket });
        } catch {
          callback({ ticket: "" });
        }
      },
    });
    socket.on("connect", () => handlers.connect?.(socket));
    socket.on("disconnect", () => handlers.disconnect?.());
    socket.on("connect_error", () => handlers.error?.());
    socket.on("changed", (d) => handlers.changed?.(d));
    socket.on("queue-changed", (d) => handlers.queue?.(d));
    socket.on("typing", (d) => handlers.typing?.(d));
    return socket;
  }
  const labels = {
    ai: "AI dəstəyi",
    waiting: "Operator gözlənilir",
    active: "Canlı operator",
    closed: "Tamamlanıb",
    online: "Onlayn",
    busy: "Məşğul",
    offline: "Oflayn",
  };
  const soundKey = "digione-support-sound-v1";
  let soundEnabled = true,
    audioContext;
  try {
    soundEnabled =
      (window.DigioneLegal?.allows("functional")
        ? localStorage.getItem(soundKey)
        : null) !== "off";
  } catch {}
  const heard = new Set();
  try {
    JSON.parse(sessionStorage.getItem("digione-support-heard") || "[]").forEach(
      (k) => heard.add(k),
    );
  } catch {}
  function unlockSound() {
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      audioContext.resume().catch(() => {});
    } catch {}
  }
  document.addEventListener("pointerdown", unlockSound, { once: true });
  document.addEventListener("keydown", unlockSound, { once: true });
  const sound = {
    get enabled() {
      return soundEnabled;
    },
    toggle() {
      soundEnabled = !soundEnabled;
      try {
        window.DigioneLegal?.allows("functional") &&
          localStorage.setItem(soundKey, soundEnabled ? "on" : "off");
      } catch {}
      if (soundEnabled) unlockSound();
      return soundEnabled;
    },
    play(kind, id) {
      if (heard.has(id)) return;
      heard.add(id);
      if (heard.size > 500) heard.delete(heard.values().next().value);
      try {
        sessionStorage.setItem(
          "digione-support-heard",
          JSON.stringify([...heard]),
        );
      } catch {}
      if (!soundEnabled || audioContext?.state !== "running") return;
      document.dispatchEvent(
        new CustomEvent("digione:notification-sound", {
          detail: { active: true },
        }),
      );
      setTimeout(
        () =>
          document.dispatchEvent(
            new CustomEvent("digione:notification-sound", {
              detail: { active: false },
            }),
          ),
        800,
      );
      const notes =
        kind === "queue"
          ? [523.25, 783.99, 1046.5]
          : kind === "customer"
            ? [659.25, 880]
            : [783.99, 1174.66];
      notes.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator(),
          gain = audioContext.createGain(),
          at = audioContext.currentTime + index * 0.095;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.065, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.36);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(at);
        oscillator.stop(at + 0.4);
      });
    },
  };
  window.DigioneSupportUI = Object.freeze({
    sound,
    escape,
    icon,
    api,
    request,
    time,
    date,
    avatar,
    asset,
    messageHtml,
    acknowledge,
    onReceiptView,
    connect,
    labels,
  });
})();
