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
  function messageHtml(
    m,
    { operator = false, identity = {}, readSeq = 0 } = {},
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
    return `<article class="sc-message ${mine ? "is-mine" : ""}" data-seq="${m.seq}">${picture}<div class="sc-message-content"><span class="sc-sender">${escape(name)}${m.sender === "ai" ? "<b>AI</b>" : ""}</span><div class="sc-bubble">${m.body ? `<p>${escape(m.body)}</p>` : ""}${files}</div><div class="sc-meta"><time datetime="${escape(m.created_at)}">${date(m.created_at)} · ${time(m.created_at)}</time>${mine ? `<span class="sc-read ${Number(m.seq) <= Number(readSeq) ? "is-read" : ""}" aria-label="${Number(m.seq) <= Number(readSeq) ? "Oxunub" : "Göndərilib"}">${icon(Number(m.seq) <= Number(readSeq) ? "check-check" : "check")}</span>` : ""}</div></div></article>`;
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
    connect,
    labels,
  });
})();
