import { apiUrl } from "./shared.js?v=part2-20261209-r1";
import { mountWidget } from "./widget-renderer.js?v=part2-20261209-r1";
const token = location.pathname.split("/").pop(),
  host = document.querySelector("#widget");
let dispose, lastData, lastWire;
function renderWidget(d) {
  dispose?.();
  dispose = undefined;
  host.replaceChildren();
  if (d && d.active !== false && !document.hidden) {
    host.style.width = d.config.width + "px";
    host.style.height = d.config.height + "px";
    dispose = mountWidget(host, d);
  }
}
addEventListener("visibilitychange", () => renderWidget(lastData));
if (/^[a-f0-9]{64}$/.test(token)) {
  const source = new EventSource(apiUrl("public/" + token + "/events"));
  source.onmessage = (e) => {
    try {
      if (e.data === lastWire) return;
      lastWire = e.data;
      const d = JSON.parse(e.data);
      lastData = d.active === false ? null : d;
      renderWidget(lastData);
    } catch {
      lastData = null;
      lastWire = null;
      dispose?.();
      host.replaceChildren();
    }
  };
  source.onerror = () => {
    lastData = null;
    lastWire = null;
    dispose?.();
    dispose = undefined;
    host.replaceChildren();
  };
  addEventListener("pagehide", () => {
    source.close();
    dispose?.();
  });
}
