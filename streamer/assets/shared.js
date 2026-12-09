export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const base =
  location.pathname.startsWith("/streamer/") ||
  location.pathname === "/streamer"
    ? "/streamer"
    : "";
export const url = (p) => base + p;
export const apiUrl = (p) => window.DigioneRuntime.api("streamer/" + p);
let csrf = "";
export async function api(p, options = {}, retried = false) {
  if(options.body && !options.body.legal && window.DigioneLegal)options={...options,body:await window.DigioneLegal.prepareRequest("streamer/"+p,options.body)};
  if (!csrf) {
    const r = await fetch(window.DigioneRuntime.api("auth/csrf"), {
      credentials: "include",
    });
    if (!r.ok) throw new Error("Serverə qoşulmaq mümkün olmadı.");
    csrf = (await r.json()).csrf;
  }
  const r = await fetch(apiUrl(p), {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf,
      ...options.headers,
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const d = await r.json();
  if (d.csrf) csrf = d.csrf;
  if (r.status === 403 && d.code === "CSRF_INVALID" && !retried) {
    csrf = "";
    return api(p, options, true);
  }
  if(r.status===428 && !retried && window.DigioneLegal){const body=await window.DigioneLegal.recover("streamer/"+p,options.body);return api(p,{...options,...(options.body?{body}: {})},true);}
  if (!r.ok) {
    const e = new Error(d.error || "Sorğu tamamlanmadı.");
    e.status = r.status;
    throw e;
  }
  return d;
}
export const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="/streamer-assets/icons.svg#${esc(name)}"></use></svg>`;
export const brand = () =>
  `<span class="brand-lockup"><img class="dg-logo " data-digione-logo="wordmark" src="/assets/brands/digione-wordmark-dark.png?v=holiday-20261209" width="1208" height="218" alt=""><small>STREAMER</small></span><img class="dg-logo dg-logo--compact" data-digione-logo="mark" src="/assets/brands/digione-mark-dark.png?v=20261206" width="328" height="266" alt="">`;
export const platformLogo = (p) =>
  `<svg class="platform-logo" aria-hidden="true"><use href="/streamer-assets/platforms.svg#${esc(p)}"></use></svg>`;
export const money = (c) =>
  (Number(c) / 100).toLocaleString("az-AZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " ₼";
export const date = (d) =>
  new Date(d).toLocaleString("az-AZ", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const defaults = {
  width: 800,
  height: 200,
  fontSize: 24,
  speed: 1,
  animation: "slide",
  duration: 10,
  interval: 20,
  opacity: 0.85,
  radius: 24,
  orientation: "horizontal",
  theme: "dark",
  productIds: [],
  sound: false,
};
let toastTimer;
export function toast(text, error = false) {
  const n = document.querySelector("#toast");
  n.textContent = text;
  n.classList.toggle("error", error);
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (n.hidden = true), 5000);
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Bağlantı kopyalandı.");
    return true;
  } catch {
    toast("Kopyalama mümkün olmadı. Bağlantını mətn sahəsindən seçin.", true);
    return false;
  }
}
export function confirmAction(message) {
  const d = document.querySelector("#confirm-dialog");
  d.querySelector("p").textContent = message;
  return new Promise((resolve) => {
    d.querySelector("[data-confirm]").onclick = () => {
      d.returnValue = "yes";
      d.close();
    };
    d.querySelector("[data-cancel]").onclick = () => d.close();
    d.onclose = () => resolve(d.returnValue === "yes");
    d.returnValue = "";
    d.showModal();
  });
}
export const widgetLink = (token) => location.origin + url("/widget/" + token);
