import { api, esc } from "./api.js?v=30c70c0169cd";
const date = (v) =>
  v ? new Date(v).toLocaleString("az-AZ", { timeZone: "Asia/Baku" }) : "—";
const money = (v) => (Number(v) / 100).toFixed(2) + " AZN";
const table = (headers, rows) =>
  '<div class="a-table-wrap"><table class="a-table"><thead><tr>' +
  headers.map((v) => "<th>" + esc(v) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const json = (v) => esc(JSON.stringify(v, null, 2));
export async function sandboxPage(main, heading, current, toast) {
  const state = await api("admin/sandbox-gateway");
  if (!current()) return;
  if (state.mode === "live") {
    main.innerHTML =
      heading +
      `<section class="a-panel a-sandbox-panel"><h2>Sandbox ayrı mühitdə işləyir</h2><p>LIVE admin panelindən test sifarişi və ya ödənişi yaratmaq mümkün deyil.</p>${state.launchUrl ? `<a class="a-button" href="${esc(state.launchUrl)}" target="_blank" rel="noopener noreferrer">Sandbox admin panelini aç</a>` : "<p>Serverdə SANDBOX_ADMIN_URL ünvanını konfiqurasiya edin.</p>"}</section>`;
    return;
  }
  main.innerHTML =
    heading +
    `<section class="a-panel a-sandbox-panel"><h2>DIGIONE Sandbox · ayrı test mühiti</h2><p>Bu panel yalnız test bazasını idarə edir. Real ödənişlər, kodlar və balanslar dəyişmir.</p><form data-sandbox-config><label><input type="checkbox" name="enabled" ${state.config.enabled ? "checked" : ""}> Gateway aktivdir</label><label>Standart ssenari <select name="scenario">${state.scenarios.map((v) => `<option value="${esc(v)}" ${v === state.config.scenario ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label><label>Gecikmə (saniyə) <input type="number" name="delay" min="0" max="120" value="${state.config.delay_seconds}" required></label><button class="a-button a-button--primary" type="submit">Yadda saxla</button></form><p><a href="/">Test mağazası</a> · <a href="/admin/orders">Test sifarişləri</a> · <a href="/admin/payments">Test ödənişləri</a> · <a href="/admin/customers">Test istifadəçiləri</a> · <a href="/admin/products">Test məhsulları</a> · <a href="/admin/inventory">Test stokları</a></p><p><small>Tam sıfırlama yalnız dayandırılmış Sandbox servisi üçün serverdə RESET_SANDBOX_ONLY təsdiqi ilə mümkündür.</small></p><button class="a-button" data-sandbox-reload>Yenilə</button> <button class="a-button" data-sandbox-notices>Test bildirişləri</button><div data-sandbox-detail></div></section><section class="a-panel a-sandbox-panel"><h2>Ödəniş sessiyaları</h2>${table(
      [
        "Sifariş",
        "Məbləğ",
        "Gateway",
        "Sifariş",
        "Ssenari",
        "Tarix",
        "Diaqnostika",
      ],
      state.rows.map((s) => [
        "DGN-" + esc(s.number),
        money(s.amount_cents),
        esc(s.status),
        esc(s.order_status),
        esc(s.scenario || "—"),
        date(s.created_at),
        `<button class="a-button" data-session="${esc(s.id)}">Bax</button>`,
      ]),
    )}</section>`;
  const refresh = () => sandboxPage(main, heading, current, toast);
  const form = main.querySelector("[data-sandbox-config]");
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("admin/sandbox-gateway/config", {
        method: "POST",
        body: {
          enabled: form.elements.enabled.checked,
          scenario: form.elements.scenario.value,
          delaySeconds: Number(form.elements.delay.value),
        },
      });
      toast("Sandbox konfiqurasiyası saxlanıldı");
      await refresh();
    } catch (e) {
      toast(e.message);
    }
  };
  main.querySelector("[data-sandbox-reload]").onclick = refresh;
  const detail = main.querySelector("[data-sandbox-detail]");
  main.querySelector("[data-sandbox-notices]").onclick = async () => {
    try {
      const r = await api("admin/sandbox-gateway/notifications");
      if (!current()) return;
      detail.innerHTML = `<h3>Test bildirişləri</h3><h4>E-mail test qutusu</h4>${table(
        ["Mövzu", "Status", "Nəticə", "Məzmun"],
        r.email.map((n) => [
          esc(n.subject),
          esc(n.status),
          esc(n.last_error || "—"),
          `<details><summary>Oxu</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.body)}</pre></details>`,
        ]),
      )}<h4>Telegram outbox</h4>${table(
        ["Hadisə", "Status", "Cəhd", "Nəticə", "Tarix"],
        r.telegram.map((n) => [
          esc(n.event_type),
          esc(n.status),
          esc(n.attempts),
          esc(n.last_error || "—"),
          date(n.created_at),
        ]),
      )}`;
    } catch (e) {
      toast(e.message);
    }
  };
  const show = async (id) => {
    try {
      const d = await api("admin/sandbox-gateway/" + encodeURIComponent(id));
      if (!current()) return;
      const steps = d.trace.map((s) => [
        date(s.created_at),
        esc(s.step),
        esc(s.status),
        esc(s.service),
        esc(s.duration_ms) + " ms",
        esc(s.detail),
      ]);
      detail.innerHTML = `<h3>DGN-${esc(d.session.number)} · proses izləmə</h3><p style="overflow-wrap:anywhere">Transaction: ${esc(d.session.transaction_id)}<br>Trace: ${esc(d.session.trace_id)}<br>Session: ${esc(d.session.id)}</p><div data-actions>${(d
        .session.status === "pending"
        ? ["success"]
        : d.session.status === "paid"
          ? ["fullRefund", "partialRefund"]
          : []
      )
        .concat(["replay"])
        .map(
          (v) =>
            `<button class="a-button" data-event="${v}">${esc({ success: "Gözləyən ödənişi tamamla", fullRefund: "Tam geri ödəniş", partialRefund: "Qismən geri ödəniş diaqnostikası", replay: "Webhook-u təkrarla" }[v])}</button>`,
        )
        .join(
          " ",
        )}</div><h4>Gateway trace</h4>${table(["Bakı vaxtı", "Mərhələ", "Status", "Servis", "Müddət", "Nəticə"], steps)}<h4>Faktiki sifariş tarixçəsi</h4>${table(
        ["Tarix", "Status", "Qeyd"],
        d.history.map((h) => [date(h.created_at), esc(h.status), esc(h.note)]),
      )}<h4>Diaqnostika</h4><p>${d.issues.length ? esc(d.issues.length) + " uğursuz və ya gözləyən mərhələ var. Trace nəticələrini və webhook növbəsini yoxlayın." : "Gateway trace-də uğursuz mərhələ qeydə alınmayıb."}</p><ul>${d.issues.map((i) => `<li><b>${esc(i.step)}</b> — ${esc(i.detail)}<br><small>${esc(i.recommendation)}</small></li>`).join("")}</ul><button class="a-button" data-export>JSON hesabatı</button><details><summary>DB sübutları (ödəniş, stok, bonus, ailə, abunəlik, webhook, audit)</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${json({ payments: d.payments, stock: d.stock, bonus: d.bonus, family: d.family, subscriptions: d.subscriptions, events: d.events, audit: d.audit, telegram: d.telegram })}</pre></details>`;
      detail.querySelector("[data-export]").onclick = () => {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "sandbox-trace-" + d.session.trace_id + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      detail.querySelectorAll("[data-event]").forEach(
        (b) =>
          (b.onclick = async () => {
            b.disabled = true;
            try {
              await api(
                "admin/sandbox-gateway/" + encodeURIComponent(id) + "/event",
                { method: "POST", body: { scenario: b.dataset.event } },
              );
              toast("Test hadisəsi qəbul edildi");
              await show(id);
            } catch (e) {
              toast(e.message);
              b.disabled = false;
            }
          }),
      );
      detail.scrollIntoView({ block: "start" });
    } catch (e) {
      toast(e.message);
    }
  };
  main
    .querySelectorAll("[data-session]")
    .forEach((b) => (b.onclick = () => show(b.dataset.session)));
}
