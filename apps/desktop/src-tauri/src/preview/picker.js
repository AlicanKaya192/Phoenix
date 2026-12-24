// Runs in the previewed page while the user picks an element. The page can see
// all of it and can answer in its place, so the shell trusts nothing it says.
(turn) => {
  const NAME = "__phoenixPick";
  globalThis[NAME]?.stop?.();
  const cut = (text, length) => String(text ?? "").slice(0, length);
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  const root = host.attachShadow({ mode: "closed" });
  const frame = document.createElement("div");
  frame.style.cssText =
    "position:fixed;display:none;box-sizing:border-box;border:2px solid #ff7a3d;border-radius:4px;background:rgb(255 122 61 / 12%)";
  const label = document.createElement("div");
  label.style.cssText =
    "position:fixed;display:none;max-width:60vw;overflow:hidden;padding:2px 6px;border-radius:4px;background:#ff7a3d;color:#1a0d06;font:600 11px/16px system-ui,sans-serif;text-overflow:ellipsis;white-space:nowrap";
  root.append(frame, label);
  document.documentElement.append(host);

  const about = (element) => {
    const { width, height } = element.getBoundingClientRect();
    return {
      turn,
      tag: cut(element.localName, 60),
      id: cut(element.id, 100),
      classes: [...element.classList].slice(0, 8).map((name) => cut(name, 100)),
      text: cut((element.innerText ?? element.textContent ?? "").trim(), 400),
      width: Math.round(width),
      height: Math.round(height),
    };
  };
  const at = (event) => {
    const element = event.composedPath()[0];
    return element instanceof Element ? element : null;
  };
  const show = (event) => {
    const element = at(event);
    if (!element) {
      return;
    }
    const { left, top, width, height } = element.getBoundingClientRect();
    Object.assign(frame.style, {
      display: "block",
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    const { tag, id, classes } = about(element);
    const name = [tag, id && `#${id}`, ...classes.slice(0, 2).map((it) => `.${it}`)].join("");
    label.textContent = `${name} · ${Math.round(width)}×${Math.round(height)}`;
    Object.assign(label.style, {
      display: "block",
      left: `${Math.max(0, left)}px`,
      top: `${top >= 24 ? top - 22 : top + height + 4}px`,
    });
  };
  const hold = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const pick = (event) => {
    hold(event);
    const element = at(event);
    if (element) {
      globalThis[NAME].picked = JSON.stringify(about(element));
    }
  };
  const held = ["pointerdown", "pointerup", "mousedown", "mouseup", "dblclick", "contextmenu"];
  addEventListener("mousemove", show, true);
  addEventListener("click", pick, true);
  for (const name of held) {
    addEventListener(name, hold, true);
  }
  globalThis[NAME] = {
    picked: null,
    stop() {
      removeEventListener("mousemove", show, true);
      removeEventListener("click", pick, true);
      for (const name of held) {
        removeEventListener(name, hold, true);
      }
      host.remove();
      delete globalThis[NAME];
    },
  };
}
