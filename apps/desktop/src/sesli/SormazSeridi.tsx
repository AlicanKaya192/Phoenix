import { Simge } from "../ortak/Simge";
import { useSesliMetinleri } from "./metinler";
import "../bilgisayar/bilgisayar.css";

/** Above the composer while the user's "allow all of it" holds in the chat. */
export function SormazSeridi({ onGeri }: { onGeri?: () => void }) {
  const { sormaz: m } = useSesliMetinleri();
  return (
    <section className="blg-serit" aria-label={m.baslik}>
      <Simge ad="mic" boyut={16} renk="var(--accent)" />
      <div>
        <b>{m.baslik}</b>
        <span className="blg-alt">{m.alt}</span>
      </div>
      <button type="button" onClick={onGeri} disabled={onGeri === undefined}>
        {m.geri}
      </button>
    </section>
  );
}
