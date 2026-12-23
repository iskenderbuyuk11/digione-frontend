(() => {
  "use strict";
  const section = document.querySelector("[data-leaderboard]");
  if (!section) return;
  const list = section.querySelector("[data-leaderboard-list]");
  const status = section.querySelector("[data-leaderboard-status]");
  const money = (cents) => {
    const whole = Math.floor(cents / 100).toLocaleString("en-US").replaceAll(",", ".");
    return whole + "," + String(cents % 100).padStart(2, "0") + " ₼";
  };
  let period = "month", generation = 0;
  async function refresh() {
    const version = ++generation;
    try {
      const result = await window.DigioneApi.request("leaderboard?period=" + period);
      if (version !== generation) return;
      const rows = result.rows || [];
      const signature = JSON.stringify(rows);
      if (list.dataset.signature !== signature) {
        list.replaceChildren(...rows.map(row => {
          const item = document.createElement("li");
          item.className = "dg-leaderboard-row rank-" + Number(row.rank);
          const medal = document.createElement("span");
          medal.className = "dg-leaderboard-medal";
          if (row.rank === 1) {
            medal.innerHTML = '<svg viewBox="0 0 32 24" aria-hidden="true"><path fill="currentColor" d="M2 5l8 5L16 1l6 9 8-5-4 13H6zm5 15h18v3H7z"/></svg>';
          }
          const rank = document.createElement("b");
          rank.textContent = String(row.rank);
          medal.append(rank);
          const avatar = document.createElement("span");
          avatar.className = "dg-leaderboard-avatar";
          avatar.textContent = (row.name || "D").slice(0,1).toLocaleUpperCase("az-AZ");
          if (row.avatar) {
            const img = document.createElement("img");
            img.src = row.avatar; img.alt = ""; img.width = 72; img.height = 72;
            img.referrerPolicy = "no-referrer";
            img.addEventListener("error", () => img.remove(), { once:true });
            avatar.append(img);
          }
          const name = document.createElement("strong");
          name.textContent = row.name;
          const portrait = document.createElement("div");
          portrait.className = "dg-leaderboard-portrait";
          portrait.append(avatar, medal);
          item.append(portrait, name);
          if (Number.isSafeInteger(row.totalCents) && row.totalCents > 0) {
            const total = document.createElement("span");
            total.className = "dg-leaderboard-total";
            total.textContent = money(row.totalCents);
            item.append(total);
          }
          return item;
        }));
        list.dataset.signature = signature;
      }
      status.textContent = rows.length ? "" : "Bu müddət üçün hələ lider yoxdur.";
      status.hidden = !!rows.length;
    } catch {
      if (version !== generation) return;
      status.hidden = false;
      status.textContent = "Sıralamanı yeniləmək mümkün olmadı.";
    }
  }
  section.addEventListener("click", e => {
    const control = e.target.closest("[data-period]");
    if (!control || control.dataset.period === period) return;
    period = control.dataset.period;
    section.querySelectorAll("[data-period]").forEach(b => b.setAttribute("aria-pressed", String(b === control)));
    list.replaceChildren(); delete list.dataset.signature;
    status.hidden = false; status.textContent = "Yüklənir…";
    refresh();
  });
  function start() {
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 45000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once:true});
  else start();
})();
