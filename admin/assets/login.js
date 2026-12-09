import { api } from "./api.js?v=part2-20261209-r1";
const form = document.querySelector("[data-login-form]");
let setup = false,
  challenge = "";
const error = document.querySelector("[data-error]");
const button = document.querySelector("[data-submit]");
try {
  const session = await api("auth/admin/session");
  if (session.admin && !session.mfaLoginRequired)
    location.replace(
      session.mfaEnrollmentRequired ? "/admin/mfa-enroll" : "/admin",
    );
  setup = session.needsSetup;
  if (setup) {
    document.querySelector("[data-setup-fields]").hidden = false;
    document.querySelector("[data-login-title]").textContent =
      "İlk administratoru yarat";
    document.querySelector("[data-login-description]").textContent =
      "Birdəfəlik açarla öz hesabını yarat. Şifrə ən azı 14 simvol olmalıdır.";
    button.textContent = "Administrator hesabını yarat";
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
    const result = await api(
      "auth/admin/" + (challenge ? "mfa-login" : setup ? "setup" : "login"),
      {
        method: "POST",
        body: challenge ? { challenge, code: values.code } : values,
      },
    );
    if (result.mfaRequired) {
      challenge = result.challenge;
      document.querySelector("[data-credentials]").hidden = true;
      document.querySelector("[data-setup-fields]").hidden = true;
      document.querySelector("[data-mfa-fields]").hidden = false;
      document.querySelector("[data-login-title]").textContent =
        "İki mərhələli təsdiq";
      button.textContent = "Təsdiqlə";
      form.elements.code.focus();
    } else
      location.assign(
        result.mfaEnrollmentRequired ? "/admin/mfa-enroll" : "/admin",
      );
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});
