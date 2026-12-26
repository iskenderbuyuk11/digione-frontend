/* One site track. Only a trusted gesture may start a new visit. */
(() => {
  "use strict";
  const config = window.DigioneSite?.mood;
  if (!config?.enabled || document.querySelector(".dg-mood")) return;
  const field = ["super", "medium", "bad"].find((name) => {
    const url = config[name + "Track"];
    return typeof url === "string" && !/[\s\\]/.test(url) &&
      /^(?:https:\/\/[^\s]+|\/(?:uploads\/audio|assets\/audio)\/[^\s?#]+)\.mp3(?:\?[^\s]*)?$/i.test(url);
  });
  if (!field) return;
  const url = config[field + "Track"];
  const key = "digione-site-music-v1";
  const volumeKey = "digione-music-volume";
  let saved, preferences;
  try {
    saved = JSON.parse(sessionStorage.getItem(key));
    if (window.DigioneLegal?.allows("functional"))
      preferences = JSON.parse(localStorage.getItem(volumeKey));
  } catch { /* Storage is optional. */ }
  if (saved?.url !== url) saved = null;

  const icon = (name) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const host = document.createElement("div");
  host.className = "dg-mood";
  host.innerHTML = `
    <button type="button" class="dg-mobile-icon dg-mood__trigger" aria-label="Musiqi" aria-expanded="false" aria-controls="dg-music">
      ${icon("music-2")}<span aria-hidden="true"><i></i><i></i><i></i></span>
    </button>
    <section id="dg-music" aria-label="Musiqi pleyeri" hidden>
      <strong></strong>
      <button type="button" data-mood-close aria-label="Yığışdır">${icon("x")}</button>
      <button type="button" data-mood-toggle aria-label="Musiqini oxut">${icon("play")}</button>
      <input type="range" min="0" max="100" aria-label="Səs səviyyəsi">
      <button type="button" data-mood-mute></button>
      <small role="status"></small>
    </section>`;
  const find = (selector) => host.querySelector(selector);
  const trigger = find(".dg-mood__trigger"), panel = find("section");
  const toggle = find("[data-mood-toggle]"), mute = find("[data-mood-mute]");
  const slider = find("input"), status = find("small");
  find("strong").textContent = config[field + "Title"] || "DIGIONE Musiqi";
  function expand(open) {
    if (host.parentElement?.id === "dg-mobile-drawer") open = true;
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  }
  const mobile = matchMedia("(max-width: 768px)");
  function mount() {
    const drawer = mobile.matches && document.getElementById("dg-mobile-drawer");
    if (drawer) {
      drawer.append(host);
      expand(true);
      return;
    }
    const target = document.querySelector(".dg-actions");
    const profile = target?.querySelector(":scope > .dg-auth-entry, :scope > .dg-register");
    if (profile) profile.before(host);
    else (target || document.querySelector(".dg-header__inner") || document.body).prepend(host);
    expand(false);
    trigger.title = "Musiqi pleyeri";
  }
  mount();
  mobile.addEventListener("change", mount);

  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  audio.src = url;
  let volume = Math.max(0, Math.min(1, Number.isFinite(preferences?.volume)
    ? preferences.volume : (Number(config.volume ?? 30) || 0) / 100));
  let ducked = false, manualPause = saved?.paused === true;
  let lastSave = 0, attempt = 0, armed = !manualPause;
  audio.muted = preferences?.muted === true;
  function applyVolume(save = false) {
    audio.volume = volume * (ducked ? 0.25 : 1);
    slider.value = Math.round(volume * 100);
    const silent = audio.muted || !volume;
    mute.innerHTML = icon(silent ? "volume-x" : "volume-2");
    mute.setAttribute("aria-label", silent ? "Səsi aç" : "Səsi söndür");
    host.classList.toggle("is-muted", silent);
    if (save) {
      try {
        if (window.DigioneLegal?.allows("functional"))
          localStorage.setItem(volumeKey, JSON.stringify({volume, muted: audio.muted}));
      } catch { /* Storage is optional. */ }
    }
  }
  applyVolume();
  document.addEventListener("digione:notification-sound", (event) => {
    ducked = Boolean(event.detail?.active);
    applyVolume();
  });
  slider.addEventListener("input", () => {
    volume = Number(slider.value) / 100;
    audio.muted = false;
    applyVolume(true);
  });
  mute.addEventListener("click", () => {
    if (!volume) {
      volume = 0.3;
      audio.muted = false;
    } else audio.muted = !audio.muted;
    applyVolume(true);
  });

  let resume = Number(saved?.time) || 0;
  audio.addEventListener("loadedmetadata", () => {
    if (resume > 0 && resume < audio.duration) audio.currentTime = resume;
    resume = 0;
  }, {once: true});
  function persist() {
    lastSave = Date.now();
    try {
      sessionStorage.setItem(key, JSON.stringify({
        url, paused: manualPause, time: resume || audio.currentTime,
      }));
    } catch { /* Playback also works in private browsing. */ }
  }
  function render() {
    const playing = !audio.paused && !audio.error;
    host.classList.toggle("is-playing", playing);
    toggle.innerHTML = icon(playing ? "pause" : "play");
    toggle.setAttribute("aria-label", playing ? "Fasilə ver" : "Musiqini oxut");
    trigger.setAttribute("aria-label", playing ? "Musiqi səslənir, idarə et" : "Musiqi");
  }
  function play() {
    const id = ++attempt;
    manualPause = armed = false;
    status.textContent = "";
    if (audio.error) audio.load();
    audio.play().catch((error) => {
      if (id !== attempt) return;
      armed = error.name === "NotAllowedError";
      status.textContent = armed ? "Oxut düyməsinə toxunun." : "Mahnı açılmadı. Yenidən cəhd edin.";
      render();
    });
    render();
    persist();
  }
  toggle.addEventListener("click", () => {
    if (audio.paused || audio.error) return play();
    attempt++;
    manualPause = true;
    armed = false;
    audio.pause();
    render();
    persist();
  });
  trigger.addEventListener("click", () => expand(panel.hidden));
  find("[data-mood-close]").addEventListener("click", () => {
    expand(false);
    trigger.focus();
  });
  document.addEventListener("click", (event) => {
    if (!host.contains(event.target)) expand(false);
    if (event.isTrusted && armed && !panel.contains(event.target)) play();
  }, true);
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden && !mobile.matches) {
      expand(false);
      trigger.focus();
    }
  });
  host.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !host.contains(event.relatedTarget)) expand(false);
  });
  audio.addEventListener("playing", render);
  audio.addEventListener("pause", render);
  audio.addEventListener("timeupdate", () => {
    if (Date.now() - lastSave > 3000) persist();
  });
  window.addEventListener("pagehide", persist);
  // A browser may require another gesture after a full page navigation.
  if (saved && armed) play();
})();
