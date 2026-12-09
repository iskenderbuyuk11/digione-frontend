(() => {
  "use strict";
  const normalize = (value) =>
    String(value || "")
      .toLocaleLowerCase("az")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/ı/g, "i")
      .replace(/ə/g, "e")
      .trim();
  const aliases = new Map([
    ["pabg", "pubg"],
    ["pubgmobile", "pubg"],
    ["stema", "steam"],
    ["stim", "steam"],
    ["pleysteysen", "playstation"],
    ["pleystation", "playstation"],
  ]);
  function typo(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    if (a.length === b.length) {
      const diff = [];
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff.push(i);
      return (
        diff.length === 1 ||
        (diff.length === 2 &&
          diff[1] === diff[0] + 1 &&
          a[diff[0]] === b[diff[1]] &&
          a[diff[1]] === b[diff[0]])
      );
    }
    let i = 0,
      j = 0,
      edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        if (++edits > 1) return false;
        if (a.length > b.length) i++;
        else j++;
      }
    }
    return true;
  }
  function create({ products = [], categories = [] }) {
    const map = new Map(categories.map((category) => [category.id, category]));
    function path(id) {
      const result = [],
        seen = new Set();
      while (id) {
        const category = map.get(id);
        if (!category || category.active === false || seen.has(id)) return [];
        seen.add(id);
        result.push(category);
        id = category.parentId;
      }
      return result;
    }
    const categoryRows = categories
      .map((category) => {
        const ancestors = path(category.id);
        return {
          ...category,
          ancestors,
          label: ancestors
            .map((row) => row.name)
            .reverse()
            .join(" / "),
        };
      })
      .filter((category) => category.ancestors.length);
    const productRows = products
      .filter(
        (product) =>
          product.active !== false && path(product.categoryId).length,
      )
      .map((product) => ({
        ...product,
        cents: product.cents ?? Math.round(Number(product.price) * 100),
        categoryLabel: path(product.categoryId)
          .map((row) => row.name)
          .reverse()
          .join(" / "),
      }))
      .filter(
        (product) => Number.isSafeInteger(product.cents) && product.cents > 0,
      );
    const counts = new Map();
    for (const product of productRows)
      for (const category of path(product.categoryId))
        counts.set(category.id, (counts.get(category.id) || 0) + 1);
    function match(rows, query, field) {
      const normalizedQuery = normalize(query).split(/\s+/).map(t=>aliases.get(t)||t).join(" ");
      const terms = normalizedQuery
        .split(/\s+/)
        .filter(Boolean)
        .map((t) => aliases.get(t) || t);
      const rank = (row) => {
        const name = normalize(row.name);
        return name === normalizedQuery
          ? 0
          : name.startsWith(normalizedQuery)
            ? 1
            : name.includes(normalizedQuery)
              ? 2
              : 3;
      };
      return rows
        .filter((row) => {
          const haystack = normalize(
            [
              row.name,
              row[field],
              ...(row.tags || []),
              row.game === "pubg-mobile" ? "pubgm pubgmobile" : "",
            ].join(" "),
          );
          return terms.every((term) =>
            /^\d+$/.test(term)
              ? new RegExp(`(^|\\D)${term}(\\D|$)`).test(haystack)
              : haystack.includes(term) ||
                haystack.split(/[^a-z0-9]+/).some((word) => typo(term, word)),
          );
        })
        .sort(
          (a, b) =>
            rank(a) - rank(b) || Number(a.order || 0) - Number(b.order || 0),
        );
    }
    return Object.freeze({
      search(value) {
        const query = String(value || "")
          .slice(0, 160)
          .trim();
        const matchedCategories = query
          ? match(categoryRows, query, "label")
          : categoryRows
              .filter((category) => !category.parentId)
              .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
        const matchedProducts = query
          ? match(productRows, query, "categoryLabel")
          : [...productRows].sort(
              (a, b) =>
                Number(!!b.popular) - Number(!!a.popular) ||
                Number(b.salesCount || 0) - Number(a.salesCount || 0) ||
                Number(a.order || 0) - Number(b.order || 0),
            );
        return {
          query,
          categories: matchedCategories.map((category) => ({
            ...category,
            productCount: counts.get(category.id) || 0,
          })),
          products: matchedProducts,
        };
      },
    });
  }
  window.DigioneSearchIndex = Object.freeze({ create, normalize });
})();
