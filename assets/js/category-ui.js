(() => {
  "use strict";
  const placeholder = "/assets/images/category-placeholder.svg";
  const icon = (name) =>
    `<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg?v=ux-20261209#${name}"></use></svg>`;
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  function imageUrl(category, parent) {
    const value =
      category.image || category.logo || parent?.image || parent?.logo;
    if (!value) return placeholder;
    try {
      const url = new URL(value, location.origin);
      return ["https:", "http:"].includes(url.protocol)
        ? url.href
        : placeholder;
    } catch {
      return placeholder;
    }
  }
  function imageMarkup(category, { parent, size = 40 } = {}) {
    return `<img class="dg-category-thumb" src="${esc(imageUrl(category, parent))}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" data-category-artwork>`;
  }
  function createCard(category, { count = 0, parent } = {}) {
    const link = document.createElement("a");
    link.className = "dg-category-tile";
    link.href = category.url;
    link.draggable = false;
    link.dataset.categoryId = category.id;
    link.dataset.categoryNavigate = "";
    if (/^#[0-9a-f]{6}$/i.test(category.accent || ""))
      link.style.setProperty("--category-accent", category.accent);
    link.innerHTML =
      imageMarkup(category, { parent, size: 400 }) +
      `<strong>${esc(category.name)}</strong><small>${Number(count) || 0} məhsul</small><span class="dg-category-tile__arrow" aria-hidden="true">${icon("arrow-right")}</span>`;
    const image = link.querySelector("img");
    image.className = "dg-category-tile__image";
    image.height = 500;
    image.draggable = false;
    image.style.objectPosition = category.imagePosition || "center";
    return link;
  }
  document.addEventListener(
    "error",
    (event) => {
      const image = event.target;
      if (
        image instanceof HTMLImageElement &&
        image.hasAttribute("data-category-artwork") &&
        !image.dataset.fallback
      ) {
        image.dataset.fallback = "true";
        image.src = placeholder;
      }
    },
    true,
  );
  function mountMenu(host, categories, mobile = false) {
    const roots = categories.filter(c => !c.parentId);
    if (!roots.length) return;
    host.classList.add("dg-mega");
    host.innerHTML = '<div class="dg-mega-roots"></div><div class="dg-mega-detail"></div>';
    const [list, panel] = host.children;
    const art = (item,parent) => {
      if (item.price!=null && /^[a-z0-9-]+$/.test(item.image || ""))
        return imageMarkup({image:"/assets/images/products/"+item.image+"-400.webp"});
      return item.image || item.logo || parent?.image || parent?.logo ? imageMarkup(item,{parent}) :
        icon(/^[a-z0-9-]+$/.test(item.adminIcon||"")?item.adminIcon:"gamepad-2");
    };
    const price = p => Number(p.price).toFixed(2).replace(".",",") + " ₼";
    const buttons = roots.map(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = art(c) + "<span>" + esc(c.name) + "</span>" + icon("chevron-right");
      b.onclick = () => select(c,b);
      list.append(b);
      return b;
    });
    function select(c, button) {
      buttons.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
      const children = categories.filter(x=>x.parentId===c.id);
      const products = (window.DigioneShop?.products || window.DigioneProducts || [])
        .filter(p=>p.active!==false && ((p.categoryPath||[p.categoryId]).includes(c.id)||children.some(k=>k.id===p.categoryId)));
      panel.innerHTML = (mobile ? '<button type="button" class="dg-mega-back">'+icon("arrow-left")+'Geri</button>' : "") +
        `<a class="dg-mega-title" href="${esc(c.url)}"><strong>${esc(c.name)}</strong><span>Hamısına bax ${icon("arrow-right")}</span></a>
        ${children.length ? '<div class="dg-mega-sub">'+children.map(x=>`<a href="${esc(x.url)}">${art(x,c)}${esc(x.name)}</a>`).join("")+'</div>' : ""}
        <div class="dg-mega-items">${products.map(p=>`<a href="${esc(p.url || "/product/"+encodeURIComponent(p.slug||p.id))}">${art(p,c)}<span>${esc(p.name)}<b>${price(p)}</b></span></a>`).join("")}</div>
        ${!products.length&&!children.length ? "<p>Bu kateqoriyada hələ məhsul yoxdur.</p>" : ""}`;
      panel.scrollTop=0;
      if (mobile) {
        list.hidden=true;
        panel.hidden=false;
        const back=panel.querySelector("button");
        back.onclick=()=>{
          panel.hidden=true;
          list.hidden=false;
          button.focus({preventScroll:true});
          list.scrollIntoView({block:"nearest"});
        };
        back.focus();
      }
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        panel.animate([{opacity:0,transform:"translateX(16px)"},{opacity:1,transform:"none"}],{duration:200,easing:"ease-out"});
    }
    if (mobile) panel.hidden=true;
    else select(roots[0],buttons[0]);
  }
  window.DigioneCategoryUI = Object.freeze({
    mountMenu,
    placeholder,
    icon,
    imageUrl,
    imageMarkup,
    createCard,
  });
})();
