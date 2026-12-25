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
  const methods = { wallet:"DIGIONE balansı", epoint:"Epoint · Bank kartı", manual:"Bank köçürməsi", giftcard:"Giftcard.az", webhook:"Ödəniş provayderi" };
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
  function hero(state, celebrate = false) {
    const [glyph, heading, description] = stateInfo[state];
    // Fixed decorative pieces, only on a real successful payment transition.
    const confetti = celebrate && state === "paid" ? `<div class="ct-result-confetti" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--i:${i};--x:${(i*37)%97}%;--r:${(i*73)%360}deg;--d:${(i%6)*70}ms"></i>`).join("")}</div>` : "";
    return `<header class="ct-result-hero${celebrate && state === "paid" ? " ct-result-celebrate" : ""}">${confetti}<div class="ct-result-orbit" aria-hidden="true"><i></i><i></i><span class="ct-result-symbol">${state === "paid" ? '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M15 33l11 11 24-24" pathLength="1" stroke-linecap="round" stroke-linejoin="round"/></svg>' : icon(glyph)}</span></div><h1 tabindex="-1" data-result-heading>${heading}</h1><p>${description}</p>${state === "test" ? '<span class="ct-result-test-label">TEST · REAL ÖDƏNİŞ DEYİL</span>' : ""}</header>`;
  }
  const rows = items => items.map(i => `<li class="ct-result-item"><span class="ct-result-item-icon">${icon("shopping-bag")}</span><span><strong>${esc(i.name)}${i.variant_name || i.variantName ? ` · ${esc(i.variant_name || i.variantName)}` : ""}</strong><small>${esc(i.quantity)} ədəd${i.game_account?.playerId ? ` · Oyunçu ID: ${esc(i.game_account.playerId)}${i.game_account.serverId ? ` · Server: ${esc(i.game_account.serverId)}` : ""}` : ""}</small></span><b>${money((i.unit_cents ?? i.unitCents)*i.quantity)}</b></li>`).join("");
  const detail = (title, value, extra = "") => `<div><dt>${title}</dt><dd${extra ? ` class="${extra}"` : ""}>${esc(value)}</dd></div>`;
  function orderMarkup(order, { instructions = "", celebrate = false } = {}) {
    const state = stateFor(order), paid = order.payment_status === "paid", number = "DGN-" + order.number;
    const tracking = `<section class="ct-result-tracking" id="order-tracking" tabindex="-1"><header><span class="ct-result-section-icon">${icon("history")}</span><h2>Sifarişin gedişatı</h2></header><ol class="ct-result-history">${(order.history || []).map(h => `<li><i aria-hidden="true"></i><div><strong>${esc(labels[h.status] || h.status)}</strong><small>${esc(date(h.created_at))}</small>${h.note ? `<p>${esc(h.note)}</p>` : ""}</div></li>`).join("") || `<li><i></i><div><strong>${esc(labels[order.status] || order.status)}</strong></div></li>`}</ol><div data-result-tools></div></section>`;
    const deductions = [["Endirim",order.discount_cents],["Bonusla ödəniş",order.bonus_spent]]
      .filter(([,value])=>Number(value)>0).map(([label,value])=>`<div><span>${label}</span><b>−${money(value)}</b></div>`).join("");
    const instructionsMarkup=state === "pending" && order.payment_method === "manual" ? `<aside class="ct-result-instructions"><h3>${icon("building-2")} Ödəniş məlumatları</h3><p>${esc(instructions || "Köçürmə təlimatları üçün dəstəyə müraciət edin.")}</p></aside>` : "";
    const codesMarkup=paid && order.codes?.length ? `<section class="ct-result-codes"><h3>${icon("package-check")} Məhsul kodların</h3>${order.codes.map(c=>`<div><small>${esc((order.items || []).find(i=>i.product_id===c.productId)?.name || "Məhsul")}</small><code>${esc(c.code)}</code></div>`).join("")}</section>` : "";
    const heading = order.payment_method === "wallet" && state === "paid" && !celebrate ? "receipt"
      : order.payment_method === "epoint" && state === "failed" ? "epointFailed"
      : order.payment_method === "epoint" && state === "pending" ? "epointPending" : state;
    return `<div class="ct-result-page" data-order-result="${esc(order.payment_status)}" data-result-state="${state}">${hero(heading, celebrate)}
      <section class="ct-result-receipt"><header><span class="ct-result-section-icon">${icon("file-check")}</span><div><h2>Sifariş məlumatları</h2><strong>${esc(number)}</strong></div><span class="ct-result-status-pill">${icon(paid ? "shield-check" : state === "pending" ? "clock" : "info")} ${esc(labels[order.payment_status] || order.payment_status)}</span></header>
        <dl class="ct-result-meta">${detail("Sifariş tarixi",date(order.created_at))}${detail("Ödəniş üsulu",methods[order.payment_method] || "Ödəniş provayderi")}${detail("Ödəniş statusu", labels[order.payment_status] || order.payment_status)}${detail("Sifariş statusu",labels[order.status] || order.status)}</dl>
        <h3>Alınan məhsullar</h3><ul class="ct-result-items">${rows(order.items || [])}</ul>
        ${deductions?`<div class="ct-result-deductions">${deductions}</div>`:""}
        <div class="ct-result-amount"><span>${paid ? "Ödənilmiş məbləğ" : state === "refunded" ? "Sifariş məbləği" : "Yekun məbləğ"}<small>AZN</small></span><strong>${money(order.total_cents)}</strong></div>${instructionsMarkup}
        <nav class="ct-result-actions" aria-label="Sifariş əməliyyatları">${state === "pending" ? `<button type="button" class="ct-result-btn ct-result-primary" data-result-refresh>${icon("clock")} Statusu yoxla</button>` : `<a class="ct-result-btn ct-result-primary" href="#order-tracking">${icon("package-check")} Sifarişimi izlə ${icon("arrow-right")}</a>`}<a class="ct-result-btn" href="/profile?tab=orders">${icon("shopping-bag")} Sifarişlərim</a><a class="ct-result-shop" href="/#all-products">Alış-verişə davam et ${icon("arrow-right")}</a></nav>
        ${codesMarkup}${order.gift ? '<a class="ct-result-gift" href="/profile?tab=gifts">Hədiyyəni idarə et '+icon("arrow-right")+'</a>' : ""}
      </section>${tracking}</div>`;
  }
  function sandboxMarkup(payment) {
    if (payment.test !== true || payment.status !== "test_succeeded") return statusMarkup("error");
    return `<div class="ct-result-page" data-order-result="test_succeeded" data-result-state="test">${hero("test")}<section class="ct-result-receipt"><header><span class="ct-result-section-icon">${icon("code-xml")}</span><div><h2>Sınaq məlumatları</h2><strong>${esc(payment.number)}</strong></div></header><dl class="ct-result-meta">${detail("Tarix",date(payment.createdAt))}${detail("Ödəniş üsulu","Test ödənişi")}</dl><ul class="ct-result-items">${rows(payment.items || [])}</ul><div class="ct-result-amount"><span>Test məbləği</span><strong>${money(payment.totalCents)}</strong></div><nav class="ct-result-actions"><a class="ct-result-btn ct-result-primary" href="/profile">Profilə qayıt</a><a class="ct-result-shop" href="/#all-products">Alış-verişə davam et ${icon("arrow-right")}</a></nav></section></div>`;
  }
  function statusMarkup(state = "checking", message = "") {
    if (state === "unknown") return `<div class="ct-result-page ct-result-transient">${hero(state)}<a class="ct-result-btn ct-result-primary" href="/profile?tab=orders">Sifarişlərim</a></div>`;
    return `<div class="ct-result-page ct-result-transient" data-result-state="${state}">${hero(state)}${state === "error" ? `<p class="ct-result-error" role="alert">${esc(message)}</p><button type="button" class="ct-result-btn ct-result-primary" data-result-refresh>${icon("clock")} Yenidən yoxla</button><a class="ct-result-shop" href="/profile?tab=orders">Sifarişlərim ${icon("arrow-right")}</a>` : '<span class="ct-pay-spinner" aria-hidden="true"></span>'}</div>`;
  }
  window.DigioneCheckoutResult = Object.freeze({stateFor, orderMarkup, sandboxMarkup, statusMarkup});
})();
