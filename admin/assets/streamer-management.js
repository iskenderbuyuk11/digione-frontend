import { api, esc, date, badge } from "./api.js?v=10a78a3e7a99";
import { toast, modal } from "./ui.js?v=316d52710bf4";
const names = {
  sponsor: "Digione Animated Sponsor",
  logo: "Digione Animated Logo",
  banner: "Dynamic Advertising Banner",
  products: "Product Showcase",
  qr: "QR Code Advertisement",
  "lower-third": "Animated Lower Third",
  offers: "Special Offers",
  badge: "Minimal Sponsor Badge",
};
export async function streamerPage(
  main,
  heading,
  module,
  canEdit,
  current = () => true,
) {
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
  const { widgetManagement } =
    await import("./widget-management.js?v=ef35836cf3de");
  await widgetManagement(main, heading, canEdit, current);
}
