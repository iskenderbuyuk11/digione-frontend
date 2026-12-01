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
      const normalizedQuery = normalize(query);
      const terms = normalizedQuery.split(/\s+/).filter(Boolean);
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
              : haystack.includes(term),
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
