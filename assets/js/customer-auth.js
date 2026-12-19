(() => {
  "use strict";
  const api = window.DigioneApi;
  if (!api) return;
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
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=customer-profile#${name}"></use></svg>`;
  // A referral belongs to this browser's registration journey, not an existing account.
  const referralKey = "digione:pending-referral";
  const validReferral = (v) => /^[a-f0-9]{24}$/i.test(v || "");
  function saveReferral(value) {
    try {
      if (value && validReferral(value)) sessionStorage.setItem(referralKey, JSON.stringify({ code: value.toLowerCase(), expires: Date.now() + 7 * 86400000 }));
      else sessionStorage.removeItem(referralKey);
    } catch {}
  }
  function pendingReferral() {
    const explicit = new URLSearchParams(location.search).get("ref");
    if (explicit !== null) return explicit.slice(0, 200);
    try {
      const saved = JSON.parse(sessionStorage.getItem(referralKey) || "null");
      if (saved?.expires > Date.now() && validReferral(saved.code)) return saved.code;
      sessionStorage.removeItem(referralKey);
    } catch {}
    return "";
  }
  const incomingReferral = new URLSearchParams(location.search).get("ref");
  if (incomingReferral !== null) saveReferral(incomingReferral);
  const routes = ["/login", "/register", "/daxil-ol", "/qeydiyyat"];
  const isRegister = () =>
    ["/register", "/qeydiyyat"].includes(location.pathname);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let mounted = null,
    customer = null;
  const trigger = document.querySelector(".dg-header .dg-register");
  const avatarMarkup = (user) => {
    const initials = user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => [...n][0])
      .join("")
      .toLocaleUpperCase("az-AZ");
    let photo =
      typeof user.avatar === "string" &&
      /^\/(?:uploads|assets)\/[a-zA-Z0-9_./-]+$/.test(user.avatar)
        ? window.DigioneRuntime?.asset(user.avatar) || user.avatar
        : "";
    if (!photo && typeof user.avatar === "string") {
      try {
        const url = new URL(user.avatar);
        if (
          url.protocol === "https:" &&
          /^lh\d+\.googleusercontent\.com$/.test(url.hostname) &&
          !url.port &&
          !url.username &&
          !url.password
        )
          photo = url.href;
      } catch {
        /* Keep initials for invalid or unsupported avatar URLs. */
      }
    }
    return `<span class="dg-user-avatar" data-initials="${esc(initials)}">${photo ? `<img src="${esc(photo)}" alt="" width="40" height="40">` : esc(initials)}</span>`;
  };
  document.addEventListener(
    "error",
    (e) => {
      if (
        e.target instanceof HTMLImageElement &&
        e.target.parentElement?.classList.contains("dg-user-avatar")
      ) {
        const parent = e.target.parentElement;
        parent.textContent = parent.dataset.initials;
      }
    },
    true,
  );
  let setOpen = () => {};
  if (trigger) {
    const wrap = document.createElement("div");
    wrap.className = "dg-auth-entry";
    trigger.before(wrap);
    wrap.append(trigger);
    const pop = document.createElement("section");
    pop.className = "dg-auth-popover";
    pop.id = "dg-auth-popover";
    pop.setAttribute("aria-label", "Hesaba giriş");
    pop.inert = true;
    pop.innerHTML = `<span class="dg-auth-popover__mark">${icon("user-round-plus")}</span><p>Daha çox funksiyanın kilidini açmaq üçün hesabınıza daxil olun və ya qeydiyyatdan keçin.</p><div><a class="dg-auth-button" href="/register">Qeydiyyat</a><a class="dg-auth-button dg-auth-button--secondary" href="/login">Giriş et</a></div>`;
    wrap.append(pop);
    trigger.href = "/register";
    trigger.setAttribute("aria-haspopup", "true");
    trigger.setAttribute("aria-controls", pop.id);
    trigger.setAttribute("aria-expanded", "false");
    let timer;
    setOpen = (open) => {
      clearTimeout(timer);
      open = !!open;
      wrap.classList.toggle("is-open", open);
      pop.inert = !open;
      trigger.setAttribute("aria-expanded", String(open));
    };
    wrap.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") setOpen(true);
    });
    wrap.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      timer = setTimeout(() => setOpen(false), 150);
    });
    wrap.addEventListener("focusin", (e) => {
      if (
        e.target !== trigger ||
        matchMedia("(hover: hover) and (pointer: fine)").matches
      )
        setOpen(true);
    });
    wrap.addEventListener("focusout", (e) => {
      if (!wrap.contains(e.relatedTarget)) setOpen(false);
    });
    trigger.addEventListener("click", (e) => {
      if (
        customer &&
        matchMedia("(hover: hover) and (pointer: fine)").matches
      ) {
        e.preventDefault();
        setOpen(true);
        return;
      }
      if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
        e.preventDefault();
        setOpen(!wrap.classList.contains("is-open"));
      }
    });
    trigger.addEventListener("keydown", (e) => {
      if (["ArrowDown", " "].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
        pop.querySelector("a").focus();
      }
    });
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!wrap.contains(e.target)) setOpen(false);
      },
      { passive: true },
    );
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && wrap.classList.contains("is-open")) {
        trigger.focus();
        setOpen(false);
      }
    });
    const guestTrigger = trigger.innerHTML,
      guestPopover = pop.innerHTML;
    let headerVersion = 0;
    function renderHeader(user, overview = null) {
        setOpen(false);
        trigger.classList.toggle("dg-auth-profile", !!user);
        trigger.closest(".dg-header").classList.toggle("has-customer", !!user);
        pop.classList.toggle("dg-user-popover", !!user);
        trigger.href = user ? "/profile" : "/register";
        trigger.setAttribute(
          "aria-label",
          user
            ? `${user.name}, balans ${overview ? ((overview.walletBalanceCents || 0) / 100).toFixed(2) : "yüklənir"} manat`
            : "Qeydiyyat",
        );
        trigger.setAttribute("aria-haspopup", "true");
        pop.setAttribute(
          "aria-label",
          user ? "Şəxsi hesab menyusu" : "Hesaba giriş",
        );
        if (!user) {
          trigger.innerHTML = guestTrigger;
          pop.innerHTML = guestPopover;
          trigger.dataset.authReady = "true";
          return;
        }
        const amount = overview
          ? ((overview.walletBalanceCents || 0) / 100)
              .toFixed(2)
              .replace(".", ",") + " ₼"
          : "— ₼";
        trigger.innerHTML = `${avatarMarkup(user)}<span class="dg-user-summary"><strong>${esc(user.name.split(/\s+/)[0])}</strong><small>${amount}</small></span>${icon("chevron-down")}${overview?.unreadNotifications ? `<b class="dg-user-unread" aria-label="${overview.unreadNotifications} oxunmamış bildiriş">${overview.unreadNotifications > 99 ? "99+" : overview.unreadNotifications}</b>` : ""}`;
        pop.innerHTML = `<div class="dg-user-card">${avatarMarkup(user)}<div><strong>${esc(user.name)}</strong><span>${esc(user.email)}</span></div></div><nav class="dg-user-menu" aria-label="Şəxsi hesab bölmələri">${[
          ["balance", "Balansım", "wallet-cards"],
          ["profile", "Profilim", "user-round-plus"],
          ["orders", "Sifarişlərim", "package-check"],
          ["payments", "Ödənişlərim", "wallet-cards"],
          ["notifications", "Bildirişlər", "mail"],
          ["favorites", "Favorilər", "heart"],
          ["rewards", "Mükafatlar", "gift"],
          ["bonuses", "Bonuslarım", "gift"],
          ["legal", "Müqavilələr və məxfilik", "shield-check"],
          ["settings", "Tənzimləmələr", "settings"],
        ]
          .map(
            ([id, label, glyph]) =>
              `<a href="${["balance", "favorites", "bonuses", "rewards"].includes(id) ? "/" + id : id === "settings" ? "/profile" : "/profile" + (id === "profile" ? "" : "?tab=" + id)}">${icon(glyph)}<span>${label}</span>${id === "balance" ? `<b>${amount}</b>` : id === "notifications" && overview?.unreadNotifications ? `<b class="dg-user-menu__count">${overview.unreadNotifications}</b>` : icon("chevron-right")}</a>`,
          )
          .join(
            "",
          )}<a class="dg-streamer-link" href="${esc(window.DigioneRuntime?.api("streamer/launch") || "/api/streamer/launch")}"><svg class="dg-icon" aria-hidden="true"><use href="/streamer-assets/icons.svg#signal"></use></svg><span><strong>Yayımçı paneli</strong><small>Yayımlarında Digione ilə fərqlən</small></span><b>STREAMER</b></a><button type="button" class="dg-user-logout" data-user-logout>${icon("log-out")}<span>Çıxış</span></button></nav>`;
        trigger.dataset.authReady = "true";
    }
    async function updateHeader() {
      const version = ++headerVersion;
      try {
        const user = await api.session();
        if (version !== headerVersion) return;
        customer = user;
        if (user) saveReferral("");
        renderHeader(user);
        if (!user) return;
        let overview = null;
        try {
          overview = await api.request("customer/overview");
        } catch {}
        if (version !== headerVersion) return;
        renderHeader(user, overview);
      } catch {
        if (version !== headerVersion) return;
        customer = null;
        renderHeader(null);
      }
    }
    pop.addEventListener("click", async (e) => {
      const button = e.target.closest("[data-user-logout]");
      if (!button) return;
      button.disabled = true;
      try {
        await api.request("auth/customer/logout", { method: "POST" });
        await api.refreshSession();
        setOpen(false);
        document.dispatchEvent(new Event("digione:auth-change"));
        location.assign("/");
      } catch (error) {
        button.disabled = false;
        button.textContent = "Yenidən yoxlayın";
        button.title = error.message;
      }
    });
    document.addEventListener("digione:auth-change", updateHeader);
    updateHeader();
  }
  const fallback = [
    ["Steam", "assets/images/products/steam-400.webp"],
    ["PUBG Mobile", "assets/images/products/pubg-400.webp"],
    ["PlayStation", "assets/brands/playstation.svg"],
    ["ChatGPT", "assets/images/ai/chatgpt-plus.svg"],
    ["Netflix", "assets/images/catalog/cinema-400.webp"],
    ["Spotify", "assets/images/hero/subscriptions-640.webp"],
    ["Valorant", "assets/images/products/valorant-400.webp"],
    ["Roblox", "assets/images/products/roblox-400.webp"],
  ];
  function visual() {
    const products = window.DigioneProducts || [];
    const items = fallback.map(([name, image]) => {
      const p = products.find((p) =>
        p.name?.toLowerCase().includes(name.toLowerCase()),
      );
      return { name, image: p?.image || image };
    });
    const columns = Array.from({ length: 3 }, (_, i) => {
      const group = Array.from(
        { length: 4 },
        (_, j) => items[(i + j * 3) % items.length],
      )
        .map(
          (p) =>
            `<div class="dg-auth-art-card"><img src="${esc(p.image.startsWith("https://") ? p.image : "/" + p.image.replace(/^\//, ""))}" alt="" width="200" height="240" decoding="async"><span>${esc(p.name)}</span></div>`,
        )
        .join("");
      return `<div class="dg-auth-rail"><div class="dg-auth-rail-group">${group}</div><div class="dg-auth-rail-group">${group}</div><div class="dg-auth-rail-group">${group}</div></div>`;
    }).join("");
    return `<aside class="dg-auth-visual" aria-hidden="true"><div class="dg-auth-art">${columns}</div><div class="dg-auth-visual__veil"></div><div class="dg-auth-signature" data-logo-theme="dark"><img class="dg-logo " data-digione-logo="wordmark" src="/assets/brands/digione-wordmark-dark.png?v=holiday-20261209" width="1208" height="218" alt="Digione"><p>Rəqəmsal dünya<br>bir klik uzaqlıqda</p></div></aside>`;
  }
  const field = (name, label, type = "text", attrs = "") =>
    `<div class="dg-auth-field" data-auth-field="${name}"><label for="dg-auth-${name}">${label}</label><div class="dg-auth-input-wrap"><input id="dg-auth-${name}" name="${name}" type="${type}" ${attrs} aria-describedby="dg-auth-${name}-error">${type === "password" ? `<button type="button" class="dg-auth-eye" data-auth-eye aria-label="Şifrəni göstər" aria-pressed="false">${icon("eye")}</button>` : ""}</div><small id="dg-auth-${name}-error" data-error="${name}" hidden></small></div>`;
  const google = () =>
    `<button class="dg-auth-button dg-auth-google" type="button" data-auth-google disabled aria-describedby="dg-auth-google-note"><img src="/assets/brands/google.png" width="18" height="18" alt="">Google ilə davam et</button><small class="dg-auth-service-note" id="dg-auth-google-note" data-google-note>Google bağlantısı yoxlanılır…</small>`;
  const divider = (text) =>
    `<div class="dg-auth-divider"><span>${text}</span></div>`;
  function mount(root, options = {}) {
    mounted = { root, options };
    const register = options.mode === "register";
    root.classList.add("dg-auth-host");
    document.title = register ? "Qeydiyyat — Digione.az" : "Giriş — Digione.az";
    const fields = register
      ? `<div class="dg-auth-names">${field("firstName", "Ad", "text", 'autocomplete="given-name" required minlength="2" maxlength="60" placeholder="Adınız"')}${field("lastName", "Soyad", "text", 'autocomplete="family-name" required minlength="2" maxlength="60" placeholder="Soyadınız"')}</div>${field("email", "E-poçt", "email", 'autocomplete="email" required maxlength="254" placeholder="adiniz@example.com"')}<div class="dg-auth-field" data-auth-field="phone"><label for="dg-auth-phone">Telefon nömrəsi</label><div class="dg-auth-phone"><select name="countryCode" aria-label="Ölkə kodu" autocomplete="tel-country-code"><option value="+994">AZ +994</option><option value="+90">TR +90</option><option value="+1">US +1</option><option value="+44">UK +44</option><option value="+49">DE +49</option><option value="+7">KZ +7</option></select><input id="dg-auth-phone" name="phone" type="tel" autocomplete="tel-national" inputmode="tel" maxlength="20" required placeholder="50 123 45 67" aria-describedby="dg-auth-phone-error"></div><small id="dg-auth-phone-error" data-error="phone" hidden></small></div>${field("password", "Şifrə", "password", 'autocomplete="new-password" minlength="14" maxlength="128" required placeholder="Ən azı 14 simvol"')}<div class="dg-auth-strength" data-strength="0"><span></span><span></span><span></span><span></span><small data-strength-label>Ən azı 14 simvol istifadə edin.</small></div>${field("referral", "Dəvət kodu (istəyə bağlı)", "text", 'autocomplete="off" maxlength="24" placeholder="Dəvət kodun varsa yaz"')}<div class="dg-auth-consent"><label><input name="terms" type="checkbox" required aria-describedby="dg-auth-terms-error"><span><a href="/melumat/topic=terms" target="_blank" rel="noopener">İstifadə şərtlərini</a> və <a href="/melumat/topic=privacy" target="_blank" rel="noopener">məxfilik siyasətini</a> qəbul edirəm.</span></label><small id="dg-auth-terms-error" data-error="terms" hidden></small></div>`
      : `${field("email", "E-poçt", "email", 'autocomplete="username" required maxlength="254" placeholder="adiniz@example.com"')}${field("password", "Şifrə", "password", 'autocomplete="current-password" required maxlength="128" placeholder="Şifrənizi daxil edin"')}<div class="dg-auth-options"><label><input type="checkbox" name="remember">Məni xatırla</label><button type="button" data-auth-forgot>Şifrəmi unutdum</button></div>`;
    root.innerHTML = `<section class="dg-auth-shell ${register ? "is-register" : ""}"><div class="dg-auth-form-panel"><div class="dg-auth-form-heading"><span class="dg-auth-eyebrow">${icon("shield-check")}DİGİONE HESABINIZ</span><h1>${register ? "Hesabınızı yaradın" : "Hesabınıza daxil olun"}</h1><p>${register ? "Rəqəmsal dünyaya ilk addımınızı atın." : "Digione.az-a yenidən xoş gəlmisiniz!"}</p></div>${register ? google() + divider("və ya e-poçt ilə") : ""}<form data-account-auth="${register ? "register" : "login"}" novalidate>${fields}<p class="dg-auth-notice" data-auth-notice hidden role="alert"></p><button class="dg-auth-button dg-auth-submit" type="submit"><span>${register ? "Qeydiyyatdan keç" : "Giriş et"}</span><span class="dg-auth-spinner" aria-hidden="true"></span></button></form>${register ? "" : divider("və ya") + google()}<p class="dg-auth-switch">${register ? "Artıq hesabınız var?" : "Hesabınız yoxdur?"} <a href="${register ? "/login" : "/register"}" data-auth-switch>${register ? "Giriş et" : "Qeydiyyatdan keçin"}</a></p></div>${visual()}</section>`;
    const form = root.querySelector("form"),
      notice = form.querySelector("[data-auth-notice]");
    if (register) {
      form.elements.referral.value = pendingReferral();
      form.elements.referral.addEventListener("input", () => {
        const value = form.elements.referral.value.trim();
        saveReferral(value);
        const url = new URL(location.href);
        if (url.searchParams.has("ref")) {
          url.searchParams.delete("ref");
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
      });
    }
    const googleButton = root.querySelector("[data-auth-google]");
    const googleNote = root.querySelector("[data-google-note]");
    api
      .request("auth/google/status")
      .then((status) => {
        if (!googleButton.isConnected) return;
        googleButton.disabled = !status.available;
        if (status.available) {
          googleNote.innerHTML = register
            ? "Google ilə davam etmək üçün aşağıdakı istifadə şərtlərini qəbul edin."
            : "Google ilə giriş müqavilələri avtomatik qəbul etmir. Cari versiyanı qəbul etməmisinizsə, ayrıca təsdiq tələb olunacaq.";
        } else googleNote.textContent = "Google ilə giriş hazırda aktiv deyil.";
      })
      .catch(() => {
        if (googleNote.isConnected)
          googleNote.textContent =
            "Google bağlantısı alınmadı. E-poçt ilə davam edə bilərsən.";
      });
    const googleMessage = {
      cancelled:
        "Google ilə giriş ləğv edildi. İstədiyin zaman yenidən yoxlaya bilərsən.",
      expired: "Google girişinin vaxtı bitib. Düyməyə basıb yenidən yoxla.",
      failed: "Google hesabını təsdiqləmək mümkün olmadı. Yenidən yoxla.",
      unavailable: "Google ilə giriş hazırda aktiv deyil.",
      blocked:
        "Bu hesaba giriş məhdudlaşdırılıb. Müştəri dəstəyi ilə əlaqə saxla.",
      conflict:
        "Bu Google hesabı başqa hesaba bağlıdır. E-poçt və şifrə ilə daxil ol.",
      link_required:
        "Bu e-poçtla hesabın artıq var. Google hesabını bağlamaq üçün bir dəfə həmin e-poçt və sayt şifrənlə daxil ol. Sonrakı girişlərdə Google düyməsindən istifadə edə biləcəksən.",
      registration_disabled: "Hazırda yeni hesabların qeydiyyatı bağlıdır.",
      referral_invalid: "Dəvət kodu artıq aktiv deyil. Kodu yoxlayıb yenidən qeydiyyatdan keçin.",
      terms_required: "Google ilə qeydiyyat üçün istifadə şərtlərini qəbul et.",
    }[new URLSearchParams(location.search).get("google")];
    if (googleMessage) {
      notice.textContent = googleMessage;
      notice.hidden = false;
    }
    googleButton.onclick = async () => {
      notice.hidden = true;
      if (register && form.elements.referral.value.trim() &&
        !/^[a-f0-9]{24}$/i.test(form.elements.referral.value.trim())) {
        showField("referral", "24 simvolluq dəvət kodunu yoxlayın.");
        form.elements.referral.focus();
        return;
      }
      if (register && !form.elements.terms.checked) {
        showField(
          "terms",
          "Google ilə davam etmək üçün istifadə şərtlərini qəbul edin.",
        );
        form.elements.terms.focus();
        return;
      }
      googleButton.disabled = true;
      googleButton.setAttribute("aria-busy", "true");
      try {
        const response = await api.request("auth/google/start", {
          method: "POST",
          body: {
            next: new URLSearchParams(location.search).get("next") || "/",
            mode: register ? "register" : "login",
            terms: !register || form.elements.terms.checked,
            referral: register ? form.elements.referral.value.trim().toLowerCase() : (pendingReferral() || null),
          },
        });
        const url = new URL(response.url);
        if (url.origin !== "https://accounts.google.com")
          throw new Error("Google ünvanı etibarlı deyil.");
        location.assign(url.href);
      } catch (error) {
        notice.textContent = error.message;
        notice.hidden = false;
        googleButton.disabled = false;
      } finally {
        googleButton.removeAttribute("aria-busy");
      }
    };
    function showField(name, message) {
      const node = form.querySelector(`[data-error="${name}"]`),
        input = form.elements[name];
      if (node) {
        node.textContent = message || "";
        node.hidden = !message;
      }
      input?.setAttribute("aria-invalid", String(!!message));
    }
    function validate() {
      const v = Object.fromEntries(new FormData(form)),
        errors = {};
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email?.trim() || ""))
        errors.email = "Düzgün e-poçt ünvanı daxil edin.";
      if (!v.password) errors.password = "Şifrənizi daxil edin.";
      if (register) {
        for (const [key, label] of [
          ["firstName", "Adınızı"],
          ["lastName", "Soyadınızı"],
        ])
          if (
            !/^[\p{L}\p{M}][\p{L}\p{M}' -]{1,59}$/u.test(v[key]?.trim() || "")
          )
            errors[key] = `${label} düzgün daxil edin (ən azı 2 hərf).`;
        const phone = (v.phone || "").replace(/[ ()-]/g, "");
        if (
          !/^\d{7,12}$/.test(phone) ||
          (v.countryCode === "+994" && phone.length !== 9)
        )
          errors.phone = "Düzgün telefon nömrəsi daxil edin.";
        if ((v.password || "").length < 14)
          errors.password = "Şifrə ən azı 14 simvoldan ibarət olmalıdır.";
        if (!form.elements.terms.checked)
          errors.terms = "Davam etmək üçün şərtləri qəbul edin.";
        if (v.referral?.trim() && !/^[a-f0-9]{24}$/i.test(v.referral.trim()))
          errors.referral = "24 simvolluq dəvət kodunu yoxlayın.";
      }
      return { values: v, errors };
    }
    form.addEventListener("focusout", (e) => {
      if (e.target.name) {
        const { errors } = validate();
        showField(e.target.name, errors[e.target.name]);
      }
    });
    form.addEventListener("input", (e) => {
      if (e.target.name) showField(e.target.name, "");
      if (register && e.target.name === "password") {
        const value = e.target.value;
        let score =
          value.length >= 14
            ? Math.min(
                4,
                1 +
                  Number(
                    /[a-zəöüğışç]/.test(value) && /[A-ZƏÖÜĞIŞÇ]/.test(value),
                  ) +
                  Number(/\d/.test(value)) +
                  Number(/[^\p{L}\p{N}]/u.test(value)),
              )
            : value
              ? 1
              : 0;
        const meter = root.querySelector("[data-strength]");
        meter.dataset.strength = score;
        meter.querySelector("small").textContent =
          value.length < 14
            ? "Ən azı 14 simvol istifadə edin."
            : [
                "",
                "Zəif şifrə",
                "Orta güclü şifrə",
                "Güclü şifrə",
                "Çox güclü şifrə",
              ][score];
      }
    });
    root.querySelector("[data-auth-eye]").onclick = (e) => {
      const input = form.elements.password,
        show = input.type === "password";
      input.type = show ? "text" : "password";
      e.currentTarget.setAttribute(
        "aria-label",
        show ? "Şifrəni gizlət" : "Şifrəni göstər",
      );
      e.currentTarget.setAttribute("aria-pressed", String(show));
      e.currentTarget.innerHTML = icon(show ? "eye-off" : "eye");
    };
    root.querySelector("[data-auth-forgot]")?.addEventListener("click", () => {
      location.assign("/forgot-password");
    });
    root.querySelector("[data-auth-switch]").onclick = (e) => {
      if (!routes.includes(location.pathname)) return;
      e.preventDefault();
      const next = register ? "login" : "register";
      const update = () => {
        history.pushState({}, "", `/${next}${location.search}`);
        mount(root, { ...options, mode: next });
      };
      if (document.startViewTransition && !motion.matches)
        document.startViewTransition(update);
      else update();
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      notice.hidden = true;
      form
        .querySelectorAll("[data-error]")
        .forEach((n) => showField(n.dataset.error, ""));
      const { values, errors } = validate();
      if (Object.keys(errors).length) {
        for (const [name, message] of Object.entries(errors))
          showField(name, message);
        form.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }
      const button = form.querySelector("[type=submit]");
      button.disabled = true;
      form.setAttribute("aria-busy", "true");
      try {
        await api.request(`auth/customer/${register ? "register" : "login"}`, {
          method: "POST",
          body: {
            ...values,
            email: values.email.trim(),
            ...(register
              ? {
                  terms: form.elements.terms.checked,
                  referral: form.elements.referral.value.trim().toLowerCase(),
                }
              : { remember: form.elements.remember.checked }),
          },
        });
        saveReferral("");
        const signedIn = await api.refreshSession();
        if (signedIn?.legalOnly)
          await window.DigioneLegal.ensure("login", { save: true });
        document.dispatchEvent(new Event("digione:auth-change"));
        await window.DigioneNotify?.afterAuth({
          registered: register,
          name: signedIn?.name || "",
          redirect: routes.includes(location.pathname),
        });
        if (options.onSuccess) await options.onSuccess({ registered: register });
        else location.assign("/");
      } catch (error) {
        if (Object.keys(error.fields || {}).length) {
          for (const [name, message] of Object.entries(error.fields))
            showField(name, message);
          form.querySelector('[aria-invalid="true"]')?.focus();
        } else {
          notice.textContent = error.message;
          notice.hidden = false;
          if (error.status === 401)
            showField("password", "E-poçt və ya şifrə yanlışdır.");
        }
      } finally {
        button.disabled = false;
        form.removeAttribute("aria-busy");
      }
    };
  }
  window.addEventListener("popstate", () => {
    if (mounted?.root.isConnected && routes.includes(location.pathname))
      mount(mounted.root, {
        ...mounted.options,
        mode: isRegister() ? "register" : "login",
      });
  });
  window.DigioneAuth = Object.freeze({ mount, avatarMarkup, clearReferral: () => saveReferral("") });
})();
