window.DigioneAbout = function (root, { icon, escape: esc, safeLink, socialIcon, footer }) {
  "use strict";
  document.title = "Haqqımızda — Digione.az";
  root.classList.add("dg-about");
  const services = [
    ["gamepad-2", "Oyun valyutaları", "Oynadığın oyunu seç, paketləri müqayisə et. Oyunçu ID-si tələb olunursa, sifarişi rəsmiləşdirəndə hesabını yoxla."],
    ["gift", "Hədiyyə kartları", "Özün və ya dostun üçün kart seçərkən məbləği və regionu yoxla. Kartın regionu istifadə ediləcəyi hesaba uyğun olmalıdır."],
    ["layers-2", "Rəqəmsal abunəliklər", "İstifadə etdiyin xidmətin paketlərinə bax. Abunəliyin müddətini və aktivləşdirmə şərtlərini nəzərə al."],
  ];
  const account = [
    ["package-check", "Sifarişlərim", "Alış tarixçən və sifarişlərinin vəziyyəti", "/profile?tab=orders"],
    ["wallet-cards", "Balansım", "Hesabındakı vəsait və balans əməliyyatları", "/balance"],
    ["gift", "Bonuslarım", "Topladığın bonuslar və istifadə qaydaları", "/bonuses"],
    ["trophy", "Mükafatlar", "Mövcud mükafatlar və iştirak şərtləri", "/rewards"],
  ];
  const socials = (footer?.socials || []).map((item) => {
    const url = item.url && safeLink(item.url);
    if (!url || !item.name) return "";
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.name)}">${socialIcon(item)}</a>`;
  }).join("");
  root.innerHTML = `
    <a class="dc-breadcrumb" href="/">${icon("arrow-left")}Ana səhifə</a>
    <section class="da-hero" aria-labelledby="da-title">
      <div class="da-intro">
        <span class="da-label">Haqqımızda</span>
        <h1 id="da-title">Rəqəmsal dünyan,<br><span>bir ünvanda.</span></h1>
        <p>Digione.az oyun valyutalarını, hədiyyə kartlarını və rəqəmsal abunəlikləri bir araya gətirən onlayn mağazadır.</p>
        <a class="da-action" href="/#all-products">Məhsullara bax ${icon("arrow-right")}</a>
      </div>
      <div class="da-art" aria-hidden="true">
        <div class="da-orbit"></div>
        <div class="da-stack">
          <div class="da-card">
            <strong>Digione<span>.az</span></strong>
            <img src="/assets/brands/digione-mark-dark.png" alt="" decoding="async">
            <span class="da-date">30 · 12 · 2026</span>
            ${icon("zap")}
          </div>
        </div>
      </div>
    </section>

    <section class="da-story da-section" aria-labelledby="da-story-title">
      <div>
        <span class="da-label">Tarixçəmiz</span>
        <h2 id="da-story-title">Digione-un başlanğıcı</h2>
        <p>Digione-un təsisçisi Isgender Pashayevdir. Platformanın yaranma tarixi <time datetime="2026-12-30">30 dekabr 2026</time>-cı ildir.</p>
        <p>Məqsədimiz Azərbaycanda rəqəmsal məhsul seçimini sadələşdirməkdir. Məsələn, dostuna hədiyyə kartı alanda məbləğlə yanaşı kartın onun hesabında işləyəcəyini də bilmək istəyirsən. Buna görə məhsulun qiymətini, regionunu və çatdırılma qaydasını bir səhifədə göstəririk.</p>
      </div>
      <dl class="da-facts">
        <div><dt>${icon("clock")}Yaranma tarixi</dt><dd><time datetime="2026-12-30">30 dekabr 2026</time></dd></div>
        <div><dt>${icon("user-round")}Təsisçi</dt><dd>Isgender Pashayev</dd></div>
        <div><dt>${icon("globe")}Fəaliyyət sahəsi</dt><dd>Rəqəmsal ticarət</dd></div>
      </dl>
    </section>

    <section class="da-section" aria-labelledby="da-services-title">
      <span class="da-label">Məhsullarımız</span>
      <h2 id="da-services-title">Digione-da nə tapa bilərsən?</h2>
      <div class="da-services">
        ${services.map(([symbol, title, copy]) => `
          <article><span class="da-tile">${icon(symbol)}</span><h3>${title}</h3><p>${copy}</p></article>`).join("")}
      </div>
    </section>

    <section class="da-account da-section" aria-labelledby="da-account-title">
      <div>
        <span class="da-label">Şəxsi kabinet</span>
        <h2 id="da-account-title">Alışdan sonra</h2>
        <p>Sifarişin hansı mərhələdə olduğunu görmək üçün şəxsi kabinetinə keç. Dəstəyə yazmalı olsan, sifariş nömrəsini də orada tapa bilərsən.</p>
      </div>
      <nav aria-label="Hesab bölmələri">
        ${account.map(([symbol, name, text, path]) => `
          <a href="${path}">${icon(symbol)}<span><strong>${name}</strong><small>${text}</small></span>${icon("chevron-right")}</a>`).join("")}
      </nav>
    </section>

    <section class="da-principles da-section" aria-labelledby="da-principles-title">
      <div>
        <span class="da-label">İş prinsiplərimiz</span>
        <h2 id="da-principles-title">Sifariş necə işləyir?</h2>
      </div>
      <div>
        <details open>
          <summary>Qiyməti necə hesablayırıq? ${icon("chevron-down")}</summary>
          <p>Paketi və miqdarı seçdikcə yekun məbləğ yenilənir. Sifarişi rəsmiləşdirəndə qiyməti və məhsulun stokda olub-olmadığını yenidən yoxlayırıq.</p>
        </details>
        <details>
          <summary>Oyunçu ID-si nə üçün lazımdır? ${icon("chevron-down")}</summary>
          <p>Birbaşa oyun hesabına yüklənən məhsullarda ID düzgün hesabı müəyyən etməyə kömək edir. Sifarişi təsdiqləməzdən əvvəl daxil etdiyin ID-ni oyundakı profilinlə tutuşdur.</p>
        </details>
        <details>
          <summary>Məhsulu necə çatdırırıq? ${icon("chevron-down")}</summary>
          <p>Çatdırılma üsulu məhsuldan asılıdır. Bəzi sifarişlər ödəniş təsdiqlənəndən sonra avtomatik icra olunur, digərlərini operator tamamlayır. Məhsul səhifəsində çatdırılma məlumatına baxa bilərsən.</p>
        </details>
      </div>
    </section>

    <section class="da-contact da-section" aria-label="Əlaqə və hüquqi məlumatlar">
      <div>
        <span class="da-label">Əlaqə</span>
        <h2>Bizə yaz</h2>
        <p>Region seçimində tərəddüd edirsən, yoxsa sifarişinlə bağlı sualın var? Dəstək xidmətinə müraciət et.</p>
        <div class="da-channels"><a class="da-action" href="/support">${icon("headset")}Dəstəyə yaz</a>${socials}</div>
        <div class="da-details" data-about-contact></div>
      </div>
      <div>
        <span class="da-label">Şəffaflıq</span>
        <h2>Hüquqi məlumatlar</h2>
        <dl class="da-seller" data-about-seller hidden></dl>
        <nav aria-label="Hüquqi sənədlər">
          <a href="/melumat/topic=terms">İstifadə şərtləri ${icon("arrow-up-right")}</a>
          <a href="/melumat/topic=privacy">Məxfilik siyasəti ${icon("arrow-up-right")}</a>
          <a href="/legal">Bütün hüquqi sənədlər ${icon("arrow-right")}</a>
        </nav>
      </div>
    </section>`;

  const contact = footer?.contact?.isSample ? {} : footer?.contact || {};
  const present = (v) => String(v ?? "").trim() && !/^(?:-|—|n\/a)$/i.test(String(v).trim());
  function showContacts(company = {}) {
    const email = contact.email || company.email;
    const phone = contact.phone || company.phone;
    const fields = [
      ["mail", email, "mailto:" + email],
      ["phone", phone, "tel:" + String(phone).replace(/[^+0-9]/g, "")],
      ["clock", contact.hours],
    ];
    root.querySelector("[data-about-contact]").innerHTML = fields
      .filter(([, value]) => present(value))
      .map(([symbol, value, link]) => `<div>${icon(symbol)}${link ? `<a href="${esc(link)}">${esc(value)}</a>` : esc(value)}</div>`)
      .join("");
  }
  showContacts();
  window.DigioneLegal?.companyDetails?.().then(({ company }) => {
    if (!company) return;
    showContacts(company);
    const seller = root.querySelector("[data-about-seller]");
    const fields = [
      ["Satıcı", company.legalName],
      ["Ata adı", company.patronymic],
      ["Hüquqi status", company.status],
      ["VÖEN", company.taxId],
      ["Ünvan", company.address],
      ["Qeydiyyat", company.registrationInfo],
      ["Lisenziya və icazə", company.licenseInfo],
      ["Faks", company.fax],
    ].filter(([, value]) => present(value));
    seller.innerHTML = fields.map(([name, value]) =>
      `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("");
    seller.hidden = !fields.length;
  }).catch(() => {
    // Keep the published support channels and document links available offline.
  });
};
