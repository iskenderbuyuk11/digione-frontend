/* Server-confirmed checkout results. Rendering never submits a payment. */
(() => {
  "use strict";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const icon = name => `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
  const money = cents => (Number(cents || 0) / 100).toFixed(2).replace(".", ",") + " ₼";
  const date = value => {
    if(!value || !Number.isFinite(Date.parse(value))) return "—";
    const parts=Object.fromEntries(new Intl.DateTimeFormat("az-AZ",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Baku"}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));
    return `${parts.day}.${parts.month}.${parts.year} · ${parts.hour}:${parts.minute}`;
  };
  const labels = { pending:"Ödəniş gözlənilir", payment_confirmed:"Ödəniş təsdiqlənib", preparing:"Hazırlanır", delivering:"Çatdırılır", completed:"Tamamlanıb", failed:"Uğursuz oldu", cancelled:"Ləğv edilib", refund_pending:"Geri ödəniş gözlənilir", refunded:"Geri qaytarılıb", unpaid:"Ödənilməyib", paid:"Ödənilib" };
  const methods = { wallet:"DIGIONE balansı", epoint:"Epoint · Bank kartı", manual:"Bank köçürməsi", giftcard:"Giftcard", fizza:"Fizza Pay", webhook:"Ödəniş provayderi" };
  const stateInfo = {
    receipt: ["file-check", "Sifariş qəbzi", "Ödəniş məlumatlarını və sifarişin cari vəziyyətini burada izləyə bilərsiniz."],
    paid: ["circle-check", "Ödəniş uğurla tamamlandı!", "Sifarişiniz uğurla qəbul edildi. DIGIONE-u seçdiyiniz üçün təşəkkür edirik!"],
    pending: ["clock", "Ödəniş gözlənilir", "Sifarişiniz yaradıldı. Ödəniş serverdə təsdiqləndikdən sonra sifarişiniz emal ediləcək."],
    failed: ["x", "Ödəniş uğursuz oldu", "Bu sifariş üzrə uğurlu ödəniş təsdiqlənməyib. Statusu yoxlaya və ya dəstəyə müraciət edə bilərsiniz."],
    cancelled: ["x", "Ödəniş ləğv edildi", "Sifariş ləğv edilib. Yeni alış üçün məhsulları yenidən seçə bilərsiniz."],
    refunded: ["wallet-cards", "Ödəniş geri qaytarılıb", "Bu sifariş üçün geri ödəniş serverdə qeydə alınıb."],
    refund_pending: ["clock", "Geri ödəniş gözlənilir", "Ödəniş təsdiqlənib, geri ödəniş prosesi hələ tamamlanmayıb."],
    paid_attention: ["info", "Ödəniş təsdiqlənib", "Ödəniş alınıb, lakin sifarişin emalı ilə bağlı əlavə yoxlama tələb olunur. Dəstəyə müraciət edə bilərsiniz."],
    checking: ["clock", "Ödəniş yoxlanılır", "Sifarişin ən son statusu serverdən alınır."],
    unknown: ["info", "Sifariş müəyyən edilmədi", "Yenidən ödəniş etməzdən əvvəl sifarişlərinizdə son əməliyyatın statusunu yoxlayın."],
    fizzaPending: ["clock","Fizza Pay ödənişi yoxlanılır","Ödənişin nəticəsi alındıqda bu səhifə yenilənəcək."],
    fizzaFailed: ["x","Fizza Pay ödənişi tamamlanmadı","Ətraflı məlumat üçün sifariş nömrəsi ilə dəstəyə müraciət edə bilərsiniz."],
    epointPending: ["clock", "Ödəniş hələ təsdiqlənməyib", "Epoint-dən cavab gözləyirik. Səhifə avtomatik yenilənəcək. Təkrar ödəniş etməyin."],
    epointFailed: ["x", "Ödəniş təsdiqlənmədi", "Bu sifariş üzrə Epoint ödənişi uğursuz oldu. Kartınızdan pul çıxılıbsa, təkrar ödəniş etmədən dəstəyə müraciət edin."],
    error: ["info", "Status yoxlanıla bilmədi", "Ödənişin nəticəsini yenidən yoxlayın. Təkrar ödəniş etməyinizə ehtiyac yoxdur."],
    test: ["code-xml", "Sınaq uğurla tamamlandı", "Bu yalnız test ödənişidir. Real vəsait tutulmayıb və məhsul çatdırılmayıb."],
  };
  function stateFor(order) {
    if (order.payment_status === "refunded") return "refunded";
    if (order.payment_status === "paid") {
      if (order.status === "refund_pending") return "refund_pending";
      if (["failed", "cancelled", "refunded"].includes(order.status)) return "paid_attention";
      return "paid";
    }
    if (order.status === "cancelled") return "cancelled";
    if (order.payment_status === "failed" || order.status === "failed") return "failed";
    return "pending";
  }
  function hero(state, celebrate = false, explanation = "") {
    const [glyph, heading, description] = stateInfo[state];
    const confetti = celebrate && state === "paid" ? `<canvas class="ct-result-confetti" aria-hidden="true"></canvas>` : "";
    return `${confetti}<header class="ct-result-hero${celebrate && state === "paid" ? " ct-result-celebrate" : ""}"><div class="ct-result-orbit" aria-hidden="true"><i></i><i></i><span class="ct-result-symbol">${state === "paid" ? '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M15 33l11 11 24-24" pathLength="1" stroke-linecap="round" stroke-linejoin="round"/></svg>' : icon(glyph)}</span></div><h1 tabindex="-1" data-result-heading>${heading}</h1><p>${esc(explanation || description)}</p>${state === "test" ? '<span class="ct-result-test-label">TEST · REAL ÖDƏNİŞ DEYİL</span>' : ""}</header>`;
  }
  function thumb(item) {
    const value=String(item.image||item.catalog_image||"");
    const src=/^[a-z0-9-]+$/.test(value)?"/assets/images/products/"+value+"-400.webp":
      /^(?:https:\/\/|\/?(?:assets|uploads)\/)/.test(value)?value:"";
    return src?`<img src="${esc(src)}" alt="" loading="lazy">`:icon("shopping-bag");
  }
  const rows = items => items.map(i => `<li class="ct-result-item"><span class="ct-result-item-icon">${thumb(i)}</span><span><strong>${esc(i.name)}${i.variant_name || i.variantName ? ` · ${esc(i.variant_name || i.variantName)}` : ""}</strong><small>${esc(i.quantity)} ədəd${i.game_account?.playerId ? ` · Oyunçu ID: ${esc(i.game_account.playerId)}${i.game_account.serverId ? ` · Server: ${esc(i.game_account.serverId)}` : ""}` : ""}</small>${i.game_account?.nickname || i.game_account?.playerName ? `<small>${esc(i.game_account.nickname || i.game_account.playerName)}</small>`:""}</span><b>${money((i.unit_cents ?? i.unitCents)*i.quantity)}</b></li>`).join("");
  const detail = (title, value, glyph = "clock") => !value || value==="—" ? "" : `<div><dt>${icon(glyph)}${title}</dt><dd>${esc(value)}</dd></div>`;
  const stageIcons = {
    pending:"clock", payment_confirmed:"wallet-cards", preparing:"layers-2",
    delivering:"send", completed:"package-check", failed:"info", cancelled:"x",
    refund_pending:"history", refunded:"coins",
  };
  function trackingMarkup(order, number) {
    const history = [...(order.history || [])];
    if (history.at(-1)?.status !== order.status) history.push({status:order.status});
    const steps = history.map((event, index) => {
      const current = index === history.length - 1;
      const stamp = date(event.created_at);
      return `<li ${current ? 'aria-current="step"' : ""} style="--step:${Math.min(index,6)}">
        <span class="ct-stage-icon">${icon(stageIcons[event.status] || "history")}</span>
        <div class="ct-stage-body">
          <div><strong>${esc(labels[event.status] || event.status)}</strong>
          ${stamp !== "—" ? `<time datetime="${esc(event.created_at)}">${esc(stamp)}</time>` : ""}</div>
          ${event.note ? `<p>${esc(event.note)}</p>` : ""}
        </div></li>`;
    }).join("");
    return `<section class="ct-result-tracking" id="order-tracking" tabindex="-1"
      aria-labelledby="ct-track-title" data-stage="${esc(order.status)}">
      <header><span class="ct-result-section-icon">${icon("history")}</span>
        <div><small>${esc(number)}</small><h2 id="ct-track-title">Sifarişin gedişatı</h2></div>
        <span class="ct-stage-status">${icon(stageIcons[order.status] || "info")}${esc(labels[order.status] || order.status)}</span>
      </header>
      <ol class="ct-result-history">${steps}</ol>
      <div data-result-tools></div><p class="ct-track-feedback" role="status"></p>
    </section>`;
  }
  function receiptMarkup(order,{instructions="",profile=false}={}) {
    const state=stateFor(order),paid=order.payment_status==="paid",number="DGN-"+order.number;
    const logo={epoint:"epoint.svg",wallet:"digione-mark-dark.png?v=gold-1"}[order.payment_method];
    const status=order.status || order.payment_status;
    const deductions = [["Endirim",order.discount_cents],["Bonusla ödəniş",order.bonus_spent]]
      .filter(([,value])=>Number(value)>0).map(([label,value])=>`<div><span>${label}</span><b>−${money(value)}</b></div>`).join("");
    const instructionsMarkup=state === "pending" && order.payment_method === "manual" ? `<aside class="ct-result-instructions"><h3>${icon("building-2")} Ödəniş məlumatları</h3><p>${esc(instructions || "Köçürmə təlimatları üçün dəstəyə müraciət edin.")}</p></aside>` : "";
    const codesMarkup=paid && order.codes?.length ? `<section class="ct-result-codes"><h3>${icon("package-check")} Məhsul kodların</h3>${order.codes.map(c=>`<div><small>${esc((order.items || []).find(i=>i.product_id===c.productId)?.name || "Məhsul")}</small><span class="ct-ticket-id ct-code"><code>${esc(c.code)}</code><button type="button" data-ticket-copy aria-label="Kodu kopyala">${icon("copy")}${icon("circle-check")}</button></span></div>`).join("")}</section>` : "";
    return `<section class="ct-result-receipt"><header><span class="ct-result-section-icon">${icon(stageIcons[status] || "file-check")}</span><div class="ct-ticket-id"><h2>Sifariş nömrəsi</h2>
          <div><strong>${esc(number)}</strong><button type="button" data-ticket-copy aria-label="Sifariş nömrəsini kopyala" title="Kopyala">${icon("copy")}${icon("circle-check")}</button></div>
        </div><span class="ct-result-status-pill" data-status="${esc(status)}">${icon(stageIcons[status] || "info")} ${esc(labels[status] || status)}</span></header>
        <dl class="ct-result-meta">${detail("Sifariş tarixi",date(order.created_at))}${order.payment_method?`<div><dt>${icon("wallet-cards")}Ödəniş üsulu</dt><dd>${logo?`<img class="ct-receipt-logo" src="/assets/brands/${logo}" alt="">`:""}${esc(order.epointWidget ? "Epoint · Apple Pay / Google Pay" : methods[order.payment_method] || "Ödəniş provayderi")}</dd></div>`:""}${detail("Ödəniş statusu", labels[order.payment_status] || order.payment_status,"shield-check")}${detail("Sifariş statusu",labels[order.status] || order.status,"package-check")}</dl>
        <h3>Alınan məhsullar</h3><ul class="ct-result-items">${rows(order.items || [])}</ul>
        <div class="ct-result-deductions">
          ${order.subtotal_cents!=null?`<div><span>Məhsulların qiyməti</span><b>${money(order.subtotal_cents)}</b></div>`:""}
          ${deductions}
          ${order.fee_bps?`<div><span>Komissiya (${order.fee_bps/100}%)</span><b>${money(order.fee_cents)}</b></div>`:""}
        </div>
        <div class="ct-result-amount"><span>${paid ? "Ödənilmiş məbləğ" : state === "refunded" ? "Sifariş məbləği" : "Yekun məbləğ"}<small>AZN</small></span><strong>${money(order.total_cents)}</strong></div>${instructionsMarkup}
        ${codesMarkup}
        ${profile?"":`<nav class="ct-result-actions" aria-label="Sifariş əməliyyatları">${state === "pending" ? `<button type="button" class="ct-result-btn ct-result-primary" data-result-refresh>${icon("clock")} Statusu yoxla</button>` : `<a class="ct-result-btn ct-result-primary" href="#order-tracking">${icon("package-check")} Sifarişimi izlə ${icon("arrow-right")}</a>`}<a class="ct-result-btn" href="/profile?tab=orders">${icon("shopping-bag")} Sifarişlərim ${icon("arrow-up-right")}</a><a class="ct-result-shop" href="/#all-products">Alış-verişə davam et ${icon("arrow-right")}</a></nav>`}
        ${order.gift ? '<a class="ct-result-gift" href="/profile?tab=gifts">Hədiyyəni idarə et '+icon("arrow-right")+'</a>' : ""}
      </section>`;
  }
  function declined(reason) {
    return (reason || "İmtinanın konkret səbəbi məlum deyil.") +
      " Kartınızdan pul çıxılıbsa, təkrar ödəniş etmədən dəstəyə müraciət edin.";
  }
  function topupMarkup(result, waiting = false) {
    const { status, amountCents, feeCents, createdAt, failureReason } = result;
    const paid = status === "paid";
    const heading = paid ? "paid" : status === "failed" ? "epointFailed" :
      status === "pending" ? "epointPending" : status;
    const explanation = paid ? `Epoint ödənişi təsdiqlədi. Balansınıza ${money(amountCents)} əlavə olundu.` :
      status === "failed" ? declined(failureReason) :
      status === "checking" ? "Balans artırma əməliyyatının nəticəsini yoxlayırıq." :
      status === "pending" && !waiting ? "Epoint-dən hələ cavab gəlməyib. Təkrar ödəniş etmədən statusu bir az sonra yoxlayın." : "";
    return `<div class="ct-result-page ct-result-transient" data-result-state="${status}">
      ${hero(heading, false, explanation)}
      ${waiting ? '<span class="ct-pay-spinner" aria-hidden="true"></span>' : ""}
      <section class="ct-result-receipt">
        <header><span class="ct-result-section-icon">${icon("wallet-cards")}</span><h2>Balans artırma</h2></header>
        ${amountCents != null ? `<dl class="ct-result-meta">
          ${detail("Tarix",date(createdAt))}${detail("Ödəniş üsulu","Epoint","credit-card")}
          ${detail("Məbləğ",money(amountCents),"wallet-cards")}${feeCents != null ? detail("Komissiya",money(feeCents),"percent") : ""}
        </dl>${feeCents != null ? `<div class="ct-result-amount"><span>${paid ? "Ödənilmiş məbləğ" : "Yekun məbləğ"}</span><strong>${money(amountCents + feeCents)}</strong></div>` : ""}` : ""}
        <nav class="ct-result-actions">
          <a class="ct-result-btn ct-result-primary" href="/balance">${icon("wallet-cards")} Balansıma qayıt</a>
          ${!waiting && ["pending","error"].includes(status) ? '<button class="ct-result-btn" data-topup-refresh type="button">Yenidən yoxla</button>' :
            paid ? '<a class="ct-result-btn" href="/#all-products">Alış-verişə davam et</a>' : '<a class="ct-result-btn" href="/support">Dəstəyə müraciət et</a>'}
        </nav>
      </section></div>`;
  }
  function orderMarkup(order, { instructions = "", celebrate = false } = {}) {
    const state = stateFor(order), number = "DGN-" + order.number;
    const tracking = trackingMarkup(order, number);
    const heading = order.payment_method === "wallet" && state === "paid" && !celebrate ? "receipt"
      : order.payment_method === "fizza" && state === "pending" ? "fizzaPending"
      : order.payment_method === "fizza" && state === "failed" ? "fizzaFailed"
      : order.payment_method === "epoint" && state === "failed" ? "epointFailed"
      : order.payment_method === "epoint" && state === "pending" ? "epointPending" : state;
    const explanation = heading === "epointFailed" ? declined(order.failure_reason) :
      order.payment_method === "epoint" && state === "paid" ?
        `Epoint ${money(order.total_cents)} məbləğində ödənişi təsdiqlədi. ${number} nömrəli sifarişiniz qəbul edildi.` : "";
    return `<div class="ct-result-page" data-order-result="${esc(order.payment_status)}" data-result-state="${state}">${hero(heading, celebrate, explanation)}
      ${receiptMarkup(order,{instructions})}${tracking}</div>`;
  }
  function sandboxMarkup(payment) {
    if (payment.test !== true || payment.status !== "test_succeeded") return statusMarkup("error");
    return `<div class="ct-result-page" data-order-result="test_succeeded" data-result-state="test">${hero("test")}<section class="ct-result-receipt"><header><span class="ct-result-section-icon">${icon("code-xml")}</span><div><h2>Sınaq məlumatları</h2><strong>${esc(payment.number)}</strong></div></header><dl class="ct-result-meta">${detail("Tarix",date(payment.createdAt))}${detail("Ödəniş üsulu","Test ödənişi")}</dl><ul class="ct-result-items">${rows(payment.items || [])}</ul><div class="ct-result-amount"><span>Test məbləği</span><strong>${money(payment.totalCents)}</strong></div><nav class="ct-result-actions"><a class="ct-result-btn ct-result-primary" href="/profile">Profilə qayıt</a><a class="ct-result-shop" href="/#all-products">Alış-verişə davam et ${icon("arrow-right")}</a></nav></section></div>`;
  }
  function statusMarkup(state = "checking", message = "") {
    if (state === "unknown") return `<div class="ct-result-page ct-result-transient">${hero(state)}<a class="ct-result-btn ct-result-primary" href="/profile?tab=orders">Sifarişlərim</a></div>`;
    return `<div class="ct-result-page ct-result-transient" data-result-state="${state}">${hero(state)}${state === "error" ? `<p class="ct-result-error" role="alert">${esc(message)}</p><button type="button" class="ct-result-btn ct-result-primary" data-result-refresh>${icon("clock")} Yenidən yoxla</button><a class="ct-result-shop" href="/profile?tab=orders">Sifarişlərim ${icon("arrow-right")}</a>` : '<span class="ct-pay-spinner" aria-hidden="true"></span>'}</div>`;
  }
  function bindReceipt(content) {
    for(const copy of content.querySelectorAll("[data-ticket-copy]")) copy.addEventListener("click", async () => {
      const number = copy.previousElementSibling;
      try {
        await navigator.clipboard.writeText(number.textContent);
        copy.classList.add("is-copied");
        copy.setAttribute("aria-label","Kopyalandı");
        setTimeout(() => {
          copy.classList.remove("is-copied");
          copy.setAttribute("aria-label",number.matches("code")?"Kodu kopyala":"Sifariş nömrəsini kopyala");
        },1800);
      } catch {
        window.getSelection()?.selectAllChildren(number);
      }
    });
    const canvas = content.querySelector("canvas.ct-result-confetti");
    if (canvas) fireworks(canvas);
  }

  // Time-based trajectories keep launches and spark trails in sync on slower phones.
  function fireworks(canvas) {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const owner = canvas.parentElement;
    document.body.append(canvas);
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3500000/(w*h)));
    canvas.width = w*scale;
    canvas.height = h*scale;
    ctx.scale(scale,scale);
    ctx.lineCap = "round";
    const radius = Math.min(185,w*.21,h*.24);
    const bursts = [];
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const edge = side<0 ? 0 : w;
        const colors = [["#ffba16","#ffe982","#ff8c36"],["#54dac0","#affff0","#f7ce40"],["#ffda26","#fff2aa","#ff9660"]][i];
        const sparks = Array.from({length:w<600?44:76},(_,j)=>{
          const angle = j*2.4;
          const speed = radius*(.33+Math.sqrt(Math.random())*.88);
          return {vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
            life:.72+Math.random()*.62,color:colors[j%3],size:1+Math.random()*1.8};
        });
        bursts.push({edge,x:edge-side*radius*[.82,.48,1.12][i],
          y:h*[.31,.51,.22][i],delay:i*.54+(side > 0 ? .13 : 0),sparks});
      }
    }
    function streak(x,y,tx,ty,size,color,opacity) {
      ctx.globalAlpha=opacity;
      ctx.lineWidth=size;
      ctx.strokeStyle=color;
      ctx.beginPath();
      ctx.moveTo(tx,ty);
      ctx.lineTo(x,y);
      ctx.stroke();
    }
    const start=performance.now();
    function frame(now) {
      const t=(now-start)/1000;
      if (!owner.isConnected || motion.matches || t>3.1 || document.hidden) {
        canvas.remove();
        return;
      }
      ctx.clearRect(0,0,w,h);
      for (const b of bursts) {
        const age=t-b.delay-.44;
        if (age<-.44 || age>1.35) continue;
        if (age<0) {
          const p=1+age/.44;
          const x=u=>b.edge+(b.x-b.edge)*u;
          const y=u=>b.y+(h*.85-b.y)*(1-u)**2;
          for(let j=0;j<12;j++){
            const u=p-j*.012;
            streak(x(u),y(u),x(u-.012),y(u-.012),3-j*.19,"#ffcb36",1-j/12);
          }
          continue;
        }
        const distance=u=>1-Math.exp(-3.7*u);
        const prev=Math.max(0,age-.045);
        const d=distance(age), tail=distance(prev);
        for(const s of b.sparks){
          if(age>=s.life) continue;
          const alpha=Math.min(1,(s.life-age)*2)*(.86+.14*Math.cos(age*24+s.vx));
          streak(b.x+s.vx*d,b.y+s.vy*d+radius*.48*age*age,
            b.x+s.vx*tail,b.y+s.vy*tail+radius*.48*prev*prev,s.size,s.color,alpha);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  window.DigioneCheckoutResult = Object.freeze({receiptMarkup,trackingMarkup,bindReceipt, stateFor, orderMarkup, topupMarkup, sandboxMarkup, statusMarkup});
})();
