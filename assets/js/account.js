(() => {
  "use strict";
  const root = document.querySelector("[data-account]");
  const path = location.pathname;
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
  const labels = {
    pending: "Gözləyir",
    payment_confirmed: "Ödəniş təsdiqlənib",
    preparing: "Hazırlanır",
    delivering: "Çatdırılır",
    failed: "Uğursuz oldu",
    refund_pending: "Geri ödəniş gözlənilir",
    completed: "Tamamlanıb",
    cancelled: "Ləğv edilib",
    refunded: "Geri qaytarılıb",
    unpaid: "Ödənilməyib",
    paid: "Ödənilib",
  };
  const dedicatedAuth = ["/login", "/register"].includes(path);
  let summary;
  const sandbox = document.documentElement.dataset.sandbox === "true";
  let gatewayPolls=0, gatewayTimer;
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
      if (path === "/checkout") {
        root.classList.add("ct-host");
        root.innerHTML = `<div class="ct-page-heading"><div><span class="ct-eyebrow">SEÇİMLƏRİNƏ SON BİR BAXIŞ</span><h1>Sifarişi tamamla<span>.</span></h1><p>Məhsullarını yoxla, bonuslarını istifadə et və davam et.</p></div><a class="ct-text-link" href="/cart"><svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#arrow-left"></use></svg>Səbətə qayıt</a></div><div data-account-content></div>`;
      } else
        root.innerHTML = `<div class="dg-account-top"><div><h1>Müştəri dəstəyi</h1><p>Müraciət göndərin və cavabları burada izləyin.</p></div><a class="dg-account-button dg-account-button--secondary" href="/profile">Şəxsi kabinet</a></div><div data-account-content style="margin-top:24px"></div>`;
      document.title =
        (path === "/checkout" ? "Alışı tamamla" : "Dəstək") + " — Digione.az";
      const content = root.querySelector("[data-account-content]");
      if (path === "/checkout") {
        const order = new URLSearchParams(location.search).get("order");
        const testPayment = new URLSearchParams(location.search).get("test");
        if (order) await openOrder(order);
        else if (testPayment) await openSandboxPayment(testPayment);
        else if (new URLSearchParams(location.search).has("renewal"))
          await renewalForm(
            content,
            new URLSearchParams(location.search).get("renewal"),
          );
        else checkoutForm(content);
      } else supportView(content);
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
              sessionStorage.getItem((sandbox ? "digione-test-pending-order" : "digione-pending-order")) || "null",
            );
            key =
              saved?.fingerprint === fingerprint
                ? saved.key
                : crypto.randomUUID();
            sessionStorage.setItem(
              (sandbox ? "digione-test-pending-order" : "digione-pending-order"),
              JSON.stringify({ fingerprint, key }),
            );
          } catch {
            key = crypto.randomUUID();
          }
        }
        if (payload.paymentMethod === "sandbox" && !sandbox) {
          const simulated = await api.request("customer/sandbox-payments", {
            method: "POST",
            body: { ...payload, idempotencyKey: key },
          });
          try {
            sessionStorage.removeItem((sandbox ? "digione-test-pending-order" : "digione-pending-order"));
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
        try {
          sessionStorage.removeItem((sandbox ? "digione-test-pending-order" : "digione-pending-order"));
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
          "/checkout?order=" + encodeURIComponent(result.order.id),
        );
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
    content.innerHTML = `<section class="dg-account-panel"><h2>${esc(s.name)}</h2><p>Yenilənmə müddəti: ${s.duration} ${units[s.duration_unit]}</p><p>Cari bitmə tarixi: ${date(s.expires_at)}</p><div class="dg-account-total">${money(s.renewal_cents)}</div><p>${sandbox?"Ödəniş üsulu: DIGIONE Sandbox. Sintetik ödəniş sessiyası açılacaq.":"Ödəniş üsulu: bank köçürməsi. Ödəniş məlumatları sifariş yaradıldıqdan sonra göstərilir."}</p><p data-renew-error role="alert"></p><button type="button" class="dg-account-button" data-renew-confirm>Sifarişi yarat və ödənişə keç</button></section>`;
    const b = content.querySelector("[data-renew-confirm]");
    const key = crypto.randomUUID();
    b.onclick = async () => {
      b.disabled = true;
      try {
        const { order } = await api.request("customer/orders", {
          method: "POST",
          body: { renewalSubscriptionId: s.id, idempotencyKey: key },
        });
        history.replaceState(
          null,
          "",
          "/checkout?order=" + encodeURIComponent(order.id),
        );
        await openOrder(order.id);
      } catch (e) {
        content.querySelector("[data-renew-error]").textContent = e.message;
        b.disabled = false;
      }
    };
  }
  async function openOrder(id) {
    clearTimeout(gatewayTimer);
    try {
      const o = await api.request("customer/orders/" + id);
      const content = root.querySelector("[data-account-content]");
      if (sandbox && o.payment_method === "sandbox" && o.payment_status === "unpaid" && o.status === "pending") return openGateway(o, content);
      content.innerHTML = `<section class="dg-account-panel" data-order-result="${esc(o.payment_status)}"><h2>DGN-${o.number}</h2><p>${labels[o.status]} · ${labels[o.payment_status]} · ${date(o.created_at)}</p>${o.items.map((i) => `<div class="dg-account-line"><span>${esc(i.name)} · ${i.quantity} ədəd${i.game_account?.playerId ? `<small class="pg-order-account">PUBG Mobile ID: ${esc(i.game_account.playerId)} · ${esc(i.game_account.nickname || "Ad təsdiqlənməyib")}</small>` : ""}</span><strong>${money(i.unit_cents * i.quantity)}</strong></div>`).join("")}<div class="dg-account-total">${money(o.total_cents)}</div>${o.payment_status === "unpaid" ? `<h3>Ödəniş məlumatları</h3><p>${esc(summary.paymentInstructions || "Ödəniş üsulunun təlimatları hələ əlavə edilməyib. Dəstək bölməsinə müraciət et.")}</p><small>Ödəniş serverdə yoxlandıqdan sonra status yenilənəcək.</small>` : ""}${o.codes?.length ? "<h3>Məhsul kodların</h3>" + o.codes.map((c) => `<div class="dg-account-code"><small>${esc(o.items.find((i) => i.product_id === c.productId)?.name || "Məhsul")}</small><br><code>${esc(c.code)}</code></div>`).join("") : ""}<h3 style="margin-top:26px">Sifariş tarixçəsi</h3>${o.history.map((h) => `<div class="dg-account-line"><span>${esc(labels[h.status] || h.status)}<br><small>${esc(h.note)}</small></span><small>${date(h.created_at)}</small></div>`).join("")}<div style="margin-top:25px"><a class="dg-account-button dg-account-button--secondary" href="/profile?tab=orders">Sifarişlərimə qayıt</a></div></section>`;
        if(o.gift){
          const panel=content.querySelector("[data-order-result]");
          const giftLink=document.createElement("a");
          giftLink.className="dg-account-button dg-account-button--secondary";
          giftLink.href="/profile?tab=gifts";
          giftLink.textContent="Hədiyyəni idarə et";
          panel.append(giftLink);
        }
        window.DigioneOrderTools?.decorate(content, o, () => openOrder(id));
    } catch (e) {
      error(e.message);
    }
  }

  async function openGateway(order, content) {
    const endpoint="customer/sandbox-gateway/"+encodeURIComponent(order.id);
    const state=await api.request(endpoint);
    const statuses={created:"Ödəniş gözlənilir",pending:"Webhook gözlənilir",paid:"Ödənilib",declined:"İmtina edildi",cancelled:"Ləğv edildi",expired:"Müddət bitdi",refunded:"Geri qaytarıldı"};
    const names={success:"Uğurlu ödəniş",declined:"Bank imtinası",insufficient:"Kifayət etməyən balans",invalidCard:"Yanlış kart",secureFailure:"3D Secure xətası",pending:"Gözləmədə",delayed:"Gecikmiş ödəniş",cancelled:"Ləğv",expired:"Müddəti bitmiş",replay:"Təkrarlanan webhook",delayedWebhook:"Gecikmiş webhook",invalidSignature:"Yanlış imza",providerError:"API xətası",unavailable:"Provayder əlçatmazdır",stockShortage:"Stok çatışmazlığı"};
    const developerTest = sandbox && location.hostname === "digione.az";
    const resolving = state.canResolvePending === true;
    const choices = resolving ? ["success", "declined", "cancelled", "expired"] : state.scenarios;
    content.innerHTML=`<section class="dg-account-panel dg-sandbox-gateway"><span class="dg-sandbox-banner">SANDBOX · REAL PUL TUTULMUR</span><h2>${developerTest?"Test ödənişi":"DIGIONE Sandbox"}</h2><p>DGN-${esc(order.number)} · ${esc(statuses[state.status]||state.status)}</p><div class="dg-account-total">${money(order.total_cents)}</div><p>${developerTest?"Ödəniş nəticəsini seç. Sifariş eyni satış servislərində test məlumatları ilə emal ediləcək.":"Yalnız əvvəlcədən müəyyən edilmiş sintetik test kartı. Real kart məlumatı daxil edilmir və serverə göndərilmir."}</p>${(state.status==="created"||resolving)&&state.enabled?`<form data-gateway-form>${developerTest||resolving?"":`<div class="dg-sandbox-card"><label>Kart nömrəsi <output>4242 4242 4242 4242</output></label><label>Kart sahibi <output>DIGIONE TEST</output></label><div><label>Bitmə tarixi <output>12/39</output></label><label>CVV <output>123</output></label></div></div>`}<label>Test ssenarisi<select name="scenario">${choices.map(v=>`<option value="${esc(v)}" ${v===state.defaultScenario?"selected":""}>${esc(names[v]||v)}</option>`).join("")}</select></label>${developerTest||resolving?"":`<label class="dg-sandbox-check"><input type="checkbox" name="secure" required> 3D Secure test təsdiqi</label>`}<p data-gateway-error role="alert"></p><button class="dg-account-button" type="submit">Ödənişi tamamla</button> <button class="dg-account-button dg-account-button--secondary" type="button" data-cancel>Ləğv et</button></form>`:`<p>${state.enabled?"Statusu yeniləyərək webhook nəticəsini yoxla.":"Gateway deaktivdir."}</p><button class="dg-account-button" data-refresh>Statusu yenilə</button>`}<p><small>Transaction ID: ${esc(state.transaction_id)}<br>Session ID: ${esc(state.id)}</small></p><a href="/profile?tab=orders">Sifarişlərimə qayıt</a></section>`;
    const form=content.querySelector("[data-gateway-form]");
    const submit=async scenario=>{
      for(const b of form.querySelectorAll("button"))b.disabled=true;
      try{
        await api.request(endpoint,{method:"POST",body:{scenario,testCard:"synthetic_visa",secureConfirmed:true}});
        await openOrder(order.id);
      }catch(e){form.querySelector("[data-gateway-error]").textContent=e.message;for(const b of form.querySelectorAll("button"))b.disabled=false;}
    };
    if(form){
      form.onsubmit=e=>{e.preventDefault();submit(form.elements.scenario.value);};
      form.querySelector("[data-cancel]").onclick=()=>submit("cancelled");
    }
    content.querySelector("[data-refresh]")?.addEventListener("click",()=>{gatewayPolls=0;openOrder(order.id);});
    if(state.status==="pending" && !resolving && gatewayPolls++<45)gatewayTimer=setTimeout(()=>{
      if(new URLSearchParams(location.search).get("order")===order.id && !document.hidden)openOrder(order.id);
    },3000);
  }

  async function openSandboxPayment(id) {
    try {
      const { testPayment: payment } = await api.request(
        "customer/sandbox-payments/" + encodeURIComponent(id),
      );
      const content = root.querySelector("[data-account-content]");
      content.innerHTML = `<section class="dg-account-panel dg-sandbox-result" data-order-result="test_succeeded"><span class="dg-sandbox-banner">TEST ÖDƏNİŞİ · YALNIZ SİMULYASİYA</span><h2>${esc(payment.number)}</h2><h3>Sınaq uğurla tamamlandı</h3><p>Bu real ödəniş deyil. Kart məlumatı daxil edilməyib və göndərilməyib; heç bir məbləğ tutulmayıb. Bu sınaq məhsul çatdırmır və real sifarişlərin ödəniş statusuna təsir etmir.</p>${payment.items.map((item) => `<div class="dg-account-line"><span>${esc(item.name)}${item.variantName ? ` · ${esc(item.variantName)}` : ""} · ${item.quantity} ədəd</span><strong>${money(item.unitCents * item.quantity)}</strong></div>`).join("")}<div class="dg-account-total">Test məbləği: ${money(payment.totalCents)}</div><p><small>Admin panelində “Test ödənişləri” bölməsindən TST nömrəsi ilə baxa bilərsiniz.</small></p><div style="margin-top:25px"><a class="dg-account-button dg-account-button--secondary" href="/profile?tab=orders">Profilə qayıt</a></div></section>`;
    } catch (e) {
      error(e.message);
    }
  }

  load();
})();
