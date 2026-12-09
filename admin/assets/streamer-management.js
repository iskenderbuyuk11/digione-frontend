import { api, esc, date, badge } from "./api.js?v=part2-20261209-r1";
import { toast, modal } from "./ui.js?v=part2-20261209-r1";
const names = {
  logo: "Digione Animated Logo",
  banner: "Dynamic Advertising Banner",
  products: "Product Showcase",
  qr: "QR Code Advertisement",
  "lower-third": "Animated Lower Third",
  offers: "Special Offers",
  badge: "Minimal Sponsor Badge",
};
export async function streamerPage(main, heading, module, canEdit) {
  if (module === "streamers") {
    let page = 1,
      q = "";
    async function load() {
      const d = await api(
        "admin/streamers?page=" + page + "&q=" + encodeURIComponent(q),
      );
      main.innerHTML =
        heading +
        `<form data-streamer-search class="a-range"><input aria-label="Yayımçı axtar" name="q" placeholder="Ad, e-poçt və ya istifadəçi adı" value="${esc(q)}"><button class="a-button">Axtar</button></form><div class="a-panel" style="overflow:auto"><table class="a-table"><thead><tr><th>Yayımçı</th><th>Platforma</th><th>Status</th><th>Widgetlər</th><th>Qeydiyyat</th><th></th></tr></thead><tbody>${d.items.map((s) => `<tr><td><strong>${esc(s.first_name + " " + s.last_name)}</strong><br><small>${esc(s.email)} · @${esc(s.username)}</small></td><td>${esc(s.platform)}</td><td>${badge(s.active)}<br><small>${s.email_verified_at ? "E-poçt təsdiqlənib" : "Təsdiq gözləyir"}</small></td><td>${s.active_widgets} aktiv / ${s.widgets} ümumi</td><td>${date(s.created_at)}</td><td><button class="a-button" data-streamer="${s.id}">Ətraflı</button></td></tr>`).join("") || '<tr><td colspan="6">Yayımçı qeydiyyatı yoxdur.</td></tr>'}</tbody></table></div><div class="a-range"><button class="a-button" data-prev ${page === 1 ? "disabled" : ""}>Əvvəlki</button><span>${page} · ${d.total} yayımçı</span><button class="a-button" data-next ${page * d.limit >= d.total ? "disabled" : ""}>Növbəti</button></div>`;
      main.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        q = new FormData(e.target).get("q");
        page = 1;
        load().catch((e) => toast(e.message, true));
      };
      main.querySelector("[data-prev]").onclick = () => {
        page--;
        load().catch((e) => toast(e.message, true));
      };
      main.querySelector("[data-next]").onclick = () => {
        page++;
        load().catch((e) => toast(e.message, true));
      };
      main.querySelectorAll("[data-streamer]").forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              const { streamer: s } = await api(
                "admin/streamers/" + b.dataset.streamer,
              );
              await modal(
                "Yayımçı məlumatları",
                `<p><strong>${esc(s.first_name + " " + s.last_name)}</strong><br>${esc(s.email)}<br>${esc(s.phone)}<br>${esc(s.platform)} · @${esc(s.username)}</p><label class="a-field">Aktiv hesab<input name="active" type="checkbox" ${s.active ? "checked" : ""} ${canEdit ? "" : "disabled"}></label><label class="a-field">Tərəfdaşlıq təsdiqlənib<input name="partnership" type="checkbox" ${s.partnership_approved ? "checked" : ""} ${canEdit ? "" : "disabled"}></label><h3>Widgetlər</h3>${s.widgets.map((w) => `<p>${esc(w.name)} · ${esc(names[w.type_id])} · ${badge(w.active)}<br><small>${date(w.created_at)} · ${w.config.width || 800} × ${w.config.height || 200}</small></p>`).join("") || "<p>Widget yoxdur.</p>"}`,
                canEdit
                  ? [
                      {
                        label: "Saxla",
                        style: "a-button--primary",
                        run: async (dialog) => {
                          await api("admin/streamers/" + s.id, {
                            method: "PATCH",
                            body: {
                              active:
                                dialog.querySelector("[name=active]").checked,
                              partnershipApproved:
                                dialog.querySelector("[name=partnership]")
                                  .checked,
                            },
                          });
                          toast("Yayımçı yeniləndi.");
                          load();
                        },
                      },
                    ]
                  : [],
              );
            } catch (e) {
              toast(e.message, true);
            }
          }),
      );
    }
    await load();
    return;
  }
  const [d, meta] = await Promise.all([
    api("admin/streamer-widgets"),
    api("admin/meta"),
  ]);
  main.innerHTML =
    heading +
    `<p class="a-note">Dəyişikliklər bütün yayımçıların aktiv widgetlərinə avtomatik ötürülür. Şəxsi fərdiləşdirmələr standart parametrlərdən üstündür.</p>` +
    d.types
      .map(
        (t) =>
          `<form class="a-panel a-panel-body" data-type="${t.id}" style="margin-bottom:20px"><h2>${esc(names[t.id])}</h2><div class="a-form-grid"><label class="a-field">Aktiv<input name="enabled" type="checkbox" ${t.enabled ? "checked" : ""}></label><label class="a-field">Reklam mətnləri (hər sətirdə bir mətn)<textarea name="texts" rows="7">${esc((t.content.texts || []).join("\n"))}</textarea></label><label class="a-field">Reklam məhsulları<select name="productIds" multiple size="6">${meta.products.map((p) => `<option value="${esc(p.id)}" ${(t.content.productIds || []).includes(p.id) ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select><small>Seçim boş olduqda bütün uyğun məhsullar göstərilir.</small></label><label class="a-field">Kampaniya banneri (HTTPS və ya /uploads/)<input name="campaignImage" type="text" value="${esc(t.content.campaignImage || "")}"></label><label class="a-field">Kampaniya başlığı<input name="campaignTitle" maxlength="150" value="${esc(t.content.campaignTitle || "")}"></label><label class="a-field">Standart animasiya<select name="animation">${["slide", "fade", "mask", "none"].map((v, i) => `<option value="${v}" ${v === (t.content.defaults?.animation || "slide") ? "selected" : ""}>${["Sürüşmə", "Solma", "Maska", "Animasiyasız"][i]}</option>`).join("")}</select></label><label class="a-field">Standart sürət<input name="speed" type="number" min=".5" max="3" step=".1" value="${t.content.defaults?.speed || 1}"></label><label class="a-field">Göstərilmə müddəti (saniyə)<input name="duration" type="number" min="3" max="120" value="${t.content.defaults?.duration || 10}"></label><label class="a-field">Təkrar intervalı (saniyə)<input name="interval" type="number" min="0" max="3600" value="${t.content.defaults?.interval ?? 20}"></label></div><button class="a-button a-button--primary" ${canEdit ? "" : "disabled"}>Dəyişiklikləri saxla</button><p role="status" data-result></p></form>`,
      )
      .join("");
  main.querySelectorAll("[data-type]").forEach((form) => {
    if (!canEdit)
      form
        .querySelectorAll("input,select,textarea")
        .forEach((el) => (el.disabled = true));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const b = form.querySelector("button");
      b.disabled = true;
      try {
        const f = new FormData(form),
          original = d.types.find((t) => t.id === form.dataset.type);
        await api("admin/streamer-widgets/" + form.dataset.type, {
          method: "PUT",
          body: {
            enabled: f.has("enabled"),
            content: {
              texts: String(f.get("texts"))
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
              productIds: f.getAll("productIds"),
              campaignImage: f.get("campaignImage"),
              campaignTitle: f.get("campaignTitle"),
              defaults: {
                ...original.content.defaults,
                animation: f.get("animation"),
                speed: Number(f.get("speed")),
                duration: Number(f.get("duration")),
                interval: Number(f.get("interval")),
              },
            },
          },
        });
        form.querySelector("[data-result]").textContent =
          "Saxlanıldı. Aktiv widgetlər avtomatik yenilənir.";
      } catch (e) {
        toast(e.message, true);
      } finally {
        b.disabled = false;
      }
    };
  });
}
