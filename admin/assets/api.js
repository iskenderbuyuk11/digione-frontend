export const adminBase =
  typeof document !== "undefined" &&
  document.documentElement.hasAttribute("data-admin-site")
    ? ""
    : "/admin";
export const adminPath = (path = "") =>
  adminBase + (path ? "/" + path : "") || "/";
let csrf = "";
const apiUrl = (path) => window.DigioneRuntime?.api(path) || "/api/" + path;
export async function api(path, options = {}, retried = false) {
  const original = options;
  if (!csrf) {
    const response = await fetch(apiUrl("auth/csrf"), {
      credentials: "include",
    });
    const body = await response.json();
    csrf = body.csrf;
  }
  const headers = { "X-CSRF-Token": csrf, ...options.headers };
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    options = { ...options, body: JSON.stringify(options.body) };
  }
  const response = await fetch(apiUrl(path), {
    credentials: "include",
    ...options,
    headers,
  });
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error("Serverdən etibarlı cavab alınmadı.");
  }
  if (response.status === 403 && body.code === "CSRF_INVALID" && !retried) {
    csrf = "";
    return api(path, original, true);
  }
  if (body.csrf) csrf = body.csrf;
  if (body.code === "MFA_ENROLL_REQUIRED")
    location.assign(adminPath("mfa-enroll"));
  if (body.code === "MFA_LOGIN_REQUIRED") location.assign(adminPath("login"));
  if (!response.ok) {
    const error = new Error(body.error || "Sorğu tamamlanmadı.");
    error.status = response.status;
    throw error;
  }
  return body;
}
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// XMLHttpRequest exposes real byte progress while keeping the same CSRF/session contract.
export async function uploadImage(
  file,
  onProgress = () => {},
  retried = false,
) {
  if (!csrf) await api("auth/csrf");
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl("admin/uploads"));
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-CSRF-Token", csrf);
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable)
        onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = async () => {
      let body;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        return reject(new Error("Serverdən etibarlı cavab alınmadı."));
      }
      if (xhr.status === 403 && body.code === "CSRF_INVALID" && !retried) {
        csrf = "";
        try {
          resolve(await uploadImage(file, onProgress, true));
        } catch (e) {
          reject(e);
        }
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const e = new Error(body.error || "Şəkil yüklənmədi.");
        e.status = xhr.status;
        reject(e);
      } else resolve(body);
    };
    xhr.onerror = () =>
      reject(new Error("Bağlantı kəsildi. Yenidən cəhd edin."));
    xhr.ontimeout = () =>
      reject(new Error("Yükləmə vaxtı bitdi. Yenidən cəhd edin."));
    const body = new FormData();
    body.set("image", file);
    xhr.send(body);
  });
}
export const icon = (name) =>
  `<svg aria-hidden="true"><use href="/ui/icons.svg?v=admin-20261224#${esc(name)}"></use></svg>`;
export const money = (cents) =>
  `${(Number(cents || 0) / 100).toFixed(2).replace(".", ",")} ₼`;
export const date = (value) =>
  value
    ? new Date(value).toLocaleString("az-AZ", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
export const labels = {
  yes: "Bəli",
  no: "Xeyr",
  day: "Gün",
  week: "Həftə",
  month: "Ay",
  year: "İl",
  expired: "Bitmiş",
  suspended: "Dayandırılmış",
  auto: "Kateqoriyaya görə",
  required: "Tələb olunur",
  none: "Tələb olunmur",
  accepted: "Demo qəbul edildi",
  pending: "Gözləyir",
  payment_confirmed: "Ödəniş təsdiqlənib",
  preparing: "Hazırlanır",
  delivering: "Çatdırılır",
  refund_pending: "Geri ödəniş gözlənilir",
  completed: "Tamamlanıb",
  cancelled: "Ləğv edilib",
  refunded: "Geri qaytarılıb",
  unpaid: "Ödənilməyib",
  paid: "Ödənilib",
  failed: "Uğursuz",
  manual: "Manual",
  automatic: "Avtomatik",
  percent: "Faiz",
  fixed: "Sabit məbləğ",
  published: "Dərc olunub",
  draft: "Qaralama",
  scheduled: "Planlaşdırılıb",
  hidden: "Gizlidir",
  available: "Mövcuddur",
  reserved: "Rezervdədir",
  delivered: "Çatdırılıb",
  revoked: "Ləğv olunub",
  open: "Açıqdır",
  in_progress: "Baxılır",
  closed: "Bağlanıb",
  left: "Sola",
  right: "Sağa",
  true: "Aktiv",
  false: "Deaktiv",
  review: "Hüquqi yoxlama",
  publish: "Yayımlamaq",
  read: "Baxmaq",
  create: "Əlavə etmək",
  update: "Redaktə etmək",
  delete: "Silmək",
  reveal: "Kodu açmaq",
  created: "Əlavə edildi",
  updated: "Redaktə edildi",
  deleted: "Silindi",
  login: "Giriş",
  fulfilled: "Çatdırıldı",
};
export const badge = (value) =>
  `<span class="a-badge a-badge--${["paid", "completed", "published", "available", "true"].includes(String(value)) ? "good" : ["cancelled", "refunded", "failed", "revoked", "false", "hidden"].includes(String(value)) ? "muted" : "pending"}">${esc(labels[String(value)] || value || "—")}</span>`;

Object.assign(labels, {
  note_updated: "Sifariş qeydi dəyişdirildi",
  branding_synced: "Brend məlumatları uyğunlaşdırıldı",
  expired: "Müddəti bitdi",
  scheduled_published: "Plan üzrə dərc edildi",
  payment_confirmed: "Ödəniş təsdiqləndi",
  setup: "İlkin quraşdırma",
  updated: "Redaktə edildi",
  duplicated: "Surət yaradıldı",
  reordered: "Sıralama dəyişdirildi",
  hide: "Gizlədildi",
  publish: "Aktiv edildi",
  codes_imported: "Kodlar idxal edildi",
  code_revealed: "Kod açıldı",
  code_revoked: "Kod ləğv edildi",
  status_changed: "Status dəyişdirildi",
  account_status: "Hesab statusu dəyişdirildi",
  bonus_adjusted: "Bonus düzəlişi",
  refund_recorded: "Geriödəmə qeyd edildi",
  customer_notified: "Müştəriyə bildiriş göndərildi",
  deactivated: "Deaktiv edildi",
  permissions_changed: "İcazələr dəyişdirildi",
  integrations_updated: "İnteqrasiyalar dəyişdirildi",
  profile_updated: "Profil dəyişdirildi",
  password_changed: "Şifrə dəyişdirildi",
  mfa_enabled: "2FA aktiv edildi",
  mfa_disabled: "2FA söndürüldü",
  uploaded: "Şəkil yükləndi",
  audio_uploaded: "Mahnı yükləndi",
  mood: "Musiqi və bildiriş səsləri",
  login_mfa: "2FA ilə giriş",
  authentication: "Təhlükəsizlik",
  roles: "Səlahiyyətlər",
  uploads: "Şəkillər",
});
