import { useContext, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { klasorAdi } from "../ortak/projeKlasoru";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import type { TetikIstegi } from "./KancaPenceresi";
import { useTetikMetinleri } from "./metinler";
import { ProjeSecimi } from "./ProjeSecimi";

const SAATLER = [1, 8, 24, 72, 168];
const GUN = 24;
const DAKIKA_MS = 60_000;
const SAAT_MS = 60 * DAKIKA_MS;

function sureYaz(saat: number, dil: string): string {
  const [sayi, unit] = saat > GUN && saat % GUN === 0 ? [saat / GUN, "day"] : [saat, "hour"];
  return new Intl.NumberFormat(dil, { style: "unit", unit, unitDisplay: "long" }).format(sayi);
}

/** `21 saat sonra`; the last hour in minutes. */
export function kalanYaz(kalanMs: number, dil: string): string {
  const yazar = new Intl.RelativeTimeFormat(dil);
  if (kalanMs >= 2 * GUN * SAAT_MS) {
    return yazar.format(Math.floor(kalanMs / (GUN * SAAT_MS)), "day");
  }
  return kalanMs >= SAAT_MS
    ? yazar.format(Math.floor(kalanMs / SAAT_MS), "hour")
    : yazar.format(Math.max(1, Math.ceil(kalanMs / DAKIKA_MS)), "minute");
}

interface KaliciTalimatlarProps {
  liste: TriggerListing;
  kilit: string | null;
  bekliyor: boolean;
  proje: string;
  projeler: readonly string[];
  onKlasorSec?: () => Promise<string | null>;
  onIste: TetikIstegi;
  simdi: Date;
}

/** What every turn in a project is told of for a while. */
export function KaliciTalimatlar({
  liste,
  kilit,
  bekliyor,
  proje,
  projeler,
  onKlasorSec,
  onIste,
  simdi,
}: KaliciTalimatlarProps) {
  const m = useTetikMetinleri();
  const dil = useContext(DilBaglami);
  const [metin, setMetin] = useState("");
  const [klasor, setKlasor] = useState(proje);
  const acik = liste.standing_on && kilit === null;
  const saatler = [...new Set([...SAATLER, liste.standing_hours])].sort((a, b) => a - b);
  const ekle = async () => {
    if ((await onIste({ kind: "add_standing", text: metin, folder: klasor })) === null) {
      setMetin("");
    }
  };
  return (
    <Grup baslik={m.talimat.baslik} ek={!acik && <span className="tet-kapali">{m.kapali}</span>}>
      <Satir ad={m.talimat.baslik} aciklama={m.talimat.aciklama} kilit={kilit}>
        <Anahtar
          acik={acik}
          etiket={m.talimat.baslik}
          bekliyor={bekliyor}
          onDegistir={(on) => void onIste({ kind: "switch_standing", on })}
        />
      </Satir>
      <Satir ad={m.talimat.sure} aciklama={m.talimat.sureAciklama}>
        <AcilirSecim
          etiket={m.talimat.sure}
          secenekler={saatler.map((saat) => ({ deger: String(saat), ad: sureYaz(saat, dil) }))}
          secili={String(liste.standing_hours)}
          onSec={(saat) => void onIste({ kind: "set_standing_hours", hours: Number(saat) })}
        />
      </Satir>
      {liste.standing.length > 0 && (
        <ul className="tet-liste">
          {liste.standing.map((talimat) => (
            <li key={talimat.id} className="tet-satir tet-talimat">
              <span>{talimat.text}</span>
              <span className="tet-kesik tet-soluk" title={talimat.folder}>
                {klasorAdi(talimat.folder)}
              </span>
              <span className="faint">
                {m.talimat.biter(kalanYaz(talimat.until_ms - simdi.getTime(), dil))}
              </span>
              <IkincilDugme
                devreDisi={bekliyor}
                etiket={`${m.talimat.iptal}: ${talimat.text}`}
                onClick={() => void onIste({ kind: "cancel_standing", id: talimat.id })}
              >
                {m.talimat.iptal}
              </IkincilDugme>
            </li>
          ))}
        </ul>
      )}
      {acik && (
        <div className="tet-yeni">
          <input
            className="inp"
            aria-label={m.talimat.metin}
            placeholder={m.talimat.ipucu}
            value={metin}
            onChange={(olay) => setMetin(olay.target.value)}
            onKeyDown={(olay) => {
              if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
                void ekle();
              }
            }}
          />
          <ProjeSecimi
            etiket={m.proje}
            secili={klasor}
            projeler={projeler}
            onSec={setKlasor}
            onKlasorSec={onKlasorSec}
          />
          <IkincilDugme devreDisi={bekliyor} onClick={() => void ekle()}>
            {m.talimat.ekle}
          </IkincilDugme>
        </div>
      )}
      <p className="tet-dip">{m.talimat.dipnot}</p>
    </Grup>
  );
}
