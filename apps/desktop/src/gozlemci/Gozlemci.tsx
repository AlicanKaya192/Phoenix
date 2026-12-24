import { useCallback, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { WatcherModel } from "../protokol/uretilen/WatcherModel";
import type { WatcherRequest } from "../protokol/uretilen/WatcherRequest";
import type { WatcherState } from "../protokol/uretilen/WatcherState";
import { AcmaUyarisi } from "./AcmaUyarisi";
import { yerelAd } from "./gozlemciModeli";
import { useGozlemciMetinleri } from "./metinler";
import "./gozlemci.css";

const BOS: WatcherState = { on: false, model: null, local_models: [] };
/** No model on this computer has it: their ids name a server first. */
const CLAUDE = "claude";

const anahtari = (model: WatcherModel) => (model.kind === "claude" ? CLAUDE : model.id);

interface GozlemciProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What the design's samples draw. */
  ilkDurum?: WatcherState;
  ilkSoru?: boolean;
}

/** A second model that looks at the tool calls and may only warn: off until the user picks one and switches it on. */
export function Gozlemci({ cekirdek, ilkDurum, ilkSoru = false }: GozlemciProps) {
  const m = useGozlemciMetinleri();
  const { gozlemci: kilit } = useKilitler();
  const [durum, setDurum] = useState<WatcherState>(ilkDurum ?? BOS);
  const [soruyor, setSoruyor] = useState(ilkSoru);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: WatcherRequest) => {
      const cevap = await cekirdek.istek({ method: "watcher", params: { request } });
      return cevap.type === "watcher" ? cevap.reply : null;
    },
    [cekirdek],
  );

  // Asked again when the policy file has changed what holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    let gecerli = true;
    sor({ do: "look" })
      .then((cevap) => {
        if (gecerli && cevap?.kind === "state") {
          setDurum(cevap.state);
        }
      })
      .catch((sorun: unknown) => gecerli && setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    return () => {
      gecerli = false;
    };
  }, [sor, ilkDurum, kilit, m.okunamadi]);

  const yap = async (request: WatcherRequest) => {
    setBekliyor(true);
    setHata(null);
    try {
      const cevap = await sor(request);
      if (cevap?.kind === "state") {
        setDurum(cevap.state);
      } else if (cevap?.kind === "refused") {
        setHata({ baslik: m.degismedi, neden: m.sorun[cevap.refusal] });
      }
    } catch (sorun) {
      setHata({ baslik: m.degismedi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const { model, local_models: yereller } = durum;
  const acik = durum.on && kilit === null;
  const uzak = model?.kind === "claude";
  const sec = (deger: string) =>
    void yap({
      do: "choose",
      model: deger === CLAUDE ? { kind: "claude" } : { kind: "local", id: deger },
    });
  const degistir = (istenen: boolean) => {
    if (istenen && uzak) {
      setSoruyor(true);
    } else {
      void yap({ do: "switch", on: istenen });
    }
  };
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={model === null ? `${m.aciklama} ${m.modelYok}` : m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("gozlemci")}
          isaret={acik && uzak && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            kapali={model === null}
            onDegistir={degistir}
          />
        </Satir>
        {kilit === null && (
          <>
            <Satir
              ad={m.model}
              aciklama={
                yereller.length === 0 ? `${m.modelAciklama} ${m.yerelYok}` : m.modelAciklama
              }
            >
              <Secim
                etiket={m.model}
                secenekler={[
                  ...yereller.map((kimlik) => ({ deger: kimlik, ad: yerelAd(kimlik) })),
                  { deger: CLAUDE, ad: m.claude },
                ]}
                secili={model ? anahtari(model) : ""}
                bekliyor={bekliyor}
                onSec={sec}
              />
            </Satir>
            <div className="goz-dip">
              <Simge ad="lock" boyut={13} />
              <span>{uzak ? `${m.not} ${m.sinir}` : m.not}</span>
            </div>
          </>
        )}
      </Grup>
      {soruyor && (
        <AcmaUyarisi
          onAc={() => {
            setSoruyor(false);
            void yap({ do: "switch", on: true });
          }}
          onKapat={() => setSoruyor(false)}
        />
      )}
    </>
  );
}
