(() => {
  "use strict";
  const root = document.querySelector("[data-account]");
  const path = location.pathname.replace(/\/$/, "");
  if (!root || !["/login", "/register", "/checkout", "/support"].includes(path))
    return;
  const api = window.DigioneApi;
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
  const money = (n) =>
    (Number(n || 0) / 100).toFixed(2).replace(".", ",") + " ₼";
  const date = (v) =>
    new Date(v).toLocaleString("az-AZ", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Baku",
    });
  const dedicatedAuth = ["/login", "/register"].includes(path);
  let summary, resultTimer, resultVersion = 0, lastResultKey = "", lastResultSignature = "";
  const icon = name => `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  function error(message) {
    const node =
      root.querySelector("[data-account-error]") || document.createElement("p");
    node.dataset.accountError = "";
    node.className = "dg-account-error";
    node.textContent = message;
    if (!node.parentElement) root.prepend(node);
    node.scrollIntoView({ block: "center" });
  }
  function authDestination() {
    try {
      const next = new URL(
        new URLSearchParams(location.search).get("next") || "/",
        location.origin,
      );
      if (
        (next.origin === location.origin &&
          [
            "/profile",
            "/favorites",
            "/rewards",
            "/rewards/wheel",
            "/profil",
            "/balance",
            "/bonuses",
            "/cart",
            "/checkout",
            "/support",
          ].includes(next.pathname)) ||
        (next.origin === location.origin &&
          (/^\/product\/[a-zA-Z0-9%-]+$/.test(next.pathname) ||
            /^\/category\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(next.pathname)))
      )
        return next.pathname + next.search + next.hash;
    } catch {}
    return "/";
  }
  async function load() {
    try {
      if (path === "/support") {
        renderSupport();
        const customer = await api.refreshSession();
        if (customer) supportView(root.querySelector("[data-support-tickets]"));
        return;
      }
      const customer = await api.refreshSession();
      if (dedicatedAuth) {
        if (customer) {
          window.DigioneAuth?.clearReferral?.();
          const params = new URLSearchParams(location.search);
          if (params.get("google") === "success")
            await window.DigioneNotify?.afterAuth({
              registered: params.get("registered") === "1",
              name: customer.name,
              redirect: true,
            });
          location.replace(authDestination());
          return;
        }
        authForm();
        return;
      }
      if (!customer) {
        location.replace(
          "/login?next=" + encodeURIComponent(path + location.search),
        );
        return;
      }
      summary = await api.request("customer/summary");
      root.classList.add("ct-host", "ct-checkout-host");
      root.innerHTML = `<div class="ct-page-heading ct-checkout-heading"><div><h1>Sifarişi tamamla<span>.</span></h1><p>Məhsullarını yoxla və ödəniş üsulunu seç.</p></div><a class="ct-text-link" href="/cart">${icon("arrow-left")} Səbətə qayıt</a></div><div data-account-content></div>`;
      document.title = "Alışı tamamla — Digione.az";
      const content = root.querySelector("[data-account-content]");
      if (path === "/checkout") {
        const params = new URLSearchParams(location.search);
        let order = params.get("order");
        const testPayment = params.get("test");
        // Merchant-panel fallback if the bank returned without the per-order URL.
        // Never infer payment status from a browser redirect.
        if (!order && ["success", "error"].includes(params.get("epoint"))) {
          try {
            const saved = JSON.parse(sessionStorage.getItem("digione-epoint"));
            if (saved?.customer === customer.id && saved.expires > Date.now()) {
              if (saved.topup) return location.replace("/balance?topup=" + encodeURIComponent(saved.id));
              order = saved.id;
            }
          } catch {}
          if (!order) {
            resultContent().innerHTML = window.DigioneCheckoutResult.statusMarkup("unknown");
            return;
          }
          history.replaceState(null, "", "/checkout?order=" + encodeURIComponent(order));
        }
        if (order) await openOrder(order);
        else if (testPayment) await openSandboxPayment(testPayment);
        else if (new URLSearchParams(location.search).has("renewal"))
          await renewalForm(
            content,
            new URLSearchParams(location.search).get("renewal"),
          );
        else checkoutForm(content);
      }
    } catch (e) {
      error(e.message);
    }
  }
  function authForm() {
    window.DigioneAuth.mount(root, {
      mode: path === "/register" ? "register" : "login",
      onSuccess: ({ registered } = {}) => {
        location.assign(
          registered && !new URLSearchParams(location.search).has("next")
            ? "/profile"
            : authDestination(),
        );
      },
    });
  }
  function renderSupport() {
    document.title = "Dəstək — Digione.az";
    root.classList.add("dg-help");
    const next = encodeURIComponent(path + location.search);
    root.innerHTML = `
      <section class="dh-hero">
        <div>
          <h1>Sənə necə kömək edək?</h1>
          <p>Sifariş, ödəniş və ya hesabınla bağlı sualını çatda yaz.</p>
          <button type="button" class="dg-account-button" data-live-chat-open>${icon("message-circle")}Canlı çata qoşul</button>
          <p class="dh-offline">Canlı çat hazırda bağlıdır.</p>
        </div>
        <span class="dh-symbol" aria-hidden="true">${icon("headphones")}</span>
      </section>
      <section aria-label="Əlaqə məlumatları" class="dh-contacts"></section>
      <div data-support-tickets>
        <section class="dg-account-panel">
          <h2>Müraciətlərim</h2>
          <p>Yazılı müraciət göndərmək və əvvəlki cavabları görmək üçün hesabına daxil ol.</p>
          <a class="dg-account-button dg-account-button--secondary" href="/login?next=${esc(next)}">Daxil ol</a>
        </section>
      </div>`;
    const footer = window.DigioneCommunityData?.footer?.contact;
    const contact = footer?.isSample ? {} : footer || {};
    const contacts = root.querySelector(".dh-contacts");
    function showContacts(company = {}) {
      const phone = contact.phone || company.phone;
      const email = contact.email || company.email;
      contacts.innerHTML = [
        ["phone", "Telefon", phone, "tel:" + String(phone).replace(/[^+0-9]/g, "")],
        ["mail", "E-poçt", email, "mailto:" + email],
        ["clock", "İş saatları", contact.hours],
        ["map-pin", "Hüquqi ünvan", company.address],
      ].filter(([, , value]) => value && !/^(?:-|—|n\/a)$/i.test(value.trim()))
        .map(([symbol, title, value, url]) => {
          const tag = url ? "a" : "div";
          return `<${tag} ${url ? `href="${esc(url)}"` : ""}>${icon(symbol)}
            <span><small>${title}</small>${esc(value)}</span></${tag}>`;
        }).join("");
    }
    showContacts();
    window.DigioneLegal?.companyDetails?.().then(({company}) => {
      if (company) showContacts(company);
    }).catch(() => {});
  }
  function supportView(content) {
    content.innerHTML = `<div class="dg-account-grid"><section class="dg-account-panel"><h2>Dəstək müraciəti</h2><form data-support-form><label>Mövzu<input name="subject" required minlength="3" maxlength="160"></label><label>Mesaj<textarea name="message" required minlength="10" maxlength="8000"></textarea></label><button type="submit" class="dg-account-button">Müraciəti göndər</button></form></section><section class="dg-account-panel"><h2>Müraciətlərim</h2><div data-tickets><p>Yüklənir…</p></div></section></div>`;
    const orderRef = new URLSearchParams(location.search).get("order");
    if (orderRef)
      content.querySelector('[name="subject"]').value =
        "Sifariş: " + orderRef.slice(0, 100);
    api
      .request("customer/support")
      .then((d) => {
        const target = root.querySelector("[data-tickets]");
        if (!target) return;
        target.innerHTML = d.items.length
          ? d.items
              .map(
                (t) =>
                  `<article class="dg-account-line"><div><h3>${esc(t.data.subject)}</h3><p>${esc(t.data.message)}</p>${t.data.reply ? `<h3>Dəstək cavabı</h3><p>${esc(t.data.reply)}</p>` : "<small>Cavab gözlənilir.</small>"}<small>${date(t.created_at)}</small></div></article>`,
              )
              .join("")
          : "<p>Müraciətin yoxdur.</p>";
      })
      .catch((e) => error(e.message));
    content.querySelector("[data-support-form]").onsubmit = async (e) => {
      e.preventDefault();
      const b = e.currentTarget.querySelector("button");
      b.disabled = true;
      try {
        await api.request("customer/support", {
          method: "POST",
          body: Object.fromEntries(new FormData(e.currentTarget)),
        });
        await load();
      } catch (e) {
        error(e.message);
        b.disabled = false;
      }
    };
  }
  function checkoutForm(content) {
    let fingerprint = "",
      key = "";
    const controller = window.DigioneCart.mount(content, {
      mode: "checkout",
      summary,
      async onSubmit(payload) {
        const accountKey = (value) => ({
          playerId: value?.playerId || "",
          serverId: value?.serverId || "",
        });
        const canonical = JSON.stringify({
          ...payload,
          customer: summary.customer?.id,
          ...(payload.gameAccount
            ? { gameAccount: accountKey(payload.gameAccount) }
            : {}),
          ...(payload.gameAccounts
            ? {
                gameAccounts: Object.fromEntries(
                  Object.entries(payload.gameAccounts)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([game, value]) => [game, accountKey(value)]),
                ),
              }
            : {}),
        });
        // Store a fingerprint instead of persisting selected player IDs or expiring verification tokens.
        const nextFingerprint = crypto.subtle
          ? Array.from(
              new Uint8Array(
                await crypto.subtle.digest(
                  "SHA-256",
                  new TextEncoder().encode(canonical),
                ),
              ),
              (byte) => byte.toString(16).padStart(2, "0"),
            ).join("")
          : canonical;
        if (fingerprint !== nextFingerprint) {
          fingerprint = nextFingerprint;
          try {
            const saved = JSON.parse(
              sessionStorage.getItem("digione-pending-order") || "null",
            );
            key =
              saved?.fingerprint === fingerprint
                ? saved.key
                : crypto.randomUUID();
            sessionStorage.setItem(
              "digione-pending-order",
              JSON.stringify({ fingerprint, key }),
            );
          } catch {
            key = crypto.randomUUID();
          }
        }
        if (payload.paymentMethod === "sandbox") {
          const simulated = await api.request("customer/sandbox-payments", {
            method: "POST",
            body: { ...payload, idempotencyKey: key },
          });
          try {
            sessionStorage.removeItem("digione-pending-order");
          } catch {}
          controller.destroy();
          const remaining = window.DigioneShop.getCart();
          for (const item of payload.items) {
            const quantity = (remaining[item.id] || 0) - item.quantity;
            if (quantity > 0) remaining[item.id] = quantity;
            else delete remaining[item.id];
          }
          window.DigioneShop.setCart(remaining);
          history.replaceState(
            null,
            "",
            "/checkout?test=" + encodeURIComponent(simulated.testPayment.id),
          );
          await openSandboxPayment(simulated.testPayment.id);
          return;
        }
        const result = await api.request("customer/orders", {
          method: "POST",
          body: { ...payload, idempotencyKey: key },
        });
        if (result.order.payment_method === "epoint" && result.redirectUrl) {
          try {
            sessionStorage.setItem("digione-epoint", JSON.stringify({
              id: result.order.id, customer: summary.customer.id, expires: Date.now() + 30 * 60000,
            }));
          } catch {}
        }
        try {
          sessionStorage.removeItem("digione-pending-order");
        } catch {}
        controller.destroy();
        const remaining = window.DigioneShop.getCart();
        for (const item of payload.items) {
          const quantity = (remaining[item.id] || 0) - item.quantity;
          if (quantity > 0) remaining[item.id] = quantity;
          else delete remaining[item.id];
        }
        if (result.order.payment_status !== "failed") window.DigioneShop.setCart(remaining);
        history.replaceState(
          null,
          "",
          "/checkout?order=" + encodeURIComponent(result.order.id),
        );
        if (["epoint","fizza"].includes(result.order.payment_method) && result.redirectUrl) {
          location.replace(result.redirectUrl);
          return;
        }
        await openOrder(result.order.id);
      },
    });
  }
  async function renewalForm(content, id) {
    const { rows } = await api.request("customer/subscriptions");
    const s = rows.find((row) => row.id === id);
    if (!s) throw new Error("Abunəlik tapılmadı.");
    if (s.pending_order_id) {
      history.replaceState(
        null,
        "",
        "/checkout?order=" + encodeURIComponent(s.pending_order_id),
      );
      return openOrder(s.pending_order_id);
    }
    if (s.status !== "active") throw new Error("Bu abunəlik yenilənə bilməz.");
    root.querySelector(".ct-page-heading h1").textContent = "Abunəliyi yenilə";
    root.querySelector(".ct-page-heading p").textContent =
      "Müddət yalnız real ödəniş təsdiq edildikdən sonra uzadılacaq.";
    const back = root.querySelector(".ct-page-heading a");
    back.href = "/profile?tab=subscriptions";
    back.textContent = "Abunəliklərimə qayıt";
    const units = { day: "gün", week: "həftə", month: "ay", year: "il" };
    const methods = s.paymentMethods || [];
    const selected = methods.find(m=>m.available!==false)?.id || "";
    content.innerHTML = `<section class="ct-renew-panel"><h2>${esc(s.name)}</h2><p>Yenilənmə müddəti: ${s.duration} ${units[s.duration_unit]}</p><p>Cari bitmə tarixi: ${date(s.expires_at)}</p><div class="ct-bill" aria-live="polite"></div><div class="ct-pay-panel"><header class="ct-pay-heading"><span class="ct-pay-heading-icon">${icon("wallet-cards")}</span><div><h2>Ödəniş üsulu</h2><p>Abunəliyini yeniləmək üçün seç.</p></div></header><fieldset class="ct-pay-methods">${window.DigioneCart.paymentCards(methods,[],selected,"renewPayment")}</fieldset></div><p data-renew-error role="alert" hidden></p><button type="button" class="ct-result-btn ct-result-primary" data-renew-confirm>Təsdiqlə və davam et ${icon("arrow-right")}</button></section>`;
    const b = content.querySelector("[data-renew-confirm]");
    let busy = false;
    const selectedMethod = () => content.querySelector('[name="renewPayment"]:checked')?.value;
    const current=()=>methods.find(m=>m.id===selectedMethod());
    const update = () => {
      const m=current();
      b.disabled=busy || !m?.available;
      content.querySelector(".ct-bill").innerHTML=`<div>Yenilənmə məbləği <b>${money(s.renewal_cents)}</b></div>`+
        (m?`<div>Komissiya (${m.feeBps/100}%) <b>${money(m.feeCents)}</b></div><div>Yekun ödəniş <b>${money(m.totalCents)}</b></div>`:"");
      if(!busy)b.innerHTML=m?`${icon("lock-keyhole")} ${money(m.totalCents)} ödə`:"Ödə";
    };
    content.querySelectorAll('[name="renewPayment"]').forEach(el=>el.addEventListener("change",update));update();
    b.onclick = async () => {
      const method=selectedMethod();
      if(busy || !current()?.available)return;
      const storageKey = "digione-pending-renewal:" + summary.customer.id + ":" + s.id + ":" + method;
      let key = crypto.randomUUID();
      try { key=sessionStorage.getItem(storageKey)||key;sessionStorage.setItem(storageKey,key); } catch {}
      busy = true;update();
      const fields=content.querySelector(".ct-pay-methods");fields.disabled=true;
      b.innerHTML='<span class="ct-pay-spinner" aria-hidden="true"></span> Ödəniş işlənir…';
      const errorNode=content.querySelector("[data-renew-error]");errorNode.hidden=true;
      try {
        const { order,redirectUrl } = await api.request("customer/orders", {
          method: "POST",
          body: { renewalSubscriptionId: s.id, idempotencyKey: key, paymentMethod:method, expectedTotalCents:current().totalCents },
        });
        history.replaceState(
          null,
          "",
          "/checkout?order=" + encodeURIComponent(order.id),
        );
        try { sessionStorage.removeItem(storageKey); } catch {}
        if(method==="epoint" && redirectUrl)return location.assign(redirectUrl);
        await openOrder(order.id);
      } catch (e) {
        errorNode.textContent = e.message;errorNode.hidden=false;
        busy=false;fields.disabled=false;update();
      }
    };
  }
  function resultContent() {
    root.classList.add("ct-result-mode");
    root.querySelector(".ct-page-heading").hidden = true;
    const content=root.querySelector("[data-account-content]");
    content.classList.remove("ct-checkout-mode", "ct-surface");
    return content;
  }
  function bindResult(content, retry, focus = true) {
    content.querySelector("[data-result-refresh]")?.addEventListener("click", retry);
    if(focus) content.querySelector("[data-result-heading]")?.focus({preventScroll:true});
  }
  function scheduleStatus(id, delay=15000) {
    clearTimeout(resultTimer);
    resultTimer=setTimeout(()=>{
      if(new URLSearchParams(location.search).get("order")!==id || !root.isConnected)return;
      if(document.visibilityState==="hidden") {scheduleStatus(id,delay);return;}
      openOrder(id,{background:true});
    },delay);
  }
  window.addEventListener("message", event => {
    const frame = root.querySelector("[data-epoint-widget]");
    if (frame && event.origin === "https://epoint.az" && event.source === frame.contentWindow && event.data?.status)
      openOrder(frame.dataset.epointWidget, {background:true});
  });
  async function openOrder(id, { background = false, fromTracking = false } = {}) {
    clearTimeout(resultTimer);
    const version = ++resultVersion, content=resultContent(), ui=window.DigioneCheckoutResult;
    if(!background) {
      document.title="Ödəniş yoxlanılır — Digione.az";
      content.innerHTML=ui.statusMarkup("checking");
      window.scrollTo({top:0,behavior:"instant"});
    }
    try {
      // GET reads the authenticated customer's order; query parameters never
      // decide the payment result and cannot start another payment.
      const o = await api.request("customer/orders/" + encodeURIComponent(id));
      if(version!==resultVersion)return;
      const state=ui.stateFor(o), key=o.id+":"+state;
      if (o.payment_method === "epoint" && state !== "pending") {
        try {
          if (JSON.parse(sessionStorage.getItem("digione-epoint"))?.id === id)
            sessionStorage.removeItem("digione-epoint");
        } catch {}
      }
      const signature=JSON.stringify([key,o.status,o.payment_status,o.updated_at,o.history?.length,o.codes?.length]);
      if(!background || signature!==lastResultSignature) {
        let celebrate = state === "paid" && key !== lastResultKey;
        if (celebrate) {
          const marker = (o.payment_method === "wallet" ? "digione-wallet-receipt:" : "digione-receipt:") + o.id;
          const claim = () => {
            for (const storage of ["localStorage", "sessionStorage"]) {
              try {
                if (window[storage].getItem(marker)) return false;
                window[storage].setItem(marker, "1");
                return true;
              } catch {}
            }
            return false;
          };
          celebrate = navigator.locks ? await navigator.locks.request(marker, claim) : claim();
          if (version !== resultVersion) return;
        }
        content.innerHTML=ui.orderMarkup(o,{instructions:summary.paymentInstructions,celebrate});
        if (state === "pending" && o.widgetUrl) {
          const frame = document.createElement("iframe");
          frame.title = "Apple Pay / Google Pay";
          frame.allow = "payment";
          frame.width = "100%";
          frame.height = "400";
          frame.dataset.epointWidget = o.id;
          frame.src = o.widgetUrl;
          content.prepend(frame);
        }
        document.title=content.querySelector("[data-result-heading]").textContent+" — Digione.az";
        bindResult(content,()=>openOrder(id),!background);
        ui.bindReceipt(content);
        window.DigioneOrderTools?.decorate(content.querySelector("[data-result-tools]"),o,()=>openOrder(id,{background:true,fromTracking:true}),{showStatus:false});
        if(o.payment_method==="wallet"&&o.payment_status==="paid"&&key!==lastResultKey)document.dispatchEvent(new Event("digione:auth-change"));
        lastResultKey=key;lastResultSignature=signature;
      }
      if (fromTracking) {
        const tracking = content.querySelector("#order-tracking");
        if (tracking) {
          tracking.querySelector(".ct-track-feedback").textContent = "Status yoxlanıldı.";
          if (!tracking.contains(document.activeElement))
            tracking.querySelector('[data-operation="refresh"]')?.focus({preventScroll:true});
        }
      }
      if(state==="pending" || state==="refund_pending" || (state==="paid" && o.status!=="completed")) {
        scheduleStatus(id, o.payment_method === "epoint" && state === "pending" && Date.now() - Date.parse(o.created_at) < 120000 ? 3000 : 15000);
      }
    } catch (e) {
      if(version!==resultVersion)return;
      if(background){
        const feedback = content.querySelector(".ct-track-feedback");
        if (fromTracking && feedback) feedback.textContent = "Status yoxlanılmadı. Yenidən cəhd edin.";
        scheduleStatus(id,30000);
        return;
      }
      content.innerHTML=ui.statusMarkup("error",e.message);
      document.title="Status yoxlanıla bilmədi — Digione.az";
      bindResult(content,()=>openOrder(id));
    }
  }

  async function openSandboxPayment(id) {
    clearTimeout(resultTimer);
    const version=++resultVersion, content=resultContent(),ui=window.DigioneCheckoutResult;
    content.innerHTML=ui.statusMarkup("checking");
    try {
      const { testPayment: payment } = await api.request("customer/sandbox-payments/" + encodeURIComponent(id));
      if(version!==resultVersion)return;
      content.innerHTML=ui.sandboxMarkup(payment);
      bindResult(content,()=>openSandboxPayment(id));
      document.title=content.querySelector("[data-result-heading]").textContent+" — Digione.az";
    } catch(e) {
      if(version!==resultVersion)return;
      content.innerHTML=ui.statusMarkup("error",e.message);
      bindResult(content,()=>openSandboxPayment(id));
    }
  }
  window.addEventListener("pagehide",()=>{clearTimeout(resultTimer);resultVersion++;});

  load();
})();
