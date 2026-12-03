(() => {
  const path = location.pathname;
  if (!["/forgot-password", "/reset-password"].includes(path)) return;
  const root = document.querySelector("[data-account]"),
    api = window.DigioneApi;
  const reset = path === "/reset-password";
  const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
  if (reset) history.replaceState(null, "", path);
  root.innerHTML = `<section class="dg-auth-shell dg-reset-shell"><div class="dg-auth-form-panel"><div class="dg-auth-form-heading"><span class="dg-auth-eyebrow">DİGİONE HESABINIZ</span><h1>${reset ? "Yeni şifrənizi seçin" : "Şifrənizi unutmusunuz?"}</h1><p>${reset ? "Təhlükəsiz və unikal şifrə ilə hesabınızı qoruyun." : "Hesabınıza aid e-poçta 15 dəqiqəlik bərpa linki göndərək."}</p></div><form>${reset ? `<label class="dg-auth-field">Yeni şifrə<input type="password" name="password" autocomplete="new-password" minlength="14" maxlength="128" required></label><label class="dg-auth-field">Şifrəni təsdiqləyin<input type="password" name="confirmPassword" autocomplete="new-password" minlength="14" maxlength="128" required></label>` : `<label class="dg-auth-field">E-poçt ünvanı<input type="email" name="email" autocomplete="email" maxlength="254" required></label>`}<p class="dg-auth-notice" role="status" hidden></p><button class="dg-auth-button dg-auth-submit" type="submit">${reset ? "Şifrəni yenilə" : "Bərpa linkini göndər"}</button></form><p class="dg-auth-switch"><a href="/login">Girişə qayıt</a></p></div></section>`;
  const form = root.querySelector("form"),
    notice = form.querySelector("[role=status]");
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    notice.hidden = true;
    try {
      const body = Object.fromEntries(new FormData(form));
      if (reset) body.token = token;
      const d = await api.request(
        "auth/customer/" + (reset ? "reset-password" : "forgot-password"),
        { method: "POST", body },
      );
      notice.textContent = reset
        ? "Şifrəniz yeniləndi. Giriş səhifəsi açılır…"
        : d.message;
      notice.hidden = false;
      if (reset) setTimeout(() => location.assign("/login"), 1200);
    } catch (error) {
      notice.textContent = error.message;
      notice.hidden = false;
    } finally {
      button.disabled = false;
    }
  };
})();
