import { api, icon } from "./api.js?v=30c70c0169cd";
import { modal, toast } from "./ui.js?v=bfeb11417de5";

const routes = new Map([
  ["wheel-history", "admin/wheel/history"],
  ["legal-acceptances", "admin/legal/acceptances"],
]);
export function exportButton(
  host,
  collection,
  filtersFn = () => ({}),
  idsFn = () => [],
) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "a-button";
  button.innerHTML = icon("download") + "İxrac";
  button.title = "Excel və ya CSV faylı yüklə";
  button.onclick = () => {
    const ids = [...new Set(idsFn())];
    const filters = new URLSearchParams(filtersFn());
    for (const name of ["page", "limit", "id", "scope", "format"])
      filters.delete(name);
    const filtered = [...filters.entries()].some(
      ([k, v]) => k !== "sort" && !!v,
    );
    const preferred = ids.length ? "selected" : filtered ? "filtered" : "all";
    modal(
      "Məlumatları ixrac et",
      `<div class="dg-export">
      <fieldset><legend>Fayl formatı</legend>
      <label><input type="radio" name="exportFormat" value="xlsx" checked><span><b>Excel</b><small>.xlsx · formatlı cədvəl</small></span></label>
      <label><input type="radio" name="exportFormat" value="csv"><span><b>CSV</b><small>.csv · UTF-8 BOM</small></span></label>
      </fieldset><fieldset><legend>İxrac ediləcək qeydlər</legend>
        ${[
          ["all", "Bütün qeydlər"],
          ["filtered", "Filtr nəticələri · bütün səhifələr"],
          ["selected", "Yalnız seçilənlər (" + ids.length + ")"],
        ]
          .map(
            ([v, label]) =>
              `<label><input type="radio" name="exportScope" value="${v}" ${v === preferred ? "checked" : ""} ${v === "selected" && !ids.length ? "disabled" : ""}><span>${label}</span></label>`,
          )
          .join("")}
      </fieldset>
      <small>Tarix və saat Bakı vaxtı ilə göstərilir.</small>
      <div aria-live="polite" data-export-feedback></div>
    </div>`,
      [
        { label: "Ləğv et" },
        {
          label: "Yüklə",
          style: "a-button--primary",
          run: async (dialog) => {
            const format = dialog.querySelector(
                '[name="exportFormat"]:checked',
              ).value,
              scope = dialog.querySelector(
                '[name="exportScope"]:checked',
              ).value,
              feedback = dialog.querySelector("[data-export-feedback]");
            const query =
              scope === "filtered"
                ? new URLSearchParams(filters)
                : new URLSearchParams();
            query.set("format", format);
            query.set("scope", scope);
            if (scope === "selected")
              for (const id of ids) query.append("id", id);
            const largeSelection =
              scope === "selected" &&
              !routes.has(collection) &&
              query.toString().length > 4000;
            const path =
              (routes.get(collection) ||
                "admin/export/" + encodeURIComponent(collection)) +
              (largeSelection ? "" : "?" + query);
            const controller = new AbortController();
            const cancel = () => controller.abort();
            dialog.addEventListener("close", cancel, { once: true });
            feedback.textContent = "Fayl hazırlanır…";
            try {
              const options = {
                credentials: "include",
                signal: controller.signal,
              };
              if (largeSelection) {
                const { csrf } = await api("auth/csrf");
                Object.assign(options, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrf,
                  },
                  body: JSON.stringify({ id: ids, format }),
                });
              }
              const response = await fetch(
                window.DigioneRuntime?.api(path) || "/api/" + path,
                options,
              );
              if (!response.ok)
                throw new Error(
                  (await response.json().catch(() => ({}))).error ||
                    "İxrac alınmadı.",
                );
              if (
                !response.headers
                  .get("content-type")
                  ?.includes(format === "xlsx" ? "spreadsheetml" : "text/csv")
              )
                throw new Error("Server fayl qaytarmadı. Yenidən daxil olun.");
              const url = URL.createObjectURL(await response.blob());
              const link = document.createElement("a");
              link.href = url;
              link.download = collection + "." + format;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              toast("Fayl hazırdır. Yükləmə başladı.");
            } catch (error) {
              if (!controller.signal.aborted)
                feedback.textContent = error.message;
              return false;
            } finally {
              dialog.removeEventListener("close", cancel);
            }
          },
        },
      ],
    );
  };
  host.append(button);
  return button;
}
