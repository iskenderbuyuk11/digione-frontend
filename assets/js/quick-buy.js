(() => {
  "use strict";
  const api = window.DigioneApi,
    shop = window.DigioneShop;
  if (!api || !shop) return;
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
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const dialog = document.createElement("dialog");
  dialog.className = "qb-dialog";
  dialog.setAttribute("aria-labelledby", "qb-title");
  dialog.innerHTML = `<div class="qb-header"><div><span class="qb-eyebrow">DEMO ALIŞ</span><h2 id="qb-title" tabindex="-1">Sürətli al</h2></div><button class="qb-close" type="button" data-qb-close aria-label="Sürətli alışı bağla">${icon("x")}</button></div><div data-qb-content></div>`;
  document.body.append(dialog);
  const content = dialog.querySelector("[data-qb-content]"),
    close = dialog.querySelector("[data-qb-close]");
  let quote,
    product,
    opener,
    draft,
    busy = false,
    request = 0,
    controller,
    gameLookup;
  const money = (cents) => shop.formatPrice(cents);
  const note = `<p class="qb-note">${icon("shield-check")}Demo rejimidir. Kartdan pul tutulmur və real məhsul çatdırılmır.</p>`;
  function showError(message) {
    const error = content.querySelector("[data-qb-error]");
    if (error) {
      error.textContent = message;
      error.hidden = false;
    }
  }
  function setBusy(value) {
    busy = value;
    dialog.setAttribute("aria-busy", String(value));
    dialog.querySelectorAll("button,input").forEach((node) => {
      node.disabled = value;
    });
  }
  function summary() {
    return `<div class="qb-product"><span class="qb-product-icon">${icon("shopping-bag")}</span><div><h3>${esc(quote.name)}</h3><p>${money(quote.unitCents)} / ədəd</p></div></div>`;
  }
  function details() {
    gameLookup?.destroy();
    content.innerHTML = `${summary()}<form data-qb-details novalidate><label class="qb-field" for="qb-quantity">Miqdar<input id="qb-quantity" name="quantity" type="number" inputmode="numeric" min="1" max="99" step="1" value="${draft.quantity}" required></label>${quote.requiresPlayerId ? "<div data-qb-lookup></div>" : ""}<label class="qb-terms"><input name="terms" type="checkbox" ${draft.termsAccepted ? "checked" : ""}><span><a href="/melumat/topic=terms" target="_blank" rel="noopener">Alış şərtlərini</a> oxudum və qəbul edirəm.</span></label><div class="qb-total"><span>Yekun məbləğ</span><strong data-qb-total>${money(quote.unitCents * draft.quantity)}</strong></div><p class="qb-error" data-qb-error role="alert" hidden></p><button class="qb-primary" type="submit">Ödənişi tamamla</button>${note}</form>`;
    const form = content.querySelector("form");
    if (quote.requiresPlayerId)
      gameLookup = window.DigioneGame.mountLookup(
        form.querySelector("[data-qb-lookup]"),
        { required: true, game: quote.game || "pubg-mobile" },
      );
    form.elements.quantity.addEventListener("input", () => {
      const quantity = Number(form.elements.quantity.value);
      content.querySelector("[data-qb-total]").textContent =
        Number.isInteger(quantity) && quantity >= 1 && quantity <= 99
          ? money(quote.unitCents * quantity)
          : "—";
    });
    form.onsubmit = (event) => {
      event.preventDefault();
      const previousServer = draft.serverId || "";
      const quantity = Number(form.elements.quantity.value),
        playerId = quote.requiresPlayerId
          ? window.DigioneGame.current(quote.game || "pubg-mobile").playerId
          : "";
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        showError("Miqdar 1–99 arasında tam ədəd olmalıdır.");
        form.elements.quantity.focus();
        return;
      }
      if (quote.requiresPlayerId) {
        try {
          const account = window.DigioneGame.orderAccount(
            quote.game || "pubg-mobile",
          );
          draft.verificationToken = account.verificationToken;
          draft.serverId = account.serverId || "";
        } catch (error) {
          showError(error.message);
          return;
        }
      }
      if (!form.elements.terms.checked) {
        showError("Davam etmək üçün alış şərtlərini qəbul edin.");
        form.elements.terms.focus();
        return;
      }
      const changed =
        draft.quantity !== quantity ||
        draft.playerId !== playerId ||
        previousServer !== (draft.serverId || "");
      draft = {
        ...draft,
        quantity,
        playerId,
        termsAccepted: true,
        idempotencyKey: changed ? crypto.randomUUID() : draft.idempotencyKey,
      };
      try {
        draft.legal = window.DigioneLegal?.collect(
          form.querySelector("[data-legal-context]"),
        );
      } catch (error) {
        showError(error.message);
        return;
      }
      codeStep();
    };
  }
  function codeStep() {
    gameLookup?.destroy();
    content.innerHTML = `${summary()}<div class="qb-selection"><span>${draft.quantity} ədəd${draft.playerId ? ` · ID: ${esc(draft.playerId)}` : ""}</span><strong>${money(quote.unitCents * draft.quantity)}</strong></div><form data-qb-code novalidate><label class="qb-field" for="qb-demo-code">Demo təsdiq kodu<input id="qb-demo-code" name="code" type="text" maxlength="64" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Demo kodunu daxil et" required><small>Sifarişi qəbul etmək üçün demo kodunu daxil et.</small></label><p class="qb-error" data-qb-error role="alert" hidden></p><button class="qb-primary" type="submit">Sifarişi təsdiqlə</button><button class="qb-secondary" type="button" data-qb-back>Geri qayıt</button>${note}</form>`;
    const form = content.querySelector("form");
    content.querySelector("[data-qb-back]").onclick = details;
    form.elements.code.focus();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (busy) return;
      const code = form.elements.code.value.trim();
      if (!code) {
        showError("Demo təsdiq kodunu daxil et.");
        form.elements.code.focus();
        return;
      }
      content.querySelector("[data-qb-error]").hidden = true;
      const submit = form.querySelector('[type="submit"]');
      setBusy(true);
      submit.textContent = "Sifariş yoxlanılır…";
      try {
        const result = await api.request("demo/orders", {
          method: "POST",
          body: {
            legal: draft.legal,
            productId: quote.id,
            quantity: draft.quantity,
            ...(quote.requiresPlayerId
              ? {
                  playerId: draft.playerId,
                  serverId: draft.serverId,
                  verificationToken: draft.verificationToken,
                }
              : {}),
            termsAccepted: true,
            termsVersion: quote.termsVersion,
            expectedUnitCents: quote.unitCents,
            idempotencyKey: draft.idempotencyKey,
            code,
          },
        });
        const order = result.order;
        content.innerHTML = `<div class="qb-success" role="status"><span class="qb-success-icon">${icon("circle-check")}</span><h3>Sifariş qəbul edildi!</h3><p>Demo sifariş nömrən: <strong>${esc(order.number)}</strong></p><div class="qb-receipt"><strong>${esc(order.name)}</strong><span>${order.quantity} ədəd · ${money(order.totalCents)}</span>${order.gameAccount?.playerId ? `<span>Oyunçu ID: ${esc(order.gameAccount.playerId)}</span>` : ""}</div>${note}<button type="button" class="qb-primary" data-qb-done>Bağla</button></div>`;
        content.querySelector("[data-qb-done]").onclick = () => dialog.close();
        content.querySelector("[data-qb-done]").focus();
      } catch (error) {
        showError(error.message || "Sifariş qəbul edilmədi. Yenidən cəhd et.");
        submit.textContent = "Sifarişi təsdiqlə";
      } finally {
        setBusy(false);
      }
    };
  }
  close.onclick = () => {
    if (!busy) dialog.close();
  };
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    if (
      !busy &&
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    request++;
    gameLookup?.destroy();
    controller?.abort();
    if (opener?.isConnected && opener.getClientRects().length) opener.focus();
  });
  window.DigioneQuickBuy = Object.freeze({
    async open(selected, button) {
      if (busy) return;
      const attempt = ++request;
      controller?.abort();
      controller = new AbortController();
      product = selected;
      opener = button;
      quote = null;
      draft = {
        quantity: 1,
        playerId:
          product.requiresPlayerId === true
            ? window.DigioneGame?.current().playerId || ""
            : "",
        termsAccepted: false,
        idempotencyKey: crypto.randomUUID(),
      };
      content.innerHTML = `<p class="qb-loading" role="status">Məhsul məlumatları yoxlanılır…</p>`;
      if (!dialog.open) dialog.showModal();
      try {
        const result = await api.request(
          "demo/checkout/" + encodeURIComponent(product.id),
          { signal: controller.signal },
        );
        if (attempt !== request || !dialog.open) return;
        quote = result;
        details();
        (
          content.querySelector(".pg-lookup input") ||
          content.querySelector("input")
        )?.focus();
      } catch (error) {
        if (attempt === request && dialog.open)
          content.innerHTML = `<p class="qb-error" role="alert">${esc(error.message)}</p>`;
      }
    },
  });
})();
