import { useEffect, useState } from "react";
import { Bildirimler, PAKETLER } from "../hakkinda/Bildirimler";
import { useHakkindaMetinleri } from "../hakkinda/metinler";
import "../hakkinda/hakkinda.css";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useRehberMetinleri } from "../rehber/metinler";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Anahtar, GecisSatiri, Grup, Satir } from "./parcalar";

/** The brand's name is the same in every language. */
const MARKA = "Phoenix";
const KAYNAK_KODU = "https://github.com/AlicanKaya192/Phoenix";
const KOPYALANDI_MS = 2_000;

/** Whose work the voice and the weather are; each name leads to its own page. */
const PARCALAR = [
  {
    ad: "Whisper",
    kimin: "OpenAI · MIT",
    ne: "whisper",
    adres: "https://github.com/openai/whisper",
  },
  {
    ad: "Supertonic 3",
    kimin: "Supertone Inc. · BigScience Open RAIL-M",
    ne: "supertonic",
    adres: "https://huggingface.co/Supertone/supertonic-3",
  },
  {
    ad: "EMA Lightning",
    kimin: "canberkkkkkk · Apache-2.0",
    ne: "ema",
    adres: "https://huggingface.co/canberkkkkkk/ema-lightning",
  },
  {
    ad: "Open-Meteo",
    kimin: "Open-Meteo.com · CC BY 4.0",
    ne: "hava_verisi",
    adres: "https://open-meteo.com/",
  },
] as const;

const GIDENLER = [
  "phoenix",
  "ajan",
  "ses",
  "hava",
  "model",
  "beceri",
  "telegram",
  "discord",
  "telefon",
] as const;

interface HakkindaSayfasiProps {
  surum: string;
  /** What the core says of the agents on this computer; `null` until it has answered. */
  ajanlar: readonly AgentReport[] | null;
  onSayfaAc: (adres: string) => void;
  /** Opens the introduction; absent where the page stands alone. */
  onRehber?: () => void;
  /** Updates do not exist yet; only the design-data mode draws them. */
  tumu: boolean;
}

/** What somebody who reports a mistake is asked for first. */
export function surumBilgisi(surum: string, ajanlar: readonly AgentReport[] | null): string {
  const bulunan = (ajanlar ?? []).flatMap(({ agent, version }) =>
    version ? [`${AJAN_ADLARI[agent].urun} ${version}`] : [],
  );
  return [`${MARKA} ${surum}`, ...bulunan].join("\n");
}

/** The about page (v4b.py `hakkinda`), with what the design leaves open: what leaves the computer, and whose work is in it. */
export function HakkindaSayfasi({
  surum,
  ajanlar,
  onSayfaAc,
  onRehber,
  tumu,
}: HakkindaSayfasiProps) {
  const m = useAyarMetinleri();
  const h = useHakkindaMetinleri();
  const { baslik: rehber } = useRehberMetinleri();
  const [kopya, setKopya] = useState<"yok" | "oldu" | "olmadi">("yok");
  const [bildirimler, setBildirimler] = useState(false);
  useEffect(() => {
    if (kopya !== "yok") {
      const sure = setTimeout(() => setKopya("yok"), KOPYALANDI_MS);
      return () => clearTimeout(sure);
    }
  }, [kopya]);
  const kopyala = () =>
    navigator.clipboard.writeText(surumBilgisi(surum, ajanlar)).then(
      () => setKopya("oldu"),
      () => setKopya("olmadi"),
    );
  const kopyaAdi = { yok: h.kopyala, oldu: h.kopyalandi, olmadi: h.kopyalanamadi }[kopya];
  return (
    <>
      <div className="vhero hak-bas">
        <Logo size={48} />
        <div className="pcol">
          <b className="x4b-ver">{`${MARKA} ${surum}`}</b>
          <span>{h.ne}</span>
        </div>
        <div className="hak-dugmeler">
          <IkincilDugme simge={kopya === "oldu" ? "check" : "copy"} onClick={() => void kopyala()}>
            <span aria-live="polite">{kopyaAdi}</span>
          </IkincilDugme>
          {onRehber && (
            <IkincilDugme simge="soru" onClick={onRehber}>
              {rehber}
            </IkincilDugme>
          )}
        </div>
      </div>
      {tumu && (
        <Grup baslik={m.guncelleme}>
          <Satir ad={m.guncellemeler} aciklama={m.sonDenetim(ornek.SON_DENETIM)}>
            <button type="button" className="btn2">
              {m.guncellemeleriDenetle}
            </button>
          </Satir>
          <Satir ad={m.acilistaDenetle} aciklama={m.acilistaDenetleAciklama}>
            <Anahtar acik etiket={m.acilistaDenetle} />
          </Satir>
        </Grup>
      )}
      <Grup baslik={h.giden}>
        {GIDENLER.map((biri) => (
          <Satir key={biri} {...h.gidenler[biri]} />
        ))}
      </Grup>
      <div>
        <Grup baslik={h.parcalar}>
          {PARCALAR.map(({ ad, kimin, ne, adres }) => (
            <Satir key={ad} ad={ad} aciklama={h[ne]}>
              <span className="hak-lisans">{kimin}</span>
              <SimgeDugmesi simge="dis" etiket={h.sayfasi(ad)} onClick={() => onSayfaAc(adres)} />
            </Satir>
          ))}
        </Grup>
        <p className="hak-not">{h.parcalarNot}</p>
      </div>
      <Grup baslik={h.lisanslar}>
        <div className="srow2">
          <div className="lbl">
            <span>{m.baglantisizlik}</span>
          </div>
        </div>
        <GecisSatiri
          ad={m.kaynakKodu}
          aciklama={h.kaynakAciklama}
          onClick={() => onSayfaAc(KAYNAK_KODU)}
        />
        <GecisSatiri
          ad={m.acikKaynak}
          aciklama={h.paketAciklama(PAKETLER.length)}
          onClick={() => setBildirimler(true)}
        />
      </Grup>
      {bildirimler && <Bildirimler onSayfaAc={onSayfaAc} onKapat={() => setBildirimler(false)} />}
    </>
  );
}
