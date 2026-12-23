import { AjanAvatari } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";

/** What keeps an agent from starting, or `null`; it colours the row's dot. */
export type AjanIsareti = "uyari" | "hata" | "yok" | null;

interface AjanSatiriProps {
  ajan: AjanTuru;
  /** In words, for those who do not see the dot, and in the tooltip. */
  durum: string;
  isaret: AjanIsareti;
  bakilan: boolean;
  secili: boolean;
  onBas: () => void;
}

/** One agent in the menu's first column. */
export function AjanSatiri({ ajan, durum, isaret, bakilan, secili, onBas }: AjanSatiriProps) {
  const { ad, urun } = AJAN_ADLARI[ajan];
  const etiket = `${urun} · ${durum}`;
  return (
    <button
      type="button"
      className={["sec-ajan", isaret && `sec-${isaret}`, bakilan && "on"].filter(Boolean).join(" ")}
      aria-pressed={secili}
      aria-label={etiket}
      title={etiket}
      onClick={onBas}
    >
      <AjanAvatari tur={ajan} boyut={20} halka={bakilan ? "var(--surface)" : "var(--side)"} />
      <span>{ad}</span>
      {isaret && <i className="sec-isaret" />}
    </button>
  );
}
