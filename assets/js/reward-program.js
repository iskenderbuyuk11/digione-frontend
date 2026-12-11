(() => {
  "use strict";
  const api = window.DigioneApi;
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
  const icon = (name) => `<svg aria-hidden="true" class="dg-icon"><use href="/assets/icons/lucide.svg#${esc(name)}"></use></svg>`;
  const number = (value) => Number(value || 0).toLocaleString("az-AZ");
  const labels = {
    referrals: "Dostlarını dəvət et və mükafat qazan",
    daily: "Gündəlik tapşırıqlar",
    achievements: "Nailiyyətləri tamamla",
  };

  function showTerms(host, terms, onAccepted, focus = true) {
    host.innerHTML = `<section class="rp-terms" aria-labelledby="rp-terms-heading">
      <span class="rp-icon">${icon("shield-check")}</span>
      <h1 id="rp-terms-heading" tabindex="-1">${esc(terms.title)}</h1>
      <p>Davam etmək üçün bonus xallarının istifadəsi qaydalarını oxu və təsdiqlə.</p>
      <ol>${terms.rules.map((rule) => `<li>${esc(rule)}</li>`).join("")}</ol>
      <form>
        <label class="rp-consent"><input name="confirmation" type="checkbox" required> Bonus şərtlərini oxudum və qəbul edirəm.</label>
        <p data-rp-error role="alert" hidden></p>
        <div class="rp-actions">
          <button class="rp-button rp-button--gold" type="submit">Qəbul et və davam et ${icon("arrow-right")}</button>
          <a class="rp-button" href="/">Mağazaya qayıt</a>
        </div>
      </form>
    </section>`;
    if (focus) host.querySelector("h1").focus({ preventScroll: true });
    const form = host.querySelector("form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submit = form.querySelector("button");
      const error = form.querySelector("[data-rp-error]");
      submit.disabled = true;
      error.hidden = true;
      try {
        await api.request("rewards/terms", {
          method: "POST",
          body: { version: terms.version, accepted: form.elements.confirmation.checked },
        });
        await onAccepted();
      } catch (err) {
        error.textContent = err.message;
        error.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });
  }

  function progressLabel(rule, value) {
    return rule.signal === "spending" ? number(value / 100) + " ₼" : number(value);
  }

  function taskCard(rule, budget) {
    const atTarget = rule.progress >= rule.target;
    const status = rule.revoked ? "Geri alınıb" : rule.claimed ? "Mükafat alınıb"
      : atTarget ? "Tamamlanıb" : rule.progress > 0 ? "Davam edir" : "Başlanmayıb";
    const eligible = atTarget && !rule.claimed && !rule.revoked && rule.points <= budget;
    return `<article class="rp-task ${atTarget || rule.claimed ? "is-complete" : ""}" data-rp-task="${esc(rule.id)}" tabindex="-1">
      <div class="rp-task-top"><span class="rp-icon">${icon(rule.icon)}</span><b>+${number(rule.points)} xal</b></div>
      <h3>${esc(rule.title)}</h3><p>${esc(rule.description)}</p>
      <div class="rp-progress-label"><span>${status}</span><span>${progressLabel(rule, Math.min(rule.progress, rule.target))} / ${progressLabel(rule, rule.target)}</span></div>
      <progress max="${rule.target}" value="${Math.min(rule.progress, rule.target)}" aria-label="${esc(rule.title)}"></progress>
      ${eligible ? `<button class="rp-button rp-button--gold" type="button" data-rp-claim="${esc(rule.id)}">Mükafatı götür</button>`
        : atTarget && !rule.claimed && !rule.revoked ? "<small>Gündəlik bonus limiti dolub.</small>" : ""}
    </article>`;
  }

  function referrals(data, settings) {
    const { code, page, totals, rules, friends } = data;
    const url = new URL("/register", location.origin);
    url.searchParams.set("ref", code);
    return `<div class="rp-ref-share">
      <div><label for="rp-invite">Şəxsi dəvət linkin</label><input id="rp-invite" readonly value="${esc(url.href)}"><small>Dəvət kodu <code>${esc(code)}</code></small></div>
      <div class="rp-actions"><button class="rp-button rp-button--gold" data-rp-copy type="button">${icon("copy")} Linki kopyala</button><button class="rp-button" data-rp-share type="button">${icon("share-2")} Paylaş</button></div>
    </div>
    <ul class="rp-ref-rules">${rules.map((r) => `<li>${icon(r.icon)}<div><strong>${esc(r.title)}</strong><small>${esc(r.description)}${r.signal === "spending" ? " " + progressLabel(r, r.target) : ""}</small></div><b>+${number(r.points)} xal</b></li>`).join("")}</ul>
    <p class="rp-ref-limit">Hər dostdan maksimum ${number(settings.referralLimit)} xal qazana bilərsən.</p>
    <dl class="rp-ref-metrics">${[
      ["Dəvət", totals.invited], ["Uğurlu qeydiyyat", totals.registered],
      ["Alış edən dost", totals.buyers], ["Qazanılan xal", totals.points], ["Gözlənilən xal", totals.pending],
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${number(value)}</dd></div>`).join("")}</dl>
    <h3>Dəvət tarixçəsi</h3>
    ${friends.length ? `<ul class="rp-friends">${friends.map((f) => `<li>
      <div><strong>${esc(f.name)}</strong><small>${f.blocked ? "Dəvət dayandırılıb" : f.verified ? "Qeydiyyat təsdiqlənib" : "Hesab təsdiqi gözlənilir"}</small></div>
      <ul>${f.tasks.map((t, index) => `<li><span>${esc(rules[index].title)}</span><b>${t.points ? "+" + number(t.points) + " xal" : t.ready ? "Təsdiq gözlənilir" : "Gözləmədə"}</b></li>`).join("")}</ul>
    </li>`).join("")}</ul>` : "<p>Dəvət linkindən istifadə edən dostların burada görünəcək.</p>"}
    ${totals.invited > 12 ? `<nav class="rp-actions" aria-label="Dəvət tarixçəsinin səhifələri"><button class="rp-button" type="button" data-rp-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Əvvəlki</button><button class="rp-button" type="button" data-rp-page="${page + 1}" ${page * 12 >= totals.invited ? "disabled" : ""}>Növbəti</button></nav>` : ""}`;
  }

  function mount(host, wheel, drawWheelHistory) {
    let data, page = 1, sequence = 0, timer;
    const announced = new Set();
    const shell = `<a class="rw-back" href="/">${icon("arrow-left")} Mağazaya qayıt</a>
      <header class="rw-hero rp-hero"><div><span class="rw-eyebrow">DIGIONE</span><h1>Mükafatlar</h1><p>Dostlarını dəvət et, gündəlik tapşırıqları tamamla və hesabına bonus xalları əlavə et.</p></div><div class="rw-hero-art" aria-hidden="true">${icon("trophy")}<i></i><i></i></div></header>`;
    const wheelSection = `<section class="rp-section"><div class="rp-section-heading"><span class="rp-icon">${icon("disc-3")}</span><div><h2>Şans çarxı</h2><p>${esc(wheel.description)}</p></div><a class="rp-button" href="/rewards/wheel">Çarxa bax ${icon("arrow-right")}</a></div><details><summary>İştirak tarixçəsi</summary><div data-rp-wheel-history></div></details></section>`;
    function paint(program, message, priorBalance) {
      const newlyCompleted = program.achievements.filter((item) =>
        item.progress >= item.target && !item.claimed && !item.revoked && !announced.has(item.id),
      );
      for (const item of newlyCompleted) announced.add(item.id);
      const status = message || (newlyCompleted.length
        ? `${number(newlyCompleted.length)} nailiyyətin mükafatı hazırdır.`
        : "");
      const budget = program.settings.dailyLimit - program.dailyEarned;
      const panels = {
        referrals: () => referrals(program.referrals, program.settings),
        daily: () => `<p><strong>${number(program.dailyEarned)} / ${number(program.settings.dailyLimit)} xal</strong> bu gün qazanılıb. Bakı vaxtı ilə növbəti yenilənməyə <b data-rp-countdown></b> qalıb.</p><div class="rp-grid">${program.daily.map((r) => taskCard(r, budget)).join("")}</div>`,
        achievements: () => `<div class="rp-grid">${program.achievements.map((r) => taskCard(r, Infinity)).join("")}</div>`,
      };
      host.innerHTML = shell + `<div class="rp-stats">${[
        ["Bonus balansı", program.totals.balance, "gift"],
        ["Ümumi qazanılan xal", program.totals.earned, "coins"],
        ["Tamamlanmış tapşırıqlar", program.totals.tasks, "list-checks"],
        ["Qazanılan nailiyyətlər", program.totals.achievements, "trophy"],
      ].map(([label, value, glyph], index) => `<article><span class="rp-icon">${icon(glyph)}</span><div><span>${label}</span><strong ${index === 0 ? "data-rp-balance" : ""}>${number(value)}</strong></div></article>`).join("")}</div>
        <nav class="rp-shortcuts"><a href="/bonuses">Bonus tarixçəm ${icon("arrow-right")}</a><button type="button" data-rp-terms>Bonus şərtləri</button></nav>
        <p data-rp-message role="status" class="rp-message ${status ? "is-won" : ""}">${esc(status)}</p>
        ${program.settings.sectionOrder.map((group) => program.settings[group] ? `<section id="rp-${group}" class="rp-section"><h2>${labels[group]}</h2>${panels[group]()}</section>` : "").join("")}${wheelSection}`;
      for (const item of newlyCompleted)
        host.querySelector(`[data-rp-task="${CSS.escape(item.id)}"]`)?.classList.add("is-new");
      const details = host.querySelector("details");
      details.addEventListener("toggle", () => {
        if (details.open && !details.dataset.loaded) {
          details.dataset.loaded = "true";
          drawWheelHistory(details.querySelector("[data-rp-wheel-history]"));
        }
      });
      clearInterval(timer);
      const countdown = host.querySelector("[data-rp-countdown]");
      if (countdown) {
        const deadline = performance.now() + (Date.parse(program.reset) - Date.parse(program.now));
        const tick = () => {
          const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
          countdown.textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((v) => String(v).padStart(2, "0")).join(":");
          if (!seconds) { clearInterval(timer); load(); }
        };
        timer = setInterval(tick, 1000);
        tick();
      }
      if (priorBalance !== undefined && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const balance = host.querySelector("[data-rp-balance]");
        const start = performance.now();
        const step = (now) => {
          if (!balance.isConnected) return;
          const factor = Math.min(1, (now - start) / 540);
          balance.textContent = number(Math.round(priorBalance + (program.totals.balance - priorBalance) * factor));
          if (factor < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }
    async function load(message, priorBalance) {
      const request = ++sequence;
      try {
        const result = await api.request("rewards/program?page=" + page);
        if (request !== sequence) return;
        data = result;
        if (!result.program) showTerms(host, result.terms, load);
        else paint(result.program, message, priorBalance);
      } catch (error) {
        if (request !== sequence) return;
        host.innerHTML = shell + (error.status === 401
          ? `<section class="rp-section"><h2>Mükafat hesabını aç</h2>${message ? `<p role="status">${esc(message)}</p>` : ""}<p>Dəvət linkini əldə etmək, tapşırıqları izləmək və bonus qazanmaq üçün hesabına daxil ol.</p><a class="rp-button rp-button--gold" href="/login?next=%2Frewards">Hesaba daxil ol</a></section>`
          : `<section class="rp-section"><h2>Mükafatlar yüklənmədi</h2><p role="alert">${esc(error.message)}</p><button class="rp-button" type="button" data-rp-retry>Yenidən yoxla</button></section>`) + wheelSection;
      }
    }
    host.addEventListener("click", async (event) => {
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      const status = host.querySelector("[data-rp-message]");
      if (button.matches("[data-rp-retry]")) return load();
      if (button.matches("[data-rp-terms]")) {
        const dialog = document.createElement("dialog");
        dialog.className = "rp-terms rp-read-terms";
        dialog.innerHTML = `<h2>${esc(data.terms.title)}</h2><ol>${data.terms.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ol><form method="dialog"><button class="rp-button rp-button--gold">Bağla</button></form>`;
        dialog.addEventListener("close", () => dialog.remove(), { once: true });
        host.append(dialog);
        dialog.showModal();
        return;
      }
      if (button.dataset.rpPage) {
        page = Number(button.dataset.rpPage);
        await load();
        host.querySelector("#rp-referrals")?.scrollIntoView({ block: "start" });
      }
      if (button.dataset.rpClaim) {
        button.disabled = true;
        try {
          const { points } = await api.request("rewards/claim", { method: "POST", body: { id: button.dataset.rpClaim, day: data.program.day } });
          const top = button.closest("article").getBoundingClientRect().top;
          const id = button.dataset.rpClaim;
          await load(points ? `Mükafat əlavə edildi · +${number(points)} xal` : "Mükafat artıq qeydə alınıb.", data.program.totals.balance);
          const updated = host.querySelector(`[data-rp-claim="${CSS.escape(id)}"]`)?.closest("article")
            || host.querySelector(`[data-rp-task="${CSS.escape(id)}"]`);
          if (updated) window.scrollBy(0, updated.getBoundingClientRect().top - top);
          updated?.focus({ preventScroll: true });
        } catch (error) {
          status.textContent = error.message;
          status.classList.remove("is-won");
          button.disabled = false;
        }
      }
      if (button.matches("[data-rp-share], [data-rp-copy]")) {
        const input = host.querySelector("#rp-invite");
        try {
          if (button.matches("[data-rp-share]") && navigator.share) {
            await navigator.share({ title: "DIGIONE dəvəti", url: input.value });
          } else {
            await navigator.clipboard.writeText(input.value);
            status.textContent = "Dəvət linki kopyalandı.";
            button.textContent = "Kopyalandı";
          }
        } catch (error) {
          if (error.name === "AbortError") return;
          input.focus();
          input.select();
          status.textContent = "Dəvət linki seçildi. Kopyalaya bilərsən.";
        }
      }
    });
    const token = new URLSearchParams(location.hash.slice(1)).get("verify-referral");
    if (token) {
      history.replaceState(null, "", location.pathname + location.search);
      api.request("rewards/referrals/verify", { method: "POST", body: { token } })
        .then(() => load("Dəvət hesabı təsdiqləndi."), (error) => load(error.message));
    } else load();
  }
  window.DigioneRewardProgram = Object.freeze({ showTerms, mount });
})();
