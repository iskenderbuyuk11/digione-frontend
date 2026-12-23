(() => {
  "use strict";
  try {
    document.body.dataset.theme = localStorage.getItem("digione-support-theme") ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch {}
  const ui = window.DigioneSupportUI,
    form = document.querySelector("[data-login]"),
    error = document.querySelector("[data-error]");
  document.querySelector("[data-arrow]").innerHTML = ui.icon("arrow-right");
  document.querySelector("[data-chat-art]").innerHTML =
    ui.icon("messages-square");
  ui.request("support/session")
    .then((d) => {
      if (d.operator) location.replace("/support-admin");
    })
    .catch(() => {});
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    error.hidden = true;
    try {
      const result = await ui.request("support/login", {
        method: "POST",
        body: {
          email: form.elements.email.value,
          password: form.elements.password.value,
        },
      });
      form.elements.password.value = "";
      if (result.ok) location.assign("/support-admin");
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  };
})();
