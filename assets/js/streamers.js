(() => {
  "use strict";
  const section = document.querySelector(".dg-streams");
  if (!section) return;
  const track = section.querySelector(".ds-track");
  const products = document.getElementById("all-products");
  // The home editor orders sections with flexbox. Equal order keeps these siblings together.
  section.style.order = products.style.order;
  const demos = [
    {
      name: "DigiPlayer", game: "PUBG Mobile", viewers: 1240, live: true,
      platform: "YouTube", url: "https://www.youtube.com/results?search_query=PUBG+Mobile&sp=EgJAAQ%3D%3D",
      thumbnail: "/assets/images/streams/pubg-mobile.webp",
      avatar: "/assets/images/streams/pubg-mobile-avatar.webp",
    },
    {
      name: "DigiShadow", game: "Valorant", viewers: 856, live: true,
      platform: "TikTok", url: "https://www.tiktok.com/search/live?q=Valorant",
      thumbnail: "/assets/images/streams/valorant.webp",
      avatar: "/assets/images/streams/valorant-avatar.webp",
    },
    {
      name: "DigiLegend", game: "Counter-Strike 2", viewers: 2150, live: true,
      platform: "Twitch", url: "https://www.twitch.tv/directory/category/counter-strike",
      thumbnail: "/assets/images/streams/cs2.webp",
      avatar: "/assets/images/streams/cs2-avatar.webp",
    },
  ];
  const platforms = {
    YouTube: {
      domains: ["youtube.com", "youtu.be"],
      logo: '<rect x="1" y="4" width="22" height="16" rx="5" fill="#ff0033"/><path d="M10 8v8l7-4z" fill="white"/>',
    },
    Twitch: {
      domains: ["twitch.tv"],
      logo: '<path fill="#9146ff" d="M4 1h19v14l-6 6h-4l-3 3H7v-3H1V6z"/><path fill="white" d="M6 3h15v11l-4 4h-5l-3 3v-3H6z"/><path stroke="#9146ff" stroke-width="2" d="M12 7v6m5-6v6"/>',
    },
    TikTok: {
      domains: ["tiktok.com"],
      logo: ["#25f4ee", "#fe2c55", "#fff"].map((color, i) =>
        `<path fill="${color}" transform="translate(${[-1,1,0][i]} ${[-.6,.6,0][i]})" d="M13 2h3a5 5 0 0 0 5 5v3.6a9 9 0 0 1-5-1.5v7a6.5 6.5 0 1 1-7-6.5v3.6a3 3 0 1 0 3.4 3V2z"/>`).join(""),
    },
  };
  const icon = name => `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#${name}"></use></svg>`;

  function card(stream) {
    const platform = platforms[stream.platform];
    if (!platform?.domains || !URL.canParse(stream.url)) return null;
    const url = new URL(stream.url);
    if (url.protocol !== "https:" || !platform.domains.some(d => url.hostname === d || url.hostname.endsWith("." + d))) return null;
    const link = document.createElement("a");
    link.className = "ds-card";
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.innerHTML = `
      <div class="ds-preview">
        <img class="ds-cover" alt="" loading="lazy" decoding="async" width="720" height="405">
        <span class="ds-live">CANLI</span>
        <svg class="ds-platform" role="img" viewBox="0 0 24 24">${platform.logo}</svg>
        <span class="ds-count">${icon("eye")}<span></span></span>
      </div>
      <div class="ds-info">
        <img class="ds-avatar" alt="" loading="lazy" decoding="async" width="52" height="52">
        <div class="ds-channel"><strong></strong><span></span></div>
        <span class="ds-watch">${icon("play")}Yayımı izlə</span>
      </div>`;
    link.querySelector(".ds-cover").src = stream.thumbnail;
    link.querySelector(".ds-avatar").src = stream.avatar;
    link.querySelector(".ds-platform").setAttribute("aria-label", stream.platform);
    link.querySelector(".ds-channel strong").textContent = stream.name;
    link.querySelector(".ds-channel span").textContent = stream.game;
    const count = link.querySelector(".ds-count");
    count.hidden = !Number.isSafeInteger(stream.viewers) || stream.viewers < 0;
    if (!count.hidden) count.lastElementChild.textContent = stream.viewers.toLocaleString("fr-FR") + " izləyici";
    return link;
  }

  function update(streams, demo = false) {
    const cards = streams.filter(stream => stream?.live === true).map(card).filter(Boolean);
    section.querySelector(".ds-demo").hidden = !demo;
    track.replaceChildren(...cards);
    section.hidden = !cards.length || products.hidden;
  }
  const streams = window.DigioneSite?.streams;
  if (Array.isArray(streams)) update(streams);
  else update(demos, true);
  window.DigioneStreams = Object.freeze({ update });
})();
