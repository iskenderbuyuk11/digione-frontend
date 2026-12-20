import { adminPath, api } from "./api.js?v=30c70c0169cd";
const status = document.querySelector("[data-status]"),
  setup = document.querySelector("[data-setup]"),
  enable = document.querySelector("[data-enable]");
try {
  const s = await api("auth/admin/session");
  if (!s.admin || s.mfaLoginRequired) location.replace(adminPath("login"));
} catch (e) {
  status.textContent = e.message;
}
document.querySelector("[data-theme-toggle]").onclick = () => {
  const r = document.documentElement;
  r.dataset.adminTheme = r.dataset.adminTheme === "dark" ? "light" : "dark";
};
setup.onsubmit = async (e) => {
  e.preventDefault();
  const b = setup.querySelector("button");
  b.disabled = true;
  status.textContent = "QR kod hazırlanır…";
  try {
    const d = await api("auth/admin/mfa/setup", {
      method: "POST",
      body: { password: setup.elements.password.value },
    });
    setup.elements.password.value = "";
    document.querySelector("[data-qr]").src = d.qr;
    document.querySelector("[data-secret]").textContent = d.secret;
    document.querySelector("[data-enable-section]").hidden = false;
    setup.hidden = true;
    enable.elements.code.focus();
    status.textContent = "Authenticator tətbiqində göstərilən kodu daxil et.";
  } catch (e) {
    status.textContent = e.message;
  } finally {
    b.disabled = false;
  }
};
enable.onsubmit = async (e) => {
  e.preventDefault();
  const b = enable.querySelector("button");
  b.disabled = true;
  try {
    const d = await api("auth/admin/mfa/enable", {
      method: "POST",
      body: { code: enable.elements.code.value },
    });
    document.querySelector("[data-enable-section]").hidden = true;
    document.querySelector("[data-recovery]").hidden = false;
    document.querySelector("[data-codes]").textContent =
      d.recoveryCodes.join("\n");
    document.querySelector("[data-secret]").textContent = "";
    document.querySelector("[data-qr]").removeAttribute("src");
    status.textContent = "İki mərhələli təsdiq aktivləşdirildi.";
  } catch (e) {
    status.textContent = e.message;
  } finally {
    b.disabled = false;
  }
};
document.querySelector("[data-logout]").onclick = async () => {
  await api("auth/admin/logout", { method: "POST" });
  location.replace(adminPath("login"));
};
