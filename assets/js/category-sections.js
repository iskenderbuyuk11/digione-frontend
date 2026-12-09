(() => {
  "use strict";
  const root = document.querySelector("[data-category-shelves]");
  const shop = window.DigioneShop;
  if (!root || !shop) return;
  const config = Array.isArray(window.DigioneCategorySections)
    ? window.DigioneCategorySections
    : [];
  // The shelf's explicit product selection controls its contents. showOnHome is
  // used by automatic homepage highlights; active catalogue products remain
  // available to the category shelves selected in the Home Page Builder.
  const products = new Map(
    shop.products.map((product) => [product.id, product]),
  );
  const fragment = document.createDocumentFragment();
  const ids = new Set();
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "dg-icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", `assets/icons/lucide.svg#${name}`);
    svg.append(use);
    return svg;
  }
  config
    .filter((item) => item.active && item.id && item.title)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    .forEach((item) => {
      if (ids.has(item.id)) return;
      ids.add(item.id);
      const candidates =
        Array.isArray(item.productIds) && item.productIds.length
          ? [...new Set(item.productIds)]
              .map((id) => products.get(id))
              .filter(Boolean)
          : shop.products.filter((product) =>
              (product.categoryPath || [product.categoryId]).includes(
                item.categoryId,
              ),
            );
      const count =
        Number.isSafeInteger(item.count) && item.count >= 0 ? item.count : 6;
      const selected = candidates.slice(0, count);
      if (!selected.length) return;
      const section = document.createElement("section");
      section.className = "dg-category-shelf";
      section.dataset.shelfId = item.id;
      section.style.order = String(Number(item.order) || 0);
      if (/^#[0-9a-f]{6}$/i.test(item.accent || ""))
        section.style.setProperty("--shelf-accent", item.accent);
      const heading = document.createElement("div");
      heading.className = "dg-shelf-heading";
      const identity = document.createElement("div");
      identity.className = "dg-shelf-heading__identity";
      const logo = document.createElement("span");
      logo.className = "dg-shelf-logo";
      let logoUrl;
      try {
        const url = new URL(item.logo, location.href);
        if (item.logo && ["http:", "https:"].includes(url.protocol))
          logoUrl = url.href;
      } catch {
        /* Use the category icon instead. */
      }
      if (logoUrl) {
        const img = document.createElement("img");
        img.src = logoUrl;
        img.alt = "";
        img.width = 38;
        img.height = 36;
        img.loading = "lazy";
        img.decoding = "async";
        logo.append(img);
        if (item.darkLogo) logo.classList.add("dg-shelf-logo--dark");
      } else {
        logo.classList.add("dg-shelf-logo--icon");
        logo.append(
          icon(item.icon === "brain-circuit" ? "brain-circuit" : "grid-2x2"),
        );
      }
      const title = document.createElement("h2");
      title.id = `dg-shelf-${String(item.id).replace(/[^a-z0-9-]/gi, "-")}`;
      title.textContent = item.title;
      section.setAttribute("aria-labelledby", title.id);
      identity.append(logo, title);
      const more = document.createElement("a");
      more.className = "dg-deals__more";
      more.href =
        (window.DigioneCategories || []).find((c) => c.id === item.categoryId)
          ?.url || "/kateqoriya";
      more.append(document.createTextNode("Daha çox"), icon("arrow-right"));
      more.setAttribute("aria-label", `${item.title}: daha çox məhsul`);
      heading.append(identity, more);
      const grid = document.createElement("div");
      grid.className = "dg-catalog-grid";
      grid.dataset.shelfGrid = "";
      shop.renderGrid(grid, selected, { variant: "minimal" });
      section.append(heading, grid);
      fragment.append(section);
    });
  root.replaceChildren(fragment);
  root.hidden = !root.children.length;
})();
