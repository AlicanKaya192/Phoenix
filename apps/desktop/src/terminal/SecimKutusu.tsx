import { useTerminalMetinleri } from "./metinler";

interface SecimKutusuProps {
  satir: number;
  /** Why it cannot be added; `null` when it can. */
  engel: string | null;
  onEkle: () => void;
  onBirak: () => void;
}

/** What to do with the marked lines; nothing of them goes anywhere before a click. */
export function SecimKutusu({ satir, engel, onEkle, onBirak }: SecimKutusuProps) {
  const m = useTerminalMetinleri();
  return (
    // The mark would be gone once the focus is.
    <fieldset
      className="trm-secim"
      aria-label={m.secili(satir)}
      onMouseDown={(olay) => olay.preventDefault()}
    >
      <b>{m.secili(satir)}</b>
      <span className="faint">{engel ?? m.maskelenir}</span>
      <span className="trm-secim-dugmeler">
        <button type="button" className="btn2" onClick={onBirak}>
          {m.vazgec}
        </button>
        <button type="button" className="btn2 pri" disabled={engel !== null} onClick={onEkle}>
          {m.mesajaEkle}
        </button>
      </span>
    </fieldset>
  );
}
