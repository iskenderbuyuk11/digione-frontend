import { api, esc, icon } from "./api.js?v=30c70c0169cd";

const label = (id, name) => name || "Məhsul · " + id;
const chip = (id, name) =>
  `<button type="button" class="a-product-chip" data-remove-product="${esc(id)}" aria-label="${esc(label(id, name))} — seçimdən çıxar"><span>${esc(label(id, name))}</span>${icon("x")}</button>`;

export function productPickerMarkup(value) {
  const ids = [...new Set(Array.isArray(value) ? value : [])];
  return `<div class="a-product-picker" data-product-picker>
    <input type="hidden" data-value value="${esc(JSON.stringify(ids))}">
    <div class="a-product-chips" data-product-chips>${ids.map((id) => chip(id)).join("")}</div>
    <details data-product-dropdown>
      <summary class="a-button">${icon("plus")} Məhsul seç ${icon("chevron-down")}</summary>
      <div class="a-product-options">
        <input type="search" aria-label="Məhsul adına görə axtar" placeholder="Məhsulun adını yazın" maxlength="200" autocomplete="off" data-product-search>
        <div data-product-results role="group" aria-label="Axtarış nəticələri"></div>
        <p data-product-status role="status"></p>
        <div class="a-product-pages">
          <button class="a-button" type="button" data-product-prev hidden>Əvvəlki</button>
          <button class="a-button" type="button" data-product-next hidden>Növbəti</button>
          <button class="a-button" type="button" data-product-retry hidden>Yenidən cəhd et</button>
        </div>
      </div>
    </details>
  </div>`;
}

export function wireProductPicker(node, onChange) {
  const value = node.querySelector("[data-value]");
  const chips = node.querySelector("[data-product-chips]");
  const dropdown = node.querySelector("[data-product-dropdown]");
  const summary = dropdown.querySelector("summary");
  const search = node.querySelector("[data-product-search]");
  const results = node.querySelector("[data-product-results]");
  const status = node.querySelector("[data-product-status]");
  const previous = node.querySelector("[data-product-prev]");
  const next = node.querySelector("[data-product-next]");
  const retry = node.querySelector("[data-product-retry]");
  const selected = new Set(JSON.parse(value.value));
  const names = new Map();
  const endpoint = "admin/product-options?";
  let timer,
    controller,
    page = 1,
    nextPage;

  function renderChips() {
    const focused = document.activeElement?.dataset.removeProduct;
    chips.innerHTML = [...selected]
      .map((id) => chip(id, names.get(id)))
      .join("");
    if (focused) {
      const match = [...chips.children].find(
        (b) => b.dataset.removeProduct === focused,
      );
      (match || chips.lastElementChild || summary).focus();
    }
  }

  // Resolve selected names without fetching the whole catalogue or dropping old IDs.
  const initial = [...selected];
  async function loadNames() {
    for (let i = 0; i < initial.length && node.isConnected; i += 100) {
      const query = new URLSearchParams(
        initial.slice(i, i + 100).map((id) => ["ids", id]),
      );
      try {
        const { items } = await api(endpoint + query);
        if (!node.isConnected) return;
        items.forEach(({ id, name }) => names.set(id, name));
        renderChips();
      } catch {
        // The selected IDs stay intact even when their labels cannot be fetched.
        break;
      }
    }
  }
  void loadNames();

  function updateSelection() {
    value.value = JSON.stringify([...selected]);
    renderChips();
    onChange();
  }

  function updateOption(button) {
    const checked = selected.has(button.dataset.chooseProduct);
    button.setAttribute("aria-pressed", String(checked));
    button.querySelector("[data-option-icon]").innerHTML = icon(
      checked ? "check" : "plus",
    );
  }

  function resetResults() {
    controller?.abort();
    clearTimeout(timer);
    results.replaceChildren();
    status.textContent = "Məhsullar yüklənir…";
    previous.hidden = next.hidden = retry.hidden = true;
  }

  async function load(targetPage, moveFocus = false) {
    resetResults();
    const request = new AbortController();
    controller = request;
    page = targetPage;
    try {
      const data = await api(
        endpoint + new URLSearchParams({ q: search.value.trim(), page }),
        { signal: request.signal },
      );
      if (request.signal.aborted || !node.isConnected || !dropdown.open) return;
      nextPage = data.nextPage;
      results.innerHTML = data.items
        .map(({ id, name }) => {
          names.set(id, name);
          return `<button class="a-product-option" type="button" data-choose-product="${esc(id)}"><span>${esc(label(id, name))}</span><span data-option-icon aria-hidden="true"></span></button>`;
        })
        .join("");
      [...results.children].forEach(updateOption);
      status.textContent = data.items.length ? "" : "Məhsul tapılmadı.";
      previous.hidden = page === 1;
      next.hidden = !nextPage;
      if (moveFocus) (results.firstElementChild || search).focus();
    } catch (error) {
      if (request.signal.aborted || !node.isConnected || !dropdown.open) return;
      status.textContent = error.message;
      retry.hidden = false;
      if (moveFocus) retry.focus();
    }
  }

  dropdown.addEventListener("toggle", () => {
    if (dropdown.open) {
      search.focus();
      void load(1);
    } else {
      controller?.abort();
      clearTimeout(timer);
    }
  });
  dropdown.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !dropdown.contains(event.relatedTarget))
      dropdown.open = false;
  });
  dropdown.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !dropdown.open) return;
    event.preventDefault();
    event.stopPropagation();
    dropdown.open = false;
    summary.focus();
  });
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void load(1);
    }
  });
  search.addEventListener("input", (event) => {
    event.stopPropagation();
    resetResults();
    timer = setTimeout(() => void load(1), 220);
  });
  search.addEventListener("change", (event) => event.stopPropagation());
  previous.onclick = () => void load(page - 1, true);
  next.onclick = () => void load(nextPage, true);
  retry.onclick = () => void load(page, true);
  node.addEventListener("click", (event) => {
    const option = event.target.closest("[data-choose-product]");
    const remove = event.target.closest("[data-remove-product]");
    if (option) {
      const id = option.dataset.chooseProduct;
      if (!selected.delete(id)) selected.add(id);
      updateOption(option);
    } else if (remove) {
      selected.delete(remove.dataset.removeProduct);
      const id = remove.dataset.removeProduct;
      const match = [...results.children].find(
        (b) => b.dataset.chooseProduct === id,
      );
      if (match) updateOption(match);
    } else return;
    updateSelection();
  });
}
