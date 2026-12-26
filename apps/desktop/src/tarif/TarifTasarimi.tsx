import type { ReactNode } from "react";
import { Secim } from "../ayarlar/parcalar";
import { useRutinMetinleri } from "../rutin/metinler";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";
import { Cerceve } from "../uygulama/Cerceve";
import { CanliTarifler } from "./CanliTarifler";
import { useTarifMetinleri } from "./metinler";
import { ORNEK_ERISIM, SURUM_NOTU } from "./ornekTarifler";
import { IceAktarPenceresi } from "./TarifPenceresi";

const hicbirSey = () => {};

interface TarifTasarimiProps {
  hal: "tarifler" | "ice-aktar" | "yiginlar";
  kenar: ReactNode;
}

/** The design's frames: the recipes, a file being taken in, and the batches. */
export function TarifTasarimi({ hal, kenar }: TarifTasarimiProps) {
  const m = useTarifMetinleri();
  const bolum = hal === "yiginlar" ? "yiginlar" : "tarifler";
  return (
    <Cerceve kenar={kenar}>
      <CanliTarifler
        bolum={bolum}
        tarifler={ORNEK_ERISIM}
        rutinler={ORNEK_LISTE.routines}
        projeler={[]}
        proje={null}
        onKlasorSec={async () => null}
        onIzin={async () => null}
        onSohbetiAc={hicbirSey}
        baslik={useRutinMetinleri().baslik}
        sekmeler={
          <Secim
            etiket={m.sekme}
            secenekler={(["gorevler", "tarifler", "yiginlar"] as const).map((deger) => ({
              deger,
              ad: m.sekmeler[deger],
            }))}
            secili={bolum}
          />
        }
        onKapat={hicbirSey}
      />
      {hal === "ice-aktar" && (
        <IceAktarPenceresi
          tarif={{ ...SURUM_NOTU, approved: false }}
          dosya="surum-notu.tarif.yaml"
          yerine={false}
          sinir={3}
          onAktar={async () => null}
          onKapat={hicbirSey}
        />
      )}
    </Cerceve>
  );
}
