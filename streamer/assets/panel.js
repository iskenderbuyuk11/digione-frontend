import {
  esc,
  base,
  url,
  api,
  apiUrl,
  icon,
  brand,
  platformLogo,
  money,
  date,
  defaults,
  toast,
  copy,
  confirmAction,
  widgetLink,
} from "./shared.js?v=part2-20261209-r1";
import { mountWidget } from "./widget-renderer.js?v=part2-20261209-r1";
import { sponsorDefaults } from "./sponsor-config.js?v=part2-20261209-r1";
import { sponsorStudio } from "./sponsor-studio.js?v=part2-20261209-r1";
const root = document.querySelector("#app");
const fragment = new URLSearchParams(location.hash.slice(1)),
  handoff = fragment.get("handoff") || "",
  actionToken = fragment.get("token") || "";
if (location.hash)
  history.replaceState({}, "", location.pathname + location.search);
let user,
  types = [],
  products = [],
  dashboard,
  disposePreviews = [],
  renderVersion = 0,
  usernameTimer;
const labels = {
  contracts: "Müqavilələr və qaydalar",
  dashboard: "İdarəetmə paneli",
  widgets: "Widgetlər",
  "my-widgets": "Widgetlərim",
  profile: "Yayımçı profilim",
  guide: "Quraşdırma təlimatı",
  notifications: "Bildirişlər",
  settings: "Tənzimləmələr",
  support: "Dəstək",
};
const navIcons = {
  contracts: "guide",
  dashboard: "dashboard",
  widgets: "widgets",
  "my-widgets": "layers",
  profile: "user",
  guide: "guide",
  notifications: "bell",
  settings: "settings",
  support: "support",
};
const authRoutes = [
  "login",
  "register",
  "forgot-password",
  "reset-password",
  "verify-email",
  "resend-verification",
];
const route = () =>
  location.pathname.slice(base.length).split("/").filter(Boolean);
let storeOrigin = window.DigioneRuntime.storeOrigin;
const storeHost = () => esc(new URL(storeOrigin).hostname);
try {
  document.documentElement.dataset.theme =
    (window.DigioneLegal?.allows("functional")
      ? window.DigioneLegal?.allows("functional")
        ? localStorage.getItem("dg-streamer-theme")
        : null
      : null) || "dark";
} catch {}
const themeButton = () =>
  `<button type="button" class="icon-button" data-action="theme" aria-label="Gecə və gündüz rejimi">${icon("theme")}</button>`;
const wave = () =>
  '<div class="mini-wave">' +
  Array.from({ length: 13 }, () => "<i></i>").join("") +
  "</div>";
const glass = () =>
  `<div class="orbit"></div><div class="glass-tile"><div class="brand">${brand()}</div>${wave()}<small>${storeHost()}</small></div>`;
const avatar = () =>
  `<span class="avatar">${user.avatar ? `<img src="${esc(window.DigioneRuntime.asset(user.avatar))}" alt="" referrerpolicy="no-referrer">` : esc(user.first_name[0] + user.last_name[0])}</span>`;
function field(label, name, type = "text", value = "", extra = "") {
  return `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
}
function passwordField(label, name = "password") {
  return `<label>${label}<span class="password-field"><input name="${name}" type="password" required ${name === "currentPassword" ? 'autocomplete="current-password"' : 'autocomplete="new-password" minlength="14"'} maxlength="128" placeholder="${name === "currentPassword" ? "Mövcud şifrəniz" : "Ən azı 14 simvol"}"><button type="button" data-action="password-visibility" aria-label="Şifrəni göstər" aria-pressed="false">${icon("eye")}</button></span></label>`;
}
function platforms(selected = "kick") {
  return `<div class="platforms">${["kick", "tiktok", "youtube"].map((p) => `<label class="platform-choice"><input type="radio" name="platform" value="${p}" ${selected === p ? "checked" : ""} required>${platformLogo(p)}<span>${{ kick: "Kick", tiktok: "TikTok", youtube: "YouTube" }[p]}</span></label>`).join("")}</div>`;
}
function setMessage(form, text, error = false) {
  const n = form.querySelector("[data-message]");
  n.textContent = text;
  n.classList.toggle("error", error);
}
function navigate(path) {
  history.pushState({}, "", url(path));
  render().catch(fatal);
  window.scrollTo({ top: 0 });
}
function clean() {
  disposePreviews.splice(0).forEach((fn) => fn());
  clearTimeout(usernameTimer);
}
function fatal(e) {
  clean();
  root.innerHTML = `<div class="initial-loading"><div class="panel panel-body"><h2>Paneli yükləmək mümkün olmadı</h2><p>${esc(e.message)}</p><button data-action="reload">Yenidən cəhd et</button></div></div>`;
}
function preview(host, type, config = {}, isPreview = true) {
  const t = types.find((t) => t.id === type),
    content = t?.content || {},
    c = {
      ...defaults,
      width: t?.width || 800,
      height: t?.height || 200,
      ...(type === "sponsor" ? sponsorDefaults : {}),
      ...content.defaults,
      ...config,
    };
  const ids = c.productIds.length ? c.productIds : content.productIds || [];
  return mountWidget(
    host,
    {
      type,
      config: c,
      texts: content.texts,
      products: products.filter(
        (p) =>
          (!ids.length || ids.includes(p.id)) &&
          (type !== "offers" || p.discount > 0),
      ),
      partnershipApproved: user?.partnership_approved,
      campaignImage: content.campaignImage,
      campaignTitle: content.campaignTitle,
    },
    { preview: isPreview },
  );
}
function mountPreviews() {
  document.querySelectorAll("[data-preview]").forEach((n) => {
    const widget = dashboard?.widgets.find((w) => w.id === n.dataset.widget);
    disposePreviews.push(preview(n, n.dataset.preview, widget?.config));
  });
}
async function renderAuth(page) {
  let c = null;
  if (handoff || page === "register") {
    try {
      c = (await api("context", { method: "POST", body: { handoff } }))
        .customer;
    } catch {}
  }
  const register = page === "register",
    login = page === "login";
  root.innerHTML = `<div class="auth"><aside class="auth-aside"><a class="brand" href="${esc(storeOrigin)}">${brand()}</a><div class="auth-art"><span class="eyebrow">YAYIMININ YENİ İMZASI</span><h1>Səhnə sənin.<br><em>İmza Digione.</em></h1><p>Yayımına uyğun reklamlar yarat. Fərdiləşdir. Bir bağlantı ilə OBS Studio-ya əlavə et.</p><div class="auth-composition">${glass()}<span class="floating-tag">${icon("check")} OBS Studio ilə uyğundur</span></div></div><footer><span>© ${new Date().getFullYear()} Digione</span><a href="${esc(storeOrigin)}/melumat">İstifadə qaydaları ${icon("external")}</a></footer></aside><main class="auth-main"><div class="auth-theme">${themeButton()}</div><span class="eyebrow">DIGIONE STREAMER</span><h2>${register ? "Yayımçı ailəsinə qoşul." : login ? "Yenidən xoş gəldin." : page === "verify-email" ? "E-poçtunu təsdiqlə." : page === "reset-password" ? "Yeni şifrə təyin et." : page === "resend-verification" ? "Təsdiq məktubu istə." : "Hesabına yenidən qayıt."}</h2><p>${register ? "Yayımın üçün ilk addımı burada at." : login ? "Yayımını bir addım irəli aparmağa hazırsan?" : "Hesabının təhlükəsizliyini birlikdə qoruyaq."}</p>${register && !c ? `<div class="connect-notice">Yayımçı hesabı mövcud müştəri hesabınıza bağlanır.<br><a class="button primary" href="${esc(apiUrl("launch"))}">Müştəri hesabını əlaqələndir ${icon("arrow")}</a></div>` : ""}<form data-auth="${page}"><div class="form-grid">${register ? field("Ad", "firstName", "text", c?.name?.split(" ")[0] || "", 'required maxlength="60" autocomplete="given-name"') + field("Soyad", "lastName", "text", c?.name?.split(" ").slice(1).join(" ") || "", 'required maxlength="60" autocomplete="family-name"') : ""}${!["verify-email", "reset-password"].includes(page) ? `<div class="${register ? "" : "full"}">${field("E-poçt ünvanı", "email", "email", c?.email || "", 'required maxlength="254" autocomplete="email" placeholder="ad@example.com"')}</div>` : ""}${register ? field("Telefon nömrəsi", "phone", "tel", c?.phone || "", 'required maxlength="25" autocomplete="tel" placeholder="+994 50 000 00 00"') + `<div class="full"><label>Yayım platforması</label>${platforms()}</div>` : ""}${register || login ? `<div class="full">${field("Streamer istifadəçi adı", "username", "text", "", 'required minlength="3" maxlength="30" pattern="[a-z0-9_]{3,30}" autocomplete="username" placeholder="sənin_yayımın"')}<div class="username-status" role="status"></div></div>` : ""}${register || login || page === "reset-password" ? `<div class="${register ? "" : "full"}">${passwordField("Şifrə")}</div>` : ""}${register || page === "reset-password" ? passwordField("Şifrənin təkrarı", "confirmPassword") : ""}</div>${register ? `<label class="check-label"><input type="checkbox" name="terms" required><span><a href="${esc(storeOrigin)}/melumat" target="_blank" rel="noopener">İstifadə qaydalarını</a> oxudum və qəbul edirəm.</span></label>` : ""}${login ? `<div class="auth-small-links"><label class="check-label"><input type="checkbox" name="remember">Məni xatırla</label><a href="${url("/forgot-password")}" data-route>Şifrəmi unutdum</a></div>` : ""}<div class="form-message" data-message role="status"></div><button class="primary" ${register && !c ? "disabled" : ""}>${register ? "Yayımçı hesabı yarat" : login ? "Giriş et" : page === "verify-email" ? "E-poçt ünvanını təsdiqlə" : page === "reset-password" ? "Şifrəni yenilə" : "Məktub göndər"} ${icon("arrow")}</button></form><div class="auth-links">${register ? `Hesabın var? <a href="${url("/login")}" data-route>Giriş et</a>` : login ? `Hələ hesabın yoxdur? <a href="${url("/register")}" data-route>Qeydiyyatdan keç</a>` : `<a href="${url("/login")}" data-route>Giriş səhifəsinə qayıt</a>`}</div>${login ? `<div class="auth-links"><a href="${url("/resend-verification")}" data-route>Təsdiq məktubunu yenidən göndər</a></div>` : ""}</main></div>`;
  const form = root.querySelector("form");
  if (login) {
    const input = form.querySelector("[name=password]");
    input.removeAttribute("minlength");
    input.autocomplete = "current-password";
    input.placeholder = "Şifrəniz";
  }
  if (register) {
    const input = form.querySelector("[name=username]");
    input.oninput = () => {
      clearTimeout(usernameTimer);
      const current = input.value;
      const status = form.querySelector(".username-status");
      status.textContent = "";
      if (!/^[a-z0-9_]{3,30}$/.test(current)) return;
      usernameTimer = setTimeout(async () => {
        try {
          const d = await api("username?value=" + encodeURIComponent(current));
          if (input.value !== current) return;
          status.textContent = d.available
            ? "Bu istifadəçi adı sərbəstdir."
            : "Bu istifadəçi adı artıq mövcuddur.";
          status.classList.toggle("taken", !d.available);
          input.setCustomValidity(
            d.available ? "" : "Başqa istifadəçi adı seçin.",
          );
        } catch (e) {
          status.textContent = e.message;
        }
      }, 400);
      input.setCustomValidity("");
    };
  }
  if (page === "verify-email" && !actionToken)
    setMessage(
      form,
      "Təsdiq linki yoxdur. E-poçtunuzdakı linkdən istifadə edin.",
      true,
    );
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = form.querySelector("button.primary");
    b.disabled = true;
    setMessage(form, "");
    try {
      const f = new FormData(form),
        data = Object.fromEntries(f);
      if (register) {
        data.terms = f.has("terms");
        data.handoff = handoff;
      }
      if (login) data.remember = f.has("remember");
      if (["verify-email", "reset-password"].includes(page))
        data.token = actionToken;
      const result = await api(page, { method: "POST", body: data });
      if (login) {
        await hydrate();
        navigate("/dashboard");
      } else if (page === "reset-password") {
        toast("Şifrəniz yeniləndi. İndi giriş edin.");
        navigate("/login");
      } else {
        setMessage(form, result.message || "Əməliyyat tamamlandı.");
        if (register) {
          form.dataset.completed = "true";
          form.querySelectorAll("input").forEach((n) => (n.disabled = true));
        }
      }
    } catch (e) {
      setMessage(form, e.message, true);
    } finally {
      if (b.isConnected)
        b.disabled = (register && !c) || form.dataset.completed === "true";
    }
  };
}
async function hydrate() {
  const s = await api("session");
  user = s.streamer;
  storeOrigin = s.storeOrigin;
  if (user?.email_verified_at && !user.legalOnly) {
    const data = await Promise.all([
      api("types"),
      api("catalog"),
      api("dashboard"),
    ]);
    types = data[0].types;
    products = data[1].products;
    dashboard = data[2];
  }
}
function shell(page) {
  let collapsed = false;
  try {
    collapsed =
      (window.DigioneLegal?.allows("functional")
        ? localStorage.getItem("dg-streamer-sidebar")
        : null) === "collapsed";
  } catch {}
  root.innerHTML = `<div class="shell ${collapsed ? "collapsed" : ""}"><aside class="sidebar"><a class="brand" href="${url("/dashboard")}" data-route>${brand()}</a><p class="nav-caption">YAYIM MƏRKƏZİ</p><nav>${Object.entries(
    labels,
  )
    .map(
      ([id, title]) =>
        `<a class="nav-link ${page === id ? "active" : ""}" href="${url("/" + id)}" data-route title="${title}" ${page === id ? 'aria-current="page"' : ""}>${icon(navIcons[id])}<span>${title}</span></a>`,
    )
    .join(
      "",
    )}</nav><div class="sidebar-bottom"><div class="sidebar-tip">${icon("signal")}<strong>Yayımına Digione toxunuşu</strong><p>Widgetini yarat, bağlantını OBS-ə əlavə et və yayıma başla.</p><a href="${url("/guide")}" data-route>Təlimata bax ${icon("arrow")}</a></div><button type="button" data-action="logout">${icon("logout")}<span>Hesabdan çıxış</span></button></div></aside><header class="topbar"><div class="topbar-left"><button class="icon-button" data-action="sidebar" aria-label="Menyunu aç və ya bağla">${icon("menu")}</button><span>Yayım mərkəzi <b>/ ${labels[page] || "Widget Studio"}</b></span></div><div class="topbar-right"><a class="topbar-store" href="${esc(storeOrigin)}" target="_blank" rel="noopener">${storeHost()} ${icon("external")}</a>${themeButton()}<a class="icon-button" href="${url("/notifications")}" data-route aria-label="Bildirişlər">${icon("bell")}</a><a class="topbar-user" href="${url("/profile")}" data-route>${avatar()}<div><strong>${esc(user.first_name + " " + user.last_name)}</strong><small>@${esc(user.username)}</small></div></a></div></header><main class="content" id="content"></main></div>`;
}
const heading = (eyebrow, title, description, action = "") =>
  `<div class="page-heading"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
const empty = (title, description, action = "") =>
  `<div class="empty">${icon("widgets")}<h3>${title}</h3><p>${description}</p>${action}</div>`;
const newWidget = () =>
  `<a class="button primary" href="${url("/widgets")}" data-route>${icon("plus")} Yeni widget yarat</a>`;
function dashboardPage(main) {
  const first = dashboard.widgets.find((w) => w.active && w.type_enabled),
    activities = dashboard.activities.slice(0, 4);
  main.innerHTML =
    heading(
      "SƏNİN YAYIM MƏRKƏZİN",
      `Xoş gəldin, ${esc(user.first_name)}.`,
      "Yayımın üçün hər şey bir yerdə.",
      newWidget(),
    ) +
    `<section class="hero"><div class="hero-copy"><span class="eyebrow">DAHA GÜCLÜ GÖRÜNÜŞ. DAHA YAXŞI YAYIM.</span><h2>Yayımına fərq qat.<br><em>Digione ilə iz burax.</em></h2><p>Peşəkar reklam widgetlərini üslubuna uyğunlaşdır və saniyələr içində yayımına əlavə et.</p><a class="button primary" href="${url("/widgets")}" data-route>Widgetləri kəşf et ${icon("arrow")}</a></div><div class="hero-visual"><span class="on-air">YAYIM ÜÇÜN HAZIR</span>${glass()}</div></section><div class="metrics"><article class="metric"><span class="metric-icon">${icon("signal")}</span><div><strong>${dashboard.stats.active.toString().padStart(2, "0")}</strong><p>Aktiv widget</p></div><small>Yayım üçün hazır</small></article><article class="metric"><span class="metric-icon">${icon("layers")}</span><div><strong>${dashboard.stats.total.toString().padStart(2, "0")}</strong><p>Yaradılmış widget</p></div><small>Sənin kolleksiyan</small></article><article class="metric"><span class="metric-icon">${platformLogo(user.platform)}</span><div><strong style="font-size:21px">${{ kick: "Kick", tiktok: "TikTok", youtube: "YouTube" }[user.platform]}</strong><p>@${esc(user.username)}</p></div><small>Yayım platforman</small></article></div><div class="dashboard-grid"><section class="panel panel-body"><div class="panel-heading"><h2>Yayımda necə görünür?</h2>${first ? '<span class="status"><i class="status-dot"></i> Aktiv widget</span>' : ""}</div>${first ? `<div class="preview-host stream-stage" data-preview="${first.type_id}" data-widget="${first.id}"></div><div class="preview-footer"><p>${esc(first.name)}</p><a class="button" href="${url("/widgets/" + first.id + "/edit")}" data-route>Redaktə et ${icon("arrow")}</a></div>` : empty("İlk imzanı yarat", "Widget seç və canlı önizləməni burada gör.", newWidget())}</section><section class="panel panel-body"><div class="panel-heading"><h2>Son fəaliyyətlər</h2><a href="${url("/notifications")}" data-route>Hamısı ${icon("arrow")}</a></div>${activities.map((a) => `<div class="activity">${icon("check")}<div><strong>${esc(a.message)}</strong><small>${date(a.created_at)}</small></div></div>`).join("") || empty("Hələ fəaliyyət yoxdur", "İlk widgetini yaratdıqda burada görünəcək.")}</section></div><section class="panel quick-guide"><div>${icon("play")}<div><h3>OBS Studio-ya bir addım qalıb.</h3><p>Browser Source bağlantını əlavə et, ölçünü seç və yayıma başla.</p></div></div><a class="button" href="${url("/guide")}" data-route>Quraşdırma təlimatı ${icon("arrow")}</a></section>`;
}
function widgetCard(t, w) {
  return `<article class="panel widget-card"><div class="preview-host" data-preview="${t.id}" ${w ? `data-widget="${w.id}"` : ""}></div><div class="widget-card-body">${w ? `<div class="card-topline"><span>${date(w.created_at)}</span><span class="status ${w.active && w.type_enabled ? "" : "off"}">${w.active && w.type_enabled ? "Aktiv" : !w.type_enabled ? "Növ deaktivdir" : "Deaktiv"}</span></div>` : ""}<h3>${esc(w?.name || t.name)}</h3><p>${esc(t.description)}</p><div class="widget-meta"><span>${w?.config.width || t.width} × ${w?.config.height || t.height} px</span><span>${t.id === "qr" ? "Oxunaqlı QR" : "Şəffaf arxa fon"}</span></div><div class="actions"><a class="button ${w ? "" : "primary"}" href="${url("/widgets/" + (w ? w.id + "/edit" : t.id + "/new"))}" data-route>${icon("settings")} ${w ? "Redaktə et" : "Fərdiləşdir"}</a><button class="icon-button" data-action="${w ? "copy-widget" : "quick-copy"}" data-id="${w?.id || t.id}" title="Bağlantını kopyala" aria-label="Bağlantını kopyala">${icon("copy")}</button><button class="icon-button" data-action="${w ? "open-widget" : "preview-type"}" data-id="${w?.id || t.id}" title="Tam ekranda bax" aria-label="Tam ekranda bax">${icon("external")}</button></div>${w ? `<div class="widget-token"><input readonly aria-label="OBS bağlantısı" value="${esc(widgetLink(w.token))}"></div><div class="manage"><button data-widget-action="duplicate" data-id="${w.id}">Dublikat</button><button data-widget-action="toggle" data-id="${w.id}">${w.active ? "Deaktiv et" : "Aktiv et"}</button><button data-widget-action="rotate" data-id="${w.id}">Linki yenilə</button><button data-widget-action="delete" data-id="${w.id}">Sil</button></div>` : ""}</div></article>`;
}
function libraryPage(main, mine = false) {
  const items = mine ? dashboard.widgets : types.filter((t) => t.enabled);
  main.innerHTML =
    heading(
      mine ? "SƏNİN KOLLEKSİYAN" : "YAYIM ÜÇÜN HAZIR",
      "" + (mine ? "Widgetlərim" : "Kiçik detal. Böyük təsir."),
      mine
        ? "Yaratdığın bütün widgetləri buradan idarə et."
        : "Yeddi fərqli görünüş. Bir Digione imzası.",
      mine ? newWidget() : "",
    ) +
    (mine && !items.length
      ? empty(
          "İlk widgetin səni gözləyir",
          "Üslubuna uyğun widget seç və fərdiləşdirməyə başla.",
          newWidget(),
        )
      : `<div class="toolbar"><input type="search" data-widget-search aria-label="Widget axtar" placeholder="Widget axtar…"><span class="muted">${items.length} widget</span></div><div class="widget-grid">${items
          .map((item) =>
            mine
              ? widgetCard(
                  types.find((t) => t.id === item.type_id),
                  item,
                )
              : widgetCard(item),
          )
          .join("")}</div>`);
  main.querySelector("[data-widget-search]")?.addEventListener("input", (e) => {
    const value = e.target.value.toLocaleLowerCase("az");
    main
      .querySelectorAll(".widget-card")
      .forEach(
        (n) =>
          (n.hidden = !n
            .querySelector("h3")
            .textContent.toLocaleLowerCase("az")
            .includes(value)),
      );
  });
}
function studioPage(main, parts) {
  const w =
    parts[2] === "edit"
      ? dashboard.widgets.find((w) => w.id === parts[1])
      : null;
  const t = types.find((t) => t.id === (w?.type_id || parts[1]));
  if (!t || (!w && !t.enabled)) {
    main.innerHTML = empty(
      "Widget tapılmadı",
      "Widgetlər bölməsinə qayıdın.",
      newWidget(),
    );
    return;
  }
  if (t.id === "sponsor") {
    disposePreviews.push(
      sponsorStudio(main, { widget: w, type: t, heading, onSaved: hydrate }),
    );
    return;
  }
  const c = {
    ...defaults,
    width: t.width,
    height: t.height,
    ...t.content?.defaults,
    ...w?.config,
  };
  main.innerHTML =
    heading(
      "WIDGET STUDIO",
      esc(t.name),
      "Sənin üslubun. Sənin yayımın.",
      `<div class="actions"><a class="button" href="${url("/" + (w ? "my-widgets" : "widgets"))}" data-route>Geri</a><button class="primary" type="submit" form="studio-form">${icon("check")} ${w ? "Dəyişiklikləri saxla" : "Widgeti yarat"}</button></div>`,
    ) +
    `<div class="studio"><form id="studio-form" class="panel studio-controls">${field("Widgetin adı", "name", "text", w?.name || t.name, 'required maxlength="80"')}<h3>Ölçü və yerləşdirmə</h3><label>Hazır ölçü<select name="preset">${[
      [1920, 1080, "Üfüqi yayım"],
      [1080, 1920, "Şaquli yayım"],
      [800, 200, "Reklam banneri"],
      [400, 150, "Kompakt reklam"],
      [300, 300, "QR kod"],
      [0, 0, "Xüsusi ölçü"],
    ]
      .map(
        ([a, b, n]) =>
          `<option value="${a}x${b}" ${a === c.width && b === c.height ? "selected" : ""}>${a ? a + " × " + b + " — " : ""}${n}</option>`,
      )
      .join(
        "",
      )}</select></label><div class="form-grid">${field("En (px)", "width", "number", c.width, 'min="200" max="3840" required')}${field("Hündürlük (px)", "height", "number", c.height, 'min="80" max="3840" required')}</div><label>Görünüş<select name="orientation"><option value="horizontal" ${c.orientation === "horizontal" ? "selected" : ""}>Üfüqi</option><option value="vertical" ${c.orientation === "vertical" ? "selected" : ""}>Şaquli</option></select></label><h3>Görünüş</h3><div class="form-grid">${field("Şrift ölçüsü", "fontSize", "number", c.fontSize, 'min="12" max="80" required')}${field("Künc yumruluğu", "radius", "number", c.radius, 'min="0" max="100" required')}</div><label>Arxa fon görünürlüğü <output data-opacity>${Math.round(c.opacity * 100)}%</output><input type="range" name="opacity" min="0" max="1" step=".05" value="${c.opacity}"></label><label>Dizayn<select name="theme"><option value="dark" ${c.theme === "dark" ? "selected" : ""}>Tünd</option><option value="light" ${c.theme === "light" ? "selected" : ""}>Açıq</option></select></label><h3>Animasiya</h3><label>Keçid növü<select name="animation">${["slide", "fade", "mask", "none"].map((v, i) => `<option value="${v}" ${c.animation === v ? "selected" : ""}>${["Yumşaq sürüşmə", "Solma", "Maska", "Animasiyasız"][i]}</option>`).join("")}</select></label><label>Animasiya sürəti <output data-speed>${c.speed}×</output><input name="speed" type="range" min=".5" max="3" step=".1" value="${c.speed}"></label><div class="form-grid">${field("Göstərilmə (san.)", "duration", "number", c.duration, 'min="3" max="120" required')}${field("Fasilə (san.)", "interval", "number", c.interval, 'min="0" max="3600" required')}</div><label class="check-label"><input type="checkbox" name="sound" ${c.sound ? "checked" : ""}>Səs effekti</label>${
      ["products", "offers"].includes(t.id)
        ? `<h3>Reklam məhsulları</h3><p class="muted" style="font-size:10px">Seçim boş olduqda mərkəzi reklam məhsulları istifadə olunur.</p><div class="studio-products">${
            products
              .filter((p) => t.id !== "offers" || p.discount > 0)
              .map(
                (p) =>
                  `<label class="check-label"><input type="checkbox" name="productIds" value="${esc(p.id)}" ${c.productIds.includes(p.id) ? "checked" : ""}><span>${esc(p.name)} · ${money(p.price)}</span></label>`,
              )
              .join("") || "<p>Uyğun aktiv məhsul yoxdur.</p>"
          }</div>`
        : ""
    }<div class="form-message" data-message role="status"></div></form><section class="panel studio-preview"><div class="preview-tools"><span>${icon("signal")} CANLI ÖNİZLƏMƏ</span><button data-action="stage-theme" class="icon-button" aria-label="Önizləmə fonunu dəyiş">${icon("theme")}</button></div><div class="preview-host studio-stage" id="studio-preview"></div><div class="preview-footer"><p data-dimensions>${c.width} × ${c.height} px</p><button data-action="replay">${icon("play")} Yenidən göstər</button></div><div class="studio-notes"><div><strong>Birbaşa OBS-ə</strong><p>Yadda saxladıqdan sonra dəyişikliklər avtomatik ötürülür.</p></div><div><strong>Həmişə Digione</strong><p>Brend və ${storeHost()} ünvanı widgetin ayrılmaz hissəsidir.</p></div></div>${w ? `<div class="widget-token"><input readonly aria-label="OBS bağlantısı" value="${esc(widgetLink(w.token))}"><button data-action="copy-widget" data-id="${w.id}" class="icon-button" aria-label="Bağlantını kopyala">${icon("copy")}</button></div>` : ""}<div class="form-message">${icon("guide")} OBS-də Browser Source ölçülərini burada seçilən ölçülərlə eyni təyin et. ${t.id === "qr" ? "QR kodu ən azı 300 × 300 ölçüdə istifadə et." : ""}</div></section></div>`;
  const form = main.querySelector("form"),
    host = main.querySelector("#studio-preview");
  let dispose;
  function readConfig() {
    const f = new FormData(form),
      data = { ...c };
    for (const key of [
      "width",
      "height",
      "fontSize",
      "speed",
      "duration",
      "interval",
      "opacity",
      "radius",
    ])
      data[key] = Number(f.get(key));
    for (const key of ["animation", "orientation", "theme"])
      data[key] = f.get(key);
    data.sound = f.has("sound");
    data.productIds = f.getAll("productIds");
    return data;
  }
  function update() {
    dispose?.();
    const current = readConfig();
    if (!form.checkValidity()) return;
    form.querySelector("[data-opacity]").textContent =
      Math.round(current.opacity * 100) + "%";
    form.querySelector("[data-speed]").textContent = current.speed + "×";
    main.querySelector("[data-dimensions]").textContent =
      current.width + " × " + current.height + " px";
    dispose = preview(host, t.id, current);
  }
  main.querySelector("[data-action=replay]").onclick = update;
  form.oninput = update;
  form.querySelector("[name=preset]").onchange = (e) => {
    const [a, b] = e.target.value.split("x").map(Number);
    if (a) {
      form.elements.width.value = a;
      form.elements.height.value = b;
      form.elements.orientation.value = a < b ? "vertical" : "horizontal";
    }
    update();
  };
  const preset = form.elements.preset;
  if (![...preset.options].some((o) => o.value === c.width + "x" + c.height))
    preset.value = "0x0";
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = main.querySelector("[form=studio-form]");
    b.disabled = true;
    try {
      const name = form.elements.name.value,
        conf = readConfig();
      if (t.id === "qr" && (conf.width < 300 || conf.height < 300)) {
        setMessage(form, "QR kod üçün ən azı 300 × 300 px seçin.", true);
        return;
      }
      const data = { name, config: conf, ...(!w ? { type: t.id } : {}) };
      await api(w ? "widgets/" + w.id : "widgets", {
        method: w ? "PATCH" : "POST",
        body: data,
      });
      await hydrate();
      toast(
        w
          ? "Widget yeniləndi. OBS avtomatik yenilənir."
          : "Widget yaradıldı. OBS bağlantısı hazırdır.",
      );
      navigate("/my-widgets");
    } catch (e) {
      setMessage(form, e.message, true);
    } finally {
      b.disabled = false;
    }
  };
  update();
  disposePreviews.push(() => dispose?.());
}
function profilePage(main) {
  main.innerHTML =
    heading(
      "ŞƏXSİ MƏLUMATLAR",
      "Yayımçı profilim",
      "Yayımçı hesabını və platformanı idarə et.",
    ) +
    `<div class="settings-layout"><section class="panel panel-body"><div class="profile-card">${avatar()}<div><h2>${esc(user.first_name + " " + user.last_name)}</h2><p>${esc(user.email)}</p></div><span class="profile-platform">${platformLogo(user.platform)} @${esc(user.username)}</span></div><form data-profile><div class="form-grid">${field("Ad", "firstName", "text", user.first_name, 'required maxlength="60"')}${field("Soyad", "lastName", "text", user.last_name, 'required maxlength="60"')}${field("Telefon nömrəsi", "phone", "tel", user.phone, 'required maxlength="25"')}${field("İstifadəçi adı", "username", "text", user.username, 'required pattern="[a-z0-9_]{3,30}"')}<div class="full"><label>Yayım platforması</label>${platforms(user.platform)}</div></div><div class="form-message" data-message role="status"></div><div class="actions"><button class="primary">Dəyişiklikləri saxla</button></div></form></section><section class="panel panel-body"><h3>Əlaqəli müştəri hesabı</h3><p>Profil şəkli ${storeHost()} müştəri hesabından götürülür. Yayımçı şifrəsi ayrıca idarə olunur.</p><a class="button" href="${esc(storeOrigin)}/profil" target="_blank" rel="noopener">Müştəri profilinə keç ${icon("external")}</a></section></div>`;
  const f = main.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button.primary");
    b.disabled = true;
    try {
      await api("profile", {
        method: "PATCH",
        body: Object.fromEntries(new FormData(f)),
      });
      await hydrate();
      toast("Profil yeniləndi.");
      navigate("/profile");
    } catch (e) {
      setMessage(f, e.message, true);
    } finally {
      b.disabled = false;
    }
  };
}
function guidePage(main) {
  main.innerHTML =
    heading(
      "QURAŞDIRMA TƏLİMATI",
      "Yayımına qoşulmağa hazırsan.",
      "OBS Studio və Browser Source dəstəkləyən digər yayım proqramları üçün.",
    ) +
    `<div class="guide-grid">${[
      [
        "Widgetini hazırla",
        "Widgetlər bölməsindən bir görünüş seç. “Fərdiləşdir” ilə ölçünü və animasiyanı tənzimlə, sonra widgeti yarat.",
      ],
      [
        "Bağlantını kopyala",
        "“Widgetlərim” bölməsində widgetin kopyalama düyməsini seç. Hər widgetin özünə məxsus Browser Source bağlantısı var.",
      ],
      [
        "OBS Studio-ya əlavə et",
        "OBS-də <code>Sources → + → Browser</code> seç. Mənbəyə ad ver və kopyaladığın bağlantını <code>URL</code> sahəsinə yapışdır.",
      ],
      [
        "Ölçünü seç və yayıma başla",
        "<code>Width</code> və <code>Height</code> dəyərlərini widgetin ölçüsü ilə eyni yaz. Arxa fon şəffafdır. Səs effektindən istifadə edirsənsə, <code>Control audio via OBS</code> seç.",
      ],
    ]
      .map(
        ([title, text], i) =>
          `<section class="panel guide-step"><span class="step-number">0${i + 1}</span><h2>${title}</h2><p>${text}</p></section>`,
      )
      .join(
        "",
      )}</div><section class="panel panel-body" style="margin-top:23px"><h2>Bilmək yaxşıdır</h2><p>Widget parametrlərini saxladıqda OBS avtomatik yenilənir. Bağlantını yeniləsən, OBS-də yeni URL-ni yazmalısan. Widget və ya hesab deaktivləşdiriləndə reklam gizlənir. Köhnə bağlantı ilə hesab məlumatlarına giriş mümkün deyil.</p>${newWidget()}</section>`;
}
async function notificationsPage(main) {
  main.innerHTML =
    heading(
      "XƏBƏRDAR OL",
      "Bildirişlər",
      "Hesab və widget fəaliyyətlərinin tarixçəsi.",
      `<button data-action="read-notifications">${icon("check")} Hamısını oxunmuş et</button>`,
    ) +
    `<section class="panel panel-body">${dashboard.activities.map((a) => `<div class="activity">${icon(a.read_at ? "check" : "bell")}<div><strong>${esc(a.message)}</strong><small>${date(a.created_at)}${a.read_at ? "" : " · Yeni"}</small></div></div>`).join("") || empty("Yeni bildiriş yoxdur", "Hesab fəaliyyətləri burada görünəcək.")}</section>`;
}
function settingsPage(main) {
  main.innerHTML =
    heading(
      "SƏNƏ UYĞUN PANEL",
      "Tənzimləmələr",
      "Görünüş və hesab təhlükəsizliyi.",
    ) +
    `<div class="settings-layout"><section class="panel panel-body"><div class="panel-heading"><div><h2>Panelin görünüşü</h2><p>Gecə və gündüz rejimi arasında keçid et.</p></div>${themeButton()}</div></section><section class="panel panel-body"><h2>Şifrəni dəyiş</h2><form data-password><div class="form-grid"><div class="full">${passwordField("Mövcud şifrə", "currentPassword")}</div>${passwordField("Yeni şifrə")}${passwordField("Yeni şifrənin təkrarı", "confirmPassword")}</div><div class="form-message" data-message role="status"></div><div class="actions"><button class="primary">Şifrəni yenilə</button></div></form></section></div>`;
  const f = main.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button.primary");
    b.disabled = true;
    try {
      await api("password", {
        method: "POST",
        body: Object.fromEntries(new FormData(f)),
      });
      f.reset();
      setMessage(f, "Şifrəniz yeniləndi. Digər sessiyalar bağlandı.");
    } catch (e) {
      setMessage(f, e.message, true);
    } finally {
      b.disabled = false;
    }
  };
}
function supportPage(main) {
  main.innerHTML =
    heading(
      "BURADAYIQ",
      "Birlikdə həll edək.",
      "Quraşdırma və hesabla bağlı kömək al.",
    ) +
    `<div class="support-grid"><section class="panel panel-body"><span class="step-number">${icon("support")}</span><h2>Digione dəstək komandası</h2><p>Müraciətini müştəri hesabındakı dəstək bölməsinə göndər. Widgetin adını və yaşadığın problemi yazmağın həlli sürətləndirir.</p><a class="button primary" href="${esc(storeOrigin)}/support" target="_blank" rel="noopener">Dəstəyə müraciət et ${icon("external")}</a></section><section class="panel panel-body"><h2>Tez verilən suallar</h2><details><summary>Widget OBS-də görünmür.</summary><p>Widgetin aktiv olduğunu və URL-nin düzgün köçürüldüyünü yoxla. Reklamlar seçilmiş göstərilmə müddəti və fasilə ilə görünür.</p></details><details><summary>Dəyişikliklər nə vaxt görünür?</summary><p>Yadda saxlanan dəyişikliklər aktiv Browser Source səhifəsinə avtomatik ötürülür. Bağlantı yenilənibsə, OBS-də URL-ni də dəyiş.</p></details><details><summary>Məhsul və endirim görünmür.</summary><p>Yalnız real və aktiv kataloq məhsulları göstərilir. Aktiv endirim olmadıqda endirim widgeti boş qalır.</p></details><details><summary>QR kodu necə yerləşdirim?</summary><p>Ən azı 300 × 300 px ölçü seç. OBS-də çox kiçiltmə və QR kodun ağ kənarlarını kəsmə.</p></details></section></div>`;
}
async function render() {
  const version = ++renderVersion;
  clean();
  const parts = route(),
    page = parts[0] || (user ? "dashboard" : "login");
  if (authRoutes.includes(page)) {
    if (user?.email_verified_at && ["login", "register"].includes(page)) {
      navigate("/dashboard");
      return;
    }
    await renderAuth(page);
    return;
  }
  if (!user?.email_verified_at) {
    history.replaceState({}, "", url("/login"));
    await renderAuth("login");
    return;
  }
  if (user.legalOnly && page !== "contracts") {
    try {
      await window.DigioneLegal.ensure("streamer-login", { save: true });
      await hydrate();
    } catch {
      navigate("/contracts");
      return;
    }
  }
  if (version !== renderVersion) return;
  shell(page);
  const main = document.querySelector("#content");
  if (page === "dashboard") dashboardPage(main);
  else if (page === "widgets" && parts.length > 1) studioPage(main, parts);
  else if (page === "widgets") libraryPage(main);
  else if (page === "my-widgets") libraryPage(main, true);
  else if (page === "contracts")
    await window.DigioneLegal.profile(main, { streamer: true });
  else if (page === "profile") profilePage(main);
  else if (page === "guide") guidePage(main);
  else if (page === "notifications") await notificationsPage(main);
  else if (page === "settings") settingsPage(main);
  else if (page === "support") supportPage(main);
  else main.innerHTML = empty("Səhifə tapılmadı", "Menyudan bölmə seçin.");
  mountPreviews();
}
async function quickCreate(type) {
  const t = types.find((t) => t.id === type);
  const d = await api("widgets", {
    method: "POST",
    body: {
      type,
      name: t.name,
      config: {
        ...defaults,
        width: t.width,
        height: t.height,
        ...(type === "sponsor" ? sponsorDefaults : {}),
        ...t.content?.defaults,
      },
    },
  });
  await hydrate();
  return d.widget;
}
async function previewModal(type) {
  const t = types.find((t) => t.id === type),
    dialog = document.createElement("dialog");
  dialog.style.maxWidth = "1000px";
  dialog.innerHTML = `<div class="panel-heading"><h2>${esc(t.name)}</h2><button data-close>Bağla</button></div><div class="preview-host" style="height:60vh"></div>`;
  document.body.append(dialog);
  const dispose = preview(dialog.querySelector(".preview-host"), type);
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.onclose = () => {
    dispose();
    dialog.remove();
  };
  dialog.showModal();
}
document.addEventListener("click", async (e) => {
  const link = e.target.closest("[data-route]");
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
    e.preventDefault();
    navigate(new URL(link.href).pathname.slice(base.length));
    return;
  }
  const b = e.target.closest("[data-action],[data-widget-action]");
  if (!b || b.disabled) return;
  if (b.dataset.widgetAction) {
    b.disabled = true;
    try {
      const action = b.dataset.widgetAction;
      if (
        ["rotate", "delete"].includes(action) &&
        !(await confirmAction(
          action === "delete"
            ? "Widget silinsin? Bu bağlantı OBS-də işləməyəcək."
            : "Bağlantı yenilənsin? Köhnə URL işləməyəcək; yenisini OBS-ə əlavə etmək lazımdır.",
        ))
      )
        return;
      await api(
        "widgets/" + b.dataset.id + (action === "delete" ? "" : "/" + action),
        { method: action === "delete" ? "DELETE" : "POST" },
      );
      await hydrate();
      toast("Əməliyyat tamamlandı.");
      await render();
    } catch (e) {
      toast(e.message, true);
    } finally {
      b.disabled = false;
    }
    return;
  }
  const action = b.dataset.action;
  if (action === "password-visibility") {
    const input = b.parentElement.querySelector("input");
    input.type = input.type === "password" ? "text" : "password";
    b.setAttribute("aria-pressed", String(input.type === "text"));
    b.setAttribute(
      "aria-label",
      input.type === "text" ? "Şifrəni gizlət" : "Şifrəni göstər",
    );
    return;
  }
  if (action === "theme") {
    const theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      window.DigioneLegal?.allows("functional") &&
        localStorage.setItem("dg-streamer-theme", theme);
    } catch {}
    return;
  }
  if (action === "sidebar") {
    const shell = document.querySelector(".shell");
    if (innerWidth <= 900) shell.classList.toggle("mobile-open");
    else {
      shell.classList.toggle("collapsed");
      try {
        window.DigioneLegal?.allows("functional") &&
          localStorage.setItem(
            "dg-streamer-sidebar",
            shell.classList.contains("collapsed") ? "collapsed" : "expanded",
          );
      } catch {}
    }
    return;
  }
  if (action === "stage-theme") {
    document.querySelector("#studio-preview").classList.toggle("light-stage");
    return;
  }
  if (action === "reload") {
    location.reload();
    return;
  }
  if (action === "preview-type") {
    previewModal(b.dataset.id);
    return;
  }
  if (action === "copy-widget") {
    const w = dashboard.widgets.find((w) => w.id === b.dataset.id);
    await copy(widgetLink(w.token));
    return;
  }
  if (action === "open-widget") {
    const w = dashboard.widgets.find((w) => w.id === b.dataset.id);
    window.open(widgetLink(w.token), "_blank", "noopener,noreferrer");
    return;
  }
  if (action === "replay") return;
  b.disabled = true;
  try {
    if (action === "quick-copy") {
      const w = await quickCreate(b.dataset.id);
      const copied = await copy(widgetLink(w.token));
      if (copied)
        toast(
          "Widget yaradıldı və bağlantısı kopyalandı. “Widgetlərim” bölməsindədir.",
        );
      else navigate("/my-widgets");
    } else if (action === "logout") {
      await api("logout", { method: "POST" });
      user = null;
      dashboard = null;
      types = [];
      products = [];
      navigate("/login");
    } else if (action === "read-notifications") {
      await api("notifications/read", { method: "POST" });
      await hydrate();
      await render();
      toast("Bildirişlər oxunmuş kimi işarələndi.");
    }
  } catch (e) {
    toast(e.message, true);
    if (e.status === 401) {
      user = null;
      navigate("/login");
    }
  } finally {
    b.disabled = false;
  }
});
document.addEventListener("click", (e) => {
  const shell = document.querySelector(".mobile-open");
  if (shell && !e.target.closest(".sidebar,[data-action=sidebar]"))
    shell.classList.remove("mobile-open");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    document.querySelector(".mobile-open")?.classList.remove("mobile-open");
});
addEventListener("popstate", () => render().catch(fatal));
try {
  await hydrate();
  await render();
} catch (e) {
  fatal(e);
}
