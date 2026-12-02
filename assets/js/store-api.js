(() => {
  "use strict";
  let token = "",
    sessionPromise;
  const url = (path) => window.DigioneRuntime?.api(path) || "/api/" + path;
  async function request(path, options = {}, retried = false) {
    if (!token) {
      const r = await fetch(url("auth/csrf"), { credentials: "include" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Serverə qoşulmaq mümkün deyil.");
      token = d.csrf;
    }
    const multipart = options.body instanceof FormData;
    const response = await fetch(url(path), {
      credentials: "include",
      ...options,
      headers: {
        ...(!multipart ? { "Content-Type": "application/json" } : {}),
        "X-CSRF-Token": token,
        ...options.headers,
      },
      ...(options.body
        ? { body: multipart ? options.body : JSON.stringify(options.body) }
        : {}),
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Serverdən etibarlı cavab alınmadı.");
    }
    if (response.status === 403 && data.code === "CSRF_INVALID" && !retried) {
      token = "";
      return request(path, options, true);
    }
    if (data.csrf) token = data.csrf;
    if (!response.ok) {
      const error = new Error(data.error || "Sorğu tamamlanmadı.");
      error.status = response.status;
      error.fields = data.fields || {};
      throw error;
    }
    return data;
  }
  const session = () =>
    (sessionPromise ??= request("auth/customer/session").then(
      (d) => d.customer,
    ));
  window.DigioneApi = Object.freeze({
    request,
    session,
    refreshSession: () => {
      sessionPromise = null;
      return session();
    },
  });
  window.DigioneCommunityService = {
    getSession: async () => {
      const c = await session();
      return { authenticated: !!c, fullName: c?.name || "" };
    },
    submitReview: (body) =>
      request("customer/reviews", { method: "POST", body }),
    subscribe: (body) => request("subscribe", { method: "POST", body }),
  };
})();
