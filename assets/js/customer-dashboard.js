(() => {
  "use strict";
  const pagePath =
    location.pathname === "/profil" ? "/profile" : location.pathname;
  if (!["/balance", "/profile"].includes(pagePath)) return;
  const root = document.querySelector("[data-account]"),
    api = window.DigioneApi;
  if (!root) return;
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
  const icon = (n) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=history-1#${n}"></use></svg>`;
  const money = (v) =>
    (Number(v || 0) / 100).toFixed(2).replace(".", ",") + " ₼";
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
    refund_pending: "Geri ödəniş gözlənilir",
    completed: "Tamamlanıb",
    cancelled: "Ləğv edilib",
    refunded: "Geri qaytarılıb",
    paid: "Ödənilib",
    unpaid: "Ödənilməyib",
    failed: "Uğursuz",
  };
  const methods = {
    epoint: "Epoint · Bank kartı",
    manual: "Bank köçürməsi",
    configured: "Ödəniş provayderi",
    manual_refund: "Geriödəmə",
    wallet: "DIGIONE balansı",
    wallet_refund: "Balansa geriödəmə",
  };
  const types = {
    order: ["Sifariş", "package-check"],
    payment: ["Ödəniş", "wallet-cards"],
    campaign: ["Kampaniya", "gift"],
    system: ["Sistem", "layers-2"],
  };
  const tabs = [
    ["profile", "Profilim", "user-round"],
    ["security", "Təhlükəsizlik", "lock-keyhole"],
    ["legal", "Müqavilələr və məxfilik", "shield-check"],
    ["orders", "Sifarişlərim", "package-check"],
    ["payments", "Ödənişlərim", "wallet-cards"],
    ["notifications", "Bildirişlər", "mail"],
    ["rewards", "Mükafatlarım", "trophy"],
    ["subscriptions", "Abunəliklərim", "clock"],
    ["family", "Ailəm", "user-round-plus"],
    ["gifts", "Hədiyyələrim", "gift"],
    ["game-accounts", "Oyun hesablarım", "gamepad-2"],
    ["loyalty", "Hesab səviyyəm", "shield-check"],
  ];
  const state = {
    tab: new URLSearchParams(location.search).get("tab") || "profile",
    pages: { orders: 1, payments: 1, notifications: 1 },
    filters: {},
    walletMode: "real",
    historyMode: "real",
    amount: "20",
    method: "card",
    unread: 0,
  };
  let summary,
    demo = { balance: 0, entries: [] },
    token = 0,
    gameController = null;
  const dialog = document.createElement("dialog");
  dialog.className = "cd-dialog";
  dialog.setAttribute("aria-label", "Sifariş detalları");
  document.body.append(dialog);
  let detailToken = 0;
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    detailToken++;
    dialog.innerHTML = "";
  });
  const button = (text, attrs = "", kind = "") =>
    `<button type="button" class="cd-button ${kind}" ${attrs}>${text}</button>`;
  const empty = (title, text, glyph = "layers-2") =>
    `<div class="cd-empty"><span>${icon(glyph)}</span><h3>${title}</h3><p>${text}</p></div>`;
  const field = (name, label, value = "", type = "text", extra = "") =>
    `<label class="cd-field">${label}<span class="cd-input-wrap"><input name="${name}" type="${type}" value="${esc(value)}" ${extra}>${type === "password" ? `<button type="button" data-cd-eye aria-label="Şifrəni göstər">${icon("eye")}</button>` : ""}</span><small data-cd-field-error="${name}" hidden></small></label>`;
  function notice(title, message = "") {
    window.DigioneNotify?.show({ title, message, icon: "circle-check" });
  }
  function error(node, e) {
    const status = node.querySelector("[data-form-status]") || node;
    status.textContent = e.message || String(e);
    status.classList.add("is-error");
    status.hidden = false;
    if (e.fields)
      for (const [key, text] of Object.entries(e.fields)) {
        const item = node.querySelector(`[data-cd-field-error="${key}"]`);
        if (item) {
          item.textContent = text;
          item.hidden = false;
        }
      }
  }
  function secureRedirect() {
    location.replace(
      "/login?next=" + encodeURIComponent(location.pathname + location.search),
    );
  }
  async function reloadSummary() {
    summary = await api.request("customer/summary");
    state.unread =
      summary.unreadNotifications ??
      summary.notifications.filter((n) => !n.read_at).length;
  }
  async function updateIdentity() {
    await api.refreshSession();
    document.dispatchEvent(new Event("digione:auth-change"));
  }
  async function logout() {
    await api.request("auth/customer/logout", { method: "POST" });
    await api.refreshSession();
    location.assign("/");
  }
  function getDemo() {
    try {
      sessionStorage.removeItem("digione-wallet-demo:" + summary.customer.id);
      const d = JSON.parse(
        sessionStorage.getItem("digione-wallet-demo:v2:" + summary.customer.id) ||
          "null",
      );
      if (
        d &&
        Number.isSafeInteger(d.balance) &&
        d.balance >= 0 &&
        Array.isArray(d.entries)
      )
        demo = { balance: d.balance, entries: d.entries.slice(0, 50) };
    } catch {}
  }
  function saveDemo() {
    try {
      sessionStorage.setItem(
        "digione-wallet-demo:v2:" + summary.customer.id,
        JSON.stringify(demo),
      );
    } catch {}
  }
  function mountFunding(panel) {
    panel.classList.add("ct-checkout-host","ct-funding");
    panel.innerHTML=`<div class="cd-card-heading"><h2>Balansı artır</h2></div>
      <p role="status" data-bank-status></p>
      <form data-funding>
        <label class="cd-field">Məbləğ (₼)<input inputmode="decimal" name="amount" maxlength="8" value="10" required></label>
        <fieldset class="ct-pay-methods"></fieldset>
        <div class="ct-bill" aria-live="polite"></div>
        <button class="cd-button cd-button--primary cd-full" type="submit" disabled>Ödə</button>
      </form>`;
    const form=panel.querySelector("form"),amount=form.elements.amount,methods=form.querySelector("fieldset"),
      bill=form.querySelector(".ct-bill"),pay=form.querySelector("[type=submit]"),notice=panel.querySelector("[data-bank-status]");
    const path="customer/wallet/topup";
    let cents,options=[],choice="",timer,seq=0,busy=false,key;
    const storageKey=n=>"dg-funding:"+summary.customer.id+":"+n;
    const selected=()=>options.find(m=>m.id===choice);
    function sync() {
      const m=selected();
      form.dataset.checkoutReady=String(!busy && !!m?.available);
      pay.disabled=form.dataset.checkoutReady!=="true" || !!form.dataset.checkoutLegalLoading;
      amount.disabled=methods.disabled=busy;
      pay.setAttribute("aria-busy",String(busy));
      pay.innerHTML=busy?'<span class="ct-pay-spinner"></span> Gözləyin…':m?icon("lock-keyhole")+" "+money(m.totalCents)+" ödə":"Ödə";
      if(m) bill.innerHTML=`<div>Balansa əlavə ediləcək <b>${money(cents)}</b></div><div>Komissiya (${m.feeBps/100}%) <b>${money(m.feeCents)}</b></div><div>Ödəniləcək məbləğ <b>${money(m.totalCents)}</b></div>`;
    }
    function refresh() {
      const version=++seq;
      clearTimeout(timer);
      options=[];key=null;methods.innerHTML="";bill.textContent="";sync();
      const match=/^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(amount.value.trim());
      cents=match?Number(match[1])*100+Number((match[2]||"").padEnd(2,"0")):0;
      if(cents<100 || cents>1000000){bill.textContent="1–10 000 ₼ aralığında məbləğ daxil edin.";return;}
      bill.textContent="Hesablanır…";
      timer=setTimeout(async()=>{
        try {
          const result=await api.request(path+"/quote",{method:"POST",body:{amountCents:cents}});
          if(version!==seq || !form.isConnected)return;
          options=result.paymentMethods;
          choice=selected()?.id || options.find(m=>m.available)?.id || "";
          methods.innerHTML=window.DigioneCart.paymentCards(options,[],choice,"topupMethod");
          bill.textContent="";
          sync();
        }catch(e){if(version===seq)bill.textContent=e.message;}
      },300);
    }
    amount.oninput=refresh;
    methods.onchange=e=>{if(e.target.name==="topupMethod"){choice=e.target.value;sync();}};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(busy || pay.disabled || !selected()?.available)return;
      busy=true;sync();
      try {
        key ||= sessionStorage.getItem(storageKey(cents)) || crypto.randomUUID();
        sessionStorage.setItem(storageKey(cents),key);
        const data=await api.request(path,{method:"POST",body:{requestKey:key,paymentMethod:choice,amountCents:cents,expectedTotalCents:selected().totalCents}});
        try {
          sessionStorage.setItem("digione-epoint",JSON.stringify({
            topup:true,id:data.id,customer:summary.customer.id,expires:Date.now()+30*60000,
          }));
        } catch {}
        location.assign(data.redirectUrl || "/balance?topup="+encodeURIComponent(data.id));
      }catch(err){notice.textContent=err.message;busy=false;sync();}
    };
    refresh();
  }
  function topupReturnId() {
    const url = new URL(location.href);
    let id = url.searchParams.get("topup");
    try {
      const saved = JSON.parse(sessionStorage.getItem("digione-epoint"));
      if (saved?.topup && saved.customer === summary.customer.id && (!id || saved.id === id)) {
        sessionStorage.removeItem("digione-epoint");
        if (!id && saved.expires > Date.now()) {
          id = saved.id;
          url.searchParams.set("topup", id);
          history.replaceState(history.state, "", url);
        }
      }
    } catch {}
    return id;
  }
  async function showTopup(id) {
    root.classList.add("ct-checkout-host");
    const render = (result, waiting = false) => {
      root.innerHTML = window.DigioneCheckoutResult.topupMarkup(result, waiting);
      const title = root.querySelector("[data-result-heading]");
      document.title = title.textContent + " — Digione.az";
      title.focus({preventScroll:true});
      root.querySelector("[data-topup-refresh]")?.addEventListener("click", () => showTopup(id));
    };
    render({status:"checking"}, true);
    window.scrollTo({top:0,behavior:"instant"});
    for (let attempt = 0; attempt <= 20; attempt++) {
      let result;
      try {
        result = await api.request("customer/wallet/topup/" + encodeURIComponent(id));
      } catch (err) {
        if (err.status === 401) return secureRedirect();
        return render({status:"error"});
      }
      if (result.status === "pending") {
        if (attempt === 20) return render(result);
        if (!attempt) render(result, true);
        await new Promise(resolve => setTimeout(resolve, 3000));
        continue;
      }
      if (!["paid","failed"].includes(result.status)) return render({status:"error"});
      try { sessionStorage.removeItem("dg-funding:" + summary.customer.id + ":" + result.amountCents); } catch {}
      render(result);
      if (result.status === "paid") document.dispatchEvent(new Event("digione:wallet-change"));
      return;
    }
  }
  function wallet() {
    document.title = "Balans — Digione.az";
    const simulated = state.walletMode === "demo",
      amount = simulated ? demo.balance : summary.walletBalanceCents;
    const demoAllowed = window.DigioneSite?.integrations?.demoCheckoutAvailable === true;
    root.innerHTML = `<div class="cd-balance-heading"><h1>Balansım</h1>
      ${demoAllowed ? `<div class="cd-segment">${["real","demo"].map(mode =>
        button(mode === "real" ? "Real" : "Demo", `data-wallet-mode="${mode}" aria-pressed="${mode === state.walletMode}"`)).join("")}</div>` : ""}
      </div>
      <section class="cd-wallet-card">
        <div><span>${simulated ? "Demo balansı · test vəsaiti" : "Hesab balansı"}</span>
          <strong data-wallet-amount>${money(amount)}</strong></div>
        ${iconButton("history", "Balans yükləmə tarixçəsi", 'data-wallet-history aria-haspopup="dialog"')}
      </section>
      <div class="cd-wallet-layout"><section class="cd-card cd-topup"><div class="cd-card-heading"><h2>Balansı artır</h2><span class="cd-demo-tag">DEMO REJİMİ</span></div><p class="cd-demo-note">Bu, sınaq əməliyyatıdır. Pul çəkilmir və real hesab balansı dəyişmir.</p><form data-demo-form novalidate><label class="cd-label" for="cd-topup">Məbləği seçin</label><div class="cd-amounts">${[5, 10, 20, 50, 100].map((n) => button(n + " ₼", `data-amount="${n}" aria-pressed="${state.amount === String(n)}"`, "cd-button--soft")).join("")}</div><label class="cd-field">Digər məbləğ (₼)<input id="cd-topup" name="amount" inputmode="decimal" value="${esc(state.amount)}" maxlength="9" placeholder="Məbləği daxil edin"></label><span class="cd-label">Test ödəniş üsulu</span><div class="cd-methods">${[
      ["card", "Bank kartı", "wallet-cards"],
      ["wallet", "Elektron pulqabı", "layers-2"],
    ]
      .map(
        ([id, label, glyph]) =>
          `<label><input type="radio" name="method" value="${id}" ${state.method === id ? "checked" : ""}>${icon(glyph)}<span>${label}<small>Demo</small></span></label>`,
      )
      .join(
        "",
      )}</div><p class="cd-form-status" data-form-status hidden role="alert"></p><button class="cd-button cd-button--primary cd-full" type="submit">${icon("plus")}Balansı artır <span class="cd-button-demo">DEMO</span></button><small class="cd-help">1–10 000 ₼ · Kart məlumatları tələb olunmur.</small></form></section>
      <section class="cd-card cd-wallet-history">
        <div class="cd-card-heading"><h2>Son balans əməliyyatları</h2>
          ${demoAllowed ? `<div class="cd-segment">${["real","demo"].map(mode =>
            button(mode === "real" ? "Real tarixçə" : "Demo tarixçə", `data-history-mode="${mode}" aria-pressed="${mode === state.historyMode}"`)).join("")}</div>` : ""}
        </div>
        <div data-wallet-rows>${walletHistory()}</div>
      </section></div>`;
    if (!demoAllowed || !simulated) {
      mountFunding(root.querySelector(".cd-topup"));
      return;
    }
    root.querySelector("[data-demo-form]").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget,
        v = form.elements.amount.value.trim().replace(",", "."),
        cents = Math.round(Number(v) * 100);
      state.amount = form.elements.amount.value;
      state.method = form.elements.method.value;
      if (
        !/^\d{1,5}(\.\d{1,2})?$/.test(v) ||
        !Number.isSafeInteger(cents) ||
        cents < 100 ||
        cents > 1000000
      ) {
        error(
          form,
          new Error("1–10 000 ₼ aralığında düzgün məbləğ daxil edin."),
        );
        return;
      }
      const b = form.querySelector("[type=submit]");
      b.disabled = true;
      b.setAttribute("aria-busy", "true");
      try {
        await api.request("legal/topups", {
          method: "POST",
          body: {
            amountCents: cents,
            mode: "demo",
            requestId: crypto.randomUUID(),
          },
        });
      } catch (err) {
        error(form, err);
        b.disabled = false;
        b.removeAttribute("aria-busy");
        return;
      }
      demo.balance += cents;
      demo.entries.unshift({
        id: crypto.randomUUID(),
        amount: cents,
        method: state.method,
        date: new Date().toISOString(),
      });
      demo.entries = demo.entries.slice(0, 50);
      saveDemo();
      state.walletMode = "demo";
      state.historyMode = "demo";
      wallet();
      notice(
        "Demo balans yeniləndi",
        money(cents) +
          " test pulqabınıza əlavə edildi. Real balans dəyişməyib.",
      );
    };
  }
  const ledgerRows = () => state.historyMode === "demo" ? demo.entries : summary.walletLedger;
  function walletEntry(row, simulation) {
    const type = row.operation_type;
    const provider = type === "epoint_topup" ? "epoint" :
      type === "order_payment" ? "wallet" : type === "order_refund" ? "wallet_refund" : "";
    const method = simulation ? {card:"Bank kartı",wallet:"Elektron pulqabı"}[row.method] : methods[provider];
    // A ledger entry represents a posted balance change. Unsettled top-ups have their own state.
    const status = simulation ? "demo" : row.status || (type === "order_refund" ? "refunded" : "completed");
    const [glyph,tone] = statusIcons[status] || ["info","progress"];
    const cents = Number(simulation ? row.amount : row.amount_cents);
    const positive = cents > 0 && !["pending","failed"].includes(status);
    return {
      name: simulation ? "Demo balans artırma" : row.reason || (type === "epoint_topup" ? "Epoint ilə balans artırılması" : "Balans əməliyyatı"),
      time: simulation ? row.date : row.created_at,
      amount: (positive ? "+" : "") + money(cents), cents, provider, method, glyph, tone,
      label: simulation ? "Demo" : labels[status] || status,
    };
  }
  function walletRows(rows, simulation) {
    return `<div class="cd-ledger">${rows.map((row,index) => {
      const entry = walletEntry(row,simulation);
      return `<article>
        <div><strong>${esc(entry.name)}</strong><small>${date(entry.time)}${row.order_number ? " · DGN-" + esc(row.order_number) : ""}</small></div>
        <div><strong>${entry.amount}</strong><small data-tone="${entry.tone}">${esc(entry.label)}</small></div>
        ${iconButton("eye", "Ətraflı bax", `data-wallet-entry="${index}" aria-haspopup="dialog"`)}
      </article>`;
    }).join("")}</div>`;
  }
  function walletHistory() {
    const simulation = state.historyMode === "demo";
    const rows = ledgerRows();
    if (!rows.length) return empty(
      simulation ? "Demo tarixçəniz hələ boşdur" : "Hələ balans əməliyyatı yoxdur",
      simulation ? "Sınaq əməliyyatları burada görünəcək." : "Real əməliyyatlarınız bu bölmədə görünəcək.",
      "wallet-cards",
    );
    return walletRows(rows, simulation);
  }
  let topups = [], topupPage = 1, topupMore = false;
  function walletDialog(title, body, back = false) {
    dialog.className = "cd-dialog cd-wallet-dialog";
    dialog.setAttribute("aria-label", title);
    dialog.innerHTML = `<header>${back ? iconButton("arrow-left","Tarixçəyə qayıt","data-topup-back") : ""}
      <h2>${title}</h2>${iconButton("x","Bağla","data-cd-close")}</header>${body}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector("[data-cd-close]").focus({preventScroll:true});
  }
  const topupTitle = "Balans yükləmə tarixçəsi";
  function showTopups() {
    const simulation = state.walletMode === "demo";
    const paging = topupPage > 1 || topupMore ? `<div class="cd-topup-pages">
      ${iconButton("chevron-left","Əvvəlki səhifə",`data-topup-page="${topupPage-1}" ${topupPage === 1 ? "disabled" : ""}`)}
      ${topupPage}
      ${iconButton("chevron-right","Növbəti səhifə",`data-topup-page="${topupPage+1}" ${topupMore ? "" : "disabled"}`)}
      </div>` : "";
    walletDialog(simulation ? "Demo yükləmələri" : topupTitle,
      (topups.length ? walletRows(topups, simulation) : empty("Yükləmə yoxdur","Balans yükləmələri burada görünəcək.","history")) + paging);
  }
  async function openTopups(page = 1) {
    const version = ++detailToken;
    if (state.walletMode === "demo") {
      topups = demo.entries;
      topupMore = false;
      topupPage = 1;
      showTopups();
      return;
    }
    walletDialog(topupTitle,'<div class="cd-skeleton"></div>');
    try {
      const result = await api.request("customer/wallet/topup?page=" + page);
      if (version !== detailToken || !dialog.open) return;
      topups = result.items.map(row => ({...row,operation_type:"epoint_topup"}));
      topupPage = page;
      topupMore = result.hasMore;
      showTopups();
    } catch (e) {
      if (version === detailToken && dialog.open)
        walletDialog(topupTitle, empty("Tarixçə yüklənmədi",esc(e.message)) + button("Yenidən yoxla",`data-topup-page="${page}"`));
    }
  }
  function walletReceipt(row, simulation, back = false) {
    if (!row) return;
    const entry = walletEntry(row,simulation);
    const when = new Date(entry.time);
    const zone = {timeZone:"Asia/Baku"};
    const line = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
    const transactionId = row.topup_id ?? row.id;
    const fee = row.fee_cents;
    const total = fee != null ? money(entry.cents + Number(fee)) : entry.amount;
    walletDialog("Əməliyyat qəbzi", `<div class="cd-receipt">
      <div class="cd-receipt-sum"><span data-tone="${entry.tone}">${icon(entry.glyph)}</span>
        <strong>${entry.amount}</strong></div>
      <div class="cd-receipt-id"><small>Əməliyyat ID-si</small>
        <div><code>${esc(transactionId)}</code>${copyValue(transactionId,"Əməliyyat ID-sini")}</div>
        <small role="status" data-copy-status></small>
      </div>
      <dl>
        ${entry.method ? line("Ödəniş üsulu", methodLogo(entry.provider) + esc(entry.method)) : ""}
        ${line("Əməliyyat növü",esc(entry.name))}
        ${row.topup_id ? line("Balans qeydi",esc(row.id)) : ""}
        ${row.order_number ? line("Sifariş","DGN-" + esc(row.order_number)) : ""}
        ${line("Məbləğ",entry.amount)}
        ${fee != null ? line("Komissiya",money(fee)) : ""}
        ${row.operation_type === "epoint_topup" && fee == null ? "" : line("Yekun məbləğ",total)}
        ${row.balance_before_cents != null ? line("Əvvəlki balans",money(row.balance_before_cents)) : ""}
        ${row.balance_after_cents != null ? line("Yeni balans",money(row.balance_after_cents)) : ""}
        ${line("Tarix",when.toLocaleDateString("az-AZ",zone))}
        ${line("Saat",when.toLocaleTimeString("az-AZ",zone))}
        ${row.status === "failed" && row.failure_reason ? line("İmtina səbəbi",esc(row.failure_reason)) : ""}
        ${line("Status",`<span data-tone="${entry.tone}">${esc(entry.label)}</span>`)}
      </dl>
    </div>`,back);
  }
  function shell() {
    document.title = "Şəxsi kabinet — Digione.az";
    if (!tabs.some((t) => t[0] === state.tab)) state.tab = "profile";
    root.innerHTML = `<div class="cd-page-heading"><div><span class="cd-eyebrow">ŞƏXSİ KABİNET</span><h1>Salam, ${esc(summary.customer.name.split(/\s+/)[0])}.</h1><p>Hesabınızı bir yerdən idarə edin.</p></div><a href="/balance" class="cd-button cd-button--soft">${icon("wallet-cards")}Balansım · ${money(summary.walletBalanceCents)}</a></div><div class="cd-cabinet"><aside class="cd-sidebar"><div class="cd-sidebar-user">${window.DigioneAuth.avatarMarkup(summary.customer)}<div><strong>${esc(summary.customer.name)}</strong><small>${esc(summary.customer.email)}</small><small>ID: ${esc(summary.customer.public_id || "—")}</small></div></div><nav aria-label="Şəxsi kabinet bölmələri">${tabs.map(([id, label, glyph]) => `<a href="/profile${id === "profile" ? "" : "?tab=" + id}" data-cd-tab="${id}" ${state.tab === id ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${label}</span>${id === "rewards" ? window.DigioneRewardBadge?.markup() || "" : ""}${id === "notifications" ? `<b data-sidebar-unread ${state.unread ? "" : "hidden"}>${state.unread}</b>` : ""}</a>`).join("")}<a href="/favorites">${icon("heart")}<span>Favorilərim</span></a><button type="button" class="cd-logout" data-cd-logout>${icon("log-out")}Hesabdan çıxış</button></nav><div class="cd-sidebar-footer">${icon("shield-check")}Təhlükəsiz şəxsi hesab</div></aside><div class="cd-content" data-cd-content></div></div>`;
    root.classList.add("cd-profile-host");
    root.insertAdjacentHTML(
      "afterbegin",
      `<section class="cd-mobile-panel" aria-label="Mobil şəxsi kabinet">${window.DigioneAuth.profilePanelMarkup(summary.customer, summary)}</section><a class="cd-mobile-back" href="/profile">${icon("chevron-right")} Şəxsi kabinetə qayıt</a>`,
    );
    renderTab();
  }
  const sections = {
    notifications: ["Hesabım", "Sifarişləriniz, ödənişləriniz və hesabınızla bağlı yeniliklər."],
    rewards: ["Hesabım", "Dəvətlərinizi, gündəlik tapşırıqlarınızı və nailiyyətlərinizi izləyin."],
    "game-accounts": ["Hesabım", "Oyunçu ID-lərinizi saxlayın və sifariş zamanı seçin."],
    loyalty: ["Hesabım", "Səviyyəniz ödənilmiş və tamamlanmış sifarişlərə əsasən hesablanır."],
    security: ["Hesabım", "Hesabınızın şifrəsini buradan idarə edin."],
    legal: ["Hesabım", "Qəbul etdiyiniz sənədlər və şəxsi məlumat seçimləriniz."],
    orders: ["Alış-veriş", "Sifarişlərinizi izləyin və məhsul kodlarına baxın."],
    payments: ["Alış-veriş", "Ödəniş və geriödəmə tarixçəniz."],
    subscriptions: ["Xidmətlərim", "Xidmətlərin müddətini izləyin və abunəlikləri yeniləyin."],
    family: ["Hesabım", "Ailə üzvlərinizlə birlikdə bonus toplayın."],
    gifts: ["Alış-veriş", "Göndərdiyiniz və aldığınız hədiyyələri idarə edin."],
  };
  function sectionView(host, type) {
    const [, title, glyph] = tabs.find(([id]) => id === type);
    const [group, description] = sections[type];
    host.innerHTML = `<section class="cd-hub" aria-labelledby="cd-section-name">
      <header class="cd-hero">
        <div><span>${icon(glyph)}${group}</span><h1 id="cd-section-name">${title}</h1><p>${description}</p></div>
        <svg class="cd-art" aria-hidden="true" viewBox="0 0 200 144"><use href="/assets/icons/account-art.svg?v=profile-3#${type}"></use></svg>
      </header>
      <div class="cd-stage"></div>
    </section>`;
    return host.querySelector(".cd-stage");
  }
  function renderTab() {
    if (!tabs.some((t) => t[0] === state.tab)) state.tab = "profile";
    token++;
    gameController?.destroy();
    gameController = null;
    root.dataset.mobileHome = String(
      !new URLSearchParams(location.search).has("tab"),
    );
    const host = root.querySelector("[data-cd-content]");
    const content = sections[state.tab] ? sectionView(host, state.tab) : host;
    root.querySelector(".cd-page-heading").hidden = !!sections[state.tab];
    root.querySelectorAll("[data-cd-tab]").forEach((n) => {
      if (n.dataset.cdTab === state.tab) n.setAttribute("aria-current", "page");
      else n.removeAttribute("aria-current");
    });
    root.dataset.section = state.tab;
    if (state.tab === "security") {
      security(content);
      return;
    }
    if (state.tab === "profile") {
      profile(content);
      return;
    }
    if (state.tab === "subscriptions") {
      subscriptions(content, token);
      return;
    }
    if (state.tab === "family" || state.tab === "gifts") {
      gameController = state.tab === "family"
        ? window.DigioneExtensions.mountFamily(content, summary.customer.id)
        : window.DigioneExtensions.mountGifts(content);
      return;
    }
    if (state.tab === "game-accounts") {
      if (window.DigioneGame)
        gameController = window.DigioneGame.mountProfiles(content);
      return;
    }
    if (state.tab === "loyalty") {
      const l = summary.loyalty;
      content.innerHTML = l
        ? `<section class="cd-surface cd-loyalty">
            <div class="cd-bar"><h2>${icon("shield-check")}Cari səviyyə</h2><strong class="cd-tag">${esc(l.name)}</strong></div>
            <div><small>Tamamlanmış alışların cəmi</small><strong class="cd-loyalty-title">${money(l.spentCents)}</strong></div>
            ${l.next ? `<div class="cd-bar"><span>Növbəti səviyyə: <b>${esc(l.next.name)}</b></span><b>${money(l.remainingCents)} qalıb</b></div>
              <progress max="100" value="${Number(l.progress)}" aria-label="Növbəti səviyyəyə irəliləyiş"></progress>` : "<p>Ən yüksək səviyyəyə çatmısınız.</p>"}
          </section>
          <section class="cd-surface"><h2>${icon("gift")}Səviyyə üstünlükləri</h2>
            <div class="cd-loyalty-benefits"><div><small>Əlavə bonus</small><strong>${Number(l.bonusPercent)}%</strong></div><div><small>Əlavə endirim</small><strong>${Number(l.discountPercent)}%</strong></div></div>
            <p class="cd-help">Endirim və bonuslar mövcud alış qaydaları və məhsulun qiymət limitləri daxilində hesablanır. Abunəlik yenilənməsinin sabit qiyməti qorunur.</p>
          </section>`
        : '<section class="cd-surface"><p>Məlumat hazırda əlçatan deyil.</p></section>';
      return;
    }
    if (state.tab === "legal") {
      window.DigioneLegal.profile(content);
      return;
    }
    if (state.tab === "rewards") {
      const request = token;
      window.DigioneRewards.mountProfile(
        content,
        () => token === request && state.tab === "rewards",
      );
      return;
    }
    listing(content, state.tab);
  }
  async function subscriptions(content, requestToken) {
    const statusNames = {
      active: "Aktiv",
      expiring: "Bitmə vaxtı yaxınlaşır",
      expired: "Müddəti bitib",
      suspended: "Dayandırılıb",
      cancelled: "Ləğv edilib",
    };
    content.innerHTML = `<div class="cd-bar">
      <h2>${icon("layers-2")}Xidmətlər <span data-sub-count></span></h2>
      <label>Vəziyyət<select data-sub-filter>
        <option value="">Hamısı</option>
        ${Object.entries(statusNames).map(([key, name]) => `<option value="${key}">${name}</option>`).join("")}
      </select></label>
    </div><div data-sub-results class="cd-passes" aria-live="polite"><div class="cd-skeleton"></div></div>`;
    const target = content.querySelector("[data-sub-results]");
    try {
      const { rows } = await api.request("customer/subscriptions");
      if (token !== requestToken) return;
      const select = content.querySelector("[data-sub-filter]");
      const render = () => {
        const selected = rows.filter(s => !select.value || s.current_status === select.value ||
          (select.value === "active" && s.current_status === "expiring"));
        content.querySelector("[data-sub-count]").textContent = selected.length;
        target.innerHTML = selected.length ? selected.map(s => {
          const end = Date.parse(s.expires_at);
          const duration = end - Date.parse(s.started_at);
          const left = Math.max(0, end - Date.now());
          const days = Math.ceil(left / 86400000);
          const live = ["active","expiring"].includes(s.current_status);
          const history = s.history.map(h => `<li>
            <a href="/checkout?order=${esc(h.order_id)}">DGN-${esc(h.number)} ${icon("arrow-up-right")}</a>
            <small>${date(h.starts_at)} — ${date(h.ends_at)}${h.refunded_at ? " · Geri ödənilib" : ""}</small>
          </li>`).join("");
          return `<article class="cd-surface cd-pass">
            <div class="cd-pass-head">${thumbnail(s.image)}<div><h3>${esc(s.name)}</h3>
              ${s.variant_name ? `<small>${esc(s.variant_name)}</small>` : ""}</div>
              ${statusTag(s.current_status, statusNames[s.current_status])}</div>
            ${live ? `<div class="cd-term"><span>${icon("clock")}Qalan müddət</span><b>${days} gün</b></div>
              <progress aria-label="Qalan müddət" max="100" value="${duration > 0 ? Math.min(100, left / duration * 100) : 0}"></progress>` : ""}
            ${s.current_status === "expired" && s.access_status === "suspended" ? "<p>Giriş dayandırılıb</p>" : ""}
            <dl><div><dt>Başlanğıc</dt><dd>${date(s.started_at)}</dd></div><div><dt>Bitmə tarixi</dt><dd>${date(s.expires_at)}</dd></div></dl>
            <div class="cd-renew">
              ${s.renewal_cents != null ? `<div><small>Yenilənmə</small><b>${money(s.renewal_cents)}</b></div>` : ""}
              ${s.pending_order_id ? `<a class="cd-button cd-button--primary" href="/checkout?order=${esc(s.pending_order_id)}">Ödənişi tamamla ${icon("arrow-right")}</a>` :
              s.status === "active" ? `<a class="cd-button cd-button--primary" href="/checkout?renewal=${esc(s.id)}">Abunəliyi yenilə ${icon("arrow-right")}</a>` :
              '<a class="cd-button cd-button--soft" href="/support">Dəstəyə müraciət et</a>'}
            </div>
            <details><summary>${icon("history")}Abunəlik tarixçəsi (${s.history.length}) ${icon("chevron-down")}</summary>
              ${history ? `<ul>${history}</ul>` : "<p>Hələ yenilənmə yoxdur.</p>"}
            </details>
          </article>`;
        }).join("") : empty("Abunəlik tapılmadı", rows.length ? "Başqa vəziyyət seçin." : "Aldığınız abunəliklər burada görünəcək.", "clock");
      };
      select.onchange = render;
      render();
    } catch (e) {
      if (token !== requestToken) return;
      target.innerHTML = empty("Abunəliklər yüklənmədi", esc(e.message), "clock") + button("Yenidən yoxla", "data-sub-retry");
      target.querySelector("[data-sub-retry]").onclick = () => subscriptions(content, requestToken);
    }
  }
  const frames = [
    ["none", "Sadə"], ["strike", "Şimşək"], ["orbit", "Orbit"],
    ["pixel", "Piksel"], ["royal", "Tac"],
  ];
  function playerHeader(c) {
    const tier = summary.loyalty;
    const title = { standard: "star", premium: "medal", elite: "zap", vip: "trophy" }[tier?.id];
    return `<header class="cd-player" data-tier="${esc(tier?.id)}">
      <div class="cd-player-identity">
        <button class="cd-player-photo" type="button" data-cd-photo aria-label="Profil şəklini dəyiş" title="Şəkli dəyiş · PNG, JPG, WebP, AVIF · 8 MB-a qədər">
          ${window.DigioneAuth.avatarMarkup(c)}<span>${icon("camera")}</span>
        </button>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" data-cd-photo-input hidden>
        <div class="cd-player-name">
          ${tier ? `<a class="cd-rank" href="/profile?tab=loyalty">${icon(title || "medal")}${esc(tier.name)}</a>` : ""}
          <h1>${esc(c.name)}</h1>
          <div class="cd-player-id"><span>ID · ${esc(c.public_id || "—")}</span><span>${icon("clock")}Qeydiyyat · ${esc(new Date(c.created_at).toLocaleDateString("az-AZ",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"Asia/Baku"}))}</span></div>
        </div>
      </div>
      <p data-photo-status role="status"></p>
      <div class="cd-player-stats">
        <a href="/balance">${icon("wallet-cards")}<span>Balansım</span><strong>${money(summary.walletBalanceCents)}</strong></a>
        <a href="/bonuses">${icon("coins")}<span>Bonuslarım</span><strong>${esc(summary.balance)} xal</strong></a>
        <a href="/profile?tab=orders">${icon("shopping-bag")}<span>Sifarişlərim</span><strong>${esc(summary.stats.orderCount)}</strong></a>
      </div>
    </header>`;
  }
  function rankCard(tier) {
    if (!tier) return "";
    const progress = Math.max(0, Math.min(100, Math.floor(tier.progress)));
    return `<a class="cd-card cd-rank-card" data-tier="${esc(tier.id)}" href="/profile?tab=loyalty">
      <div class="cd-player-title">${icon("medal")}<h2>Hesab səviyyəm</h2>${icon("chevron-right")}</div>
      <div class="cd-rank-label"><strong>${esc(tier.name)}</strong><span>${esc(tier.next?.name || "Ən yüksək səviyyə")}</span></div>
      <progress aria-label="Səviyyə irəliləyişi" value="${progress}" max="100"></progress>
      ${tier.next ? `<p>Növbəti səviyyəyə <b>${money(tier.remainingCents)}</b> alış qalıb.</p>` : ""}
    </a>`;
  }
  function profile(content) {
    const c = summary.customer;
    const noPassword = c.has_password === false;
    content.innerHTML = `${playerHeader(c)}
      <form class="cd-player-grid" data-profile-form novalidate>
        <section class="cd-card cd-player-fields">
          <div class="cd-player-data">
            <div class="cd-player-title">${icon("user-round")}<h2>Şəxsi məlumatlar</h2></div>
            <div class="cd-form-grid">
              ${field("firstName", "Ad", c.first_name, "text", 'required maxlength="120" autocomplete="given-name"')}
              ${field("lastName", "Soyad", c.last_name, "text", 'maxlength="120" autocomplete="family-name"')}
            </div>
            ${field("phone", "Telefon nömrəsi", c.phone, "tel", 'maxlength="16" autocomplete="tel" placeholder="+994501234567"')}
            <div class="cd-player-email">
              <div class="cd-email-label"><label for="cd-mail">E-poçt ünvanı</label>
                ${noPassword ? '<a href="/forgot-password">Şifrə yarat</a>' : '<button type="button" data-edit-email aria-expanded="false">Dəyiş</button>'}
              </div>
              <div class="cd-mail-line">
                ${icon("mail")}
                <input id="cd-mail" name="email" type="email" value="${esc(c.email)}" required maxlength="254" autocomplete="email" readonly>
                ${c.email_verified_at ? `<span data-verified role="img" title="Təsdiqlənib" aria-label="E-poçt təsdiqlənib">${icon("badge-check")}</span>` : ""}
              </div>
              <small data-cd-field-error="email" hidden></small>
              ${noPassword ? '<small>E-poçtu dəyişmək üçün əvvəlcə hesabınıza şifrə təyin edin.</small>' : ""}
              ${c.email_verified_at ? "" : '<div class="cd-email-verification" data-email-verification><span>Təsdiqlənməyib</span><button type="button" class="cd-button cd-button--soft" data-verify-email>E-maili təsdiqlə</button></div>'}
              <p data-email-verification-message role="status"></p>
              <div data-email-password hidden>
                <p>Yeni ünvanı yadda saxladıqdan sonra onu təsdiqləyin.</p>
                ${field("currentPassword", "Cari şifrə", "", "password", 'disabled autocomplete="current-password" maxlength="128"')}
              </div>
            </div>
          </div>
          <div class="cd-player-save">
            <p class="cd-form-status" data-form-status hidden role="alert"></p>
            <button type="submit" class="cd-button cd-button--primary">${icon("circle-check")}Yadda saxla</button>
          </div>
        </section>
        <div class="cd-player-side">
          <section class="cd-card cd-frame-card">
            <div class="cd-player-title">${icon("gamepad-2")}<h2>Avatar çərçivəsi</h2></div>
            <div class="cd-frames" role="radiogroup" aria-label="Avatar çərçivəsi">
              ${frames.map(([key, label]) => `<label>
                <input type="radio" name="avatarFrame" value="${key}" ${(c.avatar_frame || "none") === key ? "checked" : ""}>
                ${window.DigioneAuth.avatarMarkup({...c, avatar_frame:key})}
                <span>${label}</span>${icon("circle-check")}
              </label>`).join("")}
            </div>
            <small data-frame-status role="status">Çərçivəni seçin və yadda saxlayın.</small>
          </section>
          ${rankCard(summary.loyalty)}
          <section class="cd-card cd-player-privacy">
            <label><span class="cd-player-title">${icon("trophy")}<strong>Liderlər sıralaması</strong></span>
              <input type="checkbox" role="switch" aria-label="Liderlər sıralamasında görün" data-leaderboard-visibility ${c.leaderboard_visible !== false ? "checked" : ""}>
            </label>
            <p>İlk üçlükdə adınız, profil şəkliniz və aylıq və ya bütün dövr üzrə ümumi alış məbləğiniz hamıya görünür. Hesab ID-niz gizli qalır.</p>
            <p role="status" data-leaderboard-message></p>
          </section>
        </div>
      </form>
      <a href="/profile?tab=security" class="cd-card cd-player-security">
        ${icon("lock-keyhole")}<strong>Təhlükəsizlik</strong><span>${noPassword ? "Şifrə yarat" : "Şifrəni dəyiş"}</span>${icon("chevron-right")}
      </a>`;
    const privacy = content.querySelector("[data-leaderboard-visibility]");
    privacy.addEventListener("change", async () => {
      const previous = c.leaderboard_visible !== false;
      privacy.disabled = true;
      const message = content.querySelector("[data-leaderboard-message]");
      try {
        const result = await api.request("customer/leaderboard-visibility", {method:"PATCH",body:{visible:privacy.checked}});
        c.leaderboard_visible = result.visible;
        message.textContent = "Seçiminiz yadda saxlanıldı.";
        await api.refreshSession().catch(() => {});
      } catch(error) {
        privacy.checked = previous;
        message.textContent = error.message;
      } finally {privacy.disabled = false;}
    });
    const form = content.querySelector("[data-profile-form]");
    const verifyButton = form.querySelector("[data-verify-email]");
    const verifyMessage = form.querySelector(
      "[data-email-verification-message]",
    );
    let cooldownUntil = 0,
      sending = false,
      countdownTimer;
    function updateVerifyButton() {
      clearTimeout(countdownTimer);
      if (!verifyButton?.isConnected) return;
      const remaining = Math.max(
        0,
        Math.ceil((cooldownUntil - Date.now()) / 1000),
      );
      const changed =
        form.elements.email.value.trim().toLowerCase() !== c.email;
      verifyButton.disabled = sending || changed || remaining > 0;
      verifyButton.textContent = remaining
        ? `Yenidən göndər (${remaining} san.)`
        : cooldownUntil
          ? "Yenidən göndər"
          : "E-maili təsdiqlə";
      if (remaining) countdownTimer = setTimeout(updateVerifyButton, 1000);
    }
    verifyButton?.addEventListener("click", async () => {
      sending = true;
      updateVerifyButton();
      verifyMessage.textContent = "Məktub göndərilir…";
      try {
        const result = await api.request(
          "auth/customer/email-verification/send",
          { method: "POST" },
        );
        verifyMessage.textContent = result.message;
        if (result.verified) {
          await reloadSummary();
          await updateIdentity();
          shell();
          return;
        }
        cooldownUntil = Date.now() + (result.cooldownSeconds || 60) * 1000;
      } catch (err) {
        verifyMessage.textContent = err.message;
      } finally {
        sending = false;
        updateVerifyButton();
      }
    });
    const mail = form.elements.email;
    const edit = form.querySelector("[data-edit-email]");
    const password = form.elements.currentPassword;
    const verified = form.querySelector("[data-verified]");
    function syncEmail() {
      const changed = mail.value.trim().toLowerCase() !== c.email;
      if (verifyButton) updateVerifyButton();
      if (verified) verified.hidden = changed;
      form.querySelector("[data-email-password]").hidden = !changed;
      password.disabled = !changed;
      if (!changed) password.value = "";
    }
    mail.oninput = syncEmail;
    edit?.addEventListener("click", () => {
      mail.readOnly = !mail.readOnly;
      edit.setAttribute("aria-expanded", String(!mail.readOnly));
      edit.textContent = mail.readOnly ? "Dəyiş" : "Ləğv et";
      if (mail.readOnly) {
        mail.value = c.email;
        form.querySelector('[data-cd-field-error="email"]').hidden = true;
        syncEmail();
      } else {
        mail.focus();
        mail.select();
      }
    });
    form.querySelector(".cd-frames").addEventListener("change", () => {
      const choice = form.elements.avatarFrame.value;
      content.querySelector("[data-cd-photo] .dg-user-avatar").dataset.avatarFrame = choice;
      form.querySelector("[data-frame-status]").textContent = choice === c.avatar_frame
        ? "Cari çərçivə seçilib."
        : "Çərçivəni tətbiq etmək üçün “Yadda saxla” düyməsinə basın.";
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const b = form.querySelector("[type=submit]");
      if (b.disabled) return;
      b.disabled = true;
      syncEmail();
      form.querySelectorAll("[data-cd-field-error], [data-form-status]").forEach(el => el.hidden = true);
      try {
        await api.request("customer/profile", {
          method: "PATCH",
          body: Object.fromEntries(new FormData(form)),
        });

        await reloadSummary();
        await updateIdentity();
        if (form.isConnected) shell();
        notice("Profil məlumatları yadda saxlanıldı");
      } catch (e) {
        error(form, e);
      } finally {
        b.disabled = false;
      }
    };
    const input = content.querySelector("[data-cd-photo-input]");
    content.querySelector("[data-cd-photo]").onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const status = content.querySelector("[data-photo-status]"),
        b = content.querySelector("[data-cd-photo]");
      if (file.size > 8388608) {
        status.textContent = "Şəkil maksimum 8 MB ola bilər.";
        return;
      }
      b.disabled = true;
      status.textContent = "Yüklənir…";
      try {
        const body = new FormData();
        body.set("image", file);
        const { avatar } = await api.request("customer/avatar", { method: "POST", body });
        c.avatar = avatar;
        root.querySelectorAll(".dg-user-avatar").forEach(node => {
          node.outerHTML = window.DigioneAuth.avatarMarkup({ ...c, avatar_frame: node.dataset.avatarFrame });
        });
        input.value = "";
        status.textContent = "";
        await updateIdentity();
        notice("Profil şəkliniz yeniləndi");
      } catch (e) {
        status.textContent = e.message;
      } finally {
        b.disabled = false;
      }
    };
  }
  function security(content) {
    const canChange = summary.customer.has_password !== false;
    content.innerHTML = `<section class="cd-security">
      ${canChange ? `<form data-password-form novalidate>
        <div class="cd-surface cd-password-fields">
          <h2>${icon("lock-keyhole")}Şifrəni dəyiş</h2>
          ${field("currentPassword", "Cari şifrə", "", "password", 'required autocomplete="current-password" maxlength="128"')}
          ${field("newPassword", "Yeni şifrə", "", "password", 'required minlength="14" maxlength="128" autocomplete="new-password"')}
          ${field("confirmPassword", "Yeni şifrəni təkrarlayın", "", "password", 'required minlength="14" maxlength="128" autocomplete="new-password"')}
          <div class="cd-password-save">
            <p class="cd-form-status" data-form-status hidden role="alert"></p>
            <button type="submit" class="cd-button cd-button--primary">${icon("lock-keyhole")}Şifrəni yenilə</button>
          </div>
        </div>
        <aside class="cd-surface cd-security-hints">
          <h2>${icon("shield-check")}Şifrə tələbləri</h2>
          <ul>
            <li data-length>${icon("circle-check")}14–128 simvol</li>
            <li data-match>${icon("circle-check")}Hər iki şifrə eynidir</li>
          </ul>
          <p>Şifrəni yenilədikdə digər cihazlarda hesabınızdan çıxış ediləcək.</p>
          <a href="/forgot-password">Şifrəni unutmusunuz? ${icon("arrow-up-right")}</a>
        </aside>
      </form>` : `<div class="cd-surface"><h2>${icon("lock-keyhole")}Hesab şifrəsi yarat</h2><p>Şifrə təyin etmək üçün e-poçtunuza bərpa keçidi göndərin.</p>
        <a class="cd-button cd-button--primary" href="/forgot-password">Şifrə yarat</a></div>`}
    </section>`;
    if (!canChange) return;
    const pwd = content.querySelector("[data-password-form]");
    function checkPassword() {
      const next = pwd.elements.newPassword.value;
      pwd.querySelector("[data-length]").classList.toggle("is-met", next.length >= 14 && next.length <= 128);
      pwd.querySelector("[data-match]").classList.toggle("is-met", !!next && next === pwd.elements.confirmPassword.value);
    }
    pwd.addEventListener("input", checkPassword);
    pwd.onsubmit = async (e) => {
      e.preventDefault();
      const b = pwd.querySelector("[type=submit]");
      if (b.disabled) return;
      b.disabled = true;
      pwd.querySelector("[data-form-status]").hidden = true;
      try {
        const v = Object.fromEntries(new FormData(pwd));
        if (
          !v.currentPassword ||
          v.newPassword.length < 14 ||
          v.newPassword !== v.confirmPassword
        )
          throw new Error(
            "Cari şifrəni və ən azı 14 simvolluq, eyni yeni şifrələri daxil edin.",
          );
        await api.request("customer/password", { method: "POST", body: v });
        pwd.reset();
        checkPassword();
        notice("Şifrəniz yeniləndi");
      } catch (e) {
        error(pwd, e);
      } finally {
        b.disabled = false;
      }
    };
  }
  const iconButton = (glyph, label, attrs = "") =>
    button(icon(glyph), `aria-label="${esc(label)}" title="${esc(label)}" ${attrs}`, "cd-button--soft cd-icon-action");

  function inboxBar() {
    return `<div class="cd-bar cd-inbox-bar">
      <h2>${icon("mail")}Oxunmamış <span data-inbox-count>${state.unread ?? 0}</span></h2>
      <div class="cd-inbox-tools">
        ${iconButton("sliders-horizontal", "Bildiriş filtrləri", 'data-inbox-filter aria-haspopup="dialog" aria-controls="cd-inbox-filter" aria-expanded="false"')}
        ${iconButton("check-check", "Hamısını oxundu et", `data-read-all ${state.unread ? "" : "disabled"}`)}
      </div>
    </div>
    <dialog class="cd-inbox-filter" id="cd-inbox-filter" aria-labelledby="cd-filter-title">
      <form>
        <header><h2 id="cd-filter-title">Bildiriş filtrləri</h2>${iconButton("x","Bağla","data-filter-close")}</header>
        <label>Status<select name="status">
          <option value="">Hamısı</option><option value="unread">Oxunmamış</option><option value="read">Oxunmuş</option>
        </select></label>
        <label>Bildiriş növü<select name="type"><option value="">Bütün növlər</option>
          ${Object.entries(types).map(([id,[label]]) => `<option value="${id}">${label}</option>`).join("")}
        </select></label>
        <footer>${button("Sıfırla","data-reset-filters","cd-button--soft")}
          <button class="cd-button cd-button--primary" type="submit">Tətbiq et</button>
        </footer>
      </form>
    </dialog>`;
  }
  function bindInboxFilter(content) {
    const trigger = content.querySelector("[data-inbox-filter]");
    const panel = content.querySelector(".cd-inbox-filter");
    const form = panel.querySelector("form");
    function indicator() {
      const active = Object.values(state.filters.notifications || {}).some(Boolean);
      trigger.classList.toggle("is-filtered", active);
      trigger.setAttribute("aria-label", active ? "Bildiriş filtrləri aktivdir" : "Bildiriş filtrləri");
    }
    indicator();
    trigger.onclick = () => {
      const filters = state.filters.notifications || {};
      form.elements.status.value = filters.status || "";
      form.elements.type.value = filters.type || "";
      const bounds = trigger.getBoundingClientRect();
      panel.style.setProperty("--filter-right", Math.max(12, innerWidth - bounds.right) + "px");
      panel.style.setProperty("--filter-top", bounds.bottom + 8 + "px");
      panel.showModal();
      trigger.setAttribute("aria-expanded", "true");
    };
    panel.onclose = () => trigger.setAttribute("aria-expanded", "false");
    panel.onclick = e => { if (e.target === panel) panel.close(); };
    form.querySelector("[data-filter-close]").onclick = () => panel.close();
    function apply(filters) {
      state.filters.notifications = filters;
      state.pages.notifications = 1;
      indicator();
      panel.close();
      fetchList("notifications");
    }
    form.querySelector("[data-reset-filters]").onclick = () => apply({});
    form.onsubmit = e => {
      e.preventDefault();
      apply(Object.fromEntries(new FormData(form)));
    };
  }
  function listing(content, type) {
    content.innerHTML = `${type === "notifications" ? inboxBar() : ""}
      ${type === "payments" ? "<div data-payment-stats></div>" : ""}
      <div data-list-results aria-live="polite"><div class="cd-skeleton"></div></div>`;
    if (type === "notifications") bindInboxFilter(content);
    content
      .querySelector("[data-read-all]")
      ?.addEventListener("click", async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          await api.request("customer/notifications/read", {
            method: "PATCH",
            body: { all: true },
          });
          await fetchList(type);
          document.dispatchEvent(new Event("digione:auth-change"));
        } catch (e) {
          error(content.querySelector("[data-list-results]"), e);
        } finally {
          b.disabled = !state.unread;
        }
      });
    fetchList(type);
  }
  async function fetchList(type) {
    const current = ++token,
      target = root.querySelector("[data-list-results]");
    if (!target) return;
    target.innerHTML = '<div class="cd-skeleton"></div>';
    try {
      const data = await api.request(
        "customer/" +
          type +
          "?" +
          new URLSearchParams({
            ...state.filters[type],
            page: state.pages[type],
          }),
      );
      if (current !== token || state.tab !== type) return;
      if (!data.items.length && state.pages[type] > 1) {
        state.pages[type] = 1;
        return fetchList(type);
      }
      if (type === "payments")
        root.querySelector("[data-payment-stats]").innerHTML =
          `<div class="cd-finance">${[
            ["wallet-cards", "Ümumi ödəniş", money(data.totals.paid)],
            ["arrow-down", "Geriödəmələr", money(data.totals.refunded)],
            ["history", "Əməliyyat sayı", data.totals.count],
          ].map(([glyph, label, value]) => `<div class="cd-surface"><span class="cd-tile">${icon(glyph)}</span>
            <div><small>${label}</small><strong>${esc(value)}</strong></div></div>`).join("")}</div>`;
      if (type === "notifications") {
        state.unread = data.unread;
        root.querySelector("[data-inbox-count]").textContent = data.unread;
        const b = root.querySelector("[data-sidebar-unread]");
        b.hidden = !data.unread;
        b.textContent = data.unread;
        root.querySelector("[data-read-all]").disabled = !data.unread;
      }
      target.innerHTML = data.items.length
        ? (type === "orders"
            ? orderRows(data.items)
            : type === "payments"
              ? paymentRows(data.items)
              : notificationRows(data.items)) +
          `<div class="cd-pagination"><span>${data.total} nəticə</span><div>${button(icon("chevron-left"), `data-cd-page="${state.pages[type] - 1}" aria-label="Əvvəlki səhifə" ${state.pages[type] <= 1 ? "disabled" : ""}`, "cd-button--soft")}<span>${state.pages[type]}</span>${button(icon("chevron-right"), `data-cd-page="${state.pages[type] + 1}" aria-label="Növbəti səhifə" ${state.pages[type] * data.limit >= data.total ? "disabled" : ""}`, "cd-button--soft")}</div></div>`
        : empty(
            type === "orders"
              ? "Hələ sifarişiniz yoxdur"
              : type === "payments"
                ? "Ödəniş əməliyyatı tapılmadı"
                : "Bütün yeniliklər buraya gələcək",
            type === "notifications" ? "Filtrləri dəyişdirə və ya daha sonra yenidən yoxlaya bilərsiniz."
              : type === "orders" ? "Sifarişləriniz burada görünəcək." : "Ödənişləriniz burada görünəcək.",
            type === "orders"
              ? "package-check"
              : type === "payments"
                ? "wallet-cards"
                : "mail",
          );
    } catch (e) {
      if (current !== token) return;
      if (e.status === 401) {
        secureRedirect();
        return;
      }
      target.innerHTML =
        empty("Məlumatlar yüklənmədi", esc(e.message), "layers-2") +
        button("Yenidən yoxla", "data-cd-retry", "cd-button--soft");
    }
  }
  function thumbnail(path) {
    const src = window.DigioneRuntime?.asset(path) || path || "/assets/brands/digione-mark-light.png?v=gold-1";
    return `<img loading="lazy" width="58" height="58" alt="" src="${esc(src)}">`;
  }
  function statusTag(status, label = labels[status]) {
    const glyph = ["paid","completed","active"].includes(status) ? "circle-check" :
      ["cancelled","failed","expired","suspended"].includes(status) ? "x" :
      status === "refunded" ? "arrow-down" : "clock";
    return `<span class="cd-tag" data-state="${esc(status)}">${icon(glyph)}${esc(label || status)}</span>`;
  }
  let paymentPage = [];
  const statusIcons = {
    completed: ["circle-check", "success"], paid: ["circle-check", "success"],
    pending: ["clock", "waiting"], unpaid: ["clock", "waiting"], refund_pending: ["clock", "waiting"],
    payment_confirmed: ["loader", "progress"], preparing: ["loader", "progress"], delivering: ["loader", "progress"],
    failed: ["circle-x", "error"], cancelled: ["ban", "cancelled"], refunded: ["undo", "refund"],
  };
  const methodLogo = provider => {
    const file = provider === "epoint" ? "epoint.svg" :
      ["wallet","wallet_refund"].includes(provider) ? "digione-mark-dark.png?v=gold-1" : "";
    return file ? `<img class="cd-method-logo" src="/assets/brands/${file}" alt="">` : "";
  };
  function recordActions(status, cents, id, index) {
    const [glyph, tone] = statusIcons[status] || ["info", "cancelled"];
    const label = labels[status] || status;
    return `${statusTag(status)}
      <strong>${money(cents)}</strong>
      ${iconButton(glyph, label, `data-record-status data-tone="${tone}" aria-expanded="false"`)}
      ${button(`<span>Ətraflı bax ${icon("chevron-right")}</span>${icon("eye")}`,
        `aria-label="Ətraflı bax" data-cd-order="${esc(id)}" ${index == null ? "" : 'data-payment-index="' + index + '"'}`,
        "cd-button--soft cd-detail-action")}`;
  }
  function orderRows(rows) {
    return `<div class="cd-records">${rows.map(o => `<article class="cd-surface cd-purchase">
      <div class="cd-record-head">${thumbnail(o.items[0]?.image)}
        <div><small>DGN-${esc(o.number)} · ${date(o.created_at)}</small>
          <h3>${esc(o.items[0]?.name || "Rəqəmsal məhsul")}</h3>
          <small>${esc(methods[o.payment_method] || "Ödəniş provayderi")} · ${o.items.reduce((sum, item) => sum + Number(item.quantity), 0)} ədəd</small>
        </div>
      </div>
      ${recordActions(o.status, o.total_cents, o.id)}
    </article>`).join("")}</div>`;
  }
  function paymentRows(rows) {
    paymentPage = rows;
    return `<div class="cd-records">${rows.map((p,index) => `<article class="cd-surface cd-payment">
      <div class="cd-record-head"><span class="cd-tile">${methodLogo(p.provider)}${icon(p.status === "refunded" ? "arrow-down" : "arrow-up-right")}</span>
        <div><small>DGN-${esc(p.number)} · ${date(p.verified_at)}</small>
          <h3>${esc(methods[p.provider] || p.provider)}</h3><small>${esc(p.reference)}</small>
        </div>
      </div>
      ${recordActions(p.status, p.amount_cents, p.order_id, index)}
    </article>`).join("")}</div>`;
  }
  function notificationRows(rows) {
    return `<div class="cd-notification-list">${rows.map((n) => `<article class="cd-inbox-card ${n.read_at ? "" : "is-unread"}"><span class="cd-inbox-icon">${icon(types[n.type]?.[1] || "mail")}</span><div><div class="cd-inbox-meta"><span>${types[n.type]?.[0] || "Sistem"}</span><small>${date(n.created_at)}</small><b>${n.read_at ? "Oxunub" : "Oxunmayıb"}</b></div><h3>${esc(n.title)}</h3><p>${esc(n.message)}</p></div><div class="cd-inbox-actions">${!n.read_at ? button(icon("badge-check"), `data-cd-read="${esc(n.id)}" aria-label="Oxunmuş kimi işarələ"`, "cd-button--soft") : ""}${button(icon("trash-2"), `data-cd-delete="${esc(n.id)}" aria-label="Bildirişi sil"`, "cd-button--soft")}</div></article>`).join("")}</div>`;
  }
  const copyValue = (value, label) => `<button type="button" class="dx-copy" data-copy-value="${esc(value)}" aria-label="${esc(label)} kopyala" title="Kopyala">${icon("copy")}</button>`;
  function detailContent(o, p) {
    const number = "DGN-" + o.number;
    const field = (glyph, label, value, copy = false) => `<div class="dx-field">
      <small>${icon(glyph)}${label}</small><div><b>${esc(value)}</b>${copy ? copyValue(value,label) : ""}</div></div>`;
    const heading = (glyph, title) => `<h3>${icon(glyph)}${title}</h3>`;
    const method = methods[p?.provider || o.payment_method] || p?.provider || "Ödəniş provayderi";
    const refund = p?.status === "refunded";
    const title = p ? (refund ? "Geri ödəniş" : "Ödəniş detalları") : "Sifariş detalları";
    return `<header class="dx-head"><span class="dx-symbol">${icon(p ? (refund ? "arrow-down" : "wallet-cards") : "package-check")}</span>
      <h2>${title}</h2>${button(icon("x"),'data-cd-close aria-label="Pəncərəni bağla"',"cd-button--soft")}</header>
      <div class="dx-main">
        <section class="dx-sum"><div><small>${p ? (refund ? "Qaytarılan məbləğ" : "Ödənilən məbləğ") : "Yekun məbləğ"}</small>
        <strong>${money(p ? p.amount_cents : o.total_cents)}</strong></div>
        <div class="dx-tags">${p ? statusTag(p.status) : statusTag(o.status)+statusTag(o.payment_status)}</div></section>
        <div class="dx-fields">
          ${field("file-text","Sifariş nömrəsi",number,true)}
          ${field("clock",p ? "Əməliyyat tarixi" : "Sifariş tarixi",date(p ? p.verified_at : o.created_at))}
          ${field("wallet-cards","Ödəniş üsulu",method)}
          ${p ? field("package-check","Sifariş statusu",labels[o.status] || o.status) : field("shopping-bag","Məhsul sayı",o.items.reduce((n,i)=>n+Number(i.quantity),0)+" ədəd")}
          ${p?.reference ? field("shield-check","Əməliyyat kodu",p.reference,true) : ""}
          ${p?.id ? field("file-check","Ödəniş ID-si",p.id,true) : ""}
          ${!p && o.discount_cents ? field("badge-percent","Endirim",money(o.discount_cents)) : ""}
          ${!p && o.bonus_spent ? field("gift","İstifadə olunan bonus",o.bonus_spent+" xal") : ""}
        </div>
        ${heading("shopping-bag",p ? "Əlaqəli məhsullar" : "Sifarişin tərkibi")}
        <div class="dx-items">${o.items.map(i=>`<article>
          <div class="dx-line"><span><b>${esc(i.name)}${i.variant_name ? " · "+esc(i.variant_name) : ""}</b>
          <small>${i.quantity} ədəd × ${money(i.unit_cents)}</small></span><b>${money(i.quantity*i.unit_cents)}</b></div>
          ${i.game_account?.playerId ? field("gamepad-2","Oyunçu ID-si",i.game_account.playerId,true) +
          (i.game_account.nickname ? field("user-round","Oyunçu",i.game_account.nickname) : "") +
          (i.game_account.serverId ? field("layers-2","Server",i.game_account.serverId,true) : "") : ""}
        </article>`).join("")}</div>
        ${o.payment_status==="unpaid" && o.payment_method==="manual" ? `<p class="cd-order-instructions">${esc(summary.paymentInstructions || "Ödəniş təlimatları üçün dəstəyə müraciət edin.")}</p>` : ""}
        ${o.codes?.length ? heading("gift","Məhsul kodları")+o.codes.map(c=>field("file-check",esc(o.items.find(i=>i.product_id===c.productId)?.name || "Məhsul"),c.code,true)).join("") : ""}
        ${heading("history","Sifariş tarixçəsi")}
        <ol class="cd-order-history">${(o.history||[]).map(h=>`<li><strong>${esc(labels[h.status]||h.status)}</strong><small>${date(h.created_at)}</small>${h.note ? `<p>${esc(h.note)}</p>` : ""}</li>`).join("")}</ol>
        <div data-detail-tools></div><span role="status" class="dg-visually-hidden" data-copy-status></span>
      </div>`;
  }
  async function orderModal(id, payment) {
    dialog.classList.add("dx");
    dialog.setAttribute("aria-label",payment ? "Ödəniş detalları" : "Sifariş detalları");
    const version = ++detailToken;
    dialog.innerHTML = `<div class="cd-dialog-heading"><h2>${payment ? "Ödəniş detalları" : "Sifariş detalları"}</h2>${button(icon("x"), 'data-cd-close aria-label="Pəncərəni bağla"', "cd-button--soft")}</div><div class="cd-skeleton"></div>`;
    if (!dialog.open) dialog.showModal();
    try {
      const o = await api.request("customer/orders/" + id);
      if (version !== detailToken || !dialog.open) return;
      const ui=window.DigioneCheckoutResult;
      if(payment) dialog.innerHTML=detailContent(o,payment);
      else {
        dialog.innerHTML=`<header class="dx-head"><span class="dx-symbol">${icon("file-check")}</span><h2>Sifariş qəbzi</h2>${button(icon("x"),'data-cd-close aria-label="Bağla"',"cd-button--soft")}</header>
          <div class="dx-main ct-checkout-host ct-result-page" data-result-state="${ui.stateFor(o)}">
            ${ui.receiptMarkup(o,{instructions:summary.paymentInstructions,profile:true})}
            ${ui.trackingMarkup(o,"DGN-"+o.number)}
            ${button(icon("x")+" Bağla","data-cd-close","cd-button--soft cd-full")}
          </div>`;
        ui.bindReceipt(dialog);
      }
      if(payment && o.gift){
        const giftLink=document.createElement("a");
        giftLink.className="cd-button cd-button--soft";
        giftLink.href="/profile?tab=gifts";
        giftLink.textContent="Hədiyyəni idarə et";
        dialog.querySelector(".dx-main").append(giftLink);
      }
      window.DigioneOrderTools?.decorate(dialog.querySelector("[data-detail-tools],[data-result-tools]"), o, () => orderModal(id,payment), {showStatus:false});
      dialog.scrollTop = 0;
      dialog.querySelector("[data-cd-close]").focus({preventScroll:true});
    } catch (e) {
      if (version === detailToken && dialog.open)
        dialog.innerHTML = `${button(icon("x"), 'data-cd-close aria-label="Bağla"', "cd-button--soft")}${empty("Sifariş yüklənmədi", esc(e.message))}`;
    }
  }
  dialog.addEventListener("click", async (e) => {
    if (e.target.closest("[data-cd-close]")) dialog.close();
    const action = e.target.closest("button");
    if (action?.hasAttribute("data-topup-back")) return showTopups();
    if (action?.dataset.topupPage) return openTopups(Number(action.dataset.topupPage));
    if (action?.dataset.walletEntry != null)
      return walletReceipt(topups[action.dataset.walletEntry], state.walletMode === "demo", true);
    const copy = e.target.closest("[data-copy-value]");
    if (!copy) return;
    const status = dialog.querySelector("[data-copy-status]");
    try {
      await navigator.clipboard.writeText(copy.dataset.copyValue);
      status.textContent = "Kopyalandı";
      copy.innerHTML = icon("circle-check");
      setTimeout(()=>{copy.innerHTML=icon("copy");},1500);
    } catch {
      window.getSelection()?.selectAllChildren(copy.previousElementSibling);
      status.textContent = "Mətni seçib kopyalayın";
    }
  });
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button,a");
    if (!b) return;
    if (b.hasAttribute("data-cd-eye")) {
      const input = b.parentElement.querySelector("input"),
        show = input.type === "password";
      input.type = show ? "text" : "password";
      b.setAttribute("aria-label", show ? "Şifrəni gizlət" : "Şifrəni göstər");
      b.innerHTML = icon(show ? "eye-off" : "eye");
      return;
    }
    if (b.dataset.cdTab) {
      e.preventDefault();
      state.tab = b.dataset.cdTab;
      history.pushState(
        {},
        "",
        "/profile" + (state.tab === "profile" ? "" : "?tab=" + state.tab),
      );
      renderTab();
      return;
    }
    if (b.hasAttribute("data-cd-logout")) {
      b.disabled = true;
      try {
        await logout();
      } catch (error) {
        b.disabled = false;
        notice("Çıxış alınmadı", error.message);
      }
      return;
    }
    if (b.hasAttribute("data-wallet-history")) return openTopups();
    if (b.dataset.walletEntry != null)
      return walletReceipt(ledgerRows()[b.dataset.walletEntry],state.historyMode === "demo");
    if (b.dataset.walletMode) {
      state.walletMode = state.historyMode = b.dataset.walletMode;
      wallet();
      return;
    }
    if (b.dataset.historyMode) {
      state.historyMode = b.dataset.historyMode;
      root.querySelectorAll("[data-history-mode]").forEach(el => el.setAttribute("aria-pressed",String(el === b)));
      root.querySelector("[data-wallet-rows]").innerHTML = walletHistory();
      return;
    }
    if (b.dataset.amount) {
      state.amount = b.dataset.amount;
      const input = root.querySelector("[name=amount]");
      input.value = state.amount;
      root
        .querySelectorAll("[data-amount]")
        .forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      return;
    }
    if (b.hasAttribute("data-record-status")) {
      const expanded = b.getAttribute("aria-expanded") === "true";
      root.querySelectorAll('[data-record-status][aria-expanded="true"]').forEach(el => el.setAttribute("aria-expanded", "false"));
      b.setAttribute("aria-expanded", String(!expanded));
      return;
    }
    if (b.dataset.cdOrder) {
      orderModal(b.dataset.cdOrder, paymentPage[b.dataset.paymentIndex]);
      return;
    }
    if (b.dataset.cdPage) {
      state.pages[state.tab] = Number(b.dataset.cdPage);
      fetchList(state.tab);
      return;
    }
    if (b.hasAttribute("data-cd-retry")) {
      fetchList(state.tab);
      return;
    }
    if (b.dataset.cdRead || b.dataset.cdDelete) {
      b.disabled = true;
      try {
        if (b.dataset.cdRead)
          await api.request("customer/notifications/read", {
            method: "PATCH",
            body: { ids: [b.dataset.cdRead] },
          });
        else
          await api.request("customer/notifications/" + b.dataset.cdDelete, {
            method: "DELETE",
          });
        await fetchList("notifications");
        document.dispatchEvent(new Event("digione:auth-change"));
      } catch (e) {
        notice("Əməliyyat tamamlanmadı", e.message);
        b.disabled = false;
      }
    }
  });
  root.addEventListener(
    "error",
    (e) => {
      if (
        e.target instanceof HTMLImageElement &&
        e.target.closest(".cd-purchase, .cd-pass") &&
        !e.target.dataset.fallback
      ) {
        e.target.dataset.fallback = "true";
        e.target.src = "/assets/brands/digione-mark-light.png?v=gold-1";
      }
    },
    true,
  );
  window.addEventListener("popstate", () => {
    if (pagePath === "/profile") {
      state.tab = new URLSearchParams(location.search).get("tab") || "profile";
      renderTab();
    }
  });
  (async () => {
    root.classList.add("cd-host");
    root.innerHTML = '<div class="cd-skeleton"></div>';
    try {
      const session = await api.session();
      if (!session) {
        secureRedirect();
        return;
      }
      if (
        pagePath === "/profile" &&
        state.tab === "legal" &&
        session.legalOnly
      ) {
        root.classList.add("cd-profile-host");
        root.innerHTML =
          '<div class="lg-toolbar"><a href="/profile">← Şəxsi kabinet</a><button class="lg-button lg-secondary" type="button" data-cd-logout>Hesabdan çıxış</button></div><div data-legal-profile></div>';
        await window.DigioneLegal.profile(
          sectionView(root.querySelector("[data-legal-profile]"), "legal"),
        );
        return;
      }
      await reloadSummary();
      getDemo();
      if (pagePath === "/balance") {
        const id = topupReturnId();
        if (id) return await showTopup(id);
        wallet();
      }
      else shell();
    } catch (e) {
      if (e.status === 401) {
        secureRedirect();
        return;
      }
      root.innerHTML = empty("Şəxsi kabinet yüklənmədi", esc(e.message));
    }
  })();
})();
