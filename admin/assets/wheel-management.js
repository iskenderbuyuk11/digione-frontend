import { api, esc, icon, money, date } from "./api.js?v=part2-20261209-r1";
import { toast, asset } from "./ui.js?v=part2-20261209-r1";
export async function wheelPage(main, heading, canEdit) {
  const data = await api("admin/wheel"),
    settings = data.settings;
  main.innerHTML =
    heading +
    `<div class="a-metric-grid"><section class="a-panel a-panel-body"><small>Ümumi fırlatma</small><h2>${data.stats.spins}</h2></section><section class="a-panel a-panel-body"><small>Qazanılmış mükafatlar</small><h2>${data.stats.winners}</h2></section><section class="a-panel a-panel-body"><small>Dəyəri müəyyən mükafatlar</small><h2>${money(data.stats.valued_cents)}</h2><small>${data.stats.unvalued} kupon / UC mükafatının sabit pul dəyəri yoxdur.</small></section></div><form data-wheel-form class="a-panel a-panel-body"><h2>Kampaniyanın idarəetməsi</h2><p>Alış-verişə bağlı təsadüfi mükafat kampaniyasını istifadəyə verməzdən əvvəl tətbiq olunan hüquqi tələblərə uyğunluğunu yoxlayın.</p><div class="a-form-grid"><label class="a-field">Aktiv<input name="enabled" type="checkbox" ${settings.enabled ? "checked" : ""}></label><label class="a-field">Gündəlik fırlatma limiti<input name="dailyLimit" type="number" min="1" max="20" value="${settings.dailyLimit}" required></label><label class="a-field">Gündəlik minimum (₼)<input name="dailyMinimum" type="number" min="0" step=".01" value="${settings.dailyMinimum}" required></label><label class="a-field">Həftəlik minimum (₼)<input name="weeklyMinimum" type="number" min="0" step=".01" value="${settings.weeklyMinimum}" required></label></div><p>Gündəlik VƏ YA həftəlik şərt kifayətdir. Yalnız tamamlanmış və ödənilmiş sifarişlər hesablanır. Həftə Bakı vaxtı ilə bazar ertəsi başlayır.</p><div data-wheel-prizes></div><button class="a-button" type="button" data-wheel-add>${icon("plus")} Mükafat əlavə et</button><div data-wheel-preview style="margin:24px auto;position:relative;width:280px;max-width:100%;aspect-ratio:1;border-radius:50%;border:8px solid #f6cf32;box-shadow:0 12px 30px #0002" aria-label="Çarxın canlı önizləməsi"></div><p data-wheel-sum role="status"></p><button class="a-button a-button--primary" type="submit" ${canEdit ? "" : "disabled"}>Yadda saxla</button><p role="alert" data-wheel-error></p></form><section class="a-panel"><div class="a-panel-header"><h2>Son 100 fırlatma</h2></div><div class="a-table-wrap"><table class="a-table"><thead><tr><th>Müştəri</th><th>Mükafat</th><th>Tarix</th><th>Çatdırılma</th></tr></thead><tbody>${data.items.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.prize.name)}</td><td>${date(r.created_at)}</td><td>${esc({ none: "Tələb yoxdur", unclaimed: "ID gözlənilir", requested: "Tələb göndərilib" }[r.claim_status])}</td></tr>`).join("")}</tbody></table></div></section>`;
  const form = main.querySelector("form"),
    container = form.querySelector("[data-wheel-prizes]");
  let prizes = settings.prizes.map((p) => ({ ...p }));
  function render() {
    container.innerHTML = prizes
      .map(
        (p, i) =>
          `<fieldset data-prize="${i}" class="a-panel a-panel-body"><legend>Mükafat ${i + 1}</legend><div class="a-form-grid"><label class="a-field">Ad<input data-key="name" value="${esc(p.name)}" maxlength="100" required></label><label class="a-field">Qısa ad<input data-key="short" value="${esc(p.short)}" maxlength="24" required></label><label class="a-field">Növ<select data-key="kind">${[
            ["bonus", "Bonus (AZN)"],
            ["coupon", "Endirim kuponu (%)"],
            ["uc", "PUBG UC"],
            ["empty", "Boş"],
            ["inactive", "Aktiv olmayan vitrin"],
          ]
            .map(
              ([v, t]) =>
                `<option value="${v}" ${p.kind === v ? "selected" : ""}>${t}</option>`,
            )
            .join(
              "",
            )}</select></label><label class="a-field">Məbləğ / faiz<input type="number" data-key="amount" min="0" step=".01" value="${p.amount || 0}"></label><label class="a-field">Mükafat dəyəri (qəpik, qeyri-bonus üçün istəyə bağlı)<input type="number" data-key="valueCents" min="0" step="1" value="${p.valueCents ?? ""}"></label><label class="a-field">Ehtimal (%)<input type="number" data-key="weight" min="0" max="100" step=".01" value="${p.weight}" required></label><label class="a-field">Rəng<input type="color" data-key="color" value="${esc(p.color)}"></label><label class="a-field">Aktiv<input type="checkbox" data-key="active" ${p.active ? "checked" : ""}></label><label class="a-field">Şəkil yüklə<input type="file" data-prize-image accept="image/png,image/jpeg,image/webp">${p.image ? `<img src="${esc(asset(p.image))}" width="60" height="60" alt="${esc(p.name)}">` : ""}</label></div><button class="a-button a-button--danger" type="button" data-prize-delete="${i}">Mükafatı sil</button></fieldset>`,
      )
      .join("");
    preview();
  }
  function preview() {
    const active = prizes.filter((p) => p.active && p.weight > 0),
      total = active.reduce((s, p) => s + Number(p.weight), 0);
    const step = 360 / Math.max(1, prizes.length);
    const stops = prizes.map(
      (p, i) =>
        `${p.color}${p.active && p.weight > 0 ? "" : "88"} ${i * step}deg ${(i + 1) * step}deg`,
    );
    const preview = form.querySelector("[data-wheel-preview]");
    preview.style.background = stops.length
      ? `conic-gradient(from ${-step / 2}deg,${stops.join(",")})`
      : "#ddd";
    preview.innerHTML =
      prizes
        .map(
          (p, i) =>
            `<span title="${esc(p.name)}: ${p.weight}%" style="position:absolute;left:50%;top:50%;font-size:11px;font-weight:750;color:white;text-shadow:0 1px 3px #000;white-space:nowrap;max-width:74px;overflow:hidden;text-overflow:ellipsis;transform:translate(-50%,-50%) rotate(${i * step - 90}deg) translateX(86px) rotate(90deg)">${esc(p.short)}</span>`,
        )
        .join("") +
      `<span style="position:absolute;inset:39%;background:#171717;border:2px solid #f6cf32;border-radius:50%;display:grid;place-items:center;color:#f6cf32">${icon("gift")}</span>`;
    form.querySelector("[data-wheel-sum]").textContent =
      `Aktiv ehtimallar: ${total.toFixed(2)}% — ${Math.abs(total - 100) < 0.001 ? "uyğundur" : "cəmi 100% olmalıdır"}`;
  }
  container.oninput = (e) => {
    const row = e.target.closest("[data-prize]"),
      key = e.target.dataset.key;
    if (!row || !key) return;
    prizes[+row.dataset.prize][key] =
      e.target.type === "checkbox"
        ? e.target.checked
        : e.target.type === "number"
          ? e.target.value === ""
            ? undefined
            : Number(e.target.value)
          : e.target.value;
    preview();
  };
  container.onchange = async (e) => {
    if (!e.target.matches("[data-prize-image]") || !e.target.files[0]) return;
    const row = e.target.closest("[data-prize]"),
      body = new FormData();
    body.append("image", e.target.files[0]);
    try {
      prizes[+row.dataset.prize].image = (
        await api("admin/uploads", { method: "POST", body })
      ).url;
      render();
    } catch (error) {
      toast(error.message, true);
    }
  };
  container.onclick = (e) => {
    const b = e.target.closest("[data-prize-delete]");
    if (b) {
      prizes.splice(+b.dataset.prizeDelete, 1);
      render();
    }
  };
  form.querySelector("[data-wheel-add]").onclick = () => {
    prizes.push({
      key: crypto.randomUUID().slice(0, 8),
      name: "Yeni mükafat",
      short: "Mükafat",
      kind: "empty",
      amount: 0,
      weight: 0,
      active: false,
      color: "#d2a934",
      art: "orbit",
      image: "",
    });
    render();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      await api("admin/wheel", {
        method: "PUT",
        body: {
          enabled: form.elements.enabled.checked,
          dailyLimit: Number(form.elements.dailyLimit.value),
          dailyMinimum: Number(form.elements.dailyMinimum.value),
          weeklyMinimum: Number(form.elements.weeklyMinimum.value),
          prizes,
        },
      });
      toast("Çarx ayarları yadda saxlanıldı.");
    } catch (error) {
      form.querySelector("[data-wheel-error]").textContent = error.message;
    } finally {
      button.disabled = !canEdit;
    }
  };
  if (!canEdit)
    form
      .querySelectorAll("input,select,button")
      .forEach((n) => (n.disabled = true));
  render();
}
