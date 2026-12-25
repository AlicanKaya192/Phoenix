import { useState } from "react";
import type { Oge } from "../durum/sohbet";
import { Kullanim } from "../kullanim/Kullanim";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu, type OturumSatiri, type SatirGrubu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import type { AnaKip } from "./kip";

const hicbirSey = () => {};
const BASLIK = "Haftalık yemek planı";
const SECILI = "yemek";

const satir = (kimlik: string, baslik: string, ek: Partial<OturumSatiri> = {}): OturumSatiri => ({
  kimlik,
  baslik,
  ajanlar: ["claude"],
  rozet: null,
  ...ek,
});

const SOHBETLER: SatirGrubu[] = [
  {
    grup: "bugun",
    satirlar: [
      satir(SECILI, BASLIK),
      satir("sunum", "Sunum için açılış cümleleri", { rozet: "calisiyor" }),
    ],
  },
  {
    grup: "dun",
    satirlar: [
      satir("hava", "Ankara'da hava nasıl?", { sesli: true, ajanlar: ["local"] }),
      satir("kitap", "Kitap önerileri", { okunmamis: true }),
    ],
  },
];

const YAZISMA: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Hafta içi beş akşam için kolay yemek planı yapar mısın?" },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: veri.MODEL,
    parcalar: [
      {
        tur: "metin",
        metin:
          "Pazartesi mercimek çorbası, salı fırında sebze, çarşamba makarna, perşembe nohut yemeği, cuma omlet. Alışveriş listesini de çıkarayım mı?",
      },
    ],
  },
];

/** The sidebar among the chats without a project; its switch works, so both sides can be seen. */
export function AnaMenuTasarimi() {
  const m = useSohbetMetinleri();
  const { projesiz, geciciKlasor } = useProjesizMetinleri();
  const [kip, setKip] = useState<AnaKip>("sohbet");
  const yer = `${projesiz} · ${geciciKlasor}`;
  return (
    <Cerceve
      kip={kip}
      kenar={
        <KenarCubugu
          kip={kip}
          onKip={setKip}
          onVault={hicbirSey}
          proje={veri.PROJE}
          gruplar={kip === "sohbet" ? SOHBETLER : veri.OTURUM_GRUPLARI}
          seciliKimlik={SECILI}
          ajanOzeti={veri.AJAN_OZETI}
          telefonBagli
          kullanim={
            <Kullanim
              raporlar={veri.KULLANIM_RAPORLARI}
              kotalar={veri.KOTALAR}
              yerelModel={1}
              simdi={() => veri.KULLANIM_SIMDI}
            />
          }
        />
      }
    >
      <SohbetEkrani
        ust={
          <UstSerit
            odasiz={kip === "sohbet"}
            baslik={BASLIK}
            dal={null}
            projesizYeri={yer}
            ajanlar={["claude"]}
          />
        }
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            onEkle={hicbirSey}
            ipucu={m.ipucu(yer)}
            baglam={null}
            model={veri.MODEL}
            cip={null}
          />
        }
      >
        <Akis ogeler={YAZISMA} />
      </SohbetEkrani>
    </Cerceve>
  );
}
