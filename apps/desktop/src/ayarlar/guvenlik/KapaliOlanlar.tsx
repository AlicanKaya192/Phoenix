import { useState } from "react";
import { IkincilDugme } from "../../ortak/Dugme";
import { Simge } from "../../ortak/Simge";
import type { KeptClosed } from "../../protokol/uretilen/KeptClosed";
import { RutinPenceresi } from "../../rutin/RutinPenceresi";
import { GevsetildiIsareti } from "../GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../parcalar";
import { useGuvenlikMetinleri } from "./metinler";
import "../../rutin/rutin.css";

const TURLER: readonly KeptClosed[] = [
  "terminals",
  "file_explorer",
  "system_settings",
  "password_managers",
  "other_agents",
  "phoenix",
  "sign_in_files",
  "password_fields",
  "system_keys",
];

interface KapaliOlanlarProps {
  acilanlar: readonly KeptClosed[];
  onDegistir: (acilanlar: KeptClosed[]) => void;
  /** A change is being saved; the switches wait for the core's answer. */
  bekliyor: boolean;
}

/** What agents are kept from until the user opens it; each says first what that lets them do. */
export function KapaliOlanlar({ acilanlar, onDegistir, bekliyor }: KapaliOlanlarProps) {
  const { kapalilar: m } = useGuvenlikMetinleri();
  const [sorulan, setSorulan] = useState<KeptClosed | null>(null);
  return (
    <Grup baslik={m.baslik}>
      <p className="gd-not">{m.aciklama}</p>
      {TURLER.map((tur) => {
        const acik = acilanlar.includes(tur);
        const { ad, acarsa } = m.turler[tur];
        return (
          <Satir
            key={tur}
            ad={ad}
            aciklama={acik ? acarsa : ""}
            isaret={acik && <GevsetildiIsareti />}
          >
            <Anahtar
              acik={acik}
              etiket={`${ad}: ${m.acikDurumu}`}
              bekliyor={bekliyor}
              onDegistir={(ac) =>
                ac ? setSorulan(tur) : onDegistir(acilanlar.filter((it) => it !== tur))
              }
            />
          </Satir>
        );
      })}
      {sorulan !== null && (
        <RutinPenceresi
          simge="shield"
          baslik={`${m.turler[sorulan].ad}: ${m.soru}`}
          onKapat={() => setSorulan(null)}
          onayDugmesi={
            <IkincilDugme
              cesit="birincil"
              onClick={() => {
                setSorulan(null);
                onDegistir([...acilanlar, sorulan]);
              }}
            >
              {m.ac}
            </IkincilDugme>
          }
        >
          <p className="rtn-risk">
            <Simge ad="alert" boyut={15} />
            <span>{m.turler[sorulan].acarsa}</span>
          </p>
        </RutinPenceresi>
      )}
    </Grup>
  );
}
