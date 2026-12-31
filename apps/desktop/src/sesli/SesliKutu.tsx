import { Karakter, type KutuOlcusu } from "../ada/Ada";
import type { KarakterHali } from "../ada/adaAyari";
import { MikrofonDugmesi } from "../ada/MikrofonDugmesi";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import type { Kullanilan } from "../adaSor/useKullanilan";
import { ajanModelVeCaba } from "../ajanSecimi/cabalar";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { useSesliMetinleri } from "./metinler";
import type { SesliHal } from "./useSesliSohbet";
import "./sesli.css";

const GENISLIK = {
  dinliyor: 300,
  duydu: 380,
  gitmedi: 340,
  konusuyor: 290,
  yapildi: 260,
  mikrofon: 260,
} as const;

interface SesliKutuProps {
  hal: Exclude<SesliHal, { tur: "yok" }>;
  karakter: KarakterHali;
  /** With what the user speaks. */
  kullanilan: Pick<Kullanilan, "ajan" | "ad" | "caba">;
  onSustur: () => void;
}

export const sesliKutusu = ({ tur }: SesliKutuProps["hal"]): KutuOlcusu => ({
  acik: tur === "gitmedi",
  genislik: GENISLIK[tur],
  tur: "sesli",
});

/** On the island while the user speaks with Phoenix: that it listens, and what it understood. */
export function SesliIci({ hal, karakter, kullanilan, onSustur }: SesliKutuProps) {
  const m = useSesliMetinleri();
  const sorMetni = useAdaSorMetinleri();
  const secimMetni = useSecimMetinleri();
  const alt =
    hal.tur === "dinliyor"
      ? ajanModelVeCaba(secimMetni, kullanilan)
      : hal.tur === "duydu"
        ? hal.metin
        : null;
  const gitmedi = hal.tur === "gitmedi";
  return (
    <>
      <div className="ada-bas">
        <Karakter hal={karakter} boyut={30} />
        <div className="ada-yazi" role="status">
          <b>{hal.tur === "yapildi" || hal.tur === "mikrofon" ? hal.metin : m[hal.tur]}</b>
          {alt !== null && <span title={alt}>{alt}</span>}
        </div>
        {hal.tur === "konusuyor" ? (
          <button type="button" className="ada-dugme" onClick={onSustur}>
            {m.sustur}
          </button>
        ) : gitmedi ? (
          <span className="ada-isaret hata">!</span>
        ) : (
          <span className="ses-dalga" aria-hidden="true">
            {hal.tur === "dinliyor" ? (
              <>
                <i />
                <i />
                <i />
                <i />
              </>
            ) : (
              <Simge ad="check" boyut={15} kalinlik={2.4} />
            )}
          </span>
        )}
        <MikrofonDugmesi yazisiz={hal.tur === "mikrofon"} />
      </div>
      {gitmedi && (
        <p className="ada-not">
          <span>
            {hal.neden === "projeGerek"
              ? sorMetni.projeGerek(AJAN_ADLARI[kullanilan.ajan].ad)
              : sorMetni[hal.neden]}
          </span>
        </p>
      )}
    </>
  );
}
