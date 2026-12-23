import { kisaSayiOndalikli } from "../ortak/sayi";
import { useBaglamMetinleri } from "./metinler";
import "./baglam.css";

/** Where the agent summed the chat up. */
export function SikistirmaSatiri({ once, sonra }: { once: number | null; sonra: number | null }) {
  const m = useBaglamMetinleri();
  return (
    <div className="bag-sikisti">
      <span>{m.sikistirildi}</span>
      {once !== null && sonra !== null && (
        <span className="mono">
          {kisaSayiOndalikli(once)} → {kisaSayiOndalikli(sonra)}
        </span>
      )}
    </div>
  );
}
