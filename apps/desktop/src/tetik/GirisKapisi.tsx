import { useEffect, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { WebhookState } from "../protokol/uretilen/WebhookState";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import type { TetikIstegi } from "./KancaPenceresi";
import { useTetikMetinleri } from "./metinler";

const KOPYALANDI_SURESI = 2000;
const NOKTALAR = Array.from({ length: 12 }, (_, sira) => sira);

export interface GorevAdi {
  id: string;
  ad: string;
}

interface GirisKapisiProps {
  kapi: WebhookState;
  gorevler: readonly GorevAdi[];
  kilit: string | null;
  bekliyor: boolean;
  onIste: TetikIstegi;
  /** Puts the key on the clipboard; resolves to whether it did. */
  onKopyala: () => Promise<boolean>;
  ilkUyari?: boolean;
}

/** The door for signed requests (v5a.py `tetik_govde`). */
export function GirisKapisi({
  kapi,
  gorevler,
  kilit,
  bekliyor,
  onIste,
  onKopyala,
  ilkUyari = false,
}: GirisKapisiProps) {
  const m = useTetikMetinleri();
  const [soruyor, setSoruyor] = useState(ilkUyari);
  const [kopyalandi, setKopyalandi] = useState(false);
  useEffect(() => {
    if (kopyalandi) {
      const sure = setTimeout(() => setKopyalandi(false), KOPYALANDI_SURESI);
      return () => clearTimeout(sure);
    }
  }, [kopyalandi]);
  const acik = kapi.on && kilit === null;
  const secili = gorevler.find(({ id }) => id === kapi.routine_id);
  return (
    <>
      <Grup baslik={m.kapi.baslik} ek={!acik && <span className="tet-kapali">{m.kapali}</span>}>
        <Satir
          ad={m.kapi.baslik}
          aciklama={m.kapi.aciklama}
          kilit={kilit}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            acik={acik}
            etiket={m.kapi.baslik}
            bekliyor={bekliyor}
            kapali={!acik && !secili}
            onDegistir={(on) =>
              on ? setSoruyor(true) : void onIste({ kind: "switch_webhook", on: false })
            }
          />
        </Satir>
        <Satir
          ad={m.kapi.gorev}
          aciklama={gorevler.length > 0 ? m.kapi.gorevAciklama : m.kapi.gorevYok}
        >
          {gorevler.length > 0 && (
            <AcilirSecim
              etiket={m.kapi.gorev}
              secenekler={[
                ...(secili ? [] : [{ deger: "", ad: m.kapi.gorevSec }]),
                ...gorevler.map(({ id, ad }) => ({ deger: id, ad })),
              ]}
              secili={secili?.id ?? ""}
              onSec={(routine_id) => void onIste({ kind: "pick_routine", routine_id })}
            />
          )}
        </Satir>
        <Satir
          ad={m.kapi.adres}
          aciklama={acik && !kapi.address ? m.kapi.portYok : m.kapi.adresAciklama}
        >
          <span className={kapi.address ? "mono" : "faint"}>
            {kapi.address ?? (acik ? "—" : m.kapi.kapaliyken)}
          </span>
        </Satir>
        <Satir
          ad={m.kapi.anahtar}
          aciklama={kapi.has_key ? m.kapi.anahtarAciklama : m.kapi.anahtarYok}
        >
          {kapi.has_key && (
            <>
              <span className="tet-maske" aria-hidden="true">
                {NOKTALAR.map((sira) => (
                  <i key={sira} />
                ))}
              </span>
              <IkincilDugme
                devreDisi={bekliyor || kilit !== null}
                ipucu={m.kapi.yenileIpucu}
                onClick={() => void onIste({ kind: "make_key" })}
              >
                {m.kapi.yenile}
              </IkincilDugme>
              <IkincilDugme
                simge="copy"
                simgeBoyutu={14}
                onClick={() => void onKopyala().then(setKopyalandi)}
              >
                {kopyalandi ? m.kapi.kopyalandi : m.kapi.kopyala}
              </IkincilDugme>
            </>
          )}
        </Satir>
        <Satir ad={m.kapi.red}>
          <span className="pill">{m.kapi.herZamanReddedilir}</span>
        </Satir>
        {kapi.address && (
          <div className="tet-nasil">
            <b>{m.kapi.nasil}</b>
            <dl>
              <dt className="mono">POST http://{kapi.address}</dt>
              <dd />
              <dt className="mono">X-Phoenix-Time</dt>
              <dd>{m.kapi.zamanBasligi}</dd>
              <dt className="mono">X-Phoenix-Nonce</dt>
              <dd>{m.kapi.kelimeBasligi}</dd>
              <dt className="mono">X-Phoenix-Signature</dt>
              <dd>{m.kapi.imzaBasligi}</dd>
            </dl>
          </div>
        )}
        <p className="tet-dip">{m.kapi.veri}</p>
      </Grup>
      {soruyor && (
        <RutinPenceresi
          simge="simsek"
          baslik={m.uyari.baslik}
          onKapat={() => setSoruyor(false)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 pri"
              onClick={() => {
                setSoruyor(false);
                void onIste({ kind: "switch_webhook", on: true });
              }}
            >
              {m.uyari.ac}
            </button>
          }
        >
          <p className="rtn-ne">{m.uyari.ne(secili?.ad ?? "")}</p>
          <p className="rtn-risk">
            <Simge ad="alert" boyut={15} />
            <span>{m.uyari.risk}</span>
          </p>
          <div className="rtn-koruma">
            <span className="flbl">{m.uyari.koruma}</span>
            {m.uyari.korumalar.map((koruma) => (
              <div key={koruma}>
                <Simge ad="check" boyut={14} kalinlik={2} />
                <span>{koruma}</span>
              </div>
            ))}
          </div>
        </RutinPenceresi>
      )}
    </>
  );
}
