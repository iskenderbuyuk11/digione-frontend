(() => {
  "use strict";
  const muteKey = "digione-notification-muted",
    flashKey = "digione-notification-flash";
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let muted = false;
  try {
    muted =
      (window.DigioneLegal?.allows("functional")
        ? localStorage.getItem(muteKey)
        : null) === "true";
  } catch {}
  const settings = window.DigioneSite?.mood || {};
  const enabled = settings.chimeEnabled !== false;
  const track = settings.chimeTrack || "";
  const fallback = "/assets/audio/digione-notice.wav";
  const sound = new Audio();
  sound.preload = enabled ? "auto" : "none";
  if (enabled) {
    sound.src = /^(?:https:\/\/|\/(?:uploads|assets)\/audio\/)[^\s\\]+\.mp3(?:\?\S*)?$/i.test(track) ? track : fallback;
    sound.addEventListener("error", () => {
      if (sound.getAttribute("src") !== fallback) sound.src = fallback;
    }, {once: true});
  }
  sound.volume = Math.max(0, Math.min(100, Number(settings.chimeVolume ?? 45))) / 100;
  let finishPrevious;
  let primed = false,
    priming = Promise.resolve();
  function unlock() {
    if (!enabled || primed || muted) return;
    primed = true;
    sound.muted = true;
    priming = Promise.resolve(sound.play())
      .then(() => {
        sound.pause();
        sound.currentTime = 0;
      })
      .catch(() => {})
      .finally(() => {
        sound.muted = muted;
      });
  }
  document.addEventListener("pointerdown", unlock, {
    capture: true,
    passive: true,
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (["Enter", " "].includes(e.key)) unlock();
    },
    { capture: true },
  );
  function chime() {
    if (!enabled || muted) return Promise.resolve();
    finishPrevious?.();
    return new Promise((resolve) => {
      let ended = false;
      const finish = () => {
        if (ended) return;
        ended = true;
        finishPrevious = null;
        sound.pause();
        clearTimeout(timer);
        sound.removeEventListener("ended", finish);
        document.dispatchEvent(
          new CustomEvent("digione:notification-sound", {
            detail: { active: false },
          }),
        );
        resolve();
      };
      finishPrevious = finish;
      const timer = setTimeout(finish, 2600);
      (async () => {
        await priming;
        if (ended || muted) {
          finish();
          return;
        }
        sound.pause();
        sound.currentTime = 0;
        sound.muted = false;
        sound.addEventListener("ended", finish, { once: true });
        document.dispatchEvent(
          new CustomEvent("digione:notification-sound", {
            detail: { active: true },
          }),
        );
        await sound.play();
      })().catch(finish);
    });
  }
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=sonic-notices#${name}"></use></svg>`;
  const host = document.createElement("div");
  host.className = "dg-notifications";
  host.setAttribute("role", "region");
  host.setAttribute("aria-label", "Əməliyyat bildirişləri");
  document.body.append(host);
  const live = document.createElement("div");
  live.className = "dg-notification-live";
  live.setAttribute("role", "status");
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  document.body.append(live);
  const records = new Set();
  function updateSoundControls() {
    for (const { node } of records) {
      const b = node.querySelector("[data-notice-sound]");
      b.setAttribute(
        "aria-label",
        muted ? "Bildiriş səsini aç" : "Bildiriş səsini söndür",
      );
      b.setAttribute("aria-pressed", String(muted));
      b.innerHTML = icon(muted ? "volume-x" : "volume-2");
    }
  }
  function setMuted(value) {
    muted = !!value;
    sound.muted = muted;
    if (muted) { sound.pause(); finishPrevious?.(); }
    try {
      window.DigioneLegal?.allows("functional") &&
        localStorage.setItem(muteKey, String(muted));
    } catch {}
    updateSoundControls();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === muteKey) {
      muted = e.newValue === "true";
      sound.muted = muted;
      if (muted) { sound.pause(); finishPrevious?.(); }
      updateSoundControls();
    }
  });
  function show(options = {}) {
    const title = String(options.title || "Bildiriş").slice(0, 120),
      message = String(options.message || "").slice(0, 400),
      tone = ["success", "info", "warning", "error"].includes(options.tone)
        ? options.tone
        : "success";
    if (records.size >= 3) {
      const oldest =
        [...records].find((r) => !r.node.contains(document.activeElement)) ||
        [...records][0];
      oldest.close();
    }
    const node = document.createElement("article");
    node.className = "dg-notification";
    node.dataset.tone = tone;
    const glyph = [
      "shopping-cart",
      "heart",
      "user-round-plus",
      "circle-check",
    ].includes(options.icon)
      ? options.icon
      : "circle-check";
    node.innerHTML = `<span class="dg-notification__icon">${icon(glyph)}</span><div class="dg-notification__copy"><strong></strong><p></p></div><div class="dg-notification__controls"><button type="button" data-notice-sound></button><button type="button" data-notice-close aria-label="Bildirişi bağla">${icon("x")}</button></div><span class="dg-notification__progress" aria-hidden="true"></span>`;
    node.querySelector("strong").textContent = title;
    node.querySelector("p").textContent = message;
    if (!message) node.querySelector("p").hidden = true;
    const opener = document.activeElement;
    let timer = 0,
      started = 0,
      remaining = Math.max(
        1000,
        Math.min(10000, Number(options.duration) || 5000),
      ),
      closed = false,
      paused = false;
    node.style.setProperty("--notice-duration", remaining + "ms");
    const record = { node, close };
    records.add(record);
    host.append(node);
    updateSoundControls();
    const announce = title + (message ? ". " + message : "");
    live.textContent = "";
    requestAnimationFrame(() => {
      live.textContent = announce;
    });
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      records.delete(record);
      if (node.contains(document.activeElement) && opener?.isConnected)
        opener.focus({ preventScroll: true });
      node.classList.add("is-leaving");
      setTimeout(() => node.remove(), motion.matches ? 0 : 240);
    }
    function start() {
      started = performance.now();
      timer = setTimeout(close, remaining);
    }
    function pause() {
      if (paused || closed) return;
      paused = true;
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - started));
      node.classList.add("is-paused");
    }
    function resume() {
      if (!paused || closed || node.matches(":hover,:focus-within")) return;
      paused = false;
      node.classList.remove("is-paused");
      start();
    }
    node.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") pause();
    });
    node.addEventListener("pointerleave", resume);
    node.addEventListener("focusin", pause);
    node.addEventListener("focusout", () => setTimeout(resume, 0));
    node.querySelector("[data-notice-close]").onclick = close;
    if (!enabled) node.querySelector("[data-notice-sound]").hidden = true;
    node.querySelector("[data-notice-sound]").onclick = () => {
      const wasMuted = muted;
      setMuted(!muted);
      if (wasMuted) {
        unlock();
        chime();
      }
    };
    if (options.action?.run) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dg-notification__action";
      button.textContent = options.action.label || "Bax";
      button.onclick = () => {
        close();
        options.action.run();
      };
      node.querySelector(".dg-notification__copy").append(button);
    }
    start();
    const soundDone = options.sound === false ? Promise.resolve() : chime();
    return { close, soundDone };
  }
  async function afterAuth({
    registered = false,
    name = "",
    redirect = false,
  } = {}) {
    const notice = {
      title: registered ? "Qeydiyyat tamamlandı" : "Giriş uğurludur",
      message: name
        ? `Xoş gəlmisiniz, ${String(name).trim().split(/\s+/)[0]}!`
        : "Hesabınıza uğurla daxil oldunuz.",
      icon: "user-round-plus",
      tone: "success",
    };
    const toast = show(notice);
    if (redirect) {
      try {
        sessionStorage.setItem(
          flashKey,
          JSON.stringify({ notice, expiresAt: Date.now() + 7000 }),
        );
      } catch {}
      await toast.soundDone;
    }
  }
  window.DigioneNotify = Object.freeze({ show, afterAuth, setMuted });
  try {
    const raw = sessionStorage.getItem(flashKey);
    sessionStorage.removeItem(flashKey);
    if (raw) {
      const flash = JSON.parse(raw);
      if (
        flash.expiresAt > Date.now() &&
        flash.notice &&
        typeof flash.notice.title === "string"
      )
        show({
          ...flash.notice,
          action: undefined,
          sound: false,
          duration: Math.min(5000, flash.expiresAt - Date.now()),
        });
    }
  } catch {}
})();

// Resolve only the explicit positive action, including when Escape closes the dialog.
window.DigioneConfirm = (message, action = "Təsdiqlə") => new Promise(resolve => {
  if (document.querySelector(".dg-confirm[open]")) return resolve(false);
  const dialog = document.createElement("dialog");
  dialog.className = "dg-confirm";
  dialog.setAttribute("aria-labelledby", "dg-confirm-title");
  dialog.innerHTML = '<form method="dialog"><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#shield-check"></use></svg><h2 id="dg-confirm-title"></h2><div><button value="cancel" autofocus>Ləğv et</button><button value="yes"></button></div></form>';
  dialog.querySelector("h2").textContent = message;
  dialog.querySelector('[value="yes"]').textContent = action;
  dialog.addEventListener("close", () => {
    dialog.remove();
    resolve(dialog.returnValue === "yes");
  }, {once:true});
  dialog.addEventListener("click", e => {
    if (e.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
});
