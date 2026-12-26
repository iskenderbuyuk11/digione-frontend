import { adminPath, api } from "./api.js?v=30c70c0169cd";
const form = document.querySelector("[data-login-form]");
let setup = false,
  challenge = "";
const error = document.querySelector("[data-error]");
const button = document.querySelector("[data-submit]");
const buttonLabel = button.querySelector("[data-submit-label]");
try {
  const session = await api("auth/admin/session");
  if (session.admin && !session.mfaLoginRequired)
    location.replace(
      session.mfaEnrollmentRequired ? adminPath("mfa-enroll") : adminPath(),
    );
  setup = session.needsSetup;
  if (setup) {
    document.querySelector("[data-setup-fields]").hidden = false;
    document.querySelector("[data-login-title]").textContent =
      "İlk administratoru yarat";
    document.querySelector("[data-login-description]").textContent =
      "Birdəfəlik açarla öz hesabını yarat. Şifrə ən azı 14 simvol olmalıdır.";
    buttonLabel.textContent = "Administrator hesabını yarat";
    form.elements.password.autocomplete = "new-password";
  }
} catch (e) {
  error.textContent = e.message;
  error.hidden = false;
  button.disabled = true;
}
document
  .querySelector("[data-toggle-password]")
  .addEventListener("click", (e) => {
    const input = form.elements.password;
    input.type = input.type === "password" ? "text" : "password";
    e.currentTarget.querySelector("use").setAttribute("href",
      "/ui/icons.svg#" + (input.type === "password" ? "eye" : "eye-off"));
    e.currentTarget.setAttribute(
      "aria-label",
      input.type === "password" ? "Şifrəni göstər" : "Şifrəni gizlət",
    );
  });
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.hidden = true;
  button.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    if(challenge && form.elements.devicePassword && !values.devicePassword)
      throw new Error("Yeni cihazı təsdiqləmək üçün şifrənizi yenidən yazın.");
    const result = await api(
      "auth/admin/" + (challenge ? "mfa-login" : setup ? "setup" : "login"),
      {
        method: "POST",
        body: challenge ? { challenge, code: values.code, devicePassword:values.devicePassword, trustDevice:values.trustDevice==="on" } : values,
      },
    );
    if (result.mfaRequired) {
      challenge = result.challenge;
      document.querySelector("[data-credentials]").hidden = true;
      document.querySelector("[data-setup-fields]").hidden = true;
      document.querySelector("[data-mfa-fields]").hidden = false;
      document.querySelector("[data-login-title]").textContent =
        "İki mərhələli təsdiq";
      buttonLabel.textContent = "Təsdiqlə";
      if(result.newDevice) {
        document.querySelector("[data-login-description]").textContent="Yeni cihazdır. Şifrənizi yenidən yazın və təsdiq kodunu daxil edin.";
        document.querySelector("[data-mfa-fields]").insertAdjacentHTML("afterbegin",`<label>Şifrəni təsdiqlə<input type="password" name="devicePassword" autocomplete="current-password" required maxlength="128"></label>
          <label><input name="trustDevice" type="checkbox"> Bu şəxsi cihazı 30 gün yadda saxla</label>`);
        form.elements.devicePassword.focus();
      } else form.elements.code.focus();
    } else
      location.assign(
        result.mfaEnrollmentRequired ? adminPath("mfa-enroll") : adminPath(),
      );
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});
