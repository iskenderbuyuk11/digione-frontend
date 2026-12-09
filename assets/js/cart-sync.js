(() => {
  "use strict";
  const shop = window.DigioneShop,
    api = window.DigioneApi;
  if (!shop || !api) return;
  let owner = null,
    revision = null,
    baseline = {},
    applying = false,
    writing = false,
    pending = false,
    ready = false;
  let readyPromise,
    inFlight = null,
    generation = 0;
  const asMap = (items) =>
    Object.fromEntries((items || []).map((i) => [i.id, i.quantity]));
  const asItems = (cart) =>
    Object.entries(cart).map(([id, quantity]) => ({ id, quantity }));
  const notice = (message) =>
    window.DigioneNotify?.show({
      title: "Səbətin sinxronlaşdırılması",
      message,
      tone: "warning",
      sound: false,
    });
  function apply(cart) {
    applying = true;
    shop.setCart(cart);
    applying = false;
  }
  async function hydrate() {
    const attempt = ++generation;
    ready = false;
    owner = null;
    try {
      const user = await api.session();
      if (attempt !== generation) return;
      if (!user) {
        apply({});
        baseline = {};
        revision = null;
        return;
      }
      owner = user.id;
      const result = await api.request("customer/cart");
      if (attempt !== generation) return;
      baseline = asMap(result.items);
      revision = result.updatedAt;
      apply(baseline);
    } catch (e) {
      notice(e.message);
      throw e;
    } finally {
      ready = true;
    }
  }
  function flush() {
    if (inFlight) return inFlight;
    inFlight = save().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }
  async function save() {
    if (!ready || !owner) return;
    const attempt = generation;
    let conflicts = 0;
    writing = true;
    try {
      while (pending) {
        pending = false;
        const desired = shop.getCart(),
          previous = { ...baseline };
        try {
          const result = await api.request("customer/cart", {
            method: "PUT",
            body: { items: asItems(desired), updatedAt: revision },
          });
          if (attempt !== generation) return;
          baseline = asMap(result.items);
          revision = result.updatedAt;
          if (!pending) apply(baseline);
        } catch (e) {
          if (attempt !== generation) return;
          if (e.status !== 409 || ++conflicts > 3) throw e;
          const remote = await api.request("customer/cart"),
            merged = asMap(remote.items),
            current = shop.getCart();
          for (const id of new Set([
            ...Object.keys(previous),
            ...Object.keys(current),
          ])) {
            if ((current[id] || 0) === (previous[id] || 0)) continue;
            if (!current[id]) delete merged[id];
            else merged[id] = current[id];
          }
          baseline = asMap(remote.items);
          revision = remote.updatedAt;
          apply(merged);
          pending = true;
        }
      }
    } catch (e) {
      pending = true;
      notice(e.message);
      throw e;
    } finally {
      writing = false;
    }
  }
  document.addEventListener("digione:shop-update", () => {
    if (applying || !ready || !owner) return;
    if (JSON.stringify(shop.getCart()) !== JSON.stringify(baseline)) {
      pending = true;
      void flush().catch(() => {});
    }
  });
  async function refresh() {
    if (!owner || writing) return;
    if (pending) {
      await flush().catch(() => {});
      return;
    }
    const attempt = generation;
    try {
      const r = await api.request("customer/cart");
      if (attempt !== generation || pending || writing) return;
      baseline = asMap(r.items);
      revision = r.updatedAt;
      apply(baseline);
    } catch (e) {
      notice(e.message);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  window.addEventListener("online", refresh);
  const poll = setInterval(() => {
    if (!document.hidden) void refresh();
  }, 20000);
  window.addEventListener("pagehide", () => clearInterval(poll), {
    once: true,
  });
  document.addEventListener("digione:auth-change", () => {
    readyPromise = hydrate();
    readyPromise.catch(() => {});
  });
  readyPromise = hydrate();
  readyPromise.catch(() => {});
  window.DigioneCartSync = Object.freeze({
    ready: () => readyPromise,
    refresh,
    flush,
  });
})();
