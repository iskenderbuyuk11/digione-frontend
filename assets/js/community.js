(() => {
  "use strict";
  const data = window.DigioneCommunityData;
  if (!data) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobileFooter = matchMedia("(max-width: 767px)");
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const icon = (name, extra = "") =>
    `<svg class="dg-icon ${escape(extra)}" aria-hidden="true"><use href="/assets/icons/lucide.svg#${escape(name)}"></use></svg>`;
  const ordered = (records) =>
    (Array.isArray(records) ? records : [])
      .filter(
        (record) =>
          record.active && (!record.status || record.status === "published"),
      )
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const date = (value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
      String(value || "").slice(0, 10),
    );
    const months = [
      "yanvar",
      "fevral",
      "mart",
      "aprel",
      "may",
      "iyun",
      "iyul",
      "avqust",
      "sentyabr",
      "oktyabr",
      "noyabr",
      "dekabr",
    ];
    return match && months[Number(match[2]) - 1]
      ? `${Number(match[3])} ${months[Number(match[2]) - 1]} ${match[1]}`
      : "Tarix göstərilməyib";
  };
  const money = (value) => `${Number(value).toFixed(2).replace(".", ",")} ₼`;
  const safeLink = (value) => {
    try {
      const url = new URL(value, location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  };
  const socialIcon = (social) => {
    const name = String(social.name || "").toLowerCase();
    const paths = {
      instagram:
        '<path fill="currentColor" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/>',
      whatsapp:
        '<path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>',
      telegram:
        '<path fill="currentColor" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>',
      discord:
        '<path fill="currentColor" d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.076.076 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/>',
    };
    const markup = paths[name];
    return markup
      ? `<svg class="dc-social-icon dc-social-icon--${escape(name)}" viewBox="0 0 24 24" aria-hidden="true">${markup}</svg>`
      : icon(social.icon);
  };
  const stars = (rating) =>
    `<span class="dc-stars" role="img" aria-label="5 üzərindən ${escape(Number(rating).toFixed(1).replace(".", ","))} ulduz">${Array.from(
      { length: 5 },
      (_, i) => {
        const fill = Math.min(1, Math.max(0, rating - i));
        return fill >= 1
          ? icon("star")
          : fill <= 0
            ? icon("star", "is-empty")
            : `<span class="dc-stars__partial">${icon("star")}<span style="width:${Math.round(fill * 100)}%">${icon("star")}</span></span>`;
      },
    ).join("")}</span>`;
  const news = ordered(data.news);
  const readMinutes = (article) =>
    Math.max(
      1,
      Math.ceil(
        (article.body || []).join(" ").trim().split(/\s+/).length / 180,
      ),
    );
  const articleUrl = (article) =>
    `xeberler.html?id=${encodeURIComponent(article.id)}`;
  const newsImage = (article, eager = false) =>
    `<img src="${escape(article.image)}" ${article.srcset ? `srcset="${escape(article.srcset)}" sizes="${eager ? "(max-width: 1000px) 92vw, 950px" : "(max-width: 539px) 92vw, (max-width: 767px) 46vw, 31vw"}"` : ""} width="960" height="600" alt="${escape(article.imageAlt)}" loading="${eager ? "eager" : "lazy"}" decoding="async">`;
  function newsCard(article) {
    const href = articleUrl(article);
    return `<article class="dc-news-card"><a class="dc-news-card__image" href="${href}" tabindex="-1" aria-hidden="true">${newsImage(article)}${article.isSample ? '<span class="dc-news-card__sample">Nümunə xəbər</span>' : ""}</a><div class="dc-news-card__body"><div class="dc-news-card__meta"><span class="dc-news-card__category">${escape(article.category)}</span><time datetime="${escape(article.date)}">${date(article.date)}</time></div><h3><a href="${href}">${escape(article.title)}</a></h3><p class="dc-news-card__excerpt">${escape(article.excerpt)}</p><div class="dc-news-card__bottom"><a class="dc-news-card__read" href="${href}" aria-label="${escape(article.title)} — ətraflı oxu">Ətraflı oxu${icon("arrow-right")}</a><span class="dc-news-card__time">${icon("clock")}${readMinutes(article)} dəq. oxu</span></div></div></article>`;
  }

  const community = document.querySelector("[data-community]");
  if (community) {
    const reviews = ordered(data.reviews).filter(
      (review) =>
        Number.isInteger(review.rating) &&
        review.rating >= 1 &&
        review.rating <= 5,
    );
    const average = reviews.length
      ? reviews.reduce((total, review) => total + review.rating, 0) /
        reviews.length
      : 0;
    community.innerHTML = `<section class="dc-reviews" aria-labelledby="dc-reviews-title"><div class="dc-heading"><div><h2 id="dc-reviews-title">Müştərilərimiz nə deyir?</h2><div class="dc-review-summary"><strong data-review-average>${reviews.length ? average.toFixed(1).replace(".", ",") : "—"} <small>/ 5</small></strong>${stars(average)}<span data-review-count>${reviews.length} rəy</span></div></div><div class="dc-heading__actions"><button class="dc-button dc-button--solid" type="button" data-community-action="review">${icon("message-circle")}Rəy yaz</button><div class="dc-arrows"><button class="dc-arrow" type="button" aria-label="Əvvəlki rəylər" aria-controls="dc-review-viewport" data-review-direction="-1">${icon("chevron-left")}</button><button class="dc-arrow" type="button" aria-label="Növbəti rəylər" aria-controls="dc-review-viewport" data-review-direction="1">${icon("chevron-right")}</button></div></div></div><div class="dc-review-viewport" id="dc-review-viewport" tabindex="0" role="group" aria-label="Müştəri rəyləri; ox düymələri ilə sürüşdür"><ul class="dc-review-track">${reviews.map((review) => `<li class="dc-review" data-review-id="${escape(review.id || "")}"><div class="dc-review__person"><span class="dc-review__avatar" aria-hidden="true">${review.avatar && safeLink(review.avatar) ? `<img src="${escape(safeLink(review.avatar))}" alt="" width="44" height="44" loading="lazy" referrerpolicy="no-referrer">` : escape([...review.name][0])}</span><div><h3>${escape(review.name)}</h3><time datetime="${escape(review.date)}">${date(review.date)}</time></div></div>${stars(review.rating)}${review.productName ? `<span class="dc-review-product">Alınmış məhsul: ${review.productUrl && safeLink(review.productUrl) ? `<a href="${escape(safeLink(review.productUrl))}">${escape(review.productName)}</a>` : escape(review.productName)}</span>` : ""}<p>${escape(review.text)}</p>${review.reply ? `<div class="dc-review__reply"><strong>Digione cavabı</strong><p>${escape(review.reply)}</p></div>` : ""}${review.isSample ? '<span class="dc-review__label">Nümunə rəy</span>' : review.purchaseVerification?.verified === true && review.purchaseVerification?.source === "server" ? `<span class="dc-review__verified">${icon("badge-check")}Təsdiqlənmiş alış</span>` : ""}</li>`).join("")}</ul></div></section>
      <section class="dc-news" aria-labelledby="dc-news-title"><div class="dc-heading"><div><span class="dc-eyebrow">DİGİONE JURNAL</span><h2 id="dc-news-title">Xəbərlər</h2><p>Rəqəmsal dünyadan ən son yeniliklər</p></div><a class="dc-button" href="xeberler.html">Bütün xəbərlər${icon("arrow-right")}</a></div><div class="dc-news-grid">${news.slice(0, 3).map(newsCard).join("")}</div></section>
      <section class="dc-why" aria-labelledby="dc-why-title"><div class="dc-heading dc-heading--center"><div><span class="dc-eyebrow">DAHA YAXŞI BİR TƏCRÜBƏ ÜÇÜN</span><h2 id="dc-why-title">Niyə Digione.az?</h2><p>Rəqəmsal alış-verişdə fərqi hiss et</p></div></div><div class="dc-benefits">${ordered(
        data.benefits,
      )
        .map(
          (benefit, index) =>
            `<article class="dc-benefit" data-tone="${escape(benefit.tone || "blue")}"><div class="dc-benefit__top"><span class="dc-benefit__icon">${icon(benefit.icon)}</span><span class="dc-benefit__number" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span></div>${benefit.eyebrow ? `<span class="dc-benefit__eyebrow">${escape(benefit.eyebrow)}</span>` : ""}<h3>${escape(benefit.title)}</h3><p>${escape(benefit.text)}</p>${benefit.href && safeLink(benefit.href) ? `<a class="dc-benefit__link" href="${escape(safeLink(benefit.href))}">${escape(benefit.linkLabel || "Daha çox")}${icon("arrow-right")}</a>` : ""}</article>`,
        )
        .join(
          "",
        )}</div></section>
      <section class="dc-faq" id="faq" aria-labelledby="dc-faq-title"><div class="dc-faq__intro"><span class="dc-faq__icon">${icon("headset")}</span><span class="dc-eyebrow">BİRLİKDƏ AYDINLAŞDIRAQ</span><h2 id="dc-faq-title">Sualınız var?</h2><p>Ən çox verilən sualları bir yerə topladıq. Axtardığın cavab burada yoxdursa, əlaqə bölməsinə nəzər sal.</p><a class="dc-button" href="melumat.html?topic=contact">Bizimlə əlaqə${icon("arrow-right")}</a></div><div class="dc-faq-list">${ordered(
        data.faq,
      )
        .map(
          (faq, index) =>
            `<article class="dc-faq-item"><h3><button class="dc-faq-question" type="button" id="dc-faq-q-${index}" aria-expanded="false" aria-controls="dc-faq-a-${index}" data-faq-toggle><span>${escape(faq.question)}</span>${icon("plus")}</button></h3><div class="dc-faq-answer" id="dc-faq-a-${index}" role="region" aria-labelledby="dc-faq-q-${index}" inert><div><p>${escape(faq.answer)}</p></div></div></article>`,
        )
        .join("")}</div></section>`;
    setupReviews(community);
    community.querySelectorAll("[data-faq-toggle]").forEach((button) =>
      button.addEventListener("click", () => {
        const wasOpen = button.getAttribute("aria-expanded") === "true";
        community.querySelectorAll("[data-faq-toggle]").forEach((other) => {
          const open = other === button && !wasOpen;
          other.setAttribute("aria-expanded", String(open));
          other.closest(".dc-faq-item").classList.toggle("is-open", open);
          other
            .querySelector("use")
            .setAttribute(
              "href",
              `assets/icons/lucide.svg#${open ? "minus" : "plus"}`,
            );
          document.getElementById(other.getAttribute("aria-controls")).inert =
            !open;
        });
      }),
    );
    // A URL fragment can target FAQ before its data-driven content exists.
    if (location.hash === "#faq")
      requestAnimationFrame(() =>
        document.getElementById("faq").scrollIntoView(),
      );
  }

  function setupReviews(root) {
    const viewport = root.querySelector(".dc-review-viewport");
    const arrows = [...root.querySelectorAll("[data-review-direction]")];
    const section = viewport.closest(".dc-reviews");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "dc-arrow dc-review-autoplay";
    toggle.setAttribute("aria-controls", viewport.id);
    section.querySelector(".dc-arrows").append(toggle);
    let drag = null;
    let frame;
    let paused = motion.matches,
      visible = false,
      hovered = false,
      resumeAt = 0;
    const renderToggle = () => {
      toggle.textContent = paused ? "▶" : "Ⅱ";
      toggle.setAttribute(
        "aria-label",
        paused
          ? "Rəylərin avtomatik keçidini başlat"
          : "Rəylərin avtomatik keçidini dayandır",
      );
      toggle.setAttribute("aria-pressed", String(paused));
    };
    toggle.addEventListener("click", () => {
      paused = !paused;
      renderToggle();
    });
    motion.addEventListener?.("change", () => {
      if (motion.matches) paused = true;
      renderToggle();
    });
    renderToggle();
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        toggle.hidden = viewport.scrollWidth <= viewport.clientWidth + 2;
        arrows.forEach((button) => {
          button.disabled =
            Number(button.dataset.reviewDirection) < 0
              ? viewport.scrollLeft < 2
              : viewport.scrollLeft >=
                viewport.scrollWidth - viewport.clientWidth - 2;
        });
      });
    };
    const step = (direction) =>
      viewport.scrollBy({
        left:
          direction *
          ((viewport.querySelector(".dc-review")?.getBoundingClientRect()
            .width || viewport.clientWidth) +
            16),
        behavior: motion.matches ? "instant" : "smooth",
      });
    arrows.forEach((button) =>
      button.addEventListener("click", () => {
        resumeAt = Date.now() + 10000;
        step(Number(button.dataset.reviewDirection));
      }),
    );
    viewport.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(viewport);
    viewport.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        resumeAt = Date.now() + 10000;
        step(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    viewport.addEventListener("pointerdown", (event) => {
      resumeAt = Date.now() + 10000;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        left: viewport.scrollLeft,
        moved: false,
      };
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (Math.abs(event.clientX - drag.x) > 5) {
        drag.moved = true;
        viewport.classList.add("is-dragging");
        viewport.setPointerCapture(event.pointerId);
      }
      if (drag.moved) {
        event.preventDefault();
        viewport.scrollLeft = drag.left - (event.clientX - drag.x);
      }
    });
    const release = () => {
      drag = null;
      viewport.classList.remove("is-dragging");
    };
    viewport.addEventListener("pointerup", release);
    viewport.addEventListener("pointercancel", release);
    viewport.addEventListener("lostpointercapture", release);
    window.addEventListener("pointerup", release);
    section.addEventListener("pointerenter", () => {
      hovered = true;
    });
    section.addEventListener("pointerleave", () => {
      hovered = false;
    });
    if (typeof IntersectionObserver === "function")
      new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
        },
        { threshold: 0.25 },
      ).observe(section);
    else visible = true;
    const autoplay = setInterval(() => {
      if (!viewport.isConnected) {
        clearInterval(autoplay);
        return;
      }
      if (
        paused ||
        !visible ||
        hovered ||
        drag ||
        section.contains(document.activeElement) ||
        document.hidden ||
        Date.now() < resumeAt ||
        viewport.scrollWidth <= viewport.clientWidth + 2
      )
        return;
      if (
        viewport.scrollLeft >=
        viewport.scrollWidth - viewport.clientWidth - 2
      )
        viewport.scrollTo({
          left: 0,
          behavior: motion.matches ? "instant" : "smooth",
        });
      else step(1);
    }, 5500);
    update();
  }

  const footer = document.querySelector("[data-site-footer]");
  if (footer) {
    const sourceBrand = document.querySelector(".dg-header .dg-brand");
    const brand = sourceBrand ? sourceBrand.cloneNode(true) : null;
    if (brand) {
      brand.className = "dc-footer-brand";
      brand.dataset.logoTheme = "dark";
    }
    const footerColumn = (id, title, content) =>
      `<section class="dc-footer-column" data-footer-column data-expanded="false"><h2 class="dc-footer-column__heading"><button class="dc-footer-toggle" type="button" aria-expanded="true" aria-controls="dc-footer-${id}" data-footer-toggle>${escape(title)}${icon("chevron-down")}</button></h2><div class="dc-footer-column__content" id="dc-footer-${id}"><div>${content}</div></div></section>`;
    const contact = data.footer.contact;
    const socials = data.footer.socials
      .map((social) => {
        const href = social.url && safeLink(social.url);
        return href
          ? `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(social.name)}" title="${escape(social.name)}">${socialIcon(social)}</a>`
          : `<button type="button" aria-label="${escape(social.name)} — keçid hazırlanır" title="${escape(social.name)}" data-social-name="${escape(social.name)}">${socialIcon(social)}</button>`;
      })
      .join("");
    footer.innerHTML = `<section class="dc-newsletter" aria-labelledby="dc-newsletter-title"><div><span class="dc-newsletter__eyebrow">${icon("sparkles")}BİR ADDIM ÖNDƏ OL</span><h2 id="dc-newsletter-title">Fürsətləri qaçırma!</h2><p>Yeni məhsullar və xüsusi kampaniyalardan ilk sən xəbərdar ol.</p></div><form class="dc-subscribe" data-subscribe novalidate><label class="dg-visually-hidden" for="dc-subscribe-email">E-poçt ünvanın</label><div class="dc-subscribe__field">${icon("mail")}<input type="email" id="dc-subscribe-email" name="email" placeholder="E-poçt ünvanın" autocomplete="email" maxlength="254" required aria-describedby="dc-subscribe-status"><button class="dc-button dc-button--solid" type="submit">Abunə ol${icon("arrow-right")}</button></div><p class="dc-subscribe__status" id="dc-subscribe-status" role="status" aria-live="polite">E-poçt ünvanını yaz və abunəliyi təsdiqlə.</p></form></section>
      <div class="dc-footer-grid"><section class="dc-footer-column dc-footer-column--brand" data-footer-column data-expanded="true"><div class="dc-footer-column__heading">${brand ? brand.outerHTML : '<a class="dc-footer-brand" href="./">Digione.az</a>'}<button class="dc-footer-brand-toggle" type="button" aria-label="Digione haqqında bölməsini aç və ya bağla" aria-controls="dc-footer-brand" aria-expanded="true" data-footer-toggle>${icon("chevron-down")}</button></div><div class="dc-footer-column__content" id="dc-footer-brand"><div><p class="dc-footer-about">${escape(data.footer.about)}</p><div class="dc-socials" aria-label="Sosial şəbəkələr">${socials}</div></div></div></section>${data.footer.columns.map((column) => footerColumn(column.id, column.title, `<ul class="dc-footer-links">${column.links.map((link) => `<li>${link.action ? `<button type="button" data-community-action="${escape(link.action)}">${escape(link.label)}</button>` : `<a href="${escape(link.href)}">${escape(link.label)}</a>`}</li>`).join("")}</ul>`)).join("")}
      ${footerColumn("contact", "Əlaqə", `${contact.isSample ? '<span class="dc-footer-sample">Nümunə əlaqə məlumatları</span>' : ""}<div class="dc-footer-contact"><p>${icon("mail")}<span>${escape(contact.email)}</span></p><p>${icon("phone")}<span>${escape(contact.phone)}</span></p><p>${icon("clock")}<span>${escape(contact.hours)}</span></p></div><button class="dc-support-button" type="button" data-community-action="support">${icon("headset")}Canlı dəstək</button>`)}
      </div><div class="dc-footer-bottom"><p>© 2026 Digione.az. Bütün hüquqlar qorunur.</p><div class="dc-footer-bottom__actions">${
        data.footer.payments.filter(
          (payment) =>
            payment.active &&
            payment.supported === true &&
            safeLink(payment.logo),
        ).length
          ? `<div class="dc-payment-logos">${data.footer.payments
              .filter(
                (payment) =>
                  payment.active &&
                  payment.supported === true &&
                  safeLink(payment.logo),
              )
              .map(
                (payment) =>
                  `<img src="${escape(payment.logo)}" alt="${escape(payment.name)}" loading="lazy" width="50" height="22">`,
              )
              .join("")}</div>`
          : ""
      }<a class="dc-payment-brand" href="https://giftcard.az/az" target="_blank" rel="noopener noreferrer" aria-label="Giftcard.az hədiyyə kartları platformasını aç">Giftcard<span>.az</span></a><button class="dc-footer-language" type="button" data-community-action="language" aria-label="Dil seçimi: Azərbaycan dili">${icon("languages")}Azərbaycan dili${icon("chevron-down")}</button><button class="dc-back-top" type="button" aria-label="Səhifənin yuxarısına qayıt" data-community-action="top">${icon("arrow-up")}</button></div></div>`;
    // The shared footer also renders on nested category URLs.
    footer.querySelectorAll("a[href]").forEach((link) => {
      const href = link.getAttribute("href");
      if (href && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(href))
        link.href = new URL(href, location.origin + "/").href;
      if (
        link.origin !== location.origin ||
        !/^\/melumat(?:\.html)?\/?$/.test(link.pathname)
      )
        return;
      const topic = new URLSearchParams(link.search).get("topic");
      if (topic === "terms" || topic === "privacy")
        link.href = "/melumat/topic=" + topic;
    });
    if (contact.isSample) {
      const details = footer.querySelector(".dc-footer-contact");
      if (details)
        details.innerHTML = "<p>Əlaqə məlumatları hələ əlavə edilməyib.</p>";
      footer.querySelector(".dc-footer-sample")?.remove();
    }
    footer
      .querySelector("#dc-footer-contact")
      .closest(".dc-footer-column")
      .classList.add("dc-footer-column--contact");
    function updateFooter() {
      footer.querySelectorAll("[data-footer-column]").forEach((column) => {
        const expanded =
          !mobileFooter.matches || column.dataset.expanded === "true";
        const button = column.querySelector("[data-footer-toggle]");
        button.disabled = !mobileFooter.matches;
        button.setAttribute("aria-expanded", String(expanded));
        column.querySelector(".dc-footer-column__content").inert = !expanded;
      });
    }
    footer.querySelectorAll("[data-footer-toggle]").forEach((button) =>
      button.addEventListener("click", () => {
        if (!mobileFooter.matches) return;
        const column = button.closest("[data-footer-column]");
        column.dataset.expanded = String(column.dataset.expanded !== "true");
        updateFooter();
      }),
    );
    mobileFooter.addEventListener("change", updateFooter);
    updateFooter();
    footer
      .querySelector("[data-subscribe]")
      .addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        if (form.getAttribute("aria-busy") === "true") return;
        const input = form.elements.email;
        const status = form.querySelector("[role=status]");
        const setStatus = (message, error = false) => {
          status.textContent = message;
          status.dataset.error = String(error);
          input.setAttribute("aria-invalid", String(error));
        };
        const email = input.value.trim();
        if (
          !email ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !input.validity.valid
        ) {
          setStatus("Düzgün e-poçt ünvanı daxil et.", true);
          input.focus();
          return;
        }
        const service = window.DigioneCommunityService;
        if (typeof service?.subscribe !== "function") {
          setStatus(
            "Abunəlik xidməti hələ aktiv deyil. E-poçt ünvanın qeydə alınmadı.",
          );
          return;
        }
        const button = form.querySelector("button");
        form.setAttribute("aria-busy", "true");
        button.disabled = true;
        setStatus("Sorğu göndərilir…");
        try {
          const result = await service.subscribe({ email });
          if (result?.accepted !== true) throw new Error("Not accepted");
          setStatus(
            "Abunəlik sorğun qəbul edildi. Təsdiq məktubu üçün e-poçtunu yoxla.",
          );
          form.reset();
        } catch (error) {
          setStatus(
            [422, 503].includes(error.status) ? error.message : "Sorğu qəbul edilmədi. Bir az sonra yenidən cəhd et.",
            true,
          );
        } finally {
          form.removeAttribute("aria-busy");
          button.disabled = false;
        }
      });
  }

  const editorial = document.querySelector("[data-news-page]");
  if (editorial) {
    const id = new URLSearchParams(location.search).get("id");
    const article = news.find((item) => item.id === id);
    if (id && article) {
      document.title = `${article.seoTitle || article.title} — Digione.az`;
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute(
          "content",
          article.seoDescription || article.excerpt || "",
        );
      editorial.innerHTML = `<article class="dc-article"><a class="dc-breadcrumb" href="xeberler.html">${icon("arrow-left")}Bütün xəbərlər</a><div class="dc-article__meta">${article.isSample ? '<span class="dc-article__sample">Nümunə xəbər</span>' : ""}<span>${escape(article.category)}</span><time datetime="${escape(article.date)}">${date(article.date)}</time><span>${readMinutes(article)} dəq. oxu</span></div><h1>${escape(article.title)}</h1>${newsImage(article, true).replace("<img ", '<img class="dc-article__hero" ')}<div class="dc-article__text">${article.bodyHtml && window.DOMPurify ? window.DOMPurify.sanitize(article.bodyHtml, { USE_PROFILES: { html: true } }) : (article.body || []).map((paragraph) => `<p>${escape(paragraph)}</p>`).join("")}<a class="dc-button" href="${escape((window.DigioneCategories || []).find((c) => c.id === article.categoryId)?.url || "/kateqoriya")}">Kateqoriyaya bax${icon("arrow-right")}</a></div></article>`;
    } else {
      editorial.innerHTML = `<a class="dc-breadcrumb" href="./">${icon("arrow-left")}Ana səhifə</a><div class="dc-editorial-heading"><span class="dc-eyebrow">DİGİONE JURNAL</span><h1>${id ? "Xəbər tapılmadı" : "Xəbərlər"}</h1><p>${id ? "Bu xəbər hazırda mövcud deyil. Digər məqalələrə baxa bilərsən." : "Rəqəmsal dünyadan ən son yeniliklər"}</p><p class="dc-note">Yalnız dərc edilmiş məqalələr göstərilir.</p></div><div class="dc-news-grid">${news.length ? news.map(newsCard).join("") : '<p class="dc-note">Hazırda dərc edilmiş xəbər yoxdur.</p>'}</div>`;
    }
  }
  const infoPage = document.querySelector("[data-info-page]");
  if (infoPage) {
    const topic = new URLSearchParams(location.search).get("topic") || "about";
    const page = Object.hasOwn(data.pages, topic)
      ? data.pages[topic]
      : {
          title: "Səhifə tapılmadı",
          subtitle: "Bu bölmə hazırda mövcud deyil.",
          icon: "info",
          paragraphs: [
            "Ana səhifəyə qayıdıb digər bölmələrə nəzər sala bilərsən.",
          ],
        };
    document.title = `${page.title} — Digione.az`;
    infoPage.innerHTML = `<a class="dc-breadcrumb" href="./">${icon("arrow-left")}Ana səhifə</a><article class="dc-info-page"><span class="dc-dialog__icon">${icon(page.icon)}</span><h1>${escape(page.title)}</h1><p class="dc-info-page__subtitle">${escape(page.subtitle)}</p><div class="dc-info-page__body">${page.paragraphs.map((paragraph) => `<p>${escape(paragraph)}</p>`).join("")}</div><a class="dc-button" href="./#all-products">Məhsullara bax${icon("arrow-right")}</a></article>`;
  }

  const overlays = document.createElement("div");
  overlays.className = "dg-community-overlays";
  overlays.innerHTML = `<dialog class="dc-dialog" aria-labelledby="dc-review-dialog-title" data-review-dialog><button class="dc-dialog-close" type="button" aria-label="Rəy pəncərəsini bağla" data-community-close>${icon("x")}</button><span class="dc-dialog__icon">${icon("message-circle")}</span><h2 id="dc-review-dialog-title">Fikrini bizimlə paylaş</h2><p>Təcrübən gələcək seçimlərə yol göstərsin.</p><div class="dc-dialog__notice" data-review-access role="status">Rəy yazmaq üçün hesabına daxil olmalısan. Giriş xidməti hələ aktiv deyil.</div><form class="dc-review-form" data-review-form novalidate><fieldset disabled><div><label for="dc-review-name">Ad və soyad</label><input type="text" id="dc-review-name" name="fullName" autocomplete="name" placeholder="Adın və soyadın" minlength="3" maxlength="80" required></div><div><span id="dc-review-rating-label" class="dg-visually-hidden">Qiymətləndirmən</span><label>Qiymətləndirmən</label><div class="dc-rating-options" role="radiogroup" aria-labelledby="dc-review-rating-label">${Array.from({ length: 5 }, (_, index) => `<label><input type="radio" name="rating" value="${index + 1}" aria-label="${index + 1} ulduz" required>${icon("star")}</label>`).join("")}</div></div><div><label for="dc-review-text">Rəyin</label><textarea id="dc-review-text" name="review" placeholder="Təcrübəni bölüş…" minlength="20" maxlength="600" required aria-describedby="dc-review-counter"></textarea><span class="dc-review-form__counter" id="dc-review-counter" data-review-counter>0 / 600</span></div></fieldset><button class="dc-button dc-button--solid" type="submit" disabled>Rəyi göndər${icon("arrow-right")}</button><p class="dc-form-status" role="status" aria-live="polite" data-review-status></p></form></dialog><dialog class="dc-dialog" aria-labelledby="dc-info-title" data-info-dialog><button class="dc-dialog-close" type="button" aria-label="Pəncərəni bağla" data-community-close>${icon("x")}</button><span class="dc-dialog__icon" data-info-icon>${icon("info")}</span><h2 id="dc-info-title"></h2><div class="dc-info-content" data-info-content></div></dialog>`;
  document.body.append(overlays);
  overlays.querySelectorAll("dialog").forEach((dialog) => {
    dialog
      .querySelector("[data-community-close]")
      .addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        dialog.close();
    });
  });
  function showInfo(title, message, iconName = "info", html = "") {
    const dialog = overlays.querySelector("[data-info-dialog]");
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector("[data-info-icon]").innerHTML = icon(iconName);
    dialog.querySelector("[data-info-content]").innerHTML =
      `${message ? `<p>${escape(message)}</p>` : ""}${html}`;
    if (!dialog.open) dialog.showModal();
  }

  const reviewDialog = overlays.querySelector("[data-review-dialog]");
  const reviewForm = overlays.querySelector("[data-review-form]");
  const productLabel = document.createElement("label"),
    productSelect = document.createElement("select");
  productLabel.textContent = "Alınmış məhsul";
  productSelect.name = "productId";
  productSelect.innerHTML =
    '<option value="">Ümumi rəy (alış etiketi yoxdur)</option>';
  productLabel.append(productSelect);
  reviewForm.querySelector("fieldset").prepend(productLabel);
  const access = overlays.querySelector("[data-review-access]");
  const reviewStatus = overlays.querySelector("[data-review-status]");
  let reviewSession = null;
  let sessionRequest = 0;
  async function openReview() {
    reviewSession = null;
    const request = ++sessionRequest;
    reviewForm.reset();
    updateRating();
    reviewForm.querySelector("fieldset").disabled = true;
    reviewForm.querySelector("button[type=submit]").disabled = true;
    reviewStatus.textContent = "";
    access.textContent =
      "Rəy yazmaq üçün hesabına daxil olmalısan. Giriş xidməti hələ aktiv deyil.";
    reviewDialog.showModal();
    const service = window.DigioneCommunityService;
    if (
      typeof service?.getSession !== "function" ||
      typeof service?.submitReview !== "function"
    )
      return;
    access.textContent = "Hesab yoxlanılır…";
    try {
      const session = await service.getSession();
      if (request !== sessionRequest || !reviewDialog.open) return;
      if (session?.authenticated !== true) {
        access.textContent =
          "Rəy yazmaq üçün qeydiyyatdan keçmiş hesabına daxil olmalısan.";
        return;
      }
      const purchased = await window.DigioneApi.request(
        "customer/review-products",
      );
      if (request !== sessionRequest || !reviewDialog.open) return;
      productSelect.replaceChildren(
        new Option("Ümumi rəy (alış etiketi yoxdur)", ""),
        ...purchased.items.map((p) => new Option(p.name, p.id)),
      );
      reviewSession = session;
      reviewForm.querySelector("fieldset").disabled = false;
      reviewForm.querySelector("button[type=submit]").disabled = false;
      reviewForm.elements.fullName.value = String(session.fullName || "").slice(
        0,
        80,
      );
      access.textContent =
        "Adın, profil şəklin və rəyin moderator təsdiqindən sonra açıq yayımlanır. Alış etiketi yalnız seçdiyin məhsulun tamamlanmış sifarişi üçün verilir.";
    } catch {
      access.textContent = "Hesab yoxlanılmadı. Bir az sonra yenidən cəhd et.";
    }
  }
  reviewDialog.addEventListener("close", () => {
    sessionRequest++;
    reviewSession = null;
  });
  function updateRating() {
    const rating = Number(reviewForm.elements.rating.value || 0);
    reviewForm
      .querySelectorAll(".dc-rating-options label")
      .forEach((label, index) =>
        label.classList.toggle("is-selected", index < rating),
      );
    reviewForm.querySelector("[data-review-counter]").textContent =
      `${reviewForm.elements.review.value.length} / 600`;
  }
  reviewForm.addEventListener("input", updateRating);
  reviewForm.addEventListener("change", updateRating);
  reviewForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const service = window.DigioneCommunityService;
    if (
      !reviewSession?.authenticated ||
      typeof service?.submitReview !== "function"
    ) {
      reviewStatus.textContent = "Rəy göndərmək üçün hesabına daxil olmalısan.";
      return;
    }
    const fullName = reviewForm.elements.fullName.value.trim();
    const rating = Number(reviewForm.elements.rating.value);
    const text = reviewForm.elements.review.value.trim();
    reviewStatus.dataset.error = "true";
    if (
      fullName.length < 3 ||
      fullName.length > 80 ||
      fullName.split(/\s+/).length < 2
    ) {
      reviewStatus.textContent = "Adını və soyadını daxil et.";
      reviewForm.elements.fullName.focus();
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      reviewStatus.textContent = "1-dən 5-ə qədər ulduz seç.";
      reviewForm.querySelector("input[name=rating]").focus();
      return;
    }
    if (text.length < 20 || text.length > 600) {
      reviewStatus.textContent = "Rəyin 20–600 simvoldan ibarət olmalıdır.";
      reviewForm.elements.review.focus();
      return;
    }
    const button = reviewForm.querySelector("button[type=submit]");
    const request = sessionRequest;
    button.disabled = true;
    reviewStatus.dataset.error = "false";
    reviewStatus.textContent = "Rəy göndərilir…";
    try {
      // Authentication, rate limits and moderation must be enforced by the future server.
      const result = await service.submitReview({
        fullName,
        rating,
        text,
        ...(productSelect.value ? { productId: productSelect.value } : {}),
      });
      if (request !== sessionRequest || !reviewDialog.open) return;
      if (result?.accepted !== true) throw new Error("Not accepted");
      reviewStatus.textContent =
        "Rəyin moderasiya üçün qəbul edildi. Təsdiqləndikdən sonra yayımlana bilər.";
      reviewForm.querySelector("fieldset").disabled = true;
    } catch {
      if (request !== sessionRequest || !reviewDialog.open) return;
      reviewStatus.textContent =
        "Rəy göndərilmədi. Bir az sonra yenidən cəhd et.";
      reviewStatus.dataset.error = "true";
      button.disabled = false;
    }
  });

  function showFavorites() {
    let favorites = [];
    let unavailable = false;
    try {
      const stored = JSON.parse(
        localStorage.getItem("digione-shop-v1") || "{}",
      );
      const ids = new Set(
        Array.isArray(stored.favorites) ? stored.favorites : [],
      );
      favorites = (
        window.DigioneShop?.products ||
        window.DigioneProducts ||
        []
      ).filter((product) => product.active && ids.has(product.id));
    } catch {
      unavailable = true;
    }
    const thumbnail = (product) =>
      /^[a-z0-9-]+$/.test(product.image || "")
        ? `assets/images/products/${product.image}-400.webp`
        : safeLink(product.image) || "";
    const html = favorites.length
      ? `<ul class="dc-favorites">${favorites.map((product) => `<li><a href="./?q=${encodeURIComponent(product.name)}#all-products"><img src="${escape(thumbnail(product))}" alt="" width="55" height="43"><span>${escape(product.name)}<strong>${money(product.price)}</strong></span>${icon("arrow-right")}</a></li>`).join("")}</ul>`
      : '<a class="dc-button" href="./#all-products">Məhsulları kəşf et</a>';
    showInfo(
      "Bəyəndiklərin",
      unavailable
        ? "Bu brauzerdə yaddaşa çıxış yoxdur."
        : favorites.length
          ? `${favorites.length} məhsul bu brauzerdə yadda saxlanılıb.`
          : "Hələ bəyəndiyin məhsul yoxdur. Məhsul kartındakı ürək ikonuna klikləyərək əlavə edə bilərsən.",
      "heart",
      html,
    );
  }
  document.addEventListener("click", (event) => {
    const social = event.target.closest("[data-social-name]");
    if (social) {
      showInfo(
        social.dataset.socialName,
        `Rəsmi ${social.dataset.socialName} keçidi hələ əlavə edilməyib.`,
      );
      return;
    }
    const button = event.target.closest("[data-community-action]");
    if (!button) return;
    switch (button.dataset.communityAction) {
      case "review":
        openReview();
        break;
      case "favorites":
        showFavorites();
        break;
      case "support":
        if (window.DigioneApi) {
          location.assign("/support");
          break;
        }
        showInfo(
          "Canlı dəstək",
          "Canlı dəstək xidməti hələ aktiv deyil. Rəsmi əlaqə kanalları əlavə edildikdə burada görünəcək.",
          "headset",
          '<a class="dc-button" href="melumat.html?topic=contact">Əlaqə bölməsinə bax</a>',
        );
        break;
      case "language":
        showInfo(
          "Dil seçimi",
          "Hazırda sayt Azərbaycan dilində mövcuddur.",
          "languages",
          '<button type="button" class="dc-button" data-language-current>Azərbaycan dili — seçilib</button>',
        );
        break;
      case "top":
        window.scrollTo({
          top: 0,
          behavior: motion.matches ? "instant" : "smooth",
        });
        break;
    }
  });
  overlays.addEventListener("click", (event) => {
    if (event.target.closest("[data-language-current]"))
      overlays.querySelector("[data-info-dialog]").close();
  });
})();

(() => {
  const api=window.DigioneApi;
  if (!api) return;
  const states=new Map(), busy=new Set();
  let generation=0, loading;
  const cards=()=>document.querySelectorAll("[data-review-id]:not([data-review-id=''])");
  function paint() {
    for (const card of cards()) {
      const id=card.dataset.reviewId, value=states.get(id);
      if(!value) continue;
      let button=card.querySelector(".dc-like");
      if(!button){
        button=document.createElement("button");
        button.type="button";
        button.className="dc-like";
        button.innerHTML='<svg class="dg-icon" aria-hidden="true"><use href="/assets/icons/lucide.svg#heart"></use></svg><span></span>';
        button.onclick=()=>react(id,button);
        card.append(button);
      }
      button.setAttribute("aria-pressed",String(value.liked));
      button.setAttribute("aria-label",(value.liked?"Bəyənməni geri götür":"Rəyi bəyən")+" · "+value.count);
      button.lastElementChild.textContent=value.count;
      button.disabled=busy.has(id);
    }
  }
  function login(){
    if(!window.DigioneAuth) return location.assign("/login");
    const modal=document.createElement("dialog"), title=document.title;
    modal.className="dc-login";
    modal.setAttribute("aria-label","Hesaba giriş");
    modal.innerHTML='<button type="button" aria-label="Bağla">×</button><div class="dg-account"></div>';
    document.body.append(modal);
    modal.querySelector("button").onclick=()=>modal.close();
    modal.onclose=()=>{document.title=title;modal.remove()};
    window.DigioneAuth.mount(modal.lastElementChild,{mode:"login",onSuccess:()=>modal.close()});
    modal.showModal();
  }
  async function react(id,button){
    if(busy.has(id))return;
    const prev=states.get(id), rev=generation;
    busy.add(id);
    try {
      const user=await api.session();
      if(rev!==generation)return;
      if(!user)return login();
      const liked=!prev.liked;
      states.set(id,{liked,count:prev.count+(liked?1:-1)});
      paint();
      const result=await api.request("customer/reviews/"+encodeURIComponent(id)+"/like",{method:"POST",body:{liked}});
      if(rev===generation)states.set(id,result);
    }catch(err){
      if(rev===generation)states.set(id,prev);
      if(err.status===401)login();
      else window.DigioneNotify?.show({tone:"warning",title:"Bəyənmə saxlanılmadı",message:err.message});
    }finally{busy.delete(id);paint()}
  }
  function hydrate(){
    if(!cards().length)return;
    if(loading)return paint();
    const rev=generation;
    loading=api.request("review-likes").then(({rows})=>{
      if(rev!==generation)return;
      for(const row of rows||[])states.set(row.id,row);
      paint();
    }).catch(()=>{loading=null});
  }
  document.addEventListener("digione:auth-change",()=>{generation++;states.clear();loading=null;document.querySelectorAll(".dc-like").forEach(b=>b.remove());hydrate()});
  document.addEventListener("digione:reviews-ready",hydrate);
  hydrate();
})();
