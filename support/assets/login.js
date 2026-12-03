(() => {
  "use strict";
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
  if (new URLSearchParams(location.search).get("google")) {
    error.textContent =
      "Google təsdiqi alınmadı. Təyin edilmiş Gmail hesabınızla yenidən daxil olun.";
    error.hidden = false;
  }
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
      if (result.googleRequired && result.url) location.assign(result.url);
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      button.disabled = false;
    }
  };
})();
