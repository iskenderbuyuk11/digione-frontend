import { api, esc, icon } from "./api.js?v=30c70c0169cd";
import { toast, empty } from "./ui.js?v=bfeb11417de5";

const eventLabels = {
  page_view: "Admin səhifəsinə baxış", login_failed: "Yanlış şifrə",
  login_success: "Uğurlu giriş", login_blocked: "Bloklanan giriş",
  mfa_failed: "Uğursuz 2FA", mfa_success: "Uğurlu 2FA",
  suspicious_activity: "Şübhəli aktivlik", telegram_test: "Telegram testi",
};
const statusLabels = { viewed: "Baxış", failed: "Uğursuz", blocked: "Bloklandı", success: "Uğurlu", warning: "Xəbərdarlıq", sent: "Göndərildi" };
const localDate = (value) => value ? new Intl.DateTimeFormat("az-AZ", { timeZone:"Asia/Baku", dateStyle:"medium", timeStyle:"medium" }).format(new Date(value)) : "—";

export async function securityHistoryPage(main, heading, current, userId) {
  const key="dg:security:"+userId;
  let saved={};
  try{saved=JSON.parse(sessionStorage.getItem(key))||{};}catch{}
  let page=Number(saved.page)||1, query=saved.query||"",status=saved.status||"",revision=0,timer;
  const load = async () => {
    clearTimeout(timer);
    if(!current())return;
    const request=++revision;
    const params = new URLSearchParams({ page, limit: 30, q: query, status });
    const data = await api("admin/security-history?" + params);
    if (!current() || request!==revision) return;
    try{sessionStorage.setItem(key,JSON.stringify({page,query,status}));}catch{}
    const cursor=document.activeElement?.matches("[data-security-q]") ? document.activeElement.selectionStart : null;
    main.innerHTML = heading(`<button class="a-button a-button--primary" type="button" data-security-test>${icon("send")}Telegram test bildirişi</button>`, "Admin girişlərini izləyin. Tarix və saat Bakı vaxtı ilə göstərilir.") +
      `<div class="a-security-stats"><article><span>Son 24 saatda giriş cəhdləri</span><b>${Number(data.summary.failed)+Number(data.summary.successful)+Number(data.summary.blocked)}</b></article><article><span>Uğursuz cəhdlər</span><b class="is-danger">${Number(data.summary.failed)+Number(data.summary.blocked)}</b></article><article><span>Uğurlu girişlər</span><b class="is-good">${Number(data.summary.successful)}</b></article><article><span>Fərqli IP</span><b>${Number(data.summary.ips)}</b></article></div>
      <div class="a-security-config ${data.telegramConfigured ? "is-ready" : "is-missing"}"><span class="a-security-pulse"></span><div><b>${data.telegramConfigured ? "Telegram bildirişləri konfiqurasiya olunub" : "Telegram hələ konfiqurasiya edilməyib"}</b><small>${data.telegramConfigured ? "Test bildirişi göndərib bağlantını yoxlaya bilərsiniz." : "Backend .env faylında TELEGRAM_BOT_TOKEN və TELEGRAM_CHAT_ID əlavə edin."}</small></div><span class="a-security-config-badge">${data.telegramConfigured ? "AKTİV" : "QURAŞDIRILMAYIB"}</span></div>
      <div class="a-toolbar a-security-toolbar"><input type="search" value="${esc(query)}" placeholder="IP, şəhər, brauzer üzrə axtar" aria-label="Təhlükəsizlik qeydlərində axtar" data-security-q><select aria-label="Nəticə filtri" data-security-status><option value="">Bütün nəticələr</option>${Object.entries(statusLabels).map(([k,v])=>`<option value="${k}" ${status===k?"selected":""}>${v}</option>`).join("")}</select><span class="a-count">${data.total} hadisə · 90 gün saxlanılır</span></div>
      <section class="a-panel a-security-panel">${data.items.length ? `<div class="a-table-wrap"><table class="a-table a-security-table"><thead><tr><th>Hadisə</th><th>IP və məkan</th><th>Cihaz</th><th>Brauzer</th><th>Uğursuz say</th><th>Nəticə</th><th>Tarix (Bakı)</th></tr></thead><tbody>${data.items.map(row=>`<tr><td><b>${esc(eventLabels[row.event_type]||row.event_type)}</b>${row.admin_name?`<small>${esc(row.admin_name)}</small>`:""}</td><td><code>${esc(row.ip)}</code><small>${esc([row.city,row.country].filter(Boolean).join(", ")||"Məkan tapılmadı")}</small></td><td>${esc(row.device)}<small>${esc(row.operating_system)}</small></td><td>${esc(row.browser)}<small class="a-security-ua" title="${esc(row.user_agent)}">${esc(row.user_agent||"User-Agent yoxdur")}</small></td><td>${Number(row.failures)>0?`<b class="${Number(row.failures)>=5?"is-danger":""}">${Number(row.failures)}</b>`:"—"}</td><td><span class="a-security-status is-${esc(row.status)}">${esc(statusLabels[row.status]||row.status)}</span></td><td>${localDate(row.created_at)}</td></tr>`).join("")}</tbody></table></div>`:empty("Təhlükəsizlik qeydi yoxdur","Axtarış və filtr şərtlərini dəyişin.")}<div class="a-pagination"><span>${data.total?`${(page-1)*data.limit+1}–${Math.min(page*data.limit,data.total)} / ${data.total}`:"0 qeyd"}</span><div><button class="a-icon-button" type="button" data-security-prev aria-label="Əvvəlki səhifə" ${page<=1?"disabled":""}>${icon("chevron-left")}</button><span>${page}</span><button class="a-icon-button" type="button" data-security-next aria-label="Növbəti səhifə" ${page*data.limit>=data.total?"disabled":""}>${icon("chevron-right")}</button></div></div></section>`;
    const search = main.querySelector("[data-security-q]");
    if(cursor!==null){search.focus();search.setSelectionRange(cursor,cursor);}
    search.oninput = () => { revision++;query=search.value;page=1;clearTimeout(timer);timer=setTimeout(()=>load().catch(e=>toast(e.message,true)),300); };
    main.querySelector("[data-security-status]").onchange=e=>{status=e.target.value;page=1;load().catch(err=>toast(err.message,true));};
    main.querySelector("[data-security-prev]").onclick=()=>{page--;load().catch(e=>toast(e.message,true));};
    main.querySelector("[data-security-next]").onclick=()=>{page++;load().catch(e=>toast(e.message,true));};
    main.querySelector("[data-security-test]").onclick=async e=>{e.currentTarget.disabled=true;try{await api("admin/security-history/test-telegram",{method:"POST",body:{}});toast("Test Telegram bildirişi göndərildi.");}catch(error){toast(error.message,true);}finally{e.currentTarget.disabled=false;}};
  };
  await load();
}
