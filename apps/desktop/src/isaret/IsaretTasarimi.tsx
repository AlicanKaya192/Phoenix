import { Isaret } from "./IsaretUygulama";

/** Two marks on one screen, for the design-data mode only; there is never more than one. */
export function IsaretTasarimi() {
  return (
    <main className="ada-masa" style={{ height: "100vh", borderRadius: 0 }}>
      <Isaret
        isaret={{
          left: 180,
          top: 140,
          width: 220,
          height: 44,
          who: "Claude",
          text: "Önce buraya dosyanın adını yaz.",
        }}
      />
      <Isaret
        isaret={{
          left: 760,
          top: 420,
          width: 0,
          height: 0,
          who: "Gemini",
          text: "Sonra bu simgeye bas; dışa aktarma penceresi açılır.",
        }}
      />
      <Isaret
        isaret={{ left: 1000, top: 12, width: 0, height: 0, who: "Codex", text: "Menü burada." }}
      />
    </main>
  );
}
