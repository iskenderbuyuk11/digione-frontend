(() => {
  "use strict";
  const L = window.DigioneLegal,
    root = document.querySelector("#legal-main"),
    { esc, icon } = L;
  const date = (v) =>
    v
      ? new Date(v).toLocaleDateString("az-AZ", { timeZone: "Asia/Baku" })
      : "—";
  const slug = location.pathname.split("/").filter(Boolean)[1];
  const categories = [
    "Ümumi qaydalar",
    "Müqavilələr",
    "Məxfilik və təhlükəsizlik",
    "Ödəniş və sifarişlər",
    "Bonuslar və kampaniyalar",
    "Yayımçı qaydaları",
    "Canlı dəstək",
  ];
  async function hub() {
    const { items } = await L.request("documents");
    items.sort(
      (a, b) =>
        categories.indexOf(a.category) - categories.indexOf(b.category) ||
        a.title.localeCompare(b.title, "az"),
    );
    let category = "",
      search = "";
    root.innerHTML = `<div class="lg-hero"><span class="lg-eyebrow">ŞƏFFAFLIQ · ETİBAR · HÜQUQLARINIZ</span><h1>Aydın qaydalar.<br><em>Etibarlı münasibətlər.</em></h1><p>Digione xidmətlərini, müqavilələrinizi və məlumatlarınızla bağlı seçimləri bir yerdən tanıyın.</p></div><div class="lg-toolbar"><label class="lg-search">${icon("search")}<input type="search" aria-label="Hüquqi sənədlərdə axtar" placeholder="Sənəd adı və ya mövzu axtarın…"></label><span class="lg-meta" data-lg-count></span></div><nav class="lg-filters" aria-label="Sənəd kateqoriyaları">${["Hamısı", ...categories].map((c, i) => `<button class="lg-filter" type="button" data-category="${i ? esc(c) : ""}" aria-pressed="${!i}">${esc(c)}</button>`).join("")}</nav><section class="lg-grid" aria-live="polite"></section>`;
    const render = () => {
      const visible = items.filter(
        (i) =>
          (!category || i.category === category) &&
          `${i.title} ${i.summary}`.toLocaleLowerCase("az").includes(search),
      );
      root.querySelector("[data-lg-count]").textContent =
        `${visible.length} sənəd`;
      root.querySelector(".lg-grid").innerHTML =
        visible
          .map(
            (i) =>
              `<article class="lg-card"><div class="lg-card-icon">${icon(i.is_contract ? "file-check" : "file-text")}</div><span class="lg-eyebrow">${esc(i.category)}</span><h2>${esc(i.title)}</h2><p>${esc(i.summary)}</p><dl><div><dt>Son yenilənmə</dt><dd>${date(i.published_at)}</dd></div><div><dt>Qüvvəyə minmə</dt><dd>${date(i.effective_at)}</dd></div><div><dt>Versiya</dt><dd>${esc(i.version)}</dd></div></dl><div class="lg-card-actions"><a href="/legal/${esc(i.slug)}">Oxumaq ${icon("arrow-up-right")}</a><a href="${esc(L.url("legal/documents/" + i.slug + "/pdf"))}" aria-label="${esc(i.title)} PDF yüklə">${icon("download")} PDF</a></div></article>`,
          )
          .join("") ||
        `<div class="lg-empty">${icon("shield-check")}<h2>${items.length ? "Uyğun sənəd tapılmadı" : "Sənədlər hüquqi yoxlamadadır"}</h2><p>${items.length ? "Başqa axtarış sözü və ya kateqoriya seçin." : "Yalnız hüquqi yoxlamadan keçmiş və qüvvəyə minmiş sənədlər burada göstərilir. Qaralamalar qəbul üçün təqdim edilmir."}</p><button class="lg-button lg-secondary" type="button" data-cookie-preferences>Məxfilik seçimləri</button></div>`;
    };
    root.querySelector("input").oninput = (e) => {
      search = e.target.value.trim().toLocaleLowerCase("az");
      render();
    };
    root.querySelector(".lg-filters").onclick = (e) => {
      const b = e.target.closest("[data-category]");
      if (!b) return;
      category = b.dataset.category;
      root
        .querySelectorAll("[data-category]")
        .forEach((n) => n.setAttribute("aria-pressed", String(n === b)));
      render();
    };
    render();
  }
  async function reader() {
    const selected = new URLSearchParams(location.search).get("version");
    const [{ document: v }, { items: versions }] = await Promise.all([
      L.request(
        "documents/" +
          encodeURIComponent(slug) +
          (selected ? "?version=" + encodeURIComponent(selected) : ""),
      ),
      L.request("documents/" + encodeURIComponent(slug) + "/versions"),
    ]);
    document.title = v.title + " — Digione";
    root.innerHTML = `<div class="lg-hero"><a class="lg-meta" href="/legal">← Bütün hüquqi sənədlər</a><p class="lg-eyebrow">${esc(v.category)}</p><h1>${esc(v.title)}</h1><p>${esc(v.summary)}</p><p class="lg-meta">Versiya ${esc(v.version)} · Son yenilənmə: ${date(v.published_at)} · Qüvvəyə minmə: ${date(v.effective_at)}</p></div><div class="lg-reader"><aside class="lg-toc"><details open><summary>Mündəricat</summary><nav></nav></details></aside><div><div class="lg-reading-toolbar"><input type="search" placeholder="Mətn daxilində axtar…" aria-label="Mətn daxilində axtar"><button class="lg-icon-button" type="button" data-font="-1" aria-label="Şrifti kiçilt">A−</button><button class="lg-icon-button" type="button" data-font="1" aria-label="Şrifti böyüt">A+</button><button class="lg-button lg-secondary" type="button" data-print>${icon("printer")} Çap</button><a class="lg-button" href="${esc(L.url("legal/documents/" + slug + "/pdf?version=" + v.id))}">${icon("download")} PDF</a><select aria-label="Əvvəlki versiyalar">${versions.map((i) => `<option value="${i.id}" ${i.id === v.id ? "selected" : ""}>Versiya ${esc(i.version)} · ${date(i.effective_at)}</option>`).join("")}</select></div><p class="lg-meta" data-search-result aria-live="polite"></p><article class="lg-prose">${L.sanitize(v.body_html)}</article><div class="lg-source-list"><p>Yoxlama dəyəri (SHA-256): ${esc(v.content_hash)}</p><details><summary>İstinad edilmiş rəsmi mənbələr</summary>${(v.sources || []).map((s) => `<p><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></p>`).join("")}</details>${v.hasAttachment ? `<a href="${esc(L.url("legal/documents/" + slug + "/attachment?version=" + v.id))}">Əlavə edilmiş PDF</a>` : ""}</div></div></div>`;
    const article = root.querySelector("article"),
      original = article.innerHTML;
    let font = 16;
    root.querySelectorAll("[data-font]").forEach(
      (b) =>
        (b.onclick = () => {
          font = Math.max(14, Math.min(24, font + Number(b.dataset.font)));
          article.style.setProperty("--lg-font-size", font + "px");
        }),
    );
    root.querySelector("[data-print]").onclick = () => print();
    root.querySelector("select").onchange = (e) =>
      location.assign("/legal/" + slug + "?version=" + e.target.value);
    root.querySelector(".lg-toc nav").innerHTML = [
      ...article.querySelectorAll("h2,h3"),
    ]
      .map((h, i) => {
        h.id ||= "section-" + i;
        return `<a href="#${esc(h.id)}">${esc(h.textContent)}</a>`;
      })
      .join("");
    root.querySelector("input").oninput = (e) => {
      article.innerHTML = original;
      const term = e.target.value.trim();
      let count = 0;
      if (term) {
        const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        const regex = new RegExp(
          term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          "giu",
        );
        for (const node of nodes) {
          const text = node.textContent;
          let match,
            start = 0;
          const fragment = document.createDocumentFragment();
          while ((match = regex.exec(text))) {
            count++;
            fragment.append(text.slice(start, match.index));
            const mark = document.createElement("mark");
            mark.textContent = match[0];
            fragment.append(mark);
            start = regex.lastIndex;
          }
          if (start) {
            fragment.append(text.slice(start));
            node.replaceWith(fragment);
          }
        }
      }
      root.querySelector("[data-search-result]").textContent = term
        ? count + " uyğunluq"
        : "";
    };
    const progress = () => {
      const r = article.getBoundingClientRect();
      const value = Math.max(
        0,
        Math.min(1, -r.top / Math.max(1, r.height - innerHeight)),
      );
      document.querySelector(".lg-progress").style.transform =
        `scaleX(${value})`;
    };
    addEventListener("scroll", progress, { passive: true });
    progress();
    if (innerWidth <= 800) root.querySelector(".lg-toc details").open = false;
  }
  (slug ? reader() : hub()).catch(
    (e) =>
      (root.innerHTML = `<div class="lg-empty"><h1>Sənəd əlçatan deyil</h1><p>${esc(e.message)}</p><a class="lg-button" href="/legal">Hüquqi məlumatlara qayıt</a></div>`),
  );
})();
