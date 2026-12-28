// Runs in the previewed page while the user draws on it. The page can see all of
// it and change it: what reaches the agent is a picture, and that is only data.
(tool) => {
  const NAME = "__phoenixMark";
  if (globalThis[NAME]) {
    globalThis[NAME].use(tool);
    return;
  }
  const INK = "#ff3b30";
  const SVG = "http://www.w3.org/2000/svg";
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;touch-action:none";
  const root = host.attachShadow({ mode: "closed" });
  const sheet = document.createElementNS(SVG, "svg");
  sheet.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible";
  const marks = document.createElementNS(SVG, "g");
  sheet.append(marks);
  root.append(sheet);
  document.documentElement.append(host);

  let used = null;
  let drawn = null;
  let from = null;
  let field = null;
  // Marks belong to the page, so they move with it.
  const settle = () => marks.setAttribute("transform", `translate(${-scrollX} ${-scrollY})`);
  const at = (event) => [Math.round(event.clientX + scrollX), Math.round(event.clientY + scrollY)];
  const add = (name, attributes) => {
    const mark = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) {
      mark.setAttribute(key, String(value));
    }
    marks.append(mark);
    return mark;
  };
  const line = { fill: "none", stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" };

  const write = () => {
    const text = field?.value.trim();
    const [x, y] = field?.at ?? [0, 0];
    field?.remove();
    field = null;
    if (text) {
      add("text", {
        x,
        y,
        fill: INK,
        stroke: "#fff",
        "stroke-width": 4,
        "paint-order": "stroke",
        "font-family": "system-ui, sans-serif",
        "font-size": 18,
        "font-weight": 600,
      }).textContent = text.slice(0, 300);
    }
  };
  const ask = (event) => {
    write();
    field = document.createElement("input");
    field.at = at(event);
    field.maxLength = 300;
    field.style.cssText = `position:absolute;left:${Math.max(0, Math.min(event.clientX, innerWidth - 264))}px;top:${event.clientY - 16}px;width:240px;padding:4px 8px;border:2px solid ${INK};border-radius:6px;background:#fff;color:#111;font:600 16px/20px system-ui,sans-serif;outline:none`;
    field.addEventListener("keydown", (key) => {
      key.stopPropagation();
      if (key.key === "Enter") {
        write();
      } else if (key.key === "Escape") {
        field.value = "";
        write();
      }
    });
    root.append(field);
    const made = field;
    setTimeout(() => made.focus());
  };

  const begin = (event) => {
    if (event.button !== 0 || event.composedPath()[0] === field) {
      return;
    }
    event.preventDefault();
    if (used === "text") {
      ask(event);
      return;
    }
    from = at(event);
    drawn =
      used === "pen"
        ? add("path", { ...line, "stroke-linecap": "round", d: `M${from.join(" ")}h0` })
        : add("rect", { ...line, rx: 4, x: from[0], y: from[1], width: 0, height: 0 });
    host.setPointerCapture(event.pointerId);
  };
  const go = (event) => {
    if (!drawn) {
      return;
    }
    const [x, y] = at(event);
    if (used === "pen") {
      drawn.setAttribute("d", `${drawn.getAttribute("d")}L${x} ${y}`);
      return;
    }
    drawn.setAttribute("x", String(Math.min(x, from[0])));
    drawn.setAttribute("y", String(Math.min(y, from[1])));
    drawn.setAttribute("width", String(Math.abs(x - from[0])));
    drawn.setAttribute("height", String(Math.abs(y - from[1])));
  };
  const end = () => {
    // A click that drew nothing leaves nothing.
    if (drawn?.localName === "rect" && drawn.getAttribute("width") === "0") {
      drawn.remove();
    }
    drawn = null;
  };
  host.addEventListener("pointerdown", begin);
  host.addEventListener("pointermove", go);
  host.addEventListener("pointerup", end);
  host.addEventListener("pointercancel", end);
  addEventListener("scroll", settle, true);

  globalThis[NAME] = {
    use(next) {
      write();
      used = next;
      host.style.pointerEvents = next === null ? "none" : "auto";
      host.style.cursor = next === "text" ? "text" : "crosshair";
    },
    /** What is being written becomes a mark, as it is about to be pictured. */
    finish: write,
    undo() {
      write();
      marks.lastElementChild?.remove();
    },
    stop() {
      removeEventListener("scroll", settle, true);
      host.remove();
      delete globalThis[NAME];
    },
  };
  settle();
  globalThis[NAME].use(tool);
}
