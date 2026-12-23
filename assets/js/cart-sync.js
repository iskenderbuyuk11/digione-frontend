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
    generation = 0,
    readVersion = 0,
    observed = shop.getCart();
  const revisionKey = "digione-cart-revision";
  const same = (a, b) => Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(id => a[id] === b[id]);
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
    try {
      if (!same(cart, shop.getCart())) shop.setCart(cart);
      observed = shop.getCart();
    } finally {
      applying = false;
    }
  }
  async function hydrate() {
    const attempt = ++generation, previousOwner = owner;
    ready = false;
    owner = null;
    revision = null;
    baseline = {};
    pending = false;
    inFlight = null;
    writing = false;
    try {
      const user = await api.session();
      if (attempt !== generation) return;
      if (!user) {
        apply({});
        ready = true;
        return;
      }
      if (user.id !== previousOwner) apply({});
      owner = user.id;
      const result = await api.request("customer/cart");
      if (attempt !== generation) return;
      baseline = asMap(result.items);
      revision = result.updatedAt;
      apply(baseline);
      ready = true;
    } catch (e) {
      if (attempt !== generation) return;
      owner = null;
      apply({});
      notice(e.message);
      throw e;
    }
  }
  function flush() {
    if (inFlight) return inFlight;
    if (!pending) return Promise.resolve();
    const task = save().finally(() => {
      if (task === inFlight) inFlight = null;
    });
    inFlight = task;
    return task;
  }
  async function save() {
    if (!ready || !owner) return;
    const attempt = generation;
    let conflicts = 0;
    ++readVersion;
    writing = true;
    try {
      while (pending) {
        pending = false;
        const desired = shop.getCart(),
          previous = { ...baseline };
        try {
          const result = await api.request("customer/cart", {
            method: "PUT",
            keepalive: true,
            body: { items: asItems(desired), updatedAt: revision },
          });
          if (attempt !== generation) return;
          baseline = asMap(result.items);
          revision = result.updatedAt;
          if (!pending) apply(baseline);
          try {
            window.localStorage?.setItem(revisionKey, revision);
          } catch { /* Polling still works without browser storage. */ }
        } catch (e) {
          if (attempt !== generation) return;
          if (e.status !== 409 || ++conflicts > 3) throw e;
          const remote = await api.request("customer/cart");
          if (attempt !== generation) return;
          const merged = asMap(remote.items),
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
          pending = !same(merged, baseline);
        }
      }
    } catch (e) {
      if (attempt !== generation) return;
      // The server rejected the lines; repeating the same invalid PUT on each
      // poll cannot fix it. Reconcile against the authoritative cart instead.
      pending = ![401, 422].includes(e.status);
      if (e.status === 401) {
        owner = null;
        apply({});
      } else if (e.status === 422) {
        apply(baseline);
      }
      notice(e.message);
      throw e;
    } finally {
      if (attempt === generation) writing = false;
    }
  }
  document.addEventListener("digione:shop-update", () => {
    if (applying || !ready || !owner) return;
    const cart = shop.getCart();
    // Favorites also dispatch shop-update. Only cart changes trigger writes,
    // including a quick undo while a previous change is still in flight.
    if (same(cart, observed)) return;
    observed = cart;
    pending = true;
    void flush().catch(() => {});
  });
  async function refresh() {
    if (!ready || !owner || writing) return;
    if (pending) {
      await flush().catch(() => {});
      return;
    }
    const attempt = generation, version = ++readVersion;
    try {
      const r = await api.request("customer/cart");
      if (attempt !== generation || version !== readVersion || pending || writing) return;
      if (revision === r.updatedAt) return;
      baseline = asMap(r.items);
      revision = r.updatedAt;
      apply(baseline);
    } catch (e) {
      if (attempt !== generation || version !== readVersion) return;
      if (e.status === 401) {
        owner = null;
        apply({});
        return;
      }
      notice(e.message);
    }
  }
  window.addEventListener("storage", event => {
    if (event.key === revisionKey && event.newValue !== revision && !document.hidden)
      void refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  function reconnect() {
    if (!ready && !readyPromise) restart();
    else void refresh();
  }
  window.addEventListener("online", reconnect);
  const startPoll = () => setInterval(() => {
    if (!document.hidden) reconnect();
  }, 20000);
  let poll = startPoll();
  window.addEventListener("pagehide", () => clearInterval(poll));
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      poll = startPoll();
      reconnect();
    }
  });
  function restart() {
    const task = hydrate();
    readyPromise = task;
    task.catch(() => {
      if (readyPromise === task) readyPromise = null;
    });
    return task;
  }
  document.addEventListener("digione:auth-change", restart);
  restart();
  window.DigioneCartSync = Object.freeze({
    ready: () => readyPromise || restart(),
    refresh,
    flush,
  });
})();
