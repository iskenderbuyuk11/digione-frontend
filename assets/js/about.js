window.DigioneAbout = function (root, { icon, escape: esc, safeLink, socialIcon, footer }) {
  "use strict";
  const socials = (footer?.socials || []).map((item) => {
    const url = item.url && safeLink(item.url);
    if (!url || !item.name) return "";
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.name)}">${socialIcon(item)}</a>`;
  }).join("");
  root.querySelector(".da-channels").insertAdjacentHTML("beforeend", socials);

  const contact = footer?.contact?.isSample ? {} : footer?.contact || {};
  const present = (v) => String(v ?? "").trim() && !/^(?:-|—|n\/a)$/i.test(String(v).trim());
  function showContacts(company = {}) {
    const email = contact.email || company.email;
    const phone = contact.phone || company.phone;
    const fields = [
      ["mail", email, "mailto:" + email],
      ["phone", phone, "tel:" + String(phone).replace(/[^+0-9]/g, "")],
      ["clock", contact.hours],
    ];
    root.querySelector("[data-about-contact]").innerHTML = fields
      .filter(([, value]) => present(value))
      .map(([symbol, value, link]) => `<div>${icon(symbol)}${link ? `<a href="${esc(link)}">${esc(value)}</a>` : esc(value)}</div>`)
      .join("");
  }
  showContacts();
  window.DigioneLegal?.companyDetails?.().then(({ company }) => {
    if (!company) return;
    showContacts(company);
    const seller = root.querySelector("[data-about-seller]");
    const fields = [
      ["Satıcı", company.legalName],
      ["Ata adı", company.patronymic],
      ["Hüquqi status", company.status],
      ["VÖEN", company.taxId],
      ["Ünvan", company.address],
      ["Qeydiyyat", company.registrationInfo],
      ["Lisenziya və icazə", company.licenseInfo],
      ["Faks", company.fax],
    ].filter(([, value]) => present(value));
    seller.innerHTML = fields.map(([name, value]) =>
      `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("");
    seller.hidden = !fields.length;
  }).catch(() => {
    // Keep the published support channels and document links available offline.
  });
};
