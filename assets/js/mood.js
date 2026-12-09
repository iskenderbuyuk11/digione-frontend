/* Non-modal, visit-scoped mood prompt. Tracks are managed by the existing CMS. */
(() => {
  "use strict";
  const config = window.DigioneSite?.mood;
  if (!config?.enabled || document.querySelector(".dg-mood")) return;
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const key = "digione-mood-visit-v1";
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(key));
  } catch {
    /* Private storage can be unavailable. */
  }
  if (saved?.day !== day) saved = null;
  if (saved?.mode === "dismissed") return;
  const moods = { super: "Super", medium: "Orta", bad: "Pis" };
  const safeTrack = (url) =>
    typeof url === "string" &&
    !/[\s\\]/.test(url) &&
    /^(?:https:\/\/[^\s]+|\/(?:uploads\/audio|assets\/audio)\/[^\s?#]+)\.mp3(?:\?[^\s]*)?$/i.test(
      url,
    );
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
    `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const host = document.createElement("aside");
  host.className = "dg-mood";
  host.setAttribute("aria-label", "Əhval və musiqi");
  document.body.append(host);
  const audio = new Audio();
  audio.preload = "none";
  audio.volume = Math.min(100, Math.max(0, Number(config.volume) || 0)) / 100;
  try {
    const saved = JSON.parse(
      window.DigioneLegal?.allows("functional")
        ? localStorage.getItem("digione-music-volume")
        : null,
    );
    if (Number.isFinite(saved?.volume))
      audio.volume = Math.min(1, Math.max(0, saved.volume));
    audio.muted = saved?.muted === true;
  } catch {}
  let unduckedVolume;
  document.addEventListener("digione:notification-sound", (event) => {
    if (event.detail?.active) {
      unduckedVolume ??= audio.volume;
      audio.volume = unduckedVolume * 0.25;
    } else if (unduckedVolume !== undefined) {
      audio.volume = unduckedVolume;
      unduckedVolume = undefined;
    }
  });
  let state = { day, mode: "prompt" },
    requestId = 0,
    lastSave = 0,
    observer,
    audible = false;
  const persist = () => {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          ...state,
          time: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
          playing: !audio.paused && !audio.ended,
        }),
      );
    } catch {
      /* The widget still works without storage. */
    }
  };
  const dismiss = () => {
    requestId++;
    state = { day, mode: "dismissed" };
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    persist();
    observer?.disconnect();
    window.removeEventListener("resize", reposition);
    host.classList.add("is-closing");
    setTimeout(() => host.remove(), 250);
  };
  function reposition() {
    const notices = document.querySelector(".dg-notifications"),
      height = notices?.getBoundingClientRect().height || 0;
    const offset =
      window.innerWidth < 1100 && height
        ? Math.min(
            height + 42,
            Math.max(12, innerHeight - host.offsetHeight - 12),
          )
        : 20;
    host.style.setProperty("--mood-offset", `${offset}px`);
  }
  // Keep operation notifications and the music controls separately accessible on narrow screens.
  const notices = document.querySelector(".dg-notifications");
  if (notices && window.ResizeObserver) {
    observer = new ResizeObserver(reposition);
    observer.observe(notices);
  }
  window.addEventListener("resize", reposition, { passive: true });
  reposition();
  const status = (text) => {
    const node = host.querySelector("[data-mood-status]");
    if (node) node.textContent = text;
  };
  function updatePlayer() {
    if (state.mode !== "player" || !host.isConnected) return;
    const playing = audible && !audio.paused && !audio.ended;
    host.classList.toggle("is-playing", playing);
    const toggle = host.querySelector("[data-mood-toggle]");
    toggle.innerHTML = icon(playing ? "pause" : "play");
    toggle.setAttribute(
      "aria-label",
      playing ? "Musiqini fasiləyə al" : "Musiqini oxut",
    );
    toggle.setAttribute("aria-pressed", String(playing));
    status(
      audio.ended
        ? "Mahnı bitdi · yenidən dinləyə bilərsiniz"
        : playing
          ? "Hazırda səslənir"
          : "Fasilədə · davam etmək üçün oxut",
    );
    persist();
  }
  function play() {
    const id = ++requestId;
    status("Mahnı yüklənir…");
    const promise = audio.play();
    promise
      ?.then(() => {
        if (id === requestId) updatePlayer();
      })
      .catch((error) => {
        if (id !== requestId || !host.isConnected) return;
        updatePlayer();
        status(
          error.name === "NotAllowedError"
            ? "Davam etmək üçün oxutma düyməsinə basın."
            : "Mahnı açıla bilmədi. Yenidən cəhd edə bilərsiniz.",
        );
      });
  }
  function player(mood, resume) {
    const url = config[`${mood}Track`];
    if (!moods[mood] || !safeTrack(url)) return false;
    state = { day, mode: "player", mood, url };
    host.innerHTML = `<section class="dg-mood__card dg-mood__player" aria-label="Musiqi pleyeri"><span class="dg-mood__art">${icon("music-2")}<span class="dg-mood__bars" aria-hidden="true"><i></i><i></i><i></i></span></span><div class="dg-mood__track"><span class="dg-mood__eyebrow">${esc(moods[mood])} · Sənin ritmin</span><strong>${esc(config[`${mood}Title`] || `${moods[mood]} üçün musiqi`)}</strong><span class="dg-mood__status" role="status" data-mood-status></span></div><button class="dg-mood__toggle" type="button" data-mood-toggle aria-label="Musiqini oxut" aria-pressed="false">${icon("play")}</button><div class="dg-mood__volume"><button type="button" data-mood-mute aria-label="Səsi söndür" aria-pressed="${audio.muted}">${icon(audio.muted ? "volume-x" : "volume-2")}</button><label><span class="sr-only">Səs səviyyəsi</span><input type="range" min="0" max="100" value="${Math.round(audio.volume * 100)}" data-mood-volume aria-label="Səs səviyyəsi"></label><output data-mood-percent>${Math.round(audio.volume * 100)}%</output></div><button class="dg-mood__close" type="button" data-mood-close aria-label="Pleyeri bağla və musiqini dayandır">${icon("x")}</button></section>`;
    audio.src = url;
    if (resume?.time > 0)
      audio.addEventListener(
        "loadedmetadata",
        () => {
          try {
            audio.currentTime = Math.min(
              resume.time,
              Math.max(0, (audio.duration || 0) - 0.2),
            );
          } catch {
            /* Some remote streams do not support seeking. */
          }
        },
        { once: true },
      );
    updatePlayer();
    // Restoring a player never grants a fresh visit permission to play audio.
    if (!resume) play();
    return true;
  }
  function prompt() {
    host.innerHTML = `<section class="dg-mood__card" aria-labelledby="dg-mood-title"><div class="dg-mood__heading"><span class="dg-mood__symbol">${icon("music-2")}</span><div><span class="dg-mood__eyebrow">Bir az musiqi, bir az sən</span><h2 id="dg-mood-title">Bu gün necəsiniz?</h2></div><button type="button" class="dg-mood__close" data-mood-close aria-label="Əhval sorğusunu bağla">${icon("x")}</button></div><div class="dg-mood__choices" role="group" aria-label="Əhvalınızı seçin">${Object.entries(
      moods,
    )
      .map(
        ([id, label]) =>
          `<button type="button" data-mood-choice="${id}">${label}</button>`,
      )
      .join(
        "",
      )}<button type="button" data-mood-close>Maraqlanmıram</button></div><p class="dg-mood__note">Seçiminiz əsasında dinləməyiniz üçün mahnı açılacaq. Bunu istədiyiniz zaman dayandıra bilərsiniz.</p><p class="dg-mood__status" role="status" data-mood-status></p></section>`;
  }
  function saveVolume() {
    try {
      window.DigioneLegal?.allows("functional") &&
        localStorage.setItem(
          "digione-music-volume",
          JSON.stringify({ volume: audio.volume, muted: audio.muted }),
        );
    } catch {}
  }
  host.addEventListener("input", (event) => {
    if (event.target.matches("[data-mood-volume]")) {
      audio.volume = Number(event.target.value) / 100;
      host.querySelector("[data-mood-percent]").textContent =
        event.target.value + "%";
      saveVolume();
    }
  });
  host.addEventListener("click", (event) => {
    if (event.target.closest("[data-mood-mute]")) {
      audio.muted = !audio.muted;
      const button = host.querySelector("[data-mood-mute]");
      button.innerHTML = icon(audio.muted ? "volume-x" : "volume-2");
      button.setAttribute("aria-pressed", String(audio.muted));
      button.setAttribute(
        "aria-label",
        audio.muted ? "Səsi aktiv et" : "Səsi söndür",
      );
      saveVolume();
      return;
    }
    if (event.target.closest("[data-mood-close], [data-mood-stop]"))
      return dismiss();
    const choice = event.target.closest("[data-mood-choice]");
    if (choice) {
      if (!player(choice.dataset.moodChoice)) {
        state = { day, mode: "dismissed" };
        persist();
        status(
          "Bu seçim üçün mahnı hələ təyin edilməyib. Başqa seçim edə bilərsiniz.",
        );
      } else if (event.detail === 0)
        host.querySelector("[data-mood-toggle]")?.focus();
      return;
    }
    if (event.target.closest("[data-mood-toggle]")) {
      if (audio.paused) play();
      else {
        requestId++;
        audio.pause();
      }
    }
  });
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dismiss();
  });
  audio.addEventListener("playing", () => {
    audible = true;
    updatePlayer();
  });
  audio.addEventListener("pause", () => {
    audible = false;
    updatePlayer();
  });
  audio.addEventListener("ended", () => {
    audible = false;
    updatePlayer();
  });
  audio.addEventListener("waiting", () => {
    audible = false;
    host.classList.remove("is-playing");
    status("Mahnı yüklənir…");
  });
  audio.addEventListener("error", () => {
    updatePlayer();
    status("Mahnı açıla bilmədi. Yenidən cəhd edə bilərsiniz.");
  });
  audio.addEventListener("timeupdate", () => {
    if (Date.now() - lastSave > 3000) {
      persist();
      lastSave = Date.now();
    }
  });
  window.addEventListener("pagehide", persist);
  if (!(
    saved?.mode === "player" &&
    saved.url === config[`${saved.mood}Track`] &&
    player(saved.mood, saved)
  ))
    prompt();
})();
