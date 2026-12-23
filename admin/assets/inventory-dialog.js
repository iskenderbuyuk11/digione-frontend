import { api, date, labels, esc, icon } from "./api.js?v=30c70c0169cd";
import { modal, toast, empty } from "./ui.js?v=bfeb11417de5";

export async function inventoryDialog(
  productId,
  product,
  allowed,
  onChange,
  initialCode = "",
) {
  const variants = (product.variants || []).filter((v) => v.active !== false);
  const canImport =
    allowed("inventory", "create") &&
    (!product.variants?.length || variants.length);
  const form = canImport
    ? `<form class="a-field" data-stock-import>
    ${variants.length ? `<label>Variant<select name="variantSku">${variants.map((v) => `<option value="${esc(v.sku)}">${esc(v.name)} · ${esc(v.sku)}</option>`).join("")}</select></label>` : ""}
    <label>Stok kodları<textarea required name="codes" rows="4" autocomplete="off" spellcheck="false" placeholder="Hər sətrə bir kod daxil edin"></textarea></label>
    <button type="submit" class="a-button a-button--primary">${icon("upload")}Kodları əlavə et</button>
  </form>`
    : "";
  const closed = modal(
    "Ehtiyatlar · " + product.name,
    `${form}
    <label class="a-field">Kodun vəziyyəti<select data-stock-filter><option value="">Hamısı</option>
      ${["available", "reserved", "delivered", "revoked"].map((s) => `<option value="${s}">${labels[s]}</option>`).join("")}
    </select></label>
    <div data-stock-list></div>`,
    [{ label: "Bağla" }],
  );
  const dialog = document.querySelector("[data-dialog]");
  const filter = dialog.querySelector("[data-stock-filter]");
  const list = dialog.querySelector("[data-stock-list]");
  let page = 1,
    revision = 0,
    changed = false;
  let q = initialCode;
  const canRevoke = allowed("inventory", "delete");
  const canReveal =
    allowed("inventory", "update") && allowed("inventory", "reveal");
  async function render() {
    const version = ++revision;
    list.innerHTML = '<div class="a-skeleton"></div>';
    try {
      const data = await api(
        "admin/inventory?" +
          new URLSearchParams({
            productId,
            status: filter.value,
            q,
            page,
            limit: 10,
          }),
      );
      if (!dialog.open || !list.isConnected || version !== revision) return;
      if (!data.items.length && page > 1) {
        page--;
        return render();
      }
      list.innerHTML =
        (data.items.length
          ? data.items
              .map(
                (row) => `
        <div class="ow-event"><div><strong>•••• ${esc(row.fingerprint)}</strong> · ${esc(labels[row.state])}
        <small>${esc(row.variant_sku)} ${date(row.created_at)}</small></div>
        <div>${canReveal ? `<button type="button" class="a-icon-button" aria-label="Kodu göstər" data-reveal="${row.id}">${icon("eye")}</button>` : ""}
        ${canRevoke && row.state === "available" ? `<button type="button" class="a-icon-button" aria-label="Kodu ləğv et" data-revoke="${row.id}">${icon("trash-2")}</button>` : ""}</div></div>`,
              )
              .join("")
          : empty("Kod tapılmadı", "Bu seçim üçün ehtiyat yoxdur.")) +
        `<div class="a-pagination">${q ? `<button type="button" class="a-button" data-show-all>Bütün kodlar</button>` : data.total + " kod"}<div>
          <button class="a-icon-button" aria-label="Əvvəlki" data-stock-prev ${page === 1 ? "disabled" : ""}>${icon("chevron-left")}</button>${page}
          <button class="a-icon-button" aria-label="Növbəti" data-stock-next ${page * 10 >= data.total ? "disabled" : ""}>${icon("chevron-right")}</button></div></div>`;
      if (q)
        list.querySelector("[data-show-all]").onclick = () => {
          q = "";
          render();
        };
      list.querySelector("[data-stock-prev]").onclick = () => {
        page--;
        render();
      };
      list.querySelector("[data-stock-next]").onclick = () => {
        page++;
        render();
      };
      list.querySelectorAll("[data-revoke],[data-reveal]").forEach(
        (button) =>
          (button.onclick = () => {
            const reveal = button.dataset.reveal;
            const row = button.closest(".ow-event");
            const action = document.createElement("form");
            action.className = "a-field";
            action.innerHTML =
              (reveal
                ? '<input required minlength="5" maxlength="500" name="reason" placeholder="Kodu açma səbəbi" aria-label="Kodu açma səbəbi">'
                : "<strong>Bu kod ləğv edilsin?</strong>") +
              '<div><button class="a-button" type="button">Geri</button> <button class="a-button a-button--danger" type="submit">Təsdiqlə</button></div>';
            row.replaceWith(action);
            action.querySelector("button").onclick = render;
            action.onsubmit = async (event) => {
              event.preventDefault();
              const submit = action.querySelector('[type="submit"]');
              submit.disabled = true;
              try {
                if (reveal) {
                  const result = await api(
                    "admin/inventory/" + reveal + "/reveal",
                    {
                      method: "POST",
                      body: Object.fromEntries(new FormData(action)),
                    },
                  );
                  action.innerHTML = `<code>${esc(result.code)}</code><button type="button" class="a-button">Gizlət</button>`;
                  action.querySelector("button").onclick = render;
                } else {
                  await api("admin/inventory/" + button.dataset.revoke, {
                    method: "DELETE",
                  });
                  changed = true;
                  render();
                }
              } catch (e) {
                toast(e.message, true);
                submit.disabled = false;
              }
            };
          }),
      );
    } catch (e) {
      list.textContent = e.message;
    }
  }
  filter.onchange = () => {
    q = "";
    page = 1;
    render();
  };
  const importer = dialog.querySelector("[data-stock-import]");
  if (importer)
    importer.onsubmit = async (e) => {
      e.preventDefault();
      const submit = importer.querySelector("button");
      submit.disabled = true;
      try {
        const result = await api("admin/inventory/import", {
          method: "POST",
          body: { productId, ...Object.fromEntries(new FormData(importer)) },
        });
        toast(
          `${result.inserted} kod əlavə edildi · ${result.duplicates} təkrar`,
        );
        importer.elements.codes.value = "";
        changed = true;
        filter.value = "";
        q = "";
        page = 1;
        render();
      } catch (e) {
        toast(e.message, true);
      } finally {
        submit.disabled = false;
      }
    };
  render();
  await closed;
  revision++;
  list.replaceChildren();
  if (importer) importer.reset();
  if (changed) onChange();
}
