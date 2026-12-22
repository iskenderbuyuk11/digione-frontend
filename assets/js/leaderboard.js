(() => {
  "use strict";
  const section = document.querySelector("[data-leaderboard]");
  if (!section) return;
  const list = section.querySelector("[data-leaderboard-list]");
  const status = section.querySelector("[data-leaderboard-status]");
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
          medal.innerHTML = '<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=leaderboard#medal"></use></svg>';
          const rank = document.createElement("b");
          rank.textContent = String(row.rank);
          medal.append(rank);
          const avatar = document.createElement("span");
          avatar.className = "dg-leaderboard-avatar";
          avatar.textContent = (row.name || "D").slice(0,1).toLocaleUpperCase("az-AZ");
          if (row.avatar) {
            const img = document.createElement("img");
            img.src = row.avatar; img.alt = ""; img.width = 40; img.height = 40;
            img.referrerPolicy = "no-referrer";
            img.addEventListener("error", () => img.remove(), { once:true });
            avatar.append(img);
          }
          const name = document.createElement("strong");
          name.textContent = row.name;
          item.append(medal, avatar, name);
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
