(() => {
  "use strict";
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const icon = (n) =>
    `<svg aria-hidden="true"><use href="/assets/icons/lucide.svg#${n}"></use></svg>`;
  window.DigioneHomeFilters = ({
    section,
    categories,
    products,
    get,
    match,
    apply,
  }) => {
    const maximum = Math.max(1, ...products.flatMap(p => [p.cents, ...(p.variants || []).map(v => Math.round(v.price * 100))])) / 100,
      ceiling = Math.ceil(maximum);
    const regions = [
      ...new Set(
        products
          .flatMap((p) => [
            p.region,
            ...(p.variants || []).map((v) => v.region),
          ])
          .filter(Boolean),
      ),
    ];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dg-hf-trigger";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML =
      icon("sliders-horizontal") +
      "<span>Filtrlər</span><b data-hf-count hidden></b>";
    section.querySelector(".dg-store-heading").append(button);
    const dialog = document.createElement("dialog");
    dialog.className = "dg-hf";
    dialog.setAttribute("aria-labelledby", "dg-hf-title");
    dialog.innerHTML = `<div class="dg-hf-handle" aria-hidden="true"></div><header><div><h2 id="dg-hf-title">Filtrlər</h2><p data-hf-summary>Seçimlərinizi dəqiqləşdirin</p></div><button type="button" data-hf-close aria-label="Filtrləri bağla">${icon("x")}</button></header><form novalidate><div class="dg-hf-body"><fieldset><legend>Kateqoriyalar</legend><label class="dg-hf-search">${icon("search")}<input type="search" data-hf-search placeholder="Kateqoriya axtar…" aria-label="Kateqoriya axtar"></label><div class="dg-hf-categories" data-hf-categories></div><p class="dg-hf-hint" data-hf-no-categories hidden>Kateqoriya tapılmadı.</p></fieldset><fieldset><legend>Qiymət aralığı <small>AZN</small></legend><div class="dg-hf-price"><label>Minimum<input data-hf-min inputmode="decimal" type="text" placeholder="0,00" aria-describedby="dg-hf-error"></label><span>—</span><label>Maksimum<input data-hf-max inputmode="decimal" type="text" placeholder="${ceiling},00" aria-describedby="dg-hf-error"></label></div><div class="dg-hf-range"><div class="dg-hf-track"><i data-hf-fill></i></div><input type="range" min="0" max="${ceiling}" step="0.01" data-hf-low aria-label="Minimum qiymət sürgüsü"><input type="range" min="0" max="${ceiling}" step="0.01" data-hf-high aria-label="Maksimum qiymət sürgüsü"></div><div class="dg-hf-range-labels"><span>0 ₼</span><span>${ceiling} ₼</span></div><p id="dg-hf-error" class="dg-hf-error" role="alert" hidden></p></fieldset><fieldset><legend>Məhsul vəziyyəti</legend><div class="dg-hf-options">${[
      ["all", "Bütün məhsullar"],
      ["in", "Stokda olanlar"],
      ["out", "Stokda olmayanlar"],
    ]
      .map(
        ([v, l]) =>
          `<label><input type="radio" name="stock" value="${v}"><span>${l}</span></label>`,
      )
      .join(
        "",
      )}</div><label class="dg-hf-check"><input type="checkbox" name="discount"><span>Yalnız endirimli məhsullar</span>${icon("badge-percent")}</label></fieldset><fieldset><legend>Sıralama</legend><select name="sort" aria-label="Məhsulların sıralanması">${[
      ["featured", "Standart sıralama"],
      ["popular", "Ən populyar məhsullar"],
      ["newest", "Ən yeni məhsullar"],
      ["price-asc", "Qiymət: ucuzdan bahaya"],
      ["price-desc", "Qiymət: bahadan ucuza"],
      ["discount", "Ən çox endirim edilənlər"],
      ["bestsellers", "Ən çox satılanlar"],
    ]
      .map(([v, l]) => `<option value="${v}">${l}</option>`)
      .join(
        "",
      )}</select></fieldset><fieldset><legend>Əlavə seçimlər</legend><div class="dg-hf-options">${[
      ["all", "Hamısı"],
      ["popular", "Populyar"],
      ["new", "Son 30 gün"],
    ]
      .map(
        ([v, l]) =>
          `<label><input type="radio" name="type" value="${v}"><span>${l}</span></label>`,
      )
      .join(
        "",
      )}</div>${regions.length ? `<label class="dg-hf-region">Region<select name="region"><option value="">Bütün regionlar</option>${regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}</select></label>` : ""}</fieldset></div><div class="dg-hf-footer"><button type="button" data-hf-reset>${icon("sliders-horizontal")}Filtrləri sıfırla</button><button type="submit" data-hf-apply>Nəticələri göstər</button></div></form>`;
    if (!categories.length) dialog.querySelector("[data-hf-categories]").closest("fieldset").hidden = true;
    document.body.append(dialog);
    const form = dialog.querySelector("form"),
      q = (s) => dialog.querySelector(s);
    let draft, oldOverflow, oldPadding;
    const parse = (v) =>
      !v.trim()
        ? null
        : /^\d+(?:[.,]\d{0,2})?$/.test(v.trim())
          ? Math.round(Number(v.replace(",", ".")) * 100) / 100
          : NaN;
    function count(f) {
      return (
        Number(!!f.category) +
        Number(f.min !== "" || f.max !== "") +
        Number(f.stock !== "all") +
        Number(!!f.discount || f.type === "discount") +
        Number(!["all", "discount"].includes(f.type)) +
        Number(f.sort !== "featured") +
        Number(!!f.region) +
        Number(!!f.query)
      );
    }
    function badge() {
      const n = count(get());
      button.querySelector("b").textContent = n;
      button.querySelector("b").hidden = !n;
      button.classList.toggle("has-filters", !!n);
      button.setAttribute(
        "aria-label",
        n ? `Filtrlər, ${n} aktiv seçim` : "Filtrlər",
      );
    }
    function categoryMarkup() {
      const query = q("[data-hf-search]")
        .value.trim()
        .toLocaleLowerCase("az-AZ");
      const path = (id) => {
        const names = [],
          seen = new Set();
        let c = categories.find((c) => c.id === id);
        while (c && !seen.has(c.id)) {
          seen.add(c.id);
          names.unshift(c.name);
          c = categories.find((p) => p.id === c.parentId);
        }
        return names.join(" / ");
      };
      const selected = categories.find((c) => c.id === draft.category);
      let parent = selected;
      const seen = new Set();
      while (parent?.parentId && !seen.has(parent.id)) {
        seen.add(parent.id);
        parent = categories.find((c) => c.id === parent.parentId) || parent;
        if (seen.has(parent.id)) break;
      }
      const visible = categories.filter((c) =>
        query
          ? path(c.id).toLocaleLowerCase("az-AZ").includes(query)
          : !c.parentId ||
            c.id === draft.category ||
            (parent && c.parentId === parent.id) ||
            (selected && c.parentId === selected.id),
      );
      const roots = categories.filter((c) => !c.parentId);
      const ancestry = (c) => {
        const chain = [c.id],
          seen = new Set(chain);
        while (c.parentId) {
          const next = categories.find((p) => p.id === c.parentId);
          if (!next || seen.has(next.id)) break;
          c = next;
          seen.add(c.id);
          chain.unshift(c.id);
        }
        return chain;
      };
      visible.sort((a, b) => {
        const aa = ancestry(a),
          bb = ancestry(b);
        return (
          roots.findIndex((c) => c.id === aa[0]) -
            roots.findIndex((c) => c.id === bb[0]) ||
          aa.length - bb.length ||
          a.order - b.order
        );
      });
      q("[data-hf-categories]").innerHTML =
        `<label class="dg-hf-category"><input type="radio" name="category" value="" ${!draft.category ? "checked" : ""}><span>Bütün kateqoriyalar</span></label>` +
        visible
          .map(
            (c) =>
              `<label class="dg-hf-category ${c.parentId ? "is-child" : ""}"><input type="radio" name="category" value="${esc(c.id)}" ${draft.category === c.id ? "checked" : ""}><span>${esc(query ? path(c.id) : c.name)}</span></label>`,
          )
          .join("");
      q("[data-hf-no-categories]").hidden = !!visible.length;
    }
    function update() {
      const selected = count(draft);
      q("[data-hf-summary]").textContent = selected ? selected + " aktiv seçim" : "Seçimlərinizi dəqiqləşdirin";
      const min = parse(draft.min),
        max = parse(draft.max),
        bad =
          Number.isNaN(min) ||
          Number.isNaN(max) ||
          (min !== null && max !== null && min > max);
      q("#dg-hf-error").hidden = !bad;
      q("#dg-hf-error").textContent =
        Number.isNaN(min) || Number.isNaN(max)
          ? "Qiyməti düzgün daxil edin."
          : "Minimum qiymət maksimumdan böyük olmamalıdır.";
      for (const n of [q("[data-hf-min]"), q("[data-hf-max]")])
        n.setAttribute("aria-invalid", String(bad));
      q("[data-hf-apply]").disabled = bad;
      q("[data-hf-apply]").textContent = bad
        ? "Qiymət aralığını yoxlayın"
        : `${match(draft).length} məhsulu göstər`;
      const lo = Math.min(ceiling, Math.max(0, min || 0)),
        hi = Math.min(ceiling, Math.max(0, max ?? ceiling));
      q("[data-hf-low]").value = lo;
      q("[data-hf-high]").value = hi;
      q("[data-hf-fill]").style.left = (lo / ceiling) * 100 + "%";
      q("[data-hf-fill]").style.right = 100 - (hi / ceiling) * 100 + "%";
      q("[data-hf-low]").setAttribute("aria-valuetext", lo + " AZN");
      q("[data-hf-high]").setAttribute("aria-valuetext", hi + " AZN");
      q("[data-hf-low]").style.zIndex = lo >= ceiling - 1 ? "3" : "2";
    }
    function sync() {
      q("[data-hf-min]").value = draft.min;
      q("[data-hf-max]").value = draft.max;
      form.elements.stock.value = draft.stock;
      form.elements.discount.checked =
        draft.discount || draft.type === "discount";
      form.elements.sort.value = draft.sort;
      form.elements.type.value = draft.type === "discount" ? "all" : draft.type;
      if (form.elements.region) form.elements.region.value = draft.region;
      categoryMarkup();
      update();
    }
    button.onclick = () => {
      draft = { ...get() };
      q("[data-hf-search]").value = "";
      sync();
      dialog.showModal();
      q("[data-hf-close]").focus({ preventScroll: true });
      q(".dg-hf-body").scrollTop = 0;
      button.setAttribute("aria-expanded", "true");
      oldOverflow = document.body.style.overflow;
      oldPadding = document.body.style.paddingRight;
      const gap = innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      if (gap) document.body.style.paddingRight = gap + "px";
      document.documentElement.classList.add("dg-hf-open");
    };
    q("[data-hf-close]").onclick = () => dialog.close();
    dialog.addEventListener("click", (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    });
    dialog.addEventListener("close", () => {
      document.body.style.overflow = oldOverflow;
      document.body.style.paddingRight = oldPadding;
      document.documentElement.classList.remove("dg-hf-open");
      button.setAttribute("aria-expanded", "false");
      button.focus({ preventScroll: true });
    });
    form.addEventListener("input", (e) => {
      const n = e.target;
      if (n.matches("[data-hf-search]")) {
        categoryMarkup();
        return;
      }
      if (n.matches("[data-hf-low],[data-hf-high]")) {
        let low = Number(q("[data-hf-low]").value),
          high = Number(q("[data-hf-high]").value);
        if (n.matches("[data-hf-low]")) low = Math.min(low, high);
        else high = Math.max(low, high);
        draft.min = low === 0 ? "" : String(low);
        draft.max = high === ceiling ? "" : String(high);
        q("[data-hf-min]").value = draft.min;
        q("[data-hf-max]").value = draft.max;
      } else if (n.matches("[data-hf-min],[data-hf-max]")) {
        draft.min = q("[data-hf-min]").value;
        draft.max = q("[data-hf-max]").value;
      } else if (n.name === "category") {
        draft.category = n.value;
        categoryMarkup();
      } else if (n.name === "discount") {
        draft.discount = n.checked;
        if (draft.type === "discount") draft.type = "all";
      } else if (["stock", "type", "sort", "region"].includes(n.name))
        draft[n.name] = n.value;
      update();
    });
    q("[data-hf-reset]").onclick = () => {
      draft = {
        type: "all",
        category: "",
        min: "",
        max: "",
        sort: "featured",
        query: "",
        region: "",
        stock: "all",
        discount: false,
      };
      q("[data-hf-search]").value = "";
      sync();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      update();
      if (q("[data-hf-apply]").disabled) return;
      apply({ ...draft });
      dialog.close();
      badge();
    };
    badge();
    return { sync: badge };
  };
})();
