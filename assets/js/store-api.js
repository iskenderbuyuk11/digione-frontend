(() => {
  "use strict";
  let token = "",
    sessionPromise, csrfPromise;
  const url = (path) => window.DigioneRuntime?.api(path) || "/api/" + path;
  async function fetchApi(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.body instanceof FormData ? 60000 : 15000);
    try {
      return await fetch(url(path), { ...options, signal: options.signal || controller.signal });
    } catch (error) {
      if (error.name === "AbortError" || error.name === "TimeoutError") throw new Error("Serverin cavabı gecikir. Bağlantınızı yoxlayıb yenidən cəhd edin.");
      throw error;
    } finally { clearTimeout(timer); }
  }
  function ensureToken() {
    return csrfPromise ??= fetchApi("auth/csrf", { credentials: "include" }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Serverə qoşulmaq mümkün deyil.");
      token = d.csrf;
    }).finally(() => { csrfPromise = null; });
  }
  async function request(path, options = {}, retried = false) {
    if(options.body && !(options.body instanceof FormData) && !options.body.legal && window.DigioneLegal)options={...options,body:await window.DigioneLegal.prepareRequest(path,options.body)};
    if (!token) await ensureToken();
    const multipart = options.body instanceof FormData;
    const response = await fetchApi(path, {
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
    if(response.status===428 && !retried && window.DigioneLegal){const body=await window.DigioneLegal.recover(path,options.body);return request(path,{...options,...(options.body?{body}: {})},true);}
    if (!response.ok) {
      const error = new Error(data.error || "Sorğu tamamlanmadı.");
      error.status = response.status;
      error.fields = data.fields || {};
      throw error;
    }
    if (["POST","PUT","DELETE"].includes(options.method) && /^(?:rewards\/(?:claim|terms|views?)|wheel\/(?:spin|spins\/[^/]+\/claim)|customer\/favorites(?:\/[^?]*)?)(?:\?|$)/.test(path)) {
      document.dispatchEvent(new Event("digione:reward-change"));
    }
    return data;
  }
  const session = () =>
    (sessionPromise ??= request("auth/customer/session").then(
      (d) => d.customer,
    ).catch(error => { sessionPromise = null; throw error; }));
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
