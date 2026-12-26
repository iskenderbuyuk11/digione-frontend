(() => {
  "use strict";
  const labels = {
    pending: "Ödəniş gözlənilir",
    payment_confirmed: "Ödəniş təsdiqləndi",
    preparing: "Hazırlanır",
    delivering: "Çatdırılır",
    completed: "Tamamlandı",
    failed: "Uğursuz oldu",
    cancelled: "Ləğv edildi",
    refund_pending: "Geri ödəniş gözlənilir",
    refunded: "Geri ödənildi",
  };
  function decorate(host, order, refresh, { showStatus = true } = {}) {
    host.querySelector(".dg-order-tools")?.remove();
    const tools = document.createElement("div");
    tools.className = "dg-order-tools";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "dg-secondary";
    copy.textContent = "Sifariş nömrəsini kopyala";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText("DGN-" + order.number);
        copy.textContent = "Kopyalandı ✓";
      } catch {
        copy.textContent = "DGN-" + order.number;
      }
    };
    const receipt = document.createElement("a");
    receipt.dataset.operation = "document";
    receipt.className = "dg-secondary";
    receipt.textContent = "Sifariş sənədini yüklə";
    receipt.href =
      window.DigioneRuntime?.api("customer/orders/" + order.id + "/receipt") ||
      "/api/customer/orders/" + order.id + "/receipt";
    const support = document.createElement("a");
    support.dataset.operation = "support";
    support.className = "dg-secondary";
    support.textContent = "Sifarişlə bağlı dəstək";
    support.href =
      "/support?order=" + encodeURIComponent("DGN-" + order.number);
    tools.append(copy, receipt, support);
    if (["paid", "refunded"].includes(order.payment_status)) {
      const pdf = document.createElement("a");
      pdf.dataset.operation = "pdf";
      pdf.className = "dg-secondary";
      pdf.textContent = "Elektron qəbz · PDF";
      const path = "customer/orders/" + order.id + "/receipt.pdf";
      pdf.href = window.DigioneRuntime?.api(path) || "/api/" + path;
      receipt.after(pdf);
    }
    if (refresh) {
      const check = document.createElement("button");
      check.dataset.operation = "refresh";
      check.type = "button";
      check.className = "dg-secondary";
      check.textContent = "Statusu yenilə";
      check.onclick = async () => {
        check.disabled = true;
        try {
          await refresh();
        } finally {
          check.disabled = false;
        }
      };
      tools.append(check);
    }
    if (
      (["failed", "cancelled"].includes(order.status) && order.payment_status !== "paid") ||
      (order.status==="completed" && !order.gift && order.items?.length &&
        order.items.every(i=>i.product_id && i.delivery!=="subscription_renewal"))
    ) {
      const retry = document.createElement("button");
      retry.dataset.operation = "retry";
      retry.type = "button";
      retry.className = "dg-secondary";
      retry.textContent = "Yenidən sifariş et";
      retry.onclick = async () => {
        retry.disabled = true;
        try {
          await window.DigioneCartSync?.ready();
          const cart = window.DigioneShop.getCart();
          for (const i of order.items) {
            const key =
              i.product_id +
              (i.variant_sku ? "::" + encodeURIComponent(i.variant_sku) : "");
            cart[key] = Math.min(99, (cart[key] || 0) + i.quantity);
          }
          window.DigioneShop.setCart(cart);
          await window.DigioneCartSync?.flush();
          location.assign("/checkout");
        } catch (e) {
          retry.disabled = false;
          window.DigioneNotify?.show({
            title: "Səbət yenilənmədi",
            message: e.message,
            tone: "warning",
          });
        }
      };
      tools.append(retry);
    }
    if (host.matches("[data-result-tools]")) {
      // The receipt already has a copy control beside the order number.
      copy.remove();
      const symbols = {
        document: ["file-text","download"], pdf:["file-check","download"],
        support:["headset","arrow-up-right"], refresh:["history","arrow-right"],
        retry:["shopping-cart","arrow-right"],
      };
      const glyph = name => `<svg aria-hidden="true" class="dg-icon"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;
      for (const action of tools.children) {
        const [symbol, arrow] = symbols[action.dataset.operation];
        const label = document.createElement("span");
        label.textContent = action.textContent;
        action.replaceChildren(label);
        action.insertAdjacentHTML("afterbegin",`<span class="ct-tool-icon">${glyph(symbol)}</span>`);
        action.insertAdjacentHTML("beforeend",glyph(arrow));
      }
    }
    const status = document.createElement("p");
    status.className = "pd-alert";
    status.setAttribute("role", "status");
    status.textContent = labels[order.status] || "Sifariş statusu yenilənir";
    if (order.status === "pending")
      status.textContent +=
        " · Ödəniş serverdə təsdiqləndikdən sonra sifariş hazırlanacaq.";
    if (showStatus) host.prepend(status, tools);
    else host.prepend(tools);
  }
  window.DigioneOrderTools = Object.freeze({ decorate, labels });
})();
